### Add an animated metal border to a button

`@octane-xplat/metal-fx` wraps a control with a liquid-metal ring. Pick a palette and keep the child's normal press and focus behavior. When WebGL is unavailable, the ring uses a static border.

```tsx
<MetalFx preset="gold">
  <Button label="Upgrade to Pro" />
</MetalFx>
```

See the [MetalFx guide](https://octane-xplat.goddardai.org/package-metal-fx).
