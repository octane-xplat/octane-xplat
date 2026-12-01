### Let children extend past smooth corners on mobile

**Breaking change:** On iOS and Android, a primitive’s `corners` prop shapes the surface while `overflow` controls child clipping. Add `overflow: hidden` to keep content such as a photo inside the curve.

```tsx
<View corners={16} style={{ overflow: 'hidden' }}>
  <Image src={photoUrl} />
</View>
```

See the [primitive corners guide](https://octane-xplat.goddardai.org/primitives#shape-the-corners-of-a-ui-primitive).
