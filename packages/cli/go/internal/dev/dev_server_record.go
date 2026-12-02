package dev

import (
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/cli"
	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/history"
	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/osfs"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"time"
)

const devServerProtocol = "octane-dev-server"

type devServerOwnerKind string

const (
	devServerForeground devServerOwnerKind = "xplat dev"
	devServerExternal   devServerOwnerKind = "xplat devtools --host-backend"
	devServerOwnerFile                     = "server-owner.json"
)

type devServerOwner struct {
	Command   devServerOwnerKind `json:"command"`
	PID       int                `json:"pid"`
	ClaimedAt time.Time          `json:"claimedAt"`
}

// This is a private discovery credential, never an API response or process
// ownership claim. Each explicit dev start gets a fresh instance and token.
type devServerRecord struct {
	Protocol   string `json:"protocol"`
	Version    int    `json:"version"`
	AppRoot    string `json:"appRoot"`
	Endpoint   string `json:"endpoint"`
	InstanceID string `json:"instanceId"`
	Token      string `json:"token"`
	// Devtools panels authenticate with this token, not the RPC credential.
	DevtoolsToken string `json:"devtoolsToken"`
}

var devServerInstance = regexp.MustCompile(`^[a-f0-9]{32}$`)
var devServerToken = regexp.MustCompile(`^[a-f0-9]{64}$`)

func devServerCacheParent() (string, error) {
	if configured := os.Getenv("XPLAT_DEV_CACHE"); configured != "" {
		return filepath.Abs(configured)
	}
	parent, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(parent, "octane-xplat", "cli-go"), nil
}

func devServerDirectory(parent, appRoot string) (string, string, error) {
	if parent == "" {
		return "", "", errors.New("dev server requires a private cache parent")
	}
	app, err := osfs.Canonical(appRoot)
	if err != nil {
		return "", "", err
	}
	info, err := os.Stat(app)
	if err != nil || !info.IsDir() {
		return "", "", errors.New("dev server identity requires an existing app directory")
	}
	namespace, err := history.ProspectiveHistoryPath(filepath.Join(parent, "dev-servers-v1"))
	if err != nil {
		return "", "", err
	}
	if osfs.Inside(app, namespace) {
		return "", "", errors.New("dev server discovery must stay outside the app directory")
	}
	key := fmt.Sprintf("%x", sha256.Sum256([]byte(osfs.FilesystemKey(app))))
	return filepath.Join(namespace, key), app, nil
}

func validateDevServerRecord(record devServerRecord, app string) error {
	if record.Protocol != devServerProtocol || record.Version != 1 || !filepath.IsAbs(record.AppRoot) || osfs.FilesystemKey(record.AppRoot) != osfs.FilesystemKey(app) || !devServerInstance.MatchString(record.InstanceID) || !devServerToken.MatchString(record.Token) || !devServerToken.MatchString(record.DevtoolsToken) {
		return errors.New("dev server discovery identity does not match the selected app")
	}
	endpoint, err := url.Parse(record.Endpoint)
	if err != nil {
		return errors.New("invalid dev server endpoint")
	}
	port, err := strconv.Atoi(endpoint.Port())
	if err != nil || port < 1 || port > 65535 || endpoint.Scheme != "http" || endpoint.Host != fmt.Sprintf("127.0.0.1:%d", port) || endpoint.Path != "/rpc" || endpoint.RawPath != "" || endpoint.User != nil || endpoint.RawQuery != "" || endpoint.ForceQuery || endpoint.Fragment != "" || endpoint.Opaque != "" {
		return errors.New("dev server endpoint must be an exact loopback HTTP RPC address")
	}
	return nil
}

func readDevServerRecord(root *os.Root, app string) (devServerRecord, error) {
	var record devServerRecord
	info, err := root.Lstat("server.json")
	if err != nil {
		return record, err
	}
	if !info.Mode().IsRegular() || runtime.GOOS != "windows" && info.Mode().Perm()&0077 != 0 {
		return record, errors.New("dev server credential must be a private regular file")
	}
	data, err := history.File(root, "server.json", 16<<10)
	if err != nil {
		return record, err
	}
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&record) != nil || decoder.Decode(new(any)) != io.EOF {
		return record, errors.New("invalid dev server discovery record")
	}
	return record, validateDevServerRecord(record, app)
}

func devServerUnavailable(message string) *cli.Error {
	return &cli.Error{Code: "disconnected_runtime", Message: message, Recovery: map[string]string{"action": "Connect after xplat dev has been explicitly started for this app."}}
}

