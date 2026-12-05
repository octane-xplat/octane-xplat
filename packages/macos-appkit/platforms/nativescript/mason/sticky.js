import { layout } from '@nativescript/core/utils';
import { lengthInPoints } from './style';

export function blockEndStickyInset(style) {
    if (style?.position !== 'sticky' ||
        [style.top, style.insetBlockStart].some((value) => value != null && value !== 'auto')) {
        return undefined;
    }
    return lengthInPoints(style.insetBlockEnd);
}

export function hasStickyScrollBoundary(view) {
    const style = view.style;
    return [style.overflow, style.overflowX, style.overflowY]
        .some((value) => value === 'hidden' || value === 'auto' || value === 'scroll');
}

export function applyBlockEndSticky(scroll, entries) {
    const clip = scroll.contentView;
    const document = scroll.documentView;
    if (!clip || !document) {
        return;
    }
    const clipBounds = clip.bounds;
    const px = (value) => layout.toDevicePixels(value);
    for (const { child, parent } of entries) {
        const box = parent._childBoxes.get(child);
        const host = parent.__isMasonScroll ? document : parent.nativeViewProtected;
        const native = child.nativeViewProtected;
        const inset = blockEndStickyInset(child.style);
        if (!box || inset === undefined || child.parent !== parent || !native || !host ||
            native.superview !== host || (host !== document && !host.isDescendantOf(document))) {
            continue;
        }

        const bounds = host.bounds;
        const clipInSection = host.convertRectFromView(clipBounds, clip);
        // Core's section views are unflipped. Mason boxes start at the top.
        const clipBottom = bounds.origin.y + bounds.size.height - clipInSection.origin.y;
        const border = lengthInPoints(parent.style.borderTopWidth) ?? 0;
        const padding = lengthInPoints(parent.style.paddingTop, bounds.size.width) ?? 0;
        const contentTop = parent.__isMasonScroll ? 0 : border + padding;
        const margin = lengthInPoints(child.style.marginTop, bounds.size.width) ?? 0;
        // CSS uses the smaller of the start margin and the natural distance
        // to the containing block when that margin already extends outside it.
        const sectionMinTop = Math.min(box.y, contentTop + margin);
        const effectiveInset = Math.min(inset, clipInSection.size.height - box.h);
        const top = Math.max(sectionMinTop, Math.min(box.y, clipBottom - effectiveInset - box.h));

        // Only the presented frame changes. The engine boxes, Core layout slot,
        // and native view that owns the control and its handlers stay in place.
        child.layoutNativeView(px(box.x), px(top), px(box.x + box.w), px(top + box.h));
    }
}
