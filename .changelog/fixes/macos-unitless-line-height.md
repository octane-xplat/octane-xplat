### Resolve CSS line-height multipliers on macOS

AppKit now gives a 14-point label with CSS `line-height: 1.5` a 21-point line height. Use a CSS length such as `21px` or an inline number such as `style={{ lineHeight: 21 }}` to set a fixed height.

[AppKit text styling](https://octane-xplat.goddardai.org/styling#set-the-line-height-on-macos)
