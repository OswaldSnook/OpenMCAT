// Draws icon.svg on the standard macOS icon grid at every size
import Cocoa
let a = CommandLine.arguments, img = NSImage(contentsOfFile: a[1])!
for s in [16, 32, 128, 256, 512] { for k in [1, 2] {
  let px = s * k, r = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: r)
  let m = Double(px) * 100 / 1024, w = Double(px) - 2 * m, box = NSRect(x: m, y: m, width: w, height: w)
  NSBezierPath(roundedRect: box, xRadius: w * 0.225, yRadius: w * 0.225).addClip(); img.draw(in: box)
  NSGraphicsContext.restoreGraphicsState()
  try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(a[2])/icon_\(s)x\(s)\(k == 2 ? "@2x" : "").png"))
} }
