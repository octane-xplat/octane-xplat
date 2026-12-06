### Keep capped images proportional on macOS

An auto-sized image in a flex column now keeps its proportions with a percentage width cap up to 100% or a height cap in points. The caption below it follows the image's measured height.

```tsx
<Image
  src={src}
  contentFit="contain"
  style={{ alignSelf: 'flex-start', width: 'auto', maxWidth: '100%', maxHeight: 224 }}
/>
```

[AppKit Image documentation](https://octane-xplat.goddardai.org/components#image-loading-on-appkit)
