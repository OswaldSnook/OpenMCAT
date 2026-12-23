// Offers to move the app to Applications when it was opened from the disk image, Downloads or the Desktop.
// Left there it cannot update itself, and macOS may ask for permission again and again.
import Cocoa

enum Move {
  static let here = Bundle.main.bundleURL
  static var testing: String? {
    #if TESTING
    return ProcessInfo.processInfo.environment["OPENMCAT_TEST_APPS"]
    #else
    return nil
    #endif
  }
  static var stray: Bool {
    let p = here.path, home = NSHomeDirectory()
    return testing != nil || p.contains("/AppTranslocation/") || p.hasPrefix("/Volumes/") || p.hasPrefix(home + "/Downloads/") || p.hasPrefix(home + "/Desktop/")
  }
  static func version(_ u: URL) -> String? {
    let i = NSDictionary(contentsOf: u.appendingPathComponent("Contents/Info.plist"))
    return i?["CFBundleIdentifier"] as? String == Bundle.main.bundleIdentifier ? i?["CFBundleShortVersionString"] as? String : nil
  }
  // True when another copy is about to open and this one should quit
  static func offer(_ updater: Updater) -> Bool {
    let d = UserDefaults.standard
    guard Bundle.main.infoDictionary?["OpenMCATUpdates"] as? Bool == true, stray, testing != nil || !d.bool(forKey: "stayPut") else { return false }
    if testing == nil {
      let a = NSAlert(); a.messageText = "Move OpenMCAT to your Applications folder?"
      a.informativeText = "It will be easy to find there, and it can keep itself up to date."
      a.addButton(withTitle: "Move and Open"); a.addButton(withTitle: "Not Now"); a.showsSuppressionButton = true
      NSApp.activate(ignoringOtherApps: true); let yes = a.runModal() == .alertFirstButtonReturn
      if !yes { if a.suppressionButton?.state == .on { d.set(true, forKey: "stayPut") }; return false }
    }
    do { let to = try move(updater); if testing == nil { updater.reopen(to) } else { print("moved to \(to.path)") }; return true } catch {
      if testing != nil { print("failed: \((error as? Problem)?.text ?? "\(error)")"); return true }
      let a = NSAlert(); a.messageText = "OpenMCAT could not move itself."; a.informativeText = "\((error as? Problem)?.text ?? error.localizedDescription) You can drag it to Applications in Finder. It works from here in the meantime."; a.runModal(); return false
    }
  }
  static func move(_ updater: Updater) throws -> URL {
    let f = FileManager.default, folders = testing.map { [URL(fileURLWithPath: $0)] } ?? [URL(fileURLWithPath: "/Applications"), URL(fileURLWithPath: NSHomeDirectory() + "/Applications")]
    let folder = folders.first { f.isWritableFile(atPath: $0.path) } ?? folders.last!, to = folder.appendingPathComponent("OpenMCAT.app"), exists = f.fileExists(atPath: to.path)
    if exists {
      guard let v = version(to) else { throw Problem("There is another app named OpenMCAT in Applications.") }
      if !updater.newer(updater.version, v) { return to } // The copy there is as new as this one
      if NSWorkspace.shared.runningApplications.contains(where: { $0.bundleURL?.standardizedFileURL == to.standardizedFileURL }) { throw Problem("OpenMCAT is already open. Quit it first.") }
    }
    try f.createDirectory(at: folder, withIntermediateDirectories: true)
    let dir = try f.url(for: .itemReplacementDirectory, in: .userDomainMask, appropriateFor: folder, create: true); defer { try? f.removeItem(at: dir) }
    let new = dir.appendingPathComponent("OpenMCAT.app")
    // The student has already allowed this app, so the copy does not carry the "downloaded" mark that would ask again
    try run("/usr/bin/ditto", [here.path, new.path]); try? run("/usr/bin/xattr", ["-dr", "com.apple.quarantine", new.path]); try run("/usr/bin/codesign", ["--verify", "--deep", "--strict", new.path])
    if renamex_np(new.path, to.path, UInt32(exists ? RENAME_SWAP : RENAME_EXCL)) != 0 { throw Problem("macOS did not allow it (\(errno)).") }
    return to
  }
  private static func run(_ bin: String, _ args: [String]) throws {
    let p = Process(); p.executableURL = URL(fileURLWithPath: bin); p.arguments = args; p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice
    try p.run(); p.waitUntilExit(); if p.terminationStatus != 0 { throw Problem("The copy did not work.") }
  }
}
