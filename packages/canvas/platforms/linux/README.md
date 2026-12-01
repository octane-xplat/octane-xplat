# FontManager metadata

`fontmanager.bin` comes from `font_manager.h` in the exact
`@nativescript/font-manager` version in [package.json](../../package.json).
Use the metadata generator from `@nativescript/linux@0.1.0-alpha.3`. Its
`framework/tools/arm64` and `framework/tools/x64` folders hold host executables.
The header produced identical metadata for both target architectures.

From the Canvas package directory on Linux, set `tool` to the full path of
the tools directory matching your Linux machine, then generate the metadata.

```sh
canvas="$PWD"
scratch="$(mktemp -d)"
cp node_modules/@nativescript/font-manager/platforms/linux/include/font_manager.h "$scratch/"
printf '%s\n' '#include "font_manager.h"' > "$scratch/umbrella.h"
printf '%s\n' 'module FontManager { header "font_manager.h" export * link "libfontmanager.so" }' > "$scratch/module.modulemap"
(
  cd "$tool"
  for arch in aarch64 x86_64; do
    LD_LIBRARY_PATH="$tool/lib" ./metadata-generator \
      -input-umbrella "$scratch/umbrella.h" -output-bin "$scratch/fontmanager-$arch.bin" \
      Xclang -target "$arch-unknown-linux-gnu" "-fmodule-map-file=$scratch/module.modulemap" \
      "-I$scratch" -ffreestanding
  done
)
cmp "$scratch/fontmanager-aarch64.bin" "$scratch/fontmanager-x86_64.bin" &&
  cp "$scratch/fontmanager-aarch64.bin" "$canvas/platforms/linux/fontmanager.bin"
```
