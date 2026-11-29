package dev

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/url"
	"os"
	"runtime"
	"slices"
	"strings"
	"time"

	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/proc"
	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/project"
	"github.com/octane-xplat/octane-xplat/packages/cli/go/internal/service"
)

const devtoolsShortcutChannel = "xplat-devtools-shortcut"

type devtoolsElement struct {
	Tag       string   `json:"tag"`
	ID        string   `json:"id"`
	Classes   []string `json:"classes"`
	Path      string   `json:"path"`
	StyleIDs  []string `json:"styleIds,omitempty"`
	Component string   `json:"component,omitempty"`
}

type devtoolsShortcut struct {
	Tab     string           `json:"tab"`
	Element *devtoolsElement `json:"element,omitempty"`
}

type devtoolsPresentation struct {
	tab   string
	frame []byte
}

// Loopback web sessions can raise windows on the developer's machine. LAN
// clients retain app channels but cannot trigger desktop presentation.
func devtoolsShortcutOrigin(raw string) bool {
	origin, err := url.Parse(raw)
	if err != nil || (origin.Scheme != "http" && origin.Scheme != "https") {
		return false
	}
	host := origin.Hostname()
	return net.ParseIP(host).IsLoopback() || host == "localhost" || strings.HasSuffix(host, ".localhost")
}

func (server *devServer) presentDevtools(peer *devAppPeer, origin, to string, data json.RawMessage) {
	if peer.platform != "web" || to != "panels" || !devtoolsShortcutOrigin(origin) || len(data) > 8192 {
		return
	}
	var shortcut devtoolsShortcut
	if json.Unmarshal(data, &shortcut) != nil {
		return
	}
	switch shortcut.Tab {
	case "actions", "managed-dev":
		if shortcut.Element != nil {
			return
		}
	case "elements":
		if shortcut.Element == nil || shortcut.Element.Tag == "" || len(shortcut.Element.Classes) > 12 || len(shortcut.Element.StyleIDs) > 16 {
			return
		}
	default:
		return
	}

	hub := server.apps
	hub.mu.Lock()
	if hub.peers[peer.instance] != peer || !devPeerLive(peer) || !devPeerDeclaresChannel(peer, devtoolsShortcutChannel) {
		hub.mu.Unlock()
		return
	}
	frame := devChannelFrame(map[string]any{
		"type": "channel", "channel": devtoolsShortcutChannel,
		"from": "app", "session": peer.session, "data": shortcut,
	})
	hasDesktop := false
	for _, panel := range hub.panels {
		panel.writer.send(frame)
		hasDesktop = hasDesktop || slices.Contains(panel.desktopTabs, shortcut.Tab)
	}
	if hasDesktop {
		server.pendingShortcut = devtoolsPresentation{}
		hub.mu.Unlock()
		return
	}
	// The window can take time to build. Keep only the latest gesture and hand
	// it to the desktop once it authenticates and receives its session list.
	server.pendingShortcut = devtoolsPresentation{tab: shortcut.Tab, frame: frame}
	launch := runtime.GOOS == "darwin" && !server.launchingDevtools
	server.launchingDevtools = server.launchingDevtools || launch
	hub.mu.Unlock()
	if !launch {
		return
	}

	server.mu.Lock()
	if server.closing {
		server.mu.Unlock()
		return
	}
	server.handlers.Add(1)
	server.mu.Unlock()
	go func() {
		defer server.handlers.Done()
		err := LaunchDevtoolsDesktop(proc.ForegroundCommandContext(server.ctx, nil), server.record.AppRoot)
		hub.mu.Lock()
		server.launchingDevtools = false
		hub.mu.Unlock()
		var cleanup *proc.CleanupError
		if errors.As(err, &cleanup) {
			server.mu.Lock()
			server.operationError = errors.Join(server.operationError, err)
			server.mu.Unlock()
		}
		if err != nil && server.ctx.Err() == nil {
			fmt.Fprintf(os.Stderr, "Could not open Xplat DevTools: %v\n", err)
		}
	}()
}

func LaunchDevtoolsDesktop(ctx context.Context, root string) error {
	worker, err := project.Worker(root)
	if err != nil {
		return err
	}
	// Keep the profiles and processes in the project-owned service lifecycle.
	_, err = service.RunWorker(ctx, root, worker, "devtools-desktop", "macos",
		map[string]any{"target": "macos"}, 5*time.Minute, proc.ForegroundInput(ctx), os.Stdout, os.Stderr)
	return err
}
