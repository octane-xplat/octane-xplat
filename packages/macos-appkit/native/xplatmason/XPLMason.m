#import "XPLMason.h"
#import <AppKit/AppKit.h>

// mason-c exports (crates/mason-c), declared by the generated header shipped
// with the pinned desktop engine archive — build.sh adds its include dir to
// the compile and links the archive statically into this dylib.
#import "mason_native.h"

#include <math.h>
#include <string.h>

// The layout callback is a plain C function pointer, so it cannot capture.
// The host is single-threaded; a static collector is safe between calls.
static __strong NSMutableArray<NSNumber *> *XPLLayoutOut;

static void *XPLCollectLayout(const float *ptr, size_t len) {
  NSMutableArray<NSNumber *> *out = [NSMutableArray arrayWithCapacity:len];
  for (size_t i = 0; i < len; i++) {
    [out addObject:@(ptr[i])];
  }
  XPLLayoutOut = out;
  return NULL;
}

@interface XPLMeasureContext : NSObject
@property(nonatomic, strong) NSView *view;
@property(nonatomic) BOOL fitImageWidth;
@property(nonatomic) BOOL fitImageHeight;
@end

@implementation XPLMeasureContext
@end

// Leaf nodes measure live against the AppKit view each engine pass.
// Mason packs the result as two f32s in an i64 (MeasureOutput::make).
static long long XPLViewMeasure(const void *ctx, float knownW, float knownH,
                                float availW, float availH) {
  XPLMeasureContext *measure = (__bridge XPLMeasureContext *)ctx;
  NSView *view = measure.view;
  if (!view) {
    return 0;
  }
  float w, h;
  NSSize intrinsic = view.intrinsicContentSize;
  if (intrinsic.width >= 0 && intrinsic.height >= 0) {
    w = (float)intrinsic.width;
    h = (float)intrinsic.height;
  } else {
    NSSize fit = view.fittingSize;
    w = (float)fit.width;
    h = (float)fit.height;
  }
  if (!(w >= 0)) {
    w = 0;
  }
  if (!(h >= 0)) {
    h = 0;
  }
  // Available space on a capped axis is the content-box measure budget.
  // Transfer the tighter cap to the other auto axis before Mason sizes
  // the image and its siblings. Negative values encode intrinsic queries.
  if ((measure.fitImageWidth || measure.fitImageHeight) && w > 0 && h > 0) {
    float scale = 1;
    if (measure.fitImageWidth && isfinite(availW) && availW >= 0) {
      scale = fminf(scale, availW / w);
    }
    if (measure.fitImageHeight && isfinite(availH) && availH >= 0) {
      scale = fminf(scale, availH / h);
    }
    w *= scale;
    h *= scale;
  }
  uint32_t wb;
  uint32_t hb;
  memcpy(&wb, &w, sizeof(float));
  memcpy(&hb, &h, sizeof(float));
  return (long long)(((uint64_t)wb << 32) | (uint64_t)hb);
}

// node ptr -> retained measure context, released when the node is freed.
static NSMutableDictionary<NSValue *, NSValue *> *XPLMeasureCtx(void) {
  static NSMutableDictionary<NSValue *, NSValue *> *map;
  if (!map) {
    map = [NSMutableDictionary new];
  }
  return map;
}

static signed char XE(NSDictionary *s, NSString *key, NSDictionary<NSString *, NSNumber *> *map) {
  id value = s[key];
  if (![value isKindOfClass:[NSString class]]) {
    return -1;
  }
  NSNumber *code = map[value];
  return code ? [code charValue] : -1;
}

// Auto-typed dimension: @[type, value] — 0 auto, 1 length, 2 percent(0-1).
// Absent -> auto.
static void XDimAuto(id value, signed char *type, float *out) {
  *type = 0;
  *out = 0;
  if (![value isKindOfClass:[NSArray class]] || [value count] < 2) {
    return;
  }
  *type = (signed char)[value[0] charValue];
  *out = [value[1] floatValue];
}

