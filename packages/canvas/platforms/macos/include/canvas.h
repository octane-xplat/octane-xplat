#import <AppKit/AppKit.h>
#import <QuartzCore/CAMetalLayer.h>

NSView *XplatCanvasAddBitmapView(NSView *parent);
NSView *XplatCanvasAddOpenGLView(NSView *parent, BOOL alpha);
NSView *XplatCanvasAddMetalView(NSView *parent);
void XplatCanvasSetDrawableSize(NSView *view, double width, double height);
void XplatCanvasPresentBitmap(NSView *view, NSData *rgba, uint32_t width, uint32_t height);
double XplatCanvasNativeAddress(id object);
