// Mason `View`/`Scroll` for Core-macOS — a Core-side port of the subtree
// sync, flat-record walk and scroll sizing in
//   packages/macos-appkit/src/mason.ts  (syncMasonTree, applyRecords,
//   layoutMasonChildren) and packages/macos-appkit/src/scroll-view.ts
//   (scrollAxes) at octane-xplat commit
//   30b8c9e4c91f0890e2179ed5b044ea89949294c0.
//
// Layout model: a mason View whose parent isn't a mason View is the compute
// root. Its onMeasure flushes every descendant's style + child list to
// libxplatmason.dylib, runs `compute` on the (px→dip) specs, then walks the
// flat preorder `layout` records to give each direct child an EXACTLY spec
// and each masonry child its parent-relative frame. Nested masonry views
// never recompute — they read the boxes the root's last compute assigned.
// Parity caveat vs iOS MasonKit: foreign leaves measure through the AppKit
// view's own fitting size (mnode), not through Core's measure.
import { LayoutBase } from '@nativescript/core/ui/layouts/layout-base';
import { ScrollView } from '@nativescript/core/ui/scroll-view';
import { View as CoreView } from '@nativescript/core/ui/core/view';
import { layout } from '@nativescript/core/utils';
import { MASON_STYLE_KEYS, Style, engineStyleDict, freeLeafStyle, invoke, masonHost, masonNodes, newMasonNode, liveMasonNodes } from './style';
import { applyBlockEndSticky, blockEndStickyInset, hasStickyScrollBoundary } from './sticky';
export { Style, invoke, masonHost, liveMasonNodes, masonNodes };
const RECORD = 22;
const MAX_CONTENT = -2; // mason's "compute at max-content" sentinel
const px = (dip) => layout.toDevicePixels(dip);
const dip = (pxv) => layout.toDeviceIndependentPixels(pxv);
function recordAt(flat, offset) {
    return {
        x: Number(flat.objectAtIndex(offset + 1)) || 0,
        y: Number(flat.objectAtIndex(offset + 2)) || 0,
        w: Number(flat.objectAtIndex(offset + 3)) || 0,
        h: Number(flat.objectAtIndex(offset + 4)) || 0,
        childCount: Number(flat.objectAtIndex(offset + 21)) || 0,
    };
}
const isMasonry = (view) => view != null && view.__isMasonContainer === true;
function masonryChildren(view) {
    const out = [];
    view.eachLayoutChild?.((child) => out.push(child));
    return out;
}
function glassCellDefaults(parent, dict) {
    if (!parent?.__masonOverlayGrid) {
        return dict;
    }
    if (!dict.gridArea || dict.gridArea === 'auto') {
        for (const axis of ['gridRow', 'gridColumn']) {
            if ([axis, axis + 'Start', axis + 'End'].every((key) => !dict[key] || dict[key] === 'auto')) {
                dict[axis] = '1';
            }
        }
    }
    for (const axis of ['alignSelf', 'justifySelf']) {
        if (!dict[axis] || dict[axis] === 'auto') {
            dict[axis] = 'stretch';
        }
    }
    return dict;
}
/** Syncs `view`'s subtree into the engine — styles every node, rebuilds
 *  children arrays, marks leaves dirty so the engine re-measures them each
 *  pass. Dropped children are collected into `dropped` for the root's
 *  post-sync free sweep. Ported from syncMasonTree/syncMasonNode. */