static void XSetImageMeasureStyle(XPLMeasureContext *measure, NSDictionary *style) {
  signed char widthType, heightType;
  float maxWidth, maxHeight;
  XDimAuto(style[@"maxWidth"], &widthType, &maxWidth);
  XDimAuto(style[@"maxHeight"], &heightType, &maxHeight);

  // A finite measure budget can be smaller than an authored cap that allows
  // inline overflow. Use percentage width caps within the containing width
  // and point height caps for this intrinsic sizing path.
  BOOL supportedWidth = widthType == 0 || (widthType == 2 && maxWidth >= 0 && maxWidth <= 1);
  BOOL supportedHeight = heightType == 0 || (heightType == 1 && maxHeight >= 0);
  BOOL fitImage = supportedWidth && supportedHeight &&
      !style[@"width"] && !style[@"height"] && !style[@"aspectRatio"];
  measure.fitImageWidth = fitImage && widthType == 2;
  measure.fitImageHeight = fitImage && heightType == 1;
}

// dimension_with_auto edge where absent should mean length-0 rather than
// auto (margins). Supports explicit 'auto' = type 0 too.
static void XDimAutoOrLength(id value, signed char *type, float *out) {
  *type = 1;
  *out = 0;
  if (![value isKindOfClass:[NSArray class]] || [value count] < 2) {
    return;
  }
  *type = (signed char)[value[0] charValue];
  *out = [value[1] floatValue];
}

// Length/percent dimension: @[type, value] — 0 length, 1 percent.
// Absent -> length 0.
static void XDim(id value, signed char *type, float *out) {
  *type = 0;
  *out = 0;
  if (![value isKindOfClass:[NSArray class]] || [value count] < 2) {
    return;
  }
  *type = (signed char)[value[0] charValue];
  *out = [value[1] floatValue];
}

static id XEdge(NSDictionary *s, NSString *box, NSString *side) {
  id edges = s[box];
  if (![edges isKindOfClass:[NSDictionary class]]) {
    return nil;
  }
  return edges[side];
}

static float XNum(NSDictionary *s, NSString *key, float dflt) {
  id value = s[key];
  return [value respondsToSelector:@selector(floatValue)] ? [value floatValue] : dflt;
}

static const char *XStr(NSDictionary *s, NSString *key) {
  id value = s[key];
  return [value isKindOfClass:[NSString class]] ? [value UTF8String] : NULL;
}

