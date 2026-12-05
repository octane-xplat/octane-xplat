// macOS Core provider: TextView for AppKit — an NSScrollView
// wrapping an NSTextView (the AppKit editable multi-line shape, matching
// iOS's self-scrolling UITextView), ported from ui/text-view/index.ios.js.
// Differences: `hint` is a non-private overlay label shown while the field
// is empty (NSTextView has no placeholderString); Writing Tools props are
// not ported.
import { lineHeightProperty, textProperty } from '@nativescript/core/ui/text-base';
import { TextViewBase } from '@nativescript/core/ui/text-view/text-view-common';
import { editableProperty, hintProperty, maxLengthProperty, autocorrectProperty } from '@nativescript/core/ui/editable-text-base';
import { View, CSSType, isEnabledProperty } from '@nativescript/core/ui/core/view';
import { Length } from '@nativescript/core/ui/styling/length-shared';
import { layout } from '@nativescript/core/utils';
import { registerGestureClass } from '../../../../../src/gestures';
import { resolveLineHeight } from '../../../../../src/line-height';
export * from '@nativescript/core/ui/text-view/text-view-common';

function sizeEditor(editor, width, minHeight = 0) {
    editor.setFrameSize(NSMakeSize(Math.max(width, 1), Math.max(editor.frame.size.height, 1)));
    editor.sizeToFit();
    return NSMakeSize(editor.frame.size.width, Math.max(minHeight, editor.frame.size.height));
}

function measureEditorHeight(editor, width) {
    const container = editor.textContainer;
    const inset = editor.textContainerInset;
    const contentWidth = Math.max(1, width - inset.width * 2);
    if (container.containerSize.width !== contentWidth) {
        container.containerSize = NSMakeSize(contentWidth, 1e7);
    }
    // sizeToFit can still report the previous frame after a controlled write.
    // Force TextKit's layout and include the insertion line after a newline.
    const manager = editor.layoutManager;
    manager.ensureLayoutForTextContainer(container);
    const used = manager.usedRectForTextContainer(container);
    const extra = manager.extraLineFragmentRect;
    return Math.max(used.origin.y + used.size.height, extra.origin.y + extra.size.height) + inset.height * 2;
}

class CoreTextScrollView extends NSScrollView {
    _owner;
    // Mason measures foreign views through AppKit. Report the editor's size,
    // so the current viewport height doesn't become the next intrinsic size.
    get intrinsicContentSize() {
        const editor = this.documentView;
        if (!editor) {
            return NSMakeSize(0, 0);
        }
        const previous = editor.frame.size;
        const width = this.contentView.bounds.size.width || previous.width || 320;
        try {
            return this._owner?.deref()?._measureEditor(editor, width) ?? sizeEditor(editor, width);
        } finally {
            editor.setFrameSize(previous);
        }
    }
}
registerGestureClass(CoreTextScrollView);