// Lookup is read-only, including when the namespace, app or record is absent.
// Neither a stale record nor an HTTP failure authorizes starting an engine.
func lookupDevServerRecord(parent, appRoot string) (*devServerRecord, *cli.Error) {
	directory, app, err := devServerDirectory(parent, appRoot)
	if err != nil {
		return nil, devServerUnavailable("No running dev server for the selected app.")
	}
	for _, path := range []string{filepath.Dir(directory), directory} {
		if err := osfs.ValidatePrivateCache(path); err != nil {
			return nil, devServerUnavailable("No usable private dev server discovery record for this app.")
		}
	}
	root, err := os.OpenRoot(directory)
	if err != nil {
		return nil, devServerUnavailable("No running dev server for the selected app.")
	}
	defer root.Close()
	record, err := readDevServerRecord(root, app)
	if err != nil {
		return nil, devServerUnavailable("No matching dev server discovery record for this app; it may be missing or stale.")
	}
	return &record, nil
}

type devServerStore struct {
	root           *os.Root
	lease          *os.File
	app            string
	directory      string
	published      *devServerRecord
	ownerPublished bool
	webAssets      string
}

// Only an explicit dev server start opens a store or takes this claim.
// The stable lock file must survive shutdown so two starts cannot split it.
func openDevServerStore(parent, appRoot string, kind devServerOwnerKind) (*devServerStore, error) {
	directory, app, err := devServerDirectory(parent, appRoot)
	if err != nil {
		return nil, err
	}
	for _, path := range []string{filepath.Dir(directory), directory} {
		if err := osfs.PreparePrivateCache(path); err != nil {
			return nil, fmt.Errorf("prepare private dev server cache: %w", err)
		}
	}
	root, err := os.OpenRoot(directory)
	if err != nil {
		return nil, err
	}
	file, err := root.OpenFile("server.lock", os.O_RDWR|os.O_CREATE|os.O_EXCL, 0600)
	if os.IsExist(err) {
		info, inspectErr := root.Lstat("server.lock")
		if inspectErr != nil || !info.Mode().IsRegular() {
			root.Close()
			return nil, errors.New("dev server claim must be a regular file")
		}
		file, err = root.OpenFile("server.lock", os.O_RDWR, 0)
	}
	if err != nil {
		root.Close()
		return nil, err
	}
	locked, err := osfs.TryCacheLock(file)
	if err != nil || !locked {
		if err == nil {
			err = devServerClaimConflict(root, directory, app)
		}
		file.Close()
		root.Close()
		return nil, err
	}
	store := &devServerStore{root: root, lease: file, app: app, directory: directory}
	owner := devServerOwner{Command: kind, PID: os.Getpid(), ClaimedAt: time.Now().UTC()}
	// A diagnostics-only sidecar must not prevent starting a server.
	store.ownerPublished = store.writeJSON(devServerOwnerFile, owner) == nil
	return store, nil
}

func devServerClaimConflict(root *os.Root, directory, app string) error {
	message := fmt.Sprintf("a dev server is already running or starting for this app (%q).", app)
	// The kernel lock decides admission. Its sidecar can be missing or stale
	// during startup or after a crash and is only a lead for the operator.
	data, err := history.File(root, devServerOwnerFile, 4<<10)
	var owner devServerOwner
	if err == nil && json.Unmarshal(data, &owner) == nil && owner.PID > 0 && !owner.ClaimedAt.IsZero() &&
		(owner.Command == devServerForeground || owner.Command == devServerExternal) {
		message += fmt.Sprintf(" Last recorded owner is %s (PID %d, claimed %s).", owner.Command, owner.PID, owner.ClaimedAt.UTC().Format(time.RFC3339))
	}
	return fmt.Errorf("%s Inspect the owner of %q and stop its dev session before retrying.", message, filepath.Join(directory, "server.lock"))
}

func (store *devServerStore) publish(record devServerRecord) error {
	if err := validateDevServerRecord(record, store.app); err != nil {
		return err
	}
	if err := store.writeJSON("server.json", record); err != nil {
		return err
	}
	store.published = &record
	return nil
}

func (store *devServerStore) writeJSON(destination string, value any) error {
	data, err := json.Marshal(value)
	if err != nil {
		return err
	}
	name := "publish-" + osfs.Identity() + ".tmp"
	file, err := store.root.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	defer store.root.Remove(name)
	n, writeErr := file.Write(data)
	closeErr := file.Close()
	if err := errors.Join(writeErr, closeErr); err != nil {
		return err
	}
	if n != len(data) {
		return io.ErrShortWrite
	}
	return store.root.Rename(name, destination)
}

func (store *devServerStore) close() error {
	var failure error
	if store.published != nil {
		current, err := readDevServerRecord(store.root, store.app)
		if err == nil && current == *store.published {
			failure = store.root.Remove("server.json")
		} else if !os.IsNotExist(err) {
			failure = errors.New("dev server discovery changed; its record was preserved")
		}
	}
	if store.webAssets != "" {
		failure = errors.Join(failure, store.root.RemoveAll(store.webAssets))
	}
	if store.ownerPublished {
		_ = store.root.Remove(devServerOwnerFile)
	}
	osfs.ReleaseCacheLock(store.lease)
	return errors.Join(failure, store.lease.Close(), store.root.Close())
}