static void XSetStyle(CMason *engine, CMasonNode *node, NSDictionary *s) {
  static NSDictionary<NSString *, NSNumber *> *displayMap;
  static NSDictionary<NSString *, NSNumber *> *positionMap;
  static NSDictionary<NSString *, NSNumber *> *directionMap;
  static NSDictionary<NSString *, NSNumber *> *flexDirMap;
  static NSDictionary<NSString *, NSNumber *> *flexWrapMap;
  static NSDictionary<NSString *, NSNumber *> *overflowMap;
  static NSDictionary<NSString *, NSNumber *> *alignItemsMap;
  static NSDictionary<NSString *, NSNumber *> *alignSelfMap;
  static NSDictionary<NSString *, NSNumber *> *alignContentMap;
  static NSDictionary<NSString *, NSNumber *> *justifyContentMap;
  static NSDictionary<NSString *, NSNumber *> *textAlignMap;
  static NSDictionary<NSString *, NSNumber *> *boxSizingMap;
  static NSDictionary<NSString *, NSNumber *> *gridAutoFlowMap;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    displayMap = @{
      @"none" : @0, @"flex" : @1, @"grid" : @2, @"block" : @3, @"flow-root" : @4,
    };
    positionMap = @{
      @"static" : @0, @"relative" : @1, @"absolute" : @2, @"fixed" : @3, @"sticky" : @4,
    };
    directionMap = @{ @"ltr" : @1, @"rtl" : @2 };
    flexDirMap = @{
      @"row" : @0, @"column" : @1, @"row-reverse" : @2, @"column-reverse" : @3,
    };
    flexWrapMap = @{
      @"nowrap" : @0, @"wrap" : @1, @"wrap-reverse" : @2, @"balance" : @3,
      @"balance-reverse" : @4,
    };
    overflowMap = @{
      @"visible" : @0, @"hidden" : @1, @"scroll" : @2, @"clip" : @3, @"auto" : @4,
    };
    alignItemsMap = @{
      @"start" : @0, @"end" : @1, @"center" : @2, @"baseline" : @3, @"stretch" : @4,
      @"flex-start" : @5, @"flex-end" : @6, @"self-start" : @7, @"self-end" : @8,
    };
    alignSelfMap = @{
      @"start" : @0, @"end" : @1, @"center" : @2, @"baseline" : @3, @"stretch" : @4,
      @"flex-start" : @5, @"flex-end" : @6, @"self-start" : @7, @"self-end" : @8,
      @"auto" : @9,
    };
    alignContentMap = @{
      @"start" : @0, @"end" : @1, @"center" : @2, @"stretch" : @3,
      @"space-between" : @4, @"space-around" : @5, @"space-evenly" : @6,
      @"flex-start" : @7, @"flex-end" : @8,
    };
    justifyContentMap = @{
      @"start" : @0, @"end" : @1, @"center" : @2, @"stretch" : @3,
      @"space-between" : @4, @"space-around" : @5, @"space-evenly" : @6,
      @"flex-start" : @7, @"flex-end" : @8,
    };
    textAlignMap = @{ @"auto" : @0, @"left" : @1, @"right" : @2, @"center" : @3 };
    boxSizingMap = @{ @"border-box" : @0, @"content-box" : @1 };
    gridAutoFlowMap = @{
      @"row" : @0, @"column" : @1, @"row-dense" : @2, @"column-dense" : @3,
    };
  });

  signed char insetL, insetR, insetT, insetB, marginL, marginR, marginT, marginB;
  signed char padL, padR, padT, padB, borderL, borderR, borderT, borderB;
  signed char basisT, widthT, heightT, minWT, minHT, maxWT, maxHT, gapRT, gapCT;
  float insetLv, insetRv, insetTv, insetBv, marginLv, marginRv, marginTv, marginBv;
  float padLv, padRv, padTv, padBv, borderLv, borderRv, borderTv, borderBv;
  float basisV, widthV, heightV, minWV, minHV, maxWV, maxHV, gapRV, gapCV;

  XDimAuto(XEdge(s, @"inset", @"left"), &insetL, &insetLv);
  XDimAuto(XEdge(s, @"inset", @"right"), &insetR, &insetRv);
  XDimAuto(XEdge(s, @"inset", @"top"), &insetT, &insetTv);
  XDimAuto(XEdge(s, @"inset", @"bottom"), &insetB, &insetBv);
  // CSS margins default to 0, not auto — auto margins center children and
  // eat every scrap of free space. Margin slots use dimension_with_auto
  // where 0 means auto, so absent margins must be [length, 0] = type 1.
  XDimAutoOrLength(XEdge(s, @"margin", @"left"), &marginL, &marginLv);
  XDimAutoOrLength(XEdge(s, @"margin", @"right"), &marginR, &marginRv);
  XDimAutoOrLength(XEdge(s, @"margin", @"top"), &marginT, &marginTv);
  XDimAutoOrLength(XEdge(s, @"margin", @"bottom"), &marginB, &marginBv);
  XDim(XEdge(s, @"padding", @"left"), &padL, &padLv);
  XDim(XEdge(s, @"padding", @"right"), &padR, &padRv);
  XDim(XEdge(s, @"padding", @"top"), &padT, &padTv);
  XDim(XEdge(s, @"padding", @"bottom"), &padB, &padBv);
  XDim(XEdge(s, @"border", @"left"), &borderL, &borderLv);
  XDim(XEdge(s, @"border", @"right"), &borderR, &borderRv);
  XDim(XEdge(s, @"border", @"top"), &borderT, &borderTv);
  XDim(XEdge(s, @"border", @"bottom"), &borderB, &borderBv);
  XDimAuto(s[@"flexBasis"], &basisT, &basisV);
  XDimAuto(s[@"width"], &widthT, &widthV);
  XDimAuto(s[@"height"], &heightT, &heightV);
  XDimAuto(s[@"minWidth"], &minWT, &minWV);
  XDimAuto(s[@"minHeight"], &minHT, &minHV);
  XDimAuto(s[@"maxWidth"], &maxWT, &maxWV);
  XDimAuto(s[@"maxHeight"], &maxHT, &maxHV);
  XDim(s[@"gapRow"], &gapRT, &gapRV);
  XDim(s[@"gapColumn"], &gapCT, &gapCV);

  mason_style_set_with_values(
      engine, node, XE(s, @"display", displayMap), XE(s, @"position", positionMap),
      XE(s, @"direction", directionMap), XE(s, @"flexDirection", flexDirMap),
      XE(s, @"flexWrap", flexWrapMap), XE(s, @"overflow", overflowMap),
      XE(s, @"alignItems", alignItemsMap), XE(s, @"alignSelf", alignSelfMap),
      XE(s, @"alignContent", alignContentMap), XE(s, @"justifyItems", alignItemsMap),
      XE(s, @"justifySelf", alignSelfMap), XE(s, @"justifyContent", justifyContentMap),
      insetL, insetLv, insetR, insetRv, insetT, insetTv, insetB, insetBv, marginL,
      marginLv, marginR, marginRv, marginT, marginTv, marginB, marginBv, padL, padLv,
      padR, padRv, padT, padTv, padB, padBv, borderL, borderLv, borderR, borderRv,
      borderT, borderTv, borderB, borderBv, XNum(s, @"flexGrow", 0),
      XNum(s, @"flexShrink", 1), basisT, basisV, widthT, widthV, heightT, heightV,
      minWT, minWV, minHT, minHV, maxWT, maxWV, maxHT, maxHV, gapRT, gapRV, gapCT,
      gapCV, XNum(s, @"aspectRatio", NAN), XStr(s, @"gridAutoRows"),
      XStr(s, @"gridAutoColumns"), XE(s, @"gridAutoFlow", gridAutoFlowMap),
      XStr(s, @"gridColumn"), XStr(s, @"gridColumnStart"), XStr(s, @"gridColumnEnd"),
      XStr(s, @"gridRow"), XStr(s, @"gridRowStart"), XStr(s, @"gridRowEnd"),
      XStr(s, @"gridTemplateRows"), XStr(s, @"gridTemplateColumns"),
      XE(s, @"overflowX", overflowMap), XE(s, @"overflowY", overflowMap),
      XNum(s, @"scrollbarWidth", 0), XE(s, @"textAlign", textAlignMap),
      XE(s, @"boxSizing", boxSizingMap), XStr(s, @"gridArea"),
      XStr(s, @"gridTemplateAreas"));
}

