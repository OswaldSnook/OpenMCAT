// OpenMCAT for Mac: a native window around the local study server.
// The server runs as a child process and stops when this app does.
import Cocoa
import WebKit
import AVFoundation

let bar = 28.0 // Center line of the top bar in the page, before zoom
let normal = 0.9 // The size the page opens at until the student picks another

final class Page: WKWebView {
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
  var window: NSWindow!, web: Page!, wait: NSProgressIndicator!, note: NSTextField!
  var server: Process?, hold: Pipe?, port = 4611, key = UUID().uuidString + UUID().uuidString, quitting = false, lastDown: NSEvent?
  let updater = Updater(); var again = false
  var base: URL { URL(string: "http://127.0.0.1:\(port)")! }

  func applicationDidFinishLaunching(_ n: Notification) {
    NSEvent.addLocalMonitorForEvents(matching: .leftMouseDown) { self.lastDown = $0; return $0 }
    if Move.offer(updater) { quitting = true; return NSApp.terminate(nil) }
    updater.onChange = { [unowned self] in tellPage() }
    buildMenu(); buildWindow(); startServer(); updater.start()
    NSApp.activate(ignoringOtherApps: true)
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { true }
  func applicationSupportsSecureRestorableState(_ a: NSApplication) -> Bool { true }
  // Before quitting or reloading, the page saves what was just typed and says whether a form is still half filled in
  var leaving = false
  var canAsk: Bool { server?.isRunning == true && web?.isHidden == false }
  func leave(_ ask: String, _ done: @escaping (Bool) -> Void) {
    guard canAsk else { return done(true) }
    var open = true
    let go = { (unsaved: Bool) in
      guard open else { return }; open = false
      guard unsaved else { return done(true) }
      let a = NSAlert(); a.messageText = "\(ask) without saving what you typed?"; a.addButton(withTitle: ask); a.addButton(withTitle: "Cancel"); done(a.runModal() == .alertFirstButtonReturn)
    }
    web.callAsyncJavaScript("return window.openmcatLeave ? await openmcatLeave() : false", in: nil, in: .page) { r in go((try? r.get()) as? Bool ?? false) }
    RunLoop.main.add(Timer(timeInterval: 2, repeats: false) { _ in go(false) }, forMode: .common) // A page that hangs must not keep the app open. A timer also fires when the main queue is the one waiting.
  }
  func applicationShouldTerminate(_ a: NSApplication) -> NSApplication.TerminateReply {
    if leaving { return .terminateCancel }; if quitting || !canAsk { return .terminateNow } // macOS ignores an answer that comes before it starts waiting
    leaving = true; leave("Quit") { ok in self.leaving = false; if !ok { self.again = false }; a.reply(toApplicationShouldTerminate: ok) }
    return .terminateLater
  }
  func windowShouldClose(_ w: NSWindow) -> Bool { NSApp.terminate(nil); return false } // Closing the window quits, so it asks the same way
  func applicationWillTerminate(_ n: Notification) {
    quitting = true
    try? hold?.fileHandleForWriting.close() // The server saves and exits when this closes
    let end = Date().addingTimeInterval(2)
    while server?.isRunning == true && Date() < end { usleep(30_000) }
    if server?.isRunning == true { server?.terminate() }
    updater.install(); if again { updater.reopen() }
  }
  func tellPage() {
    #if TESTING
    FileHandle.standardError.write("update: \(updater.info)\n".data(using: .utf8)!)
    #endif
    guard let d = try? JSONSerialization.data(withJSONObject: updater.info) else { return }
    js("window.openmcatUpdate && openmcatUpdate(\(String(decoding: d, as: UTF8.self)))")
  }
  @objc func checkUpdates(_ i: Any) { js("window.openmcat && openmcat('about')"); updater.check() }

  // MARK: Window
  func buildWindow() {
    let c = WKWebViewConfiguration()
    c.userContentController.add(self, name: "app")
    c.preferences.javaScriptCanOpenWindowsAutomatically = true
    c.preferences.isElementFullscreenEnabled = true
    c.mediaTypesRequiringUserActionForPlayback = []
    web = Page(frame: .zero, configuration: c)
    web.navigationDelegate = self; web.uiDelegate = self; web.allowsMagnification = false
    web.setValue(false, forKey: "drawsBackground")
    let size = UserDefaults.standard.double(forKey: "zoom"); show(size > 0 ? size : normal)
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 860), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    window.title = "OpenMCAT"; window.titleVisibility = .hidden; window.titlebarAppearsTransparent = true
    window.minSize = NSSize(width: 480, height: 560); window.delegate = self; window.tabbingMode = .disallowed
    // Open in the colors used last time, so the window does not flash
    let u = UserDefaults.standard, system = NSApp.effectiveAppearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
    u.string(forKey: "paper").map { paint(dark: u.bool(forKey: "dark"), paper: $0) } ?? paint(dark: system, paper: system ? "#120f0e" : "#fdfcfa")
    let root = NSView(); root.wantsLayer = true; window.contentView = root
    web.frame = root.bounds; web.autoresizingMask = [.width, .height]; web.isHidden = true; root.addSubview(web)
    wait = NSProgressIndicator(); wait.style = .spinning; wait.controlSize = .small; wait.translatesAutoresizingMaskIntoConstraints = false; root.addSubview(wait)
    NSLayoutConstraint.activate([wait.centerXAnchor.constraint(equalTo: root.centerXAnchor), wait.centerYAnchor.constraint(equalTo: root.centerYAnchor)])
    note = NSTextField(wrappingLabelWithString: "Still starting. If macOS is asking for permission, choose Allow. Keeping OpenMCAT in your Applications folder avoids the question.")
    note.textColor = .secondaryLabelColor; note.alignment = .center; note.isHidden = true; note.translatesAutoresizingMaskIntoConstraints = false; root.addSubview(note)
    NSLayoutConstraint.activate([note.centerXAnchor.constraint(equalTo: root.centerXAnchor), note.topAnchor.constraint(equalTo: wait.bottomAnchor, constant: 16), note.widthAnchor.constraint(equalToConstant: 380)])
    wait.startAnimation(nil)
    window.center(); window.setFrameAutosaveName("Main"); window.makeKeyAndOrderFront(nil); placeLights()
  }
  func paint(dark: Bool, paper: String) {
    guard paper.count == 7, let v = Int(paper.dropFirst(), radix: 16) else { return }
    window.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
    window.backgroundColor = NSColor(srgbRed: Double(v >> 16) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255, alpha: 1)
    UserDefaults.standard.set(dark, forKey: "dark"); UserDefaults.standard.set(paper, forKey: "paper")
    placeLights()
  }
  // Lines the close, minimize and zoom buttons up with the page's top bar
  func placeLights() {
    guard !window.styleMask.contains(.fullScreen) else { return }
    let b = [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton].compactMap { window.standardWindowButton($0) }
    guard b.count == 3, let box = b[0].superview?.superview else { return }
    let h = bar * 2 * web.pageZoom
    box.frame = NSRect(x: box.frame.minX, y: window.frame.height - h, width: box.frame.width, height: h)
    for (i, v) in b.enumerated() { v.setFrameOrigin(NSPoint(x: 18 + Double(i) * 20, y: (h - v.frame.height) / 2)) }
  }
  func windowDidResize(_ n: Notification) { placeLights() }
  func windowDidBecomeKey(_ n: Notification) { placeLights() }
  func windowDidEnterFullScreen(_ n: Notification) { js("document.documentElement.classList.add('fs')") }
  func windowDidExitFullScreen(_ n: Notification) { js("document.documentElement.classList.remove('fs')"); placeLights() }
  func js(_ s: String) { web.evaluateJavaScript(s) { _, _ in } }

