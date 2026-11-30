package routes

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"path/filepath"
	"slices"

	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/artifact"
	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/osfs"
)

func obsoleteRouteOutputs(ctx context.Context, location RouteLocation, scope artifact.Scope, active map[string]artifact.State) ([]artifact.PlannedArtifact, []string, error) {
	var removals []artifact.PlannedArtifact
	var retained []string
	var protected map[string]bool
	var protectedDirectories []string
	for _, path := range location.inactivePaths() {
		info, err := os.Lstat(path)
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return nil, nil, err
		}
		if !info.Mode().IsRegular() || info.Size() > artifact.MaxArtifactBytes {
			retained = append(retained, path)
			continue
		}
		actual, err := osfs.Canonical(path)
		if err != nil {
			return nil, nil, err
		}
		if path != actual {
			retained = append(retained, path)
			continue
		}
		state, err := artifact.SnapshotArtifact(ctx, scope, path)
		if err != nil {
			return nil, nil, err
		}
		if !state.Exists || state.Alias || state.Target != path {
			return nil, nil, fmt.Errorf("obsolete route output changed during planning: %s", path)
		}
		source, err := artifact.ReadArtifactBytes(scope, state)
		if err != nil {
			return nil, nil, err
		}
		header, body, found := bytes.Cut(source, []byte("\n"))
		if !found || string(header) != "// xplat routes ownership sha256: "+osfs.DigestText(string(body)) {
			retained = append(retained, path)
			continue
		}
		if protected == nil {
			protected, protectedDirectories, err = protectedRouteSources(location)
			if err != nil {
				return nil, nil, err
			}
		}
		if protected[osfs.FilesystemKey(path)] || slices.ContainsFunc(protectedDirectories, func(dir string) bool {
			return osfs.Inside(dir, path)
		}) {
			retained = append(retained, path)
			continue
		}
		for _, output := range active {
			if osfs.FilesystemKey(output.Target) == osfs.FilesystemKey(path) {
				return nil, nil, fmt.Errorf("route output aliases collide with an obsolete artifact: %s", path)
			}
		}
		removals = append(removals, artifact.PlannedArtifact{File: path, Before: state, Remove: true})
	}
	return removals, retained, nil
}

func lockRouteOutputs(ctx context.Context, base string) (func(), error) {
	parent, _, _, err := artifact.ProjectedDirectory(filepath.Dir(base))
	if err != nil {
		return nil, err
	}
	cache, err := os.UserCacheDir()
	if err != nil {
		return nil, err
	}
	cache = filepath.Join(cache, "octane-xplat", "cli-go", "route-locks")
	if err := osfs.PreparePrivateCache(cache); err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(cache)
	if err != nil {
		return nil, err
	}
	key := osfs.FilesystemKey(filepath.Join(parent, filepath.Base(base)))
	release, err := osfs.LockCache(ctx, root, osfs.DigestText(key)+".lock")
	if err != nil {
		root.Close()
		return nil, err
	}
	return func() {
		release()
		root.Close()
	}, nil
}
