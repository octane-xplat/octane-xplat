### Avoid an extra SSR environment in Vite Worker builds

The framework patches now keep Vite's server-side rendering dependency rules on the SSR environment when it exists. Browser and Worker builds no longer get an extra SSR environment from Octane, so Bamboo CSS can finish pruning without waiting for it.

[Apply framework patches](https://octane-xplat.goddardai.org/package-cli#framework-patches)
