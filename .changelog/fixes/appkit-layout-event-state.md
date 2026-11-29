### Keep AppKit state updates from focus and layout events

When an AppKit control receives focus or a layout notification while it is being mounted, its event handler can update the screen. For example, focusing a newly mounted text input can update a status label without raising a renderer error.

[Text input documentation](https://octane-xplat.goddardai.org/app/primitives)
