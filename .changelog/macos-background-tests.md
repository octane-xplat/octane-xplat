### Run macOS tests without taking focus

The macOS smoke, parity, and probe runners now open the main app window off-screen automatically. For your own test script, start the app with `OCTANE_MACOS_BACKGROUND=1`.

```sh
OCTANE_MACOS_BACKGROUND=1 bun run xplat dev macos
```

[Test an AppKit app in the background](https://octane-xplat.goddardai.org/packages/package-macos-appkit#run-a-test-in-the-background)
