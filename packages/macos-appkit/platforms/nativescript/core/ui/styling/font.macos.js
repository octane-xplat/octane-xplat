// Borrowed from NativeScript/NativeScript PR #11089: packages/core/ui/styling/font.macos.ts
import { Font as FontBase, FontStyle, FontVariationSettings, FontWeight as CoreFontWeight, parseFont } from '@nativescript/core/ui/styling/font-common';
import { NSFont, NSFontManager, NSFontTraitMask } from '@octane-xplat/platform/macos';
import { resolveFont } from '../../../../../src/fonts';
export { FontStyle, FontVariationSettings, parseFont };

const cssNumber = /^[+-]?(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?$/i;

// Core's inherited font-weight property uses the converter exported by this provider.
export const FontWeight = {
    ...CoreFontWeight,
    parse(value) {
        const token = value.trim();
        if (cssNumber.test(token)) {
            const weight = Number(token);
            if (weight >= 1 && weight <= 1000) {
                return String(weight);
            }
        }
        return CoreFontWeight.parse(value);
    },
};

export class Font extends FontBase {
    static default = new Font(undefined, undefined);
    constructor(family, size, style, weight, scale, variationSettings) {
        super(family, size, style, weight, scale, variationSettings);
    }
    withFontFamily(family) {
        return new Font(family, this.fontSize, this.fontStyle, this.fontWeight, this.fontScale, this.fontVariationSettings);
    }
    withFontStyle(style) {
        return new Font(this.fontFamily, this.fontSize, style, this.fontWeight, this.fontScale, this.fontVariationSettings);
    }
    withFontWeight(weight) {
        return new Font(this.fontFamily, this.fontSize, this.fontStyle, weight, this.fontScale, this.fontVariationSettings);
    }
    withFontSize(size) {
        return new Font(this.fontFamily, size, this.fontStyle, this.fontWeight, this.fontScale, this.fontVariationSettings);
    }
    withFontScale(scale) {
        return new Font(this.fontFamily, this.fontSize, this.fontStyle, this.fontWeight, scale, this.fontVariationSettings);
    }
    withFontVariationSettings(variationSettings) {
        return new Font(this.fontFamily, this.fontSize, this.fontStyle, this.fontWeight, this.fontScale, variationSettings);
    }
    getUIFont(defaultFont) {
        if (defaultFont && Font.equals(this, Font.default)) {
            return defaultFont;
        }
        const size = (this.fontSize ?? defaultFont?.pointSize ?? NSFont.systemFontSize) * this.fontScale;
        const font = resolveFont(size, this.fontWeight, this.fontFamily);
        return this.isItalic
            ? NSFontManager.sharedFontManager.convertFontToHaveTrait(font, NSFontTraitMask.Italic) ?? font
            : font;
    }
    getAndroidTypeface() {
        return undefined;
    }
}
export const ios = {
    registerFont(_fontFile) { },
};