class NSTextViewDelegateImpl extends NSObject {
    static ObjCProtocols = [NSTextViewDelegate];
    _owner;
    static initWithOwner(owner) {
        const impl = NSTextViewDelegateImpl.new();
        impl._owner = owner;
        return impl;
    }
    textDidChange(notification) {
        const owner = this._owner ? this._owner.deref() : null;
        if (owner) {
            owner.textViewDidChange(notification.object);
        }
    }
    textDidBeginEditing(notification) {
        const owner = this._owner ? this._owner.deref() : null;
        if (owner) {
            owner.textViewDidBeginEditing(notification.object);
        }
    }
    textDidEndEditing(notification) {
        const owner = this._owner ? this._owner.deref() : null;
        if (owner) {
            owner.textViewDidEndEditing(notification.object);
        }
    }
    textViewShouldChangeTextInRangeReplacementString(textView, range, replacementString) {
        const owner = this._owner ? this._owner.deref() : null;
        if (owner) {
            return owner.textViewShouldChangeTextInRangeReplacementString(textView, range, String(replacementString));
        }
        return true;
    }
    textViewDoCommandBySelector(textView, selector) {
        const owner = this._owner?.deref();
        if (
            !owner?.isEnabled || !owner.editable ||
            String(selector) !== 'insertNewline:' ||
            !['done', 'send'].includes(owner.returnKeyType)
        ) {
            return false;
        }
        const marked = textView.hasMarkedText;
        if (typeof marked === 'function' ? marked.call(textView) : marked) {
            return false;
        }
        owner.notify({ eventName: TextViewBase.returnPressEvent, object: owner });
        return true;
    }
}
registerGestureClass(NSTextViewDelegateImpl);
export class TextView extends TextViewBase {
    nativeViewProtected; // NSScrollView
    _delegate;
    _hintLabel;
    _isEditing = false;
    _textAreaSizing;
    _appliedLineHeight = 0;
    _layoutWidth;
    get nativeTextViewProtected() {
        return this.nativeViewProtected ? this.nativeViewProtected.documentView : null;
    }
    createNativeView() {
        const scrollView = CoreTextScrollView.alloc().init();
        scrollView._owner = new WeakRef(this);
        const textView = NSTextView.alloc().init();
        textView.verticallyResizable = true;
        if (!textView.font) {
            textView.font = NSFont.systemFontOfSize(12);
        }
        scrollView.documentView = textView;
        scrollView.hasVerticalScroller = true;
        scrollView.drawsBackground = false;
        return scrollView;
    }
    setTextAreaSizing(rows, autoGrow, maxRows) {
        const previous = this._textAreaSizing;
        if (previous?.rows !== rows || previous.autoGrow !== autoGrow || previous.maxRows !== maxRows) {
            this._textAreaSizing = { rows, autoGrow, maxRows };
            this.requestLayout();
        }
    }
    _syncEditorInsets(editor) {
        if (!this._textAreaSizing) {
            return;
        }
        const points = (value) => layout.toDeviceIndependentPixels(Length.toDevicePixels(value, 0));
        const { paddingLeft, paddingRight, paddingTop, paddingBottom } = this.style;
        const width = (points(paddingLeft) + points(paddingRight)) / 2;
        const height = (points(paddingTop) + points(paddingBottom)) / 2;
        const inset = editor.textContainerInset;
        if (inset.width !== width || inset.height !== height) {
            editor.textContainerInset = NSMakeSize(width, height);
        }
        const container = editor.textContainer;
        if (container.lineFragmentPadding !== 0) {
            container.lineFragmentPadding = 0;
        }
        if (!container.widthTracksTextView) {
            container.widthTracksTextView = true;
        }
    }
    _measureEditor(editor, width) {
        this._syncEditorInsets(editor);
        const sizing = this._textAreaSizing;
        if (!sizing) {
            return sizeEditor(editor, width);
        }
        const lineHeight = this._appliedLineHeight || editor.layoutManager.defaultLineHeightForFont(editor.font);
        const padding = editor.textContainerInset.height * 2;
        const minimum = sizing.rows * lineHeight + padding;
        if (!sizing.autoGrow) {
            return NSMakeSize(width, minimum);
        }
        const maximum = Math.max(sizing.rows, sizing.maxRows) * lineHeight + padding;
        const content = measureEditorHeight(editor, width);
        return NSMakeSize(width, Math.min(maximum, Math.max(minimum, content)));
    }
    [lineHeightProperty.setNative]() {
        this._applyLineHeight();
    }
    _applyLineHeight() {
        const editor = this.nativeTextViewProtected;
        if (!editor) {
            return;
        }
        const leading = resolveLineHeight(this.style.lineHeight, editor.font?.pointSize) ?? 0;
        if (leading || this._appliedLineHeight) {
            const paragraph = NSMutableParagraphStyle.alloc().init();
            paragraph.minimumLineHeight = leading;
            paragraph.maximumLineHeight = leading;
            editor.defaultParagraphStyle = paragraph;
            this._applyEditorParagraph(editor);
        }
        this._appliedLineHeight = leading;
        this.requestLayout();
    }
    _applyEditorParagraph(editor) {
        const storage = editor.textStorage;
        if (storage?.length) {
            storage.addAttributeValueRange(
                NSParagraphStyleAttributeName, editor.defaultParagraphStyle, { location: 0, length: storage.length },
            );
        }
    }
    initNativeView() {
        super.initNativeView();
        this._delegate = NSTextViewDelegateImpl.initWithOwner(new WeakRef(this));
        this.nativeTextViewProtected.delegate = this._delegate;
        this._refreshHintState();
    }
    disposeNativeView() {
        if (this.nativeTextViewProtected) {
            this.nativeTextViewProtected.delegate = null;
        }
        this._delegate = null;
        this._appliedLineHeight = 0;
        this._layoutWidth = undefined;
        if (this._hintLabel) {
            this._hintLabel.removeFromSuperview();
            this._hintLabel = null;
        }
        super.disposeNativeView();
    }
    get ios() {
        return undefined;
    }
    get macos() {
        return this.nativeViewProtected;
    }
    focus() {
        const editor = this.nativeTextViewProtected;
        if (!this.isEnabled || !editor?.window?.makeFirstResponder(editor)) {
            return false;
        }
        this.textViewDidBeginEditing(editor);
        return true;
    }
    textViewDidBeginEditing(_textView) {
        if (this._isEditing) {
            return;
        }
        this._isEditing = true;
        this._refreshHintState();
        this.notify({ eventName: TextViewBase.focusEvent, object: this });
    }
    textViewDidEndEditing(textView) {
        if (!this._isEditing) {
            return;
        }
        this._isEditing = false;
        if (this.updateTextTrigger === 'focusLost') {
            textProperty.nativeValueChange(this, String(textView.string));
        }
        this._refreshHintState();
        this.notify({ eventName: TextViewBase.blurEvent, object: this });
    }
    textViewDidChange(textView) {
        if (this.updateTextTrigger === 'textChanged') {
            textProperty.nativeValueChange(this, String(textView.string));
        }
        this._refreshHintState();
        this.requestLayout();
    }
    textViewShouldChangeTextInRangeReplacementString(textView, range, replacementString) {
        const delta = replacementString.length - range.length;
        if (delta > 0) {
            const maxLength = this.maxLength;
            if (maxLength > 0 && String(textView.string).length + delta > maxLength) {
                return false;
            }
        }
        if (replacementString === '\n' && !['done', 'send'].includes(this.returnKeyType)) {
            this.notify({ eventName: TextViewBase.returnPressEvent, object: this });
        }
        return true;
    }
    _refreshHintState() {
        const textView = this.nativeTextViewProtected;
        if (!textView) {
            return;
        }
        const hint = this.hint;
        const empty = !String(textView.string || '').length && !this._isEditing;
        const show = empty && hint !== null && hint !== undefined && hint !== '';
        if (show && !this._hintLabel) {
            const label = NSTextField.alloc().init();
            label.editable = false;
            label.bezeled = false;
            label.drawsBackground = false;
            label.textColor = NSColor.secondaryLabelColor;
            label.lineBreakMode = 4; // NSLineBreakByTruncatingTail
            this._hintLabel = label;
            this.nativeViewProtected.addSubview(label);
        }
        if (this._hintLabel) {
            this._hintLabel.hidden = !show;
            if (show) {
                this._hintLabel.stringValue = String(hint);
                // Unflipped superview: y is measured from the bottom.
                const parentH = Number(this.nativeViewProtected.bounds.size.height) || 0;
                this._hintLabel.frame = { origin: { x: 5, y: Math.max(0, parentH - 4 - 17) }, size: { width: 200, height: 17 } };
            }
        }
    }
    [textProperty.getDefault]() {
        return '';
    }
    [textProperty.setNative](value) {
        const textView = this.nativeTextViewProtected;
        if (textView) {
            textView.string = value == null ? '' : String(value);
            if (this._appliedLineHeight) {
                this._applyEditorParagraph(textView);
            }
        }
        this._refreshHintState();
        this.requestLayout();
    }
    [hintProperty.getDefault]() {
        return '';
    }
    [hintProperty.setNative](_value) {
        this._refreshHintState();
    }
    [editableProperty.getDefault]() {
        return this.nativeTextViewProtected ? this.nativeTextViewProtected.editable : true;
    }
    [editableProperty.setNative](value) {
        if (this.nativeTextViewProtected) {
            this.nativeTextViewProtected.editable = this.isEnabled && value;
        }
    }
    [isEnabledProperty.getDefault]() {
        return true;
    }
    [isEnabledProperty.setNative](enabled) {
        const editor = this.nativeTextViewProtected;
        if (editor) {
            editor.editable = enabled && this.editable;
            editor.selectable = enabled;
        }
    }
    [autocorrectProperty.setNative](value) {
        if (this.nativeTextViewProtected) {
            this.nativeTextViewProtected.automaticSpellingCorrectionEnabled = value;
        }
    }
    [maxLengthProperty.setNative](_value) {
        // enforced in textViewShouldChangeTextInRangeReplacementString
    }
    onMeasure(widthMeasureSpec, heightMeasureSpec) {
        const textView = this.nativeTextViewProtected;
        if (!textView) {
            return;
        }
        const width = layout.getMeasureSpecSize(widthMeasureSpec);
        const widthMode = layout.getMeasureSpecMode(widthMeasureSpec);
        const height = layout.getMeasureSpecSize(heightMeasureSpec);
        const heightMode = layout.getMeasureSpecMode(heightMeasureSpec);
        // Measure from the layout manager's used rect at the proposed width —
        // the same contract iOS follows via UITextView sizeThatFits.
        const proposed = widthMode === layout.UNSPECIFIED ? 1e7 : layout.toDeviceIndependentPixels(width);
        // usedRect only reports glyphs once AppKit lays them out — setFrameSize
        // + sizeToFit is the forcing path that works here (verified in the
        // widget-text-view case); restore the frame afterwards.
        const savedSize = textView.frame.size;
        let used;
        try {
            used = this._measureEditor(textView, proposed);
        } finally {
            textView.setFrameSize(savedSize);
        }
        let contentWidth = used.width;
        let contentHeight = used.height;
        if (!this._textAreaSizing) {
            const inset = textView.textContainerInset;
            contentWidth += 2 * (inset.width + textView.textContainer.lineFragmentPadding);
            contentHeight += 2 * inset.height;
        }
        const nativeWidth = widthMode === layout.EXACTLY ? width : layout.round(layout.toDevicePixels(contentWidth));
        const nativeHeight = heightMode === layout.EXACTLY ? height : layout.round(layout.toDevicePixels(contentHeight));
        const widthAndState = View.resolveSizeAndState(nativeWidth, width, widthMode, 0);
        const heightAndState = View.resolveSizeAndState(nativeHeight, height, heightMode, 0);
        this.setMeasuredDimension(widthAndState, heightAndState);
    }
    onLayout(left, top, right, bottom) {
        super.onLayout(left, top, right, bottom);
        const editor = this.nativeTextViewProtected;
        const viewport = this.nativeViewProtected?.contentView.bounds.size;
        if (!editor || !viewport?.width) {
            return;
        }
        this._syncEditorInsets(editor);
        const size = sizeEditor(editor, viewport.width, viewport.height);
        editor.setFrameSize(NSMakeSize(viewport.width, size.height));
        if (this._layoutWidth !== viewport.width) {
            this._layoutWidth = viewport.width;
            this.requestLayout();
        }
    }
}
CSSType('TextView')(TextView);