function syncMasonTree(view, dropped, parent) {
    const helper = view._styleHelper;
    if (!helper || !helper.masonNode) {
        return null;
    }
    if (parent) {
        // The root measures nested Mason views directly. Keep the request
        // version from this compute, as Core measure() does for the root.
        // AppKit can deliver a mutation during placement, before layout()
        // reaches this view with the older child boxes.
        view._measuredLayoutRequestVersion = view._layoutRequestVersion;
    }
    const isScroll = view.__isMasonScroll === true;
    // A scrollview as the compute root strips authored dims (content must not
    // be capped by the chrome box); as a nested child it keeps them — the
    // parent compute sizes the chrome, then computeScrollContent re-styles
    // and re-computes the content. Same authored↔content oscillation as
    // macos-appkit's applyMasonStyle.
    const spec = view.__masonSpec;
    const width = spec && spec.widthMode !== layout.UNSPECIFIED ? dip(spec.width) : MAX_CONTENT;
    const dict = isScroll && isMasonry(view.parent) ? chromeDict(view, helper) : isScroll ? scrollContentDict(view, helper, width) : rootDict(view, helper);
    helper.applyStyle(glassCellDefaults(parent, dict));
    const order = [];
    const handles = [];
    for (const child of masonryChildren(view)) {
        let handle;
        if (isMasonry(child)) {
            handle = syncMasonTree(child, dropped, view);
        }
        else {
            const leaf = child.nativeViewProtected ? Style.fromView(child, child.nativeViewProtected) : undefined;
            handle = leaf?.masonNode;
            if (handle) {
                if (view.__masonOverlayGrid) {
                    const style = engineStyleDict(leaf._authored, { collapsed: child.style.visibility === 'collapse' });
                    leaf.applyStyle(glassCellDefaults(view, style));
                } else {
                    leaf.applyStyle();
                }
                invoke('dirty', [handle]); // re-measure every pass
            }
        }
        if (handle) {
            handles.push(handle);
            order.push(child);
        }
    }
    const previous = view.__masonOrder ?? [];
    if (previous.length !== order.length || order.some((c, i) => previous[i] !== c)) {
        invoke('children', [helper.masonNode, handles]);
        for (const child of previous) {
            if (!order.includes(child)) {
                dropped.push(child);
            }
        }
    }
    view.__masonOrder = order;
    return helper.masonNode;
}
/** Free the engine nodes of a view subtree that left every mason parent.
 *  `child.parent === view` identifies children still inside this subtree —
 *  a reparented child points at its new container and survives. */
function freeOrphanedSubtree(view) {
    if (isMasonry(view)) {
        for (const child of view.__masonOrder ?? []) {
            if (child.parent === view) {
                freeOrphanedSubtree(child);
            }
        }
        view.__masonOrder = [];
        view._styleHelper?.free();
    }
    else {
        freeLeafStyle(view);
    }
}
function sweepDropped(dropped) {
    for (const view of dropped) {
        if (!isMasonry(view?.parent)) {
            freeOrphanedSubtree(view);
        }
    }
}
/** Style dict for a container — injects the measure spec as explicit dims
 *  when nothing authored a dimension, so children stretch against it. */
function rootDict(view, helper) {
    const dict = engineStyleDict(helper._authored, {
        scroll: false,
        horizontal: view.__isMasonHorizontal === true,
        collapsed: view.style?.visibility === 'collapse',
    });
    if (view.__masonOverlayGrid) {
        dict.display ??= 'grid';
    }
    const spec = view.__masonSpec;
    if (spec) {
        if (dict.width == null && spec.widthMode !== layout.UNSPECIFIED) {
            dict.width = [1, dip(spec.width)];
        }
        if (dict.height == null && spec.heightMode !== layout.UNSPECIFIED) {
            dict.height = [1, dip(spec.height)];
        }
    }
    return dict;
}
/** Scroll chrome dict for a scrollview nested in a mason parent — authored
 *  dims kept, so the parent compute sizes the NSScrollView box. The content
 *  pass re-styles with scrollContentDict before computing. */
function chromeDict(view, helper) {
    const dict = engineStyleDict(helper._authored, {
        scroll: true,
        horizontal: view.__isMasonHorizontal === true,
        collapsed: view.style?.visibility === 'collapse',
    });
    // AppKit owns the viewport's scrolling. Mason's scroll overflow mode can
    // cap the flex allocation at the document's intrinsic size. Hidden keeps
    // the scroll container's zero automatic minimum in the parent pass.
    for (const key of ['overflow', 'overflowX', 'overflowY']) {
        if (dict[key] === 'scroll') {
            dict[key] = 'hidden';
        }
    }
    return dict;
}
/** Scroll content compute: authored dims size the chrome in the parent and
 *  must not cap content — strip them (ported from layoutMasonChildren). */
