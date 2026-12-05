// Provider override: macOS (AppKit) Label — NSTextField in label mode.
// Ported from ui/label/index.ios.js with UIKit text measurement replaced by
// NSTextField intrinsicContentSize/cell wrapping.
import { booleanConverter } from '@nativescript/core/ui/core/view-base';
import { View, CSSType } from '@nativescript/core/ui/core/view';
import { CoreTypes } from '@nativescript/core/core-types';
import { TextBase, lineHeightProperty, maxLinesProperty, textAlignmentProperty, whiteSpaceProperty, textOverflowProperty } from '@nativescript/core/ui/text-base';
import { layout } from '@nativescript/core/utils';
import { registerGestureClass } from '../../../../../src/gestures';
import { resolveLineHeight } from '../../../../../src/line-height';
export * from '@nativescript/core/ui/text-base';

class CoreLabel extends NSTextField {
    _lineHeight = 0;
    _layoutWidth = Infinity;
    get intrinsicContentSize() {
        const intrinsic = super.intrinsicContentSize;
        const text = this.attributedStringValue;
        if (!this._lineHeight) {
            if (this.cell.wraps && text.length && Number.isFinite(this._layoutWidth)) {
                // Mason reads intrinsic size directly, so NSTextField has no
                // Auto Layout width constraint. Measure wrapped height in the
                // allocated frame while keeping the native preferred width.
                const bounds = this.frameForAlignmentRect(
                    NSMakeRect(0, 0, Math.max(1, this._layoutWidth), 1e7),
                );
                return NSMakeSize(intrinsic.width, this.cell.cellSizeForBounds(bounds).height);
            }
            return intrinsic;
        }
        if (this.maximumNumberOfLines === 1 || !text.length) {
            return NSMakeSize(intrinsic.width, this._lineHeight);
        }
        // NSTextField's own fitting size can ignore paragraph line heights.
        // Measure line fragments at the allocated width, keeping the native
        // preferred width so an auto-sized label can expand again.
        const width = Math.min(intrinsic.width, this._layoutWidth);
        const rect = text.boundingRectWithSizeOptions(
            NSMakeSize(Math.max(1, width), 1e7),
            3, // NSStringDrawingUsesLineFragmentOrigin | NSStringDrawingUsesFontLeading
        );
        const cap = this.maximumNumberOfLines || Infinity;
        const lines = Math.min(cap, Math.max(1, Math.round(rect.size.height / this._lineHeight)));
        return NSMakeSize(intrinsic.width, lines * this._lineHeight);
    }
}
registerGestureClass(CoreLabel);

export class Label extends TextBase {
    get textWrap() {
        return this.style.whiteSpace === 'normal';
    }
    set textWrap(value) {
        if (typeof value === 'string') {
            value = booleanConverter(value);
        }
        this.style.whiteSpace = value ? 'normal' : 'nowrap';
    }
    createNativeView() {
        const field = CoreLabel.labelWithString('');
        field.editable = false;
        field.selectable = false;
        field.bezeled = false;
        field.drawsBackground = false;
        // let intrinsicContentSize reflect the string (multi-line aware)
        field.cell.wraps = true;
        field.cell.lineBreakMode = 0; // NSLineBreakByWordWrapping
        field.maximumNumberOfLines = 0;
        return field;
    }
    get ios() {
        return undefined;
    }
    get macos() {
        return this.nativeViewProtected;
    }
    onMeasure(widthMeasureSpec, heightMeasureSpec) {
        const nativeView = this.nativeViewProtected;
        if (nativeView) {
            const width = layout.getMeasureSpecSize(widthMeasureSpec);
            const widthMode = layout.getMeasureSpecMode(widthMeasureSpec);
            const height = layout.getMeasureSpecSize(heightMeasureSpec);
            const heightMode = layout.getMeasureSpecMode(heightMeasureSpec);
            nativeView.preferredMaxLayoutWidth = widthMode === layout.UNSPECIFIED ? 0 : layout.toDeviceIndependentPixels(width);
            nativeView._layoutWidth = nativeView.preferredMaxLayoutWidth || Infinity;
            const fitting = nativeView.intrinsicContentSize;
            const finiteW = fitting && fitting.width >= 0 ? fitting.width : 0;
            const finiteH = fitting && fitting.height >= 0 ? fitting.height : 0;
            const nativeWidth = widthMode === layout.EXACTLY ? width : layout.round(layout.toDevicePixels(finiteW));
            const nativeHeight = heightMode === layout.EXACTLY ? height : layout.round(layout.toDevicePixels(finiteH));
            const widthAndState = View.resolveSizeAndState(nativeWidth, width, widthMode, 0);
            const heightAndState = View.resolveSizeAndState(nativeHeight, height, heightMode, 0);
            this.setMeasuredDimension(widthAndState, heightAndState);
        }
    }
    onLayout(left, top, right, bottom) {
        super.onLayout(left, top, right, bottom);
        const view = this.nativeViewProtected;
        const width = layout.toDeviceIndependentPixels(right - left);
        if (view && view._layoutWidth !== width) {
            view._layoutWidth = width;
            if (view.cell.wraps) {
                view.invalidateIntrinsicContentSize();
                this.requestLayout();
            }
        }
    }
    [whiteSpaceProperty.setNative](_value) {
        this._updateTextWrap();
    }
    [textOverflowProperty.setNative](_value) {
        this._updateTextWrap();
    }
    [maxLinesProperty.setNative](_value) {
        this._updateTextWrap();
        this.requestLayout();
    }
    [lineHeightProperty.setNative]() {
        this._applyLineHeight();
        this.requestLayout();
    }
    _applyTextAlignment(value) {
        super._applyTextAlignment(value);
        this._applyLineHeight();
    }
    _setNativeText(reset) {
        super._setNativeText(reset);
        this._applyLineHeight();
    }
    // Used by the Core setters and the logical JSX span fold. Updating only
    // the paragraph preserves existing fonts, colors, decorations and links.
    _applyLineHeight() {
        const view = this.nativeViewProtected;
        if (!view) {
            return;
        }
        const leading = resolveLineHeight(this.style.lineHeight, view.font?.pointSize) ?? 0;
        if (!leading && !view._lineHeight) {
            return;
        }
        view._lineHeight = leading;
        const text = view.attributedStringValue;
        if (text.length) {
            const paragraph = NSMutableParagraphStyle.alloc().init();
            paragraph.alignment = view.alignment;
            paragraph.lineBreakMode = view.cell.lineBreakMode;
            paragraph.minimumLineHeight = leading;
            paragraph.maximumLineHeight = leading;
            const styled = text.mutableCopy();
            styled.addAttributeValueRange(NSParagraphStyleAttributeName, paragraph, { location: 0, length: text.length });
            view.attributedStringValue = styled;
        }
        view.invalidateIntrinsicContentSize();
    }
    _updateTextWrap() {
        const view = this.nativeViewProtected;
        if (!view) {
            return;
        }
        const wrap = this.whiteSpace !== 'nowrap';
        view.cell.wraps = wrap && this.maxLines !== 1;
        if (!wrap || this.maxLines === 1) {
            view.maximumNumberOfLines = 1;
            view.cell.lineBreakMode = this.textOverflow === 'ellipsis' ? 4 /* byTruncatingTail */ : 2; /* byClipping */
        }
        else {
            view.maximumNumberOfLines = this.maxLines || 0;
            view.cell.lineBreakMode = 0; /* byWordWrapping */
        }
        this._applyLineHeight();
    }
}
CSSType('Label')(Label);
