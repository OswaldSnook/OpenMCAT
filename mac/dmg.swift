// Draws the picture behind the icons in the disk image: dmg.swift <out folder>
import Cocoa
let W = 640.0, H = 440.0, ink = NSColor.white
func say(_ s: String, _ y: Double, _ size: Double, _ w: NSFont.Weight = .regular) {
  let p = NSMutableParagraphStyle(); p.alignment = .center
  (s as NSString).draw(in: NSRect(x: 50, y: H - y - 60, width: W - 100, height: 60), withAttributes: [.font: NSFont.systemFont(ofSize: size, weight: w), .foregroundColor: ink, .paragraphStyle: p])
}
for k in [1.0, 2.0] {
  let r = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(W * k), pixelsHigh: Int(H * k), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  r.size = NSSize(width: W, height: H); NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: r)
  // Finder writes the icon names in black or white, depending on the Mac's mode. Both can be read on this color.
  NSColor(srgbRed: 0.52, green: 0.43, blue: 0.37, alpha: 1).setFill(); NSRect(x: 0, y: 0, width: W, height: H).fill()
  say("Drag OpenMCAT onto Applications", 34, 21, .semibold)
  let a = NSBezierPath(), y = H - 190; a.lineWidth = 5; a.lineCapStyle = .round; a.lineJoinStyle = .round
  a.move(to: NSPoint(x: 275, y: y)); a.line(to: NSPoint(x: 365, y: y)); a.move(to: NSPoint(x: 345, y: y + 18)); a.line(to: NSPoint(x: 365, y: y)); a.line(to: NSPoint(x: 345, y: y - 18)); ink.setStroke(); a.stroke()
  say("If macOS blocks it the first time", 312, 14, .semibold)
  say("Choose Done, open System Settings, then Privacy & Security.\nScroll down and choose Open Anyway. You do this once.", 336, 13)
  NSGraphicsContext.restoreGraphicsState()
  try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(CommandLine.arguments[1])/back\(k == 2 ? "@2x" : "").png"))
}