  // MARK: Server
  func free(_ p: Int) -> Bool {
    let s = socket(AF_INET, SOCK_STREAM, 0); defer { close(s) }
    var yes: Int32 = 1; setsockopt(s, SOL_SOCKET, SO_REUSEADDR, &yes, socklen_t(MemoryLayout<Int32>.size))
    var a = sockaddr_in(); a.sin_family = sa_family_t(AF_INET); a.sin_port = in_port_t(UInt16(p).bigEndian); a.sin_addr.s_addr = inet_addr("127.0.0.1")
    return withUnsafePointer(to: &a) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { Darwin.bind(s, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) } } == 0
  }
  func startServer() {
    port = (4611...4640).first(where: free) ?? 4611
    let res = Bundle.main.resourceURL!, p = Process(), pipe = Pipe()
    p.executableURL = Bundle.main.bundleURL.appendingPathComponent("Contents/MacOS/openmcat-server")
    p.currentDirectoryURL = res; p.standardInput = pipe
    var env = ProcessInfo.processInfo.environment
    env["OPENMCAT_ROOT"] = res.path; env["OPENMCAT_APP"] = "1"; env["PORT"] = String(port); env["OPENMCAT_KEY"] = key; p.environment = env
    let logs = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask)[0].appendingPathComponent("Logs/OpenMCAT")
    try? FileManager.default.createDirectory(at: logs, withIntermediateDirectories: true)
    let log = logs.appendingPathComponent("server.log"); FileManager.default.createFile(atPath: log.path, contents: nil)
    if let h = try? FileHandle(forWritingTo: log) { p.standardOutput = h; p.standardError = h }
    p.terminationHandler = { _ in DispatchQueue.main.async { if !self.quitting { self.failed(log) } } }
    do { try p.run(); server = p; hold = pipe; poll(0) } catch { failed(log) }
  }
  func poll(_ n: Int) {
    guard server?.isRunning == true else { return }
    var r = URLRequest(url: base.appendingPathComponent("api/state")); r.timeoutInterval = 2; r.setValue(key, forHTTPHeaderField: "x-openmcat-key")
    URLSession.shared.dataTask(with: r) { _, res, _ in DispatchQueue.main.async {
      if (res as? HTTPURLResponse)?.statusCode == 200 { self.web.load(URLRequest(url: URL(string: "/?key=\(self.key)", relativeTo: self.base)!.absoluteURL)) }
      else { if n == 320 { self.note.isHidden = false }; DispatchQueue.main.asyncAfter(deadline: .now() + 0.025) { self.poll(n + 1) } }
    } }.resume()
  }
  func failed(_ log: URL) {
    let a = NSAlert(); a.messageText = "OpenMCAT stopped working"; a.informativeText = "Your study data is saved. If this keeps happening, look at the log."
    a.addButton(withTitle: "Restart"); a.addButton(withTitle: "Quit"); a.addButton(withTitle: "Show Log")
    switch a.runModal() { case .alertFirstButtonReturn: startServer(); case .alertSecondButtonReturn: NSApp.terminate(nil); default: NSWorkspace.shared.activateFileViewerSelecting([log]); failed(log) }
  }

  // MARK: Page
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
    guard m.frameInfo.isMainFrame, let d = m.body as? [String: Any], let type = d["type"] as? String else { return }
    switch type {
    case "drag": if let e = lastDown, NSEvent.pressedMouseButtons & 1 == 1 { window.performDrag(with: e) }
    case "zoom": UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") == "Minimize" ? window.miniaturize(nil) : window.zoom(nil)
    case "theme": paint(dark: d["dark"] as? Bool ?? true, paper: d["bg"] as? String ?? "")
    case "ready": reveal()
    case "done": if !NSApp.isActive { NSApp.requestUserAttention(.informationalRequest) }
    case "update":
      switch d["do"] as? String { case "check": updater.check(); case "auto": updater.auto = d["on"] as? Bool ?? true; case "restart": again = true; NSApp.terminate(nil); default: tellPage(); updater.updated = false }
    default: break
    }
  }
  func ours(_ u: URL?) -> Bool { u?.host == "127.0.0.1" && u?.port == port }
  func openOutside(_ u: URL?) { if let u, ["http", "https", "mailto"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) } }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { reveal() }
  func reveal() { guard web.isHidden else { return }; web.isHidden = false; wait.stopAnimation(nil); wait.isHidden = true; note.isHidden = true; window.makeFirstResponder(web) }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { web.reload() }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
    if a.shouldPerformDownload { return done(.download) }
    if ours(a.request.url) || ["about", "blob"].contains(a.request.url?.scheme ?? "") { return done(.allow) }
    openOutside(a.request.url); done(.cancel)
  }
  func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler done: @escaping (WKNavigationResponsePolicy) -> Void) {
    let file = (r.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition")?.hasPrefix("attachment") ?? false
    done(file || !r.canShowMIMEType ? .download : .allow)
  }
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? { openOutside(a.request.url); return nil }
  func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
  func webView(_ w: WKWebView, navigationResponse r: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
  func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename name: String, completionHandler done: @escaping (URL?) -> Void) {
    let p = NSSavePanel(); p.nameFieldStringValue = name; p.directoryURL = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
    p.beginSheetModal(for: window) { ok in
      guard ok == .OK, let u = p.url else { return done(nil) }
      try? FileManager.default.removeItem(at: u); done(u) // The panel already asked about replacing
    }
  }
  func download(_ d: WKDownload, didFailWithError e: Error, resumeData: Data?) { if (e as NSError).code != NSURLErrorCancelled { say("The file could not be saved.", e.localizedDescription) } }
  func say(_ t: String, _ i: String = "") { let a = NSAlert(); a.messageText = t; a.informativeText = i; a.beginSheetModal(for: window) }
  func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping () -> Void) { let a = NSAlert(); a.messageText = m; a.beginSheetModal(for: window) { _ in done() } }
  func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (Bool) -> Void) {
    let a = NSAlert(); a.messageText = m; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel"); a.beginSheetModal(for: window) { done($0 == .alertFirstButtonReturn) }
  }
  func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping ([URL]?) -> Void) {
    let o = NSOpenPanel(); o.allowsMultipleSelection = p.allowsMultipleSelection; o.canChooseDirectories = p.allowsDirectories; o.beginSheetModal(for: window) { done($0 == .OK ? o.urls : nil) }
  }
  // macOS asks the student for camera access the first time; the page itself is ours
  func webView(_ w: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler done: @escaping (WKPermissionDecision) -> Void) { done(type == .camera && o.host == "127.0.0.1" ? .grant : .deny) }

  // MARK: Menu
  @objc func act(_ i: NSMenuItem) { if let a = i.representedObject as? String { js("window.openmcat && openmcat('\(a)')") } }
  @objc func reload(_ i: Any) { leave("Reload") { if $0 { self.web.reload() } } }
  @objc func bigger(_ i: Any) { scale(web.pageZoom + 0.1) }
  @objc func smaller(_ i: Any) { scale(web.pageZoom - 0.1) }
  @objc func actual(_ i: Any) { show(normal); UserDefaults.standard.removeObject(forKey: "zoom") }
  func scale(_ z: Double) { show(z); UserDefaults.standard.set(Double(web.pageZoom), forKey: "zoom") }
  // The window buttons keep their size, so the page has to know how much room to leave for them
  func show(_ z: Double) {
    web.pageZoom = max(0.7, min(1.6, z))
    let s = "document.documentElement.style.setProperty('--z', \(web.pageZoom))", c = web.configuration.userContentController
    c.removeAllUserScripts(); c.addUserScript(WKUserScript(source: s, injectionTime: .atDocumentStart, forMainFrameOnly: true)); js(s)
    if window != nil { placeLights() }
  }
  @objc func dataFolder(_ i: Any) { NSWorkspace.shared.open(FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("OpenMCAT")) }
  func buildMenu() {
    let main = NSMenu()
    func menu(_ t: String, _ f: (NSMenu) -> Void) { let i = NSMenuItem(), m = NSMenu(title: t); f(m); i.submenu = m; main.addItem(i) }
    func sys(_ m: NSMenu, _ t: String, _ s: Selector, _ k: String = "", _ f: NSEvent.ModifierFlags = .command) { let i = m.addItem(withTitle: t, action: s, keyEquivalent: k); i.keyEquivalentModifierMask = f }
    func own(_ m: NSMenu, _ t: String, _ a: String, _ k: String) { let i = m.addItem(withTitle: t, action: #selector(act(_:)), keyEquivalent: k); i.target = self; i.representedObject = a }
    menu("OpenMCAT") { m in
      sys(m, "About OpenMCAT", #selector(NSApplication.orderFrontStandardAboutPanel(_:))); m.addItem(withTitle: "Check for Updates…", action: #selector(checkUpdates(_:)), keyEquivalent: "").target = self; m.addItem(.separator()); own(m, "Settings…", "settings", ","); m.addItem(.separator())
      sys(m, "Hide OpenMCAT", #selector(NSApplication.hide(_:)), "h"); sys(m, "Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]); sys(m, "Show All", #selector(NSApplication.unhideAllApplications(_:))); m.addItem(.separator())
      sys(m, "Quit OpenMCAT", #selector(NSApplication.terminate(_:)), "q")
    }
    menu("File") { m in own(m, "New Session", "new", "n"); own(m, "Search…", "palette", "k"); m.addItem(.separator()); let d = m.addItem(withTitle: "Show Study Data in Finder", action: #selector(dataFolder(_:)), keyEquivalent: ""); d.target = self; m.addItem(.separator()); sys(m, "Close", #selector(NSWindow.performClose(_:)), "w") }
    menu("Edit") { m in
      sys(m, "Undo", Selector(("undo:")), "z"); sys(m, "Redo", Selector(("redo:")), "z", [.command, .shift]); m.addItem(.separator())
      sys(m, "Cut", #selector(NSText.cut(_:)), "x"); sys(m, "Copy", #selector(NSText.copy(_:)), "c"); sys(m, "Paste", #selector(NSText.paste(_:)), "v"); sys(m, "Paste and Match Style", #selector(NSTextView.pasteAsPlainText(_:)), "v", [.command, .option, .shift]); sys(m, "Select All", #selector(NSText.selectAll(_:)), "a")
    }
    menu("View") { m in
      own(m, "Sidebar", "sidebar", "b"); own(m, "Study Panel", "work", "\\"); m.addItem(.separator())
      for (t, s, k) in [("Default Size", #selector(actual(_:)), "0"), ("Zoom In", #selector(bigger(_:)), "="), ("Zoom Out", #selector(smaller(_:)), "-"), ("Reload", #selector(reload(_:)), "r")] { m.addItem(withTitle: t, action: s, keyEquivalent: k).target = self }
      m.addItem(.separator()); sys(m, "Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])
    }
    menu("Study") { m in for (i, t) in ["Plan", "Cards", "Practice", "Mistakes", "Progress", "Notes", "Library", "Visuals"].enumerated() { own(m, t, "tool\(i)", "\(i + 1)") } }
    menu("Window") { m in sys(m, "Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"); sys(m, "Zoom", #selector(NSWindow.performZoom(_:))); NSApp.windowsMenu = m }
    menu("Help") { m in own(m, "Introduction", "intro", ""); own(m, "Sample Session", "sample", ""); own(m, "Keyboard Shortcuts", "keys", "/"); NSApp.helpMenu = m }
    NSApp.mainMenu = main
  }
}

let app = NSApplication.shared, delegate = App()
app.setActivationPolicy(.regular); app.delegate = delegate; app.run()
