package dev

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/cli"
	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/proc"
	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/project"
)

// RunExternalBackend gives a project-owned Node backend a DevTools grant and
// makes its hub discoverable for the lifetime of the backend.
func RunExternalBackend(ctx context.Context, root, entry string) (failure error) {
	node, err := project.NodeExecutable(ctx)
	if err != nil {
		return err
	}
	cache, err := devServerCacheParent()
	if err != nil {
		return err
	}
	server, err := startDevServer(ctx, cache, root, devServerExternal, nil)
	if err != nil {
		if errors.Is(err, context.Canceled) {
			return nil
		}
		return err
	}
	defer func() {
		var cleanup *proc.CleanupError
		if errors.As(failure, &cleanup) {
			server.mu.Lock()
			server.operationError = failure
			server.mu.Unlock()
		}
		failure = errors.Join(failure, server.close())
	}()

	target := devTarget{ID: "external"}
	grantFile := os.Getenv("XPLAT_EXTERNAL_DEV_GRANT_FILE")
	if grantFile != "" {
		var origins []string
		if !filepath.IsAbs(grantFile) || json.Unmarshal([]byte(os.Getenv("XPLAT_EXTERNAL_DEV_APP_ORIGINS")), &origins) != nil || len(origins) == 0 || len(origins) > 8 {
			return errors.New("External web DevTools requires a private grant file and development origins.")
		}
		target.Kind = "web"
		app := server.appGrant(target)
		for _, origin := range origins {
			if devtoolsShortcutOrigin(origin) {
				server.apps.allowOrigin(target.ID, origin)
			}
		}
		data, err := json.Marshal(app)
		if err != nil {
			return err
		}
		tmp, err := os.CreateTemp(filepath.Dir(grantFile), "app-bridge-")
		if err != nil {
			return err
		}
		defer os.Remove(tmp.Name())
		_, writeErr := tmp.Write(data)
		if err := errors.Join(writeErr, tmp.Close()); err != nil {
			return err
		}
		if err := os.Rename(tmp.Name(), grantFile); err != nil {
			return err
		}
	}

	grant, err := json.Marshal(server.backendGrant(target))
	if err != nil {
		return err
	}
	inherited := os.Environ()
	env := make([]string, 0, len(inherited)+1)
	for _, entry := range inherited {
		key, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(key) {
		case "XPLAT_DEV_BACKEND", "XPLAT_DEV_APP_BRIDGE", "XPLAT_EXTERNAL_DEV_GRANT_FILE", "XPLAT_EXTERNAL_DEV_APP_ORIGINS":
		default:
			env = append(env, entry)
		}
	}
	env = append(env, "XPLAT_DEV_BACKEND="+string(grant))
	result, err := proc.RunProcessIO(server.ctx, []string{node, entry}, server.record.AppRoot, env, os.Stdout, os.Stderr)
	if err != nil {
		if errors.Is(err, context.Canceled) && !cli.RequiresFailureEvidence(err) {
			return nil
		}
		return err
	}
	if !result.Cancelled && result.ExitCode != 0 {
		if result.Signal != 0 {
			return fmt.Errorf("DevTools backend terminated by signal %d", result.Signal)
		}
		return &project.ToolExit{Code: result.ExitCode}
	}
	return nil
}
