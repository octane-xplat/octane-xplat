package dev

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/proc"
)

const devtoolsInlineRequest = "/devtools/inline"
const devtoolsInlineMount = devtoolsInlineRequest + "/"

type devtoolsInlineWeb struct {
	mu      sync.Mutex
	build   string
	origins map[string]bool
}

func (server *devServer) inlineOrigin(r *http.Request) string {
	origins := r.Header.Values("Origin")
	if len(origins) != 1 || !devtoolsShortcutOrigin(origins[0]) {
		return ""
	}
	origin := origins[0]
	u, err := url.Parse(origin)
	if err != nil || u.User != nil || u.Scheme+"://"+u.Host != origin || strings.ContainsAny(origin, " \\;,*") {
		return ""
	}

	server.apps.mu.Lock()
	defer server.apps.mu.Unlock()
	grant := server.apps.grants[r.Header.Get("X-Xplat-Dev-Target")]
	if grant == nil || grant.platform != "web" || !grant.origins[origin] ||
		r.Header.Get("X-Octane-Dev-Instance") != grant.InstanceID ||
		len(r.Header.Values("Authorization")) != 1 ||
		subtle.ConstantTimeCompare([]byte(r.Header.Get("Authorization")), []byte("Bearer "+grant.Token)) != 1 {
		return ""
	}
	return origin
}

// The Vite child uses its existing web app grant to request an embedded
// project panel. Only the hub's origin serves the panel credential.
func (server *devServer) issueDevtoolsInline(w http.ResponseWriter, r *http.Request) {
	origin := server.inlineOrigin(r)
	if r.Method != http.MethodPost || r.URL.RawPath != "" || r.URL.RawQuery != "" || r.URL.ForceQuery || origin == "" {
		http.Error(w, "inline DevTools request rejected", http.StatusForbidden)
		return
	}
	server.mu.Lock()
	if server.closing {
		server.mu.Unlock()
		http.Error(w, "dev server is stopping", http.StatusServiceUnavailable)
		return
	}
	server.handlers.Add(1)
	server.mu.Unlock()
	defer server.handlers.Done()

	// Browser builds have the same allowance as the explicit --web command.
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(5*time.Minute + 5*time.Second))
	inline := &server.inlineWeb
	inline.mu.Lock()
	defer inline.mu.Unlock()
	if inline.build == "" {
		id, err := buildDevtoolsWeb(server.ctx, server.store.root, server.store.directory, server.record, true, func(ctx context.Context) error {
			return ctx.Err()
		})
		if err != nil {
			var cleanup *proc.CleanupError
			if errors.As(err, &cleanup) {
				server.mu.Lock()
				server.operationError = errors.Join(server.operationError, err)
				server.mu.Unlock()
			}
			http.Error(w, "Could not build the project's inline DevTools panel", http.StatusInternalServerError)
			return
		}
		inline.build = id
		inline.origins = make(map[string]bool)
	}
	inline.origins[origin] = true
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(map[string]string{
		"url": strings.TrimSuffix(server.record.Endpoint, "/rpc") + devtoolsInlineMount + inline.build + "/",
	})
}

func (server *devServer) serveDevtoolsInline(w http.ResponseWriter, r *http.Request) {
	id, asset, ok := strings.Cut(strings.TrimPrefix(r.URL.Path, devtoolsInlineMount), "/")
	if !ok || !devServerInstance.MatchString(id) || r.Method != http.MethodGet || r.URL.RawPath != "" || r.URL.RawQuery != "" || r.URL.ForceQuery {
		http.NotFound(w, r)
		return
	}
	inline := &server.inlineWeb
	inline.mu.Lock()
	if id != inline.build {
		inline.mu.Unlock()
		http.NotFound(w, r)
		return
	}
	ancestors := make([]string, 0, len(inline.origins))
	for origin := range inline.origins {
		ancestors = append(ancestors, origin)
	}
	inline.mu.Unlock()
	slices.Sort(ancestors)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Security-Policy", "frame-ancestors "+strings.Join(ancestors, " "))
	if asset == "record" {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(devtoolsListedServer{
			Key: id, AppRoot: server.record.AppRoot, Endpoint: server.record.Endpoint,
			InstanceID: server.record.InstanceID, DevtoolsToken: server.record.DevtoolsToken,
		})
		return
	}
	if asset == "" {
		asset = "index.html"
	}
	root, err := server.store.root.OpenRoot(filepath.Join(server.store.webAssets, "inline-"+id))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer root.Close()
	serveDevtoolsAsset(w, r, root, asset)
}
