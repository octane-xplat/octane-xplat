### Style progress bars on web and macOS

`ProgressBar` on macOS now lets your stylesheet set the track and fill colors through the same descendant selectors as web. Each platform keeps its existing colors when you leave the bar unstyled.

```css
.import-progress .vx-progressbar-track {
  background-color: #123456;
}

.import-progress .vx-progressbar-fill {
  background-color: #654321;
}
```

[Color a progress bar](https://octane-xplat.goddardai.org/content-display#color-a-progress-bar)
