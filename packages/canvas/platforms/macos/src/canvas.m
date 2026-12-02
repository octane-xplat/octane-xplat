#import "../include/canvas.h"
#import <Metal/Metal.h>
#import <QuartzCore/CATransaction.h>

static void attach(NSView *parent, NSView *view) {
  view.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
  [parent addSubview:view];
}

NSView *XplatCanvasAddBitmapView(NSView *parent) {
  NSView *view = [[NSView alloc] initWithFrame:parent.bounds];
  view.wantsLayer = YES;
  attach(parent, view);
  return view;
}

NSView *XplatCanvasAddOpenGLView(NSView *parent, BOOL alpha) {
  // The legacy Canvas engine's WebGL backend takes an NSOpenGLView.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  const NSOpenGLPixelFormatAttribute attributes[] = {
    NSOpenGLPFAOpenGLProfile, NSOpenGLProfileVersion3_2Core,
    NSOpenGLPFAAccelerated, NSOpenGLPFADoubleBuffer,
    NSOpenGLPFAColorSize, 24, NSOpenGLPFAAlphaSize, 8,
    NSOpenGLPFADepthSize, 24, NSOpenGLPFAStencilSize, 8, 0,
  };
  NSOpenGLPixelFormat *format = [[NSOpenGLPixelFormat alloc] initWithAttributes:attributes];
  NSOpenGLView *view = format ? [[NSOpenGLView alloc] initWithFrame:parent.bounds pixelFormat:format] : nil;
  if (alpha && view) {
    GLint opaque = 0;
    [view.openGLContext setValues:&opaque forParameter:NSOpenGLContextParameterSurfaceOpacity];
  }
#pragma clang diagnostic pop
  if (view) attach(parent, view);
  return view;
}

NSView *XplatCanvasAddMetalView(NSView *parent) {
  id<MTLDevice> device = MTLCreateSystemDefaultDevice();
  if (!device) return nil;
  NSView *view = [[NSView alloc] initWithFrame:parent.bounds];
  CAMetalLayer *layer = [CAMetalLayer layer];
  layer.device = device;
  layer.framebufferOnly = NO;
  view.wantsLayer = YES;
  view.layer = layer;
  attach(parent, view);
  return view;
}

void XplatCanvasSetDrawableSize(NSView *view, double width, double height) {
  CAMetalLayer *layer = (CAMetalLayer *)view.layer;
  layer.drawableSize = CGSizeMake(width, height);
}

void XplatCanvasPresentBitmap(NSView *view, NSData *rgba, uint32_t width, uint32_t height) {
  if (!width || !height || rgba.length / 4 % width || rgba.length / 4 / width != height || rgba.length % 4) return;
  CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)rgba);
  CGColorSpaceRef color = CGColorSpaceCreateDeviceRGB();
  CGImageRef image = CGImageCreate(width, height, 8, 32, (size_t)width * 4, color,
    (CGBitmapInfo)kCGImageAlphaLast, provider, NULL, false, kCGRenderingIntentDefault);
  if (image) {
    [CATransaction begin];
    [CATransaction setDisableActions:YES];
    view.layer.contents = (__bridge id)image;
    [CATransaction commit];
    CGImageRelease(image);
  }
  CGColorSpaceRelease(color);
  CGDataProviderRelease(provider);
}

double XplatCanvasNativeAddress(id object) {
  return (double)(uintptr_t)(__bridge void *)object;
}