@implementation XPLMason {
  CMason *_engine;
}

// The bridge cannot fabricate members for metadata-free classes fetched via
// objc_getClass — but performSelector on a real object dispatches live. At
// load we publish a host instance where JS can pick it up: the main thread's
// threadDictionary (a typegen'd, bridged API).
+ (void)load {
  XPLMason *host = [XPLMason new];
  NSThread.mainThread.threadDictionary[@"xplatMasonHost"] = host;
}

- (instancetype)init {
  self = [super init];
  if (self) {
    _engine = mason_init();
  }
  return self;
}

- (void)dealloc {
  if (_engine) {
    mason_release(_engine);
    _engine = NULL;
  }
}

static NSArray<NSNumber *> *XPLSmoothCornerPath(double width, double height, NSArray<NSNumber *> *values) {
  double corners[20];
  if (values.count != sizeof(corners) / sizeof(*corners)) {
    return nil;
  }
  for (NSUInteger i = 0; i < values.count; i++) {
    corners[i] = values[i].doubleValue;
  }

  size_t count = mason_smooth_corners_path(width, height, corners, values.count, NULL, 0);
  if (!count) {
    return nil;
  }
  double *commands = malloc(count * sizeof(*commands));
  if (!commands) {
    return nil;
  }
  NSArray<NSNumber *> *result = nil;
  if (mason_smooth_corners_path(width, height, corners, values.count, commands, count) == count) {
    NSMutableArray<NSNumber *> *boxed = [NSMutableArray arrayWithCapacity:count];
    for (size_t i = 0; i < count; i++) {
      [boxed addObject:@(commands[i])];
    }
    result = boxed;
  }
  free(commands);
  return result;
}

