# @octane-xplat/devtools

## UI colors

Every explicit CSS color in DevTools must have a light and a dark value. In
[panel.css](src/panel/panel.css), define a `--dt-color-*` token in both palettes
and reference it from the rule that paints the color. This includes text,
fills, borders, shadows, and interactive states. If a color should stay the
same across schemes, give it the same value in both palettes.

Keep shared styles compatible with both the browser and macOS CSS pipelines.
