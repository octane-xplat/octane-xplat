### Share one Vite config across app targets

New apps use one root `vite.config.ts` for web, iOS, and Android. Adding a phone target reuses the app's existing Vite config and puts the NativeScript entry in `src/` and resources in `App_Resources/`. Apps with custom Vite pipelines can select the native preset in the same file.

[Configure the app build](https://octane-xplat.goddardai.org/package-toolchain#configure-the-app-build)
