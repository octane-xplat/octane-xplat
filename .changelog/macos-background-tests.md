### Run macOS tests without taking focus

The macOS smoke, parity, and probe runners now open the main app window off-screen automatically. To start your own macOS development session without taking focus, use `--background`.

```sh
bun run xplat dev macos --background
```

[Test an AppKit app in the background](https://octane-xplat.goddardai.org/packages/package-macos-appkit#run-a-test-in-the-background)
