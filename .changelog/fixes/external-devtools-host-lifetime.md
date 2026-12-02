### Release external DevTools when its launcher exits

The DevTools host now shuts down when the tool that launched it exits, even if another process still holds the input pipe open. If a dev session already holds the app's lock, a new start reports the lock path and the last recorded owner's command and PID when available.

[Host a DevTools backend](https://octane-xplat.goddardai.org/package-devtools#host-a-backend-from-another-development-tool)
