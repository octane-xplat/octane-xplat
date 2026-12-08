// Provider override: macOS (AppKit) TextBase — text properties applied to an
// NSTextField in label mode via stringValue / attributedStringValue.
// Simplified port of ui/text-base/index.ios.js (formatted strings handled
// with NSMutableAttributedString; iOS-only features dropped).
import { getClosestPropertyValue, TextBaseCommon, textProperty, formattedTextProperty, textAlignmentProperty, textTransformProperty, letterSpacingProperty, lineHeightProperty, resetSymbol } from '@nativescript/core/ui/text-base/text-base-common';
import { Color } from '@nativescript/core/color';
import { makeParser, makeValidator } from '@nativescript/core/ui/core/properties';
import { Font } from '@nativescript/core/ui/styling/font';
import { colorProperty, directionProperty, fontInternalProperty } from '@nativescript/core/ui/styling/style-properties';
import { isString, isNullOrUndefined } from '@nativescript/core/utils/types';
import { rendererFormattedTextOwners } from '../../../../../src/text-run-ownership.macos';
export * from '@nativescript/core/ui/text-base/text-base-common';
const NS_LEFT = 0;
const NS_RIGHT = 1;
const NS_CENTER = 2;
const NS_JUSTIFIED = 3;
textAlignmentProperty.overrideHandlers({
    valueConverter: makeParser(makeValidator('left', 'center', 'right', 'justify', 'start', 'end')),
});
// Core's parseFloat converter discards units before the value can inherit.
// Core passes inline numbers through directly and only calls this for strings.
lineHeightProperty.overrideHandlers({
    valueConverter: (value) => value.trim(),
});
export class TextBase extends TextBaseCommon {
    // Native default captured at view init — prop removal must restore the
    // field's own default (labelWithString uses labelColor; an editable field
    // uses controlTextColor), which nil does not reproduce on the cell.
    _defaultTextColor;
    initNativeView() {
        super.initNativeView();
        const view = this.nativeTextViewProtected;
        if (view && !this._defaultTextColor) {
            this._defaultTextColor = view.textColor;
        }
    }
    get nativeTextViewProtected() {
        return super.nativeTextViewProtected;
    }
    [textProperty.getDefault]() {
        return resetSymbol;
    }
    [textProperty.setNative](value) {
        const reset = value === resetSymbol;
        if (!reset && this.formattedText) {
            return;
        }
        this._setNativeText(reset);
        this._requestLayoutOnTextChanged();
    }
    [formattedTextProperty.setNative](value) {
        this._setNativeText();
        textProperty.nativeValueChange(this, !value ? '' : value.toString());
        this._requestLayoutOnTextChanged();
    }
    [colorProperty.getDefault]() {
        const nativeView = this.nativeTextViewProtected;
        return nativeView ? nativeView.textColor : undefined;
    }
    [colorProperty.setNative](value) {
        const color = value instanceof Color ? value.macos : value;
        const view = this.nativeTextViewProtected;
        if (view) {
            // Restore the field's own default when the prop is removed — nil leaves
            // the cell's color empty rather than labelColor/controlTextColor.
            view.textColor = color ?? this._defaultTextColor ?? null;
        }
    }
    [fontInternalProperty.getDefault]() {
        const nativeView = this.nativeTextViewProtected;
        return nativeView ? nativeView.font : undefined;
    }
    [fontInternalProperty.setNative](value) {
        const view = this.nativeTextViewProtected;
        if (!view)
            {return;}
        // nil restores the control's default font (unconditional like iOS)
        view.font = value instanceof Font ? value.getUIFont(view.font) : value;
        this._applyLineHeight?.();
    }
    [textAlignmentProperty.setNative](value) {
        this._applyTextAlignment(value);
    }
    [directionProperty.setNative]() {
        const alignment = this.style.textAlignment;
        if (alignment === 'start' || alignment === 'end' || alignment === 'initial') {
            this._applyTextAlignment(alignment);
        }
    }
    _applyTextAlignment(value) {
        const view = this.nativeTextViewProtected;
        if (!view)
            {return;}
        switch (value) {
            case 'start':
            case 'initial':
                view.alignment = this.style.direction === 'rtl' ? NS_RIGHT : NS_LEFT;
                break;
            case 'end':
                view.alignment = this.style.direction === 'rtl' ? NS_LEFT : NS_RIGHT;
                break;
            case 'left':
                view.alignment = NS_LEFT;
                break;
            case 'center':
                view.alignment = NS_CENTER;
                break;
            case 'right':
                view.alignment = NS_RIGHT;
                break;
            case 'justify':
                view.alignment = NS_JUSTIFIED;
                break;
        }
    }
    [textTransformProperty.setNative](_value) {
        this._setNativeText();
    }
    [letterSpacingProperty.setNative]() {
        if (this._applyLetterSpacing()) {
            this._requestLayoutOnTextChanged();
        }
    }
    _applyLetterSpacing() {
        const field = this._plainTextField();
        if (!field) {
            return false;
        }
        const kern = this._letterSpacingKern();
        if (this._applyCellLetterSpacing()) {
            field.invalidateIntrinsicContentSize();
        }
        const editor = field.currentEditor();
        if (editor instanceof NSTextView) {
            // The editor may reset typing attributes when the selection moves.
            // The existing characters and the next insertion need their own updates.
            const storage = editor.textStorage;
            if (hasDifferentKern(storage, kern)) {
                setKern(storage, kern);
            }
            const attributes = editor.typingAttributes;
            if (attributes.objectForKey(NSKernAttributeName) !== kern) {
                const updated = attributes.mutableCopy();
                if (kern === null) {
                    updated.removeObjectForKey(NSKernAttributeName);
                } else {
                    updated.setObjectForKey(kern, NSKernAttributeName);
                }
                editor.typingAttributes = updated;
            }
        }
        return true;
    }
    _applyCellLetterSpacing() {
        const field = this._plainTextField();
        if (!field) {
            return false;
        }
        const kern = this._letterSpacingKern();
        const cell = field.cell;
        const text = cell.attributedStringValue;
        if (!hasDifferentKern(text, kern)) {
            return false;
        }
        const styled = text.mutableCopy();
        setKern(styled, kern);
        // NSControl's setter aborts editing. Style the cell's value directly.
        cell.attributedStringValue = styled;
        return true;
    }
    _plainTextField() {
        const field = this.nativeTextViewProtected;
        if (field instanceof NSTextField && !this.formattedText && !rendererFormattedTextOwners.has(this)) {
            return field;
        }
        return null;
    }
    _letterSpacingKern() {
        const spacing = this.style.letterSpacing;
        return Number.isFinite(spacing) && spacing !== 0 ? spacing : null;
    }
    _setNativeText(reset = false) {
        const view = this.nativeTextViewProtected;
        if (!view) {
            return;
        }
        if (reset) {
            view.stringValue = '';
            view.attributedStringValue = NSAttributedString.alloc().initWithString('');
            return;
        }
        if (this.formattedText) {
            view.attributedStringValue = this.createAttributedString(this.formattedText);
        }
        else {
            const text = getTransformedText(isNullOrUndefined(this.text) ? '' : `${this.text}`, this.textTransform);
            view.stringValue = text;
            this._applyLetterSpacing();
        }
    }
    createAttributedString(formattedString) {
        const result = NSMutableAttributedString.alloc().init();
        if (formattedString && formattedString.parent) {
            const spans = formattedString.spans;
            for (let i = 0, length = spans.length; i < length; i++) {
                const span = spans.getItem(i);
                const text = isNullOrUndefined(span.text) ? '' : `${span.text}`;
                let spanText = text;
                const transform = formattedString.parent.textTransform;
                if (transform !== 'none' && transform !== 'initial') {
                    spanText = getTransformedText(text, transform);
                }
                const attrs = NSMutableDictionary.alloc().init();
                const font = new Font(span.style.fontFamily, span.style.fontSize, span.style.fontStyle, span.style.fontWeight);
                const nativeFont = font.getUIFont(this.nativeTextViewProtected.font);
                if (nativeFont) {
                    attrs.setObjectForKey(nativeFont, NSFontAttributeName);
                }
                const fg = span.color || span.parent.color;
                if (fg && fg.macos) {
                    attrs.setObjectForKey(fg.macos, NSForegroundColorAttributeName);
                }
                result.appendAttributedString(NSAttributedString.alloc().initWithStringAttributes(spanText, attrs));
            }
        }
        return result;
    }
}
function hasDifferentKern(text, kern) {
    return text.length > 0 && text.attributeAtIndexEffectiveRange(NSKernAttributeName, 0, null) !== kern;
}
function setKern(text, kern) {
    const range = { location: 0, length: text.length };
    if (kern === null) {
        text.removeAttributeRange(NSKernAttributeName, range);
    } else {
        text.addAttributeValueRange(NSKernAttributeName, kern, range);
    }
}
export function getTransformedText(text, textTransform) {
    if (!text || !isString(text)) {
        return '';
    }
    const ns = NSString.stringWithString(text instanceof NSAttributedString ? String(text.string) : text);
    switch (textTransform) {
        case 'uppercase':
            return ns.localizedUppercaseString;
        case 'lowercase':
            return ns.localizedLowercaseString;
        case 'capitalize':
            return ns.localizedCapitalizedString;
        default:
            return text;
    }
}
