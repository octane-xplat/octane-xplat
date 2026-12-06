### Paint your own Dialog surface

On web and macOS, give a Dialog your own corners, fill, and shadow while keeping its dismissal, focus, and bounded scrolling. An optional opacity controls how much the backdrop dims.

```tsx
<Dialog isOpen={open} onOpenChange={setOpen} surface="custom" backdropOpacity={0.32} accessibilityLabel="Share list">
  <SharePanel />
</Dialog>
```

[Custom Dialog surfaces](https://octane-xplat.goddardai.org/components#paint-your-own-dialog-surface)