- (id)invoke:(NSString *)op args:(NSArray *)args {
  if ([op isEqualToString:@"smoothCornerPath"]) {
    return XPLSmoothCornerPath([args[0] doubleValue], [args[1] doubleValue], args[2]);
  }
  if ([op isEqualToString:@"scale"]) {
    mason_set_device_scale(_engine, [args[0] floatValue]);
    return nil;
  }
  if ([op isEqualToString:@"node"]) {
    return [NSValue valueWithPointer:mason_node_new_node(_engine, false)];
  }
  if ([op isEqualToString:@"mnode"]) {
    XPLMeasureContext *measure = [XPLMeasureContext new];
    measure.view = args[0];
    void *ctx = (__bridge_retained void *)measure;
    void *node =
        mason_node_new_node_with_context(_engine, ctx, XPLViewMeasure);
    NSValue *key = [NSValue valueWithPointer:node];
    XPLMeasureCtx()[key] = [NSValue valueWithPointer:ctx];
    return key;
  }
  if ([op isEqualToString:@"free"]) {
    NSValue *key = args[0];
    NSValue *ctx = XPLMeasureCtx()[key];
    if (ctx) {
      CFRelease([ctx pointerValue]);
      [XPLMeasureCtx() removeObjectForKey:key];
    }
    mason_node_destroy([key pointerValue]);
    return nil;
  }
  if ([op isEqualToString:@"children"]) {
    NSArray<NSValue *> *children = args[1];
    NSUInteger count = children.count;
    CMasonNode **list = count ? malloc(sizeof(CMasonNode *) * count) : NULL;
    for (NSUInteger i = 0; i < count; i++) {
      list[i] = [children[i] pointerValue];
    }
    mason_node_set_children(_engine, [args[0] pointerValue], list, count);
    free(list);
    return nil;
  }
  if ([op isEqualToString:@"dirty"]) {
    mason_node_mark_dirty(_engine, [args[0] pointerValue]);
    return nil;
  }
  if ([op isEqualToString:@"style"]) {
    NSValue *key = args[0];
    NSDictionary *style = args[1];
    XPLMeasureContext *measure = (__bridge XPLMeasureContext *)[XPLMeasureCtx()[key] pointerValue];
    if ([measure.view isKindOfClass:[NSImageView class]]) {
      XSetImageMeasureStyle(measure, style);
    }
    XSetStyle(_engine, [key pointerValue], style);
    return nil;
  }
  if ([op isEqualToString:@"compute"]) {
    mason_node_compute_wh(_engine, [args[0] pointerValue], [args[1] floatValue],
                          [args[2] floatValue]);
    return nil;
  }
  if ([op isEqualToString:@"layout"]) {
    XPLLayoutOut = nil;
    mason_node_layout(_engine, [args[0] pointerValue], XPLCollectLayout);
    NSArray<NSNumber *> *out = XPLLayoutOut;
    XPLLayoutOut = nil;
    return out ?: @[];
  }
  if ([op isEqualToString:@"natural"]) {
    XPLLayoutOut = nil;
    mason_node_compute_max_content_and_layout(_engine, [args[0] pointerValue],
                                              XPLCollectLayout);
    NSArray<NSNumber *> *out = XPLLayoutOut;
    XPLLayoutOut = nil;
    // The root record's width/height are indices 3 and 4.
    if (out.count >= 5) {
      return @[ out[3], out[4] ];
    }
    return @[ @0, @0 ];
  }
  return nil;
}

@end
