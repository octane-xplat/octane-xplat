import type { ViewBase } from '@nativescript/core'

// Logical JSX runs are composed directly into AppKit, independently of Core's
// formattedText property. Core's plain-text setters share this ownership check.
export const rendererFormattedTextOwners = new WeakSet<ViewBase>()