function scrollContentDict(view, helper, width) {
    const dict = engineStyleDict(helper._authored, {
        scroll: true,
        horizontal: view.__isMasonHorizontal === true,
        collapsed: view.style?.visibility === 'collapse',
    });
    delete dict.width;
    delete dict.height;
    delete dict.minHeight;
    delete dict.maxHeight;
    delete dict.minWidth;
    delete dict.maxWidth;
    // Available space alone lets Mason shrink-wrap the document or expand
    // it to the intrinsic width of a child. A vertical document wraps at
    // the viewport width and grows freely in height.
    if (!view.__isMasonHorizontal && !view.__scrollsBothAxes && width !== MAX_CONTENT) {
        dict.width = [1, width];
    }
    return dict;
}
/** Content compute for a scrollview nested inside a computed parent: the
 *  parent pass sized its chrome (authored dims); this re-styles the node
 *  with dims stripped and recomputes content at max-content along the
 *  scroll axis. Ported from the isScroll branch of layoutMasonChildren. */
function computeScrollContent(view) {
    const helper = view._styleHelper;
    if (!helper?.masonNode || !view.__masonOrder?.length) {
        return;
    }
    const clip = view._ownBox;
    const horizontal = view.__isMasonHorizontal === true;
    const width = clip?.w ?? MAX_CONTENT;
    helper.applyStyle(scrollContentDict(view, helper, width));
    const both = view.__scrollsBothAxes === true;
    invoke('compute', [
        helper.masonNode,
        horizontal || both ? MAX_CONTENT : width,
        horizontal ? clip?.h ?? MAX_CONTENT : MAX_CONTENT,
    ]);
    const flat = invoke('layout', [helper.masonNode]);
    if (Number(flat?.count ?? 0) >= RECORD) {
        assignRecords(flat, RECORD, view);
    }
}
function runScrollContentPasses(view) {
    for (const child of view.__masonOrder ?? []) {
        if (!isMasonry(child)) {
            continue;
        }
        if (child.__isMasonScroll === true) {
            computeScrollContent(child);
        }
        runScrollContentPasses(child);
    }
}
/** Assigns each direct child its box (parent-relative points) and recurses
 *  into masonry children. Ported from applyRecords/skipSubtree. */
