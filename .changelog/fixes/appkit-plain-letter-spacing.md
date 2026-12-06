### Keep letter spacing when editing titles on macOS

AppKit now applies numeric letter spacing to plain headings and text inputs. A title can keep the same spacing when it becomes editable. Set the spacing to zero or remove it to restore the default.

```tsx
<Heading level={1} style={{ letterSpacing: -0.8 }}>Reading list</Heading>
```

[Match letter spacing on a heading and its editor](https://octane-xplat.goddardai.org/components#match-letter-spacing-on-a-heading-and-its-editor)
