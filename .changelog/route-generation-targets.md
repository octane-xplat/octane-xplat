### Generate routes for the targets your app uses

**Breaking change.** Xplat now creates route catalogs and startup files for the targets declared by the app's scaffold. A web-only app generates six files. Give shared route packages and custom apps an explicit `targets` list in `xplat.routes.json`. Include each downstream platform that imports the generated modules.

```json
{
  "targets": ["web", "ios", "android"]
}
```

Keep your existing extensionless `routes.gen` import. After upgrading, review any obsolete files that the command reports before removing them. See [Choose which targets generate routes](https://octane-xplat.goddardai.org/app/navigation#choose-which-targets-generate-routes).