function assignRecords(flat, offset, view, stickyChildren) {
    if (view.__isMasonScroll) {
        view._stickyChildren = [];
        stickyChildren = view.__isMasonHorizontal ? undefined : view._stickyChildren;
    }
    else if (stickyChildren && hasStickyScrollBoundary(view)) {
        stickyChildren = undefined;
    }
    let next = offset;
    const boxes = new Map();
    for (const child of view.__masonOrder ?? []) {
        const rec = recordAt(flat, next);
        boxes.set(child, rec);
        child._ownBox = rec;
        if (stickyChildren && blockEndStickyInset(child.style) !== undefined &&
            child.style.display !== 'none' && child.style.visibility !== 'collapse') {
            stickyChildren.push({ child, parent: view });
        }
        next += RECORD;
        if (isMasonry(child)) {
            next = assignRecords(flat, next, child, stickyChildren);
        }
        else {
            for (let i = 0; i < rec.childCount; i++) {
                next = skipSubtree(flat, next);
            }
        }
    }
    view._childBoxes = boxes;
    return next;
}
function skipSubtree(flat, offset) {
    const count = Number(flat.objectAtIndex(offset + 21)) || 0;
    let next = offset + RECORD;
    for (let i = 0; i < count; i++) {
        next = skipSubtree(flat, next);
    }
    return next;
}
function hookMasonStyles(view) {
    for (const key of MASON_STYLE_KEYS) {
        view.style.on?.(key + 'Change', () => {
            view._styleHelper[key] = view.style[key];
        });
    }
}
/** onMeasure/onLayout shared by View and Scroll. */
function masonOnMeasure(view, widthSpec, heightSpec) {
    const widthMode = layout.getMeasureSpecMode(widthSpec);
    const heightMode = layout.getMeasureSpecMode(heightSpec);
    const width = layout.getMeasureSpecSize(widthSpec);
    const height = layout.getMeasureSpecSize(heightSpec);
    const isRoot = !isMasonry(view.parent);
    if (!isRoot || !masonHost() || view._styleHelper.freed) {
        // Nested masonry child: read the box the root's last compute assigned.
        const box = view._ownBox;
        if (box) {
            view.setMeasuredDimension(px(box.w), px(box.h));
        }
        else {
            view.setMeasuredDimension(widthMode === layout.UNSPECIFIED ? 0 : width, heightMode === layout.UNSPECIFIED ? 0 : height);
        }
        masonMeasureChildren(view);
        return;
    }
    view.__masonSpec = { width, widthMode, height, heightMode };
    const helper = view._styleHelper;
    const dropped = [];
    const root = syncMasonTree(view, dropped);
    // Post-sync: children arrays are updated, so freeing dropped nodes here
    // cannot leave a dangling handle in any engine child list.
    sweepDropped(dropped);
    if (!root) {
        view.setMeasuredDimension(width, height);
        return;
    }
    const horizontal = view.__isMasonHorizontal === true;
    if (view.__isMasonScroll) {
        invoke('compute', [
            root,
            horizontal || view.__scrollsBothAxes || widthMode === layout.UNSPECIFIED ? MAX_CONTENT : dip(width),
            horizontal ? dip(height) : MAX_CONTENT,
        ]);
    }
    else {
        invoke('compute', [root, widthMode === layout.UNSPECIFIED ? MAX_CONTENT : dip(width), heightMode === layout.UNSPECIFIED ? MAX_CONTENT : dip(height)]);
    }
    const flat = invoke('layout', [root]);
    if (Number(flat?.count ?? 0) >= RECORD) {
        const rec = recordAt(flat, 0);
        view._ownBox = rec;
        assignRecords(flat, RECORD, view);
        view.setMeasuredDimension(CoreView.resolveSizeAndState(px(rec.w), width, widthMode, 0), CoreView.resolveSizeAndState(px(rec.h), height, heightMode, 0));
    }
    else {
        view.setMeasuredDimension(widthMode === layout.UNSPECIFIED ? 0 : width, heightMode === layout.UNSPECIFIED ? 0 : height);
    }
    // Scroll children nested in this subtree recompute content against their
    // chrome box (parent compute only sizes the chrome).
    runScrollContentPasses(view);
    masonMeasureChildren(view);
}
function masonMeasureChildren(view) {
    for (const child of view.__masonOrder) {
        const box = view._childBoxes.get(child);
        if (box) {
            const width = px(box.w);
            const height = px(box.h);
            if (!isMasonry(child) && child._childrenCount > 0) {
                // Core containers need to measure their own children. Mason
                // owns the container's box and delegates what is inside it.
                child.measure(
                    layout.makeMeasureSpec(width, layout.EXACTLY),
                    layout.makeMeasureSpec(height, layout.EXACTLY),
                );
            }
            else {
                // Simple native leaves already measured through AppKit. A Core
                // measure would change native wrapping and poison the next
                // intrinsicContentSize read.
                child.setMeasuredDimension(width, height);
            }
        }
        if (isMasonry(child) && child.__masonOrder?.length) {
            // Boxes cascade down the subtree — measured dims should too.
            masonMeasureChildren(child);
        }
    }
}
function masonOnLayout(view) {
    const scroll = view.__isMasonScroll ? view.nativeViewProtected : undefined;
    const document = scroll?.documentView;
    if (document) {
        // Fill the clip so AppKit's unflipped document keeps short children
        // at the top. Larger content still determines the scroll extent.
        let contentW = 0;
        let contentH = 0;
        for (const child of view.__masonOrder) {
            const box = view._childBoxes.get(child);
            if (box) {
                contentW = Math.max(contentW, box.x + box.w);
                contentH = Math.max(contentH, box.y + box.h);
            }
        }
        const clip = scroll.contentView.bounds.size;
        const w = view.__isMasonHorizontal || view.__scrollsBothAxes ? Math.max(contentW, clip.width) : clip.width;
        const h = Math.max(contentH, clip.height);
        document.frame = CGRectMake(0, 0, w, h);
    }
    for (const child of view.__masonOrder) {
        const box = view._childBoxes.get(child);
        if (box) {
            const nv = child.nativeViewProtected;
            // display:none (or visibility:collapse, which maps to it in the
            // engine dict) removes the child from rendering. The engine still
            // emits stale subtree records under it, and NSViews do not clip —
            // hide the subtree instead of laying it out at stale boxes.
            if (child.style?.display === 'none' || child.style?.visibility === 'collapse') {
                if (nv) {
                    nv.hidden = true;
                    child.__masonHidden = true;
                }
                continue;
            }
            if (child.__masonHidden) {
                child.__masonHidden = false;
                if (nv) {
                    nv.hidden = child.style?.visibility === 'hidden';
                }
            }
            // Mason supplied the final alignment rectangle and already
            // resolved Core alignment and margins.
            child.layout(px(box.x), px(box.y), px(box.x + box.w), px(box.y + box.h));
        }
    }
}
// ── View ───────────────────────────────────────────────────────────────────
export class View extends LayoutBase {
    __isMasonContainer = true;
    _styleHelper;
    _childBoxes = new Map();
    _ownBox = null;
    __masonOrder = [];
    constructor() {
        super();
        this._styleHelper = new Style(this, masonHost() ? newMasonNode() : null);
        hookMasonStyles(this);
    }
    get __isMasonHorizontal() {
        return false;
    }
    onMeasure(widthMeasureSpec, heightMeasureSpec) {
        masonOnMeasure(this, widthMeasureSpec, heightMeasureSpec);
    }
    onLayout(left, top, right, bottom) {
        masonOnLayout(this);
    }
    disposeNativeView() {
        this._styleHelper?.free();
        super.disposeNativeView();
    }
}
// ── Scroll ─────────────────────────────────────────────────────────────────
export class Scroll extends ScrollView {
    __isMasonContainer = true;
    __isMasonScroll = true;
    _styleHelper;
    _childBoxes = new Map();
    _ownBox = null;
    __masonOrder = [];
    _boundsObserver;
    _stickyChildren = [];
    _stickyPending;
    constructor() {
        super();
        this._styleHelper = new Style(this, masonHost() ? newMasonNode() : null);
        hookMasonStyles(this);
    }
    // NativeScript's orientation property only accepts horizontal and vertical.
    // AppKit can scroll both axes in one document. Keep the column layout and
    // let the content expand independently in both directions.
    get orientation() {
        return this.__scrollsBothAxes ? 'both' : super.orientation;
    }
    set orientation(value) {
        const both = value === 'both';
        const changed = both !== Boolean(this.__scrollsBothAxes);
        this.__scrollsBothAxes = both;
        super.orientation = both ? 'vertical' : value;
        if (changed) {
            this._onOrientationChanged();
            this.requestLayout();
        }
    }
    _onOrientationChanged() {
        const scroll = this.nativeViewProtected;
        if (!scroll) return;
        const visible = this.scrollBarIndicatorVisible !== false;
        scroll.hasHorizontalScroller = visible && this.orientation !== 'vertical';
        scroll.hasVerticalScroller = visible && this.orientation !== 'horizontal';
    }
    get __isMasonHorizontal() {
        return this.orientation === 'horizontal' || this.horizontal === true;
    }
    layout(left, top, right, bottom, setFrame) {
        const scroll = this.nativeViewProtected;
        const document = scroll?.documentView;
        if (this.__isMasonHorizontal || !document) {
            return super.layout(left, top, right, bottom, setFrame);
        }
        // AppKit's document is unflipped. Keep the top-relative offset across
        // both viewport and document resizing, starting at zero on mount.
        const clip = scroll.contentView;
        const previousHeight = document.frame.size.height;
        const previousClipHeight = clip.bounds.size.height;
        const offset = this.verticalOffset;
        super.layout(left, top, right, bottom, setFrame);
        if (this.nativeViewProtected !== scroll) {
            return;
        }
        const { origin, size } = clip.bounds;
        const height = document.frame.size.height;
        if (height === previousHeight && size.height === previousClipHeight) {
            return;
        }
        const y = Math.max(0, height - size.height - offset);
        const aligned = clip.constrainBoundsRect(CGRectMake(origin.x, y, size.width, size.height));
        if (origin.y !== aligned.origin.y) {
            clip.scrollToPoint(aligned.origin);
            scroll.reflectScrolledClipView(clip);
        }
    }
    initNativeView() {
        super.initNativeView();
        this._onOrientationChanged();
        const clip = this.nativeViewProtected.contentView;
        clip.postsBoundsChangedNotifications = true;
        let scrollX = this.scrollLeft;
        let scrollY = this.scrollTop;
        this._boundsObserver = NSNotificationCenter.defaultCenter.addObserverForNameObjectQueueUsingBlock(
            'NSViewBoundsDidChangeNotification',
            clip,
            null,
            () => {
                this._scheduleStickyPlacement();
                const nextX = this.scrollLeft;
                const nextY = this.scrollTop;
                if (nextX === scrollX && nextY === scrollY) {
                    return;
                }
                scrollX = nextX;
                scrollY = nextY;
                this.notify({ eventName: 'scroll', object: this, scrollX, scrollY });
            },
        );
    }
    _scheduleStickyPlacement() {
        if (!this._stickyChildren.length) {
            return;
        }
        const scroll = this.nativeViewProtected;
        const clip = scroll?.contentView;
        if (!clip || this._stickyPending === clip) {
            return;
        }
        this._stickyPending = clip;
        queueMicrotask(() => {
            if (this._stickyPending !== clip) {
                return;
            }
            this._stickyPending = undefined;
            if (this.nativeViewProtected === scroll && scroll.contentView === clip && !this.__isMasonHorizontal) {
                applyBlockEndSticky(scroll, this._stickyChildren);
            }
        });
    }
    get clientWidth() {
        return this.nativeViewProtected?.contentView.bounds.size.width ?? 0;
    }
    get clientHeight() {
        return this.nativeViewProtected?.contentView.bounds.size.height ?? 0;
    }
    get scrollWidth() {
        return this.nativeViewProtected?.documentView?.frame.size.width ?? 0;
    }
    get scrollHeight() {
        return this.nativeViewProtected?.documentView?.frame.size.height ?? 0;
    }
    get scrollLeft() {
        return this.horizontalOffset;
    }
    get scrollTop() {
        return this.verticalOffset;
    }
    scrollTo(options, top) {
        const scroll = this.nativeViewProtected;
        const clip = scroll?.contentView;
        if (!clip || !scroll.documentView) {
            return;
        }
        const { left, top: targetTop, behavior } = typeof options === 'number'
            ? { left: options, top }
            : options ?? {};
        const maxX = Math.max(0, this.scrollWidth - this.clientWidth);
        const maxY = Math.max(0, this.scrollHeight - this.clientHeight);
        const clamp = (value, max) => Math.max(0, Math.min(value, max));
        const x = Number.isFinite(left) ? clamp(left, maxX) : clip.bounds.origin.x;
        const y = Number.isFinite(targetTop) ? maxY - clamp(targetTop, maxY) : clip.bounds.origin.y;
        const proxy = behavior === 'smooth' ? clip.animator?.() : undefined;
        (proxy ?? clip).scrollToPoint(CGPointMake(x, y));
        scroll.reflectScrolledClipView(clip);
    }
    // The driver capability-checks insertChild/removeChild (isMasonContainer);
    // ScrollViewBase's single-child model adapts them to `content`.
    insertChild(child, _atIndex) {
        this.content = child;
        return true;
    }
    removeChild(child) {
        if (this.layoutView === child) {
            this.content = null;
        }
        else {
            this._removeView?.(child);
        }
    }
    onMeasure(widthMeasureSpec, heightMeasureSpec) {
        masonOnMeasure(this, widthMeasureSpec, heightMeasureSpec);
    }
    onLayout(left, top, right, bottom) {
        masonOnLayout(this);
        this._scheduleStickyPlacement();
    }
    eachLayoutChild(callback) {
        const child = this.layoutView;
        if (child) {
            callback(child, true);
        }
    }
    disposeNativeView() {
        this._stickyChildren = [];
        this._stickyPending = undefined;
        const observer = this._boundsObserver;
        this._boundsObserver = undefined;
        if (observer) {
            NSNotificationCenter.defaultCenter.removeObserver(observer);
        }
        this._styleHelper?.free();
        super.disposeNativeView();
    }
}
// Elements.ts also imports LiquidGlass's base from this package on some
// targets — not implemented on macOS; throw only when actually constructed.
export class LiquidGlass extends LayoutBase {
    constructor() {
        super();
        throw new Error('macOS Mason: LiquidGlass is not supported on macOS');
    }
}
