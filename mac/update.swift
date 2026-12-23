// Keeps the app up to date from its GitHub releases.
// The repository is private, so this borrows the GitHub sign-in already on the Mac (the gh program). No token is stored
// in the app. A download is only used when its checksum, app id, version and signature all match. It is put in place
// when the app quits, by swapping the two copies in one step, so there is never a half-installed app.
import Cocoa
import CryptoKit
import Security

struct Problem: Error { let text: String; init(_ t: String) { text = t } }

final class Updater: NSObject, URLSessionTaskDelegate {
  static let owner = "OswaldSnook", repo = "OpenMCAT"
  static var api: String {
    #if TESTING
    if let t = ProcessInfo.processInfo.environment["OPENMCAT_TEST_API"] { return t }
    #endif
    return "https://api.github.com"
  }
  #if arch(arm64)
  static let arch = "arm64"
  #else
  static let arch = "x86_64"
  #endif
  let bundle = Bundle.main, here = Bundle.main.bundleURL
  var version: String { bundle.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0" }
  var auto: Bool { get { UserDefaults.standard.object(forKey: "autoUpdate") as? Bool ?? true } set { UserDefaults.standard.set(newValue, forKey: "autoUpdate"); if newValue { check() } else { tell() } } }
  // state: idle, checking, downloading, ready, current, failed, off
  private(set) var state = "idle", next = "", text = ""
  private var staged: URL?, busy = false, timer: Timer?
  var updated = false // True until the page has said so
  var onChange: () -> Void = {}

  // Why this copy cannot replace itself, if it cannot
  var blocked: String? {
    if bundle.infoDictionary?["OpenMCATUpdates"] as? Bool != true { return "This copy does not update itself." }
    if here.path.contains("/AppTranslocation/") || here.path.hasPrefix("/Volumes/") { return "Move OpenMCAT to your Applications folder to get updates." }
    if !FileManager.default.isWritableFile(atPath: here.deletingLastPathComponent().path) { return "OpenMCAT cannot replace itself in this folder. Move it to one you can change." }
    return nil
  }
  var info: [String: Any] { ["state": state, "version": version, "next": next, "text": text, "auto": auto, "updated": updated] }

  func start() {
    let d = UserDefaults.standard, last = d.string(forKey: "lastVersion"); updated = last != nil && last != version && newer(version, last!); d.set(version, forKey: "lastVersion")
    if let b = blocked { state = "off"; text = b; return tell() }
    DispatchQueue.main.asyncAfter(deadline: .now() + 5) { if self.auto { self.check() } }
    timer = Timer.scheduledTimer(withTimeInterval: 6 * 3600, repeats: true) { _ in if self.auto { self.check() } }
  }
  private func tell() { DispatchQueue.main.async { self.onChange() } }
  @MainActor private func go(_ s: String, _ t: String = "", _ n: String? = nil) { state = s; text = t; if let n { next = n }; onChange() }

  func check() {
    guard blocked == nil, !busy, staged == nil else { return tell() }
    busy = true
    Task { @MainActor in
      defer { busy = false }
      do {
        go("checking")
        let (release, token) = try await latest(), tag = release["tag_name"] as? String ?? "", v = tag.hasPrefix("v") ? String(tag.dropFirst()) : tag
        guard v.range(of: #"^\d+(\.\d+){1,3}$"#, options: .regularExpression) != nil else { throw Problem("The newest release has no usable version number.") }
        guard newer(v, version) else { return go("current", "", "") }
        let want = "OpenMCAT-\(v)-\(Self.arch).zip"
        guard let a = (release["assets"] as? [[String: Any]])?.first(where: { $0["name"] as? String == want }), let link = (a["url"] as? String).flatMap(URL.init), let digest = a["digest"] as? String, digest.hasPrefix("sha256:") else { throw Problem("Version \(v) has no download for this Mac yet.") }
        go("downloading", "", v)
        staged = try await fetch(link, token, String(digest.dropFirst(7)), v)
        go("ready", "", v)
      } catch { go("failed", (error as? Problem)?.text ?? "Could not reach GitHub. OpenMCAT will try again later.") }
    }
  }
  func newer(_ a: String, _ b: String) -> Bool { a.compare(b, options: .numeric) == .orderedDescending }

  // MARK: GitHub
  // Works without signing in if the repository is ever made public; otherwise tries the owner's account, then whichever is active
  private func latest() async throws -> ([String: Any], String?) {
    let url = URL(string: "\(Self.api)/repos/\(Self.owner)/\(Self.repo)/releases/latest")!
    var tried = Set<String>()
    for source in [nil, ["--user", Self.owner], []] as [[String]?] {
      var token: String?
      if let source { guard let t = await Self.gh(source), tried.insert(t).inserted else { continue }; token = t }
      let (data, res) = try await URLSession.shared.data(for: request(url, token, "application/vnd.github+json")), code = (res as? HTTPURLResponse)?.statusCode ?? 0
      if code == 200, let j = try JSONSerialization.jsonObject(with: data) as? [String: Any] { return (j, token) }
      if ![401, 403, 404].contains(code) { throw Problem("GitHub answered with an error (\(code)). OpenMCAT will try again later.") }
    }
    throw Problem(tried.isEmpty ? "Updates come from a private GitHub repository. Sign in with the GitHub command line tool (gh auth login) to get them." : "Your GitHub account cannot see OpenMCAT releases.")
  }
  private func request(_ u: URL, _ token: String?, _ accept: String) -> URLRequest {
    var r = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30)
    r.setValue(accept, forHTTPHeaderField: "Accept"); r.setValue("OpenMCAT", forHTTPHeaderField: "User-Agent"); r.setValue("2022-11-28", forHTTPHeaderField: "X-GitHub-Api-Version")
    if let token { r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
    return r
  }
  private static func gh(_ extra: [String]) async -> String? {
    guard let bin = ["/opt/homebrew/bin/gh", "/usr/local/bin/gh", NSHomeDirectory() + "/.local/bin/gh"].first(where: FileManager.default.isExecutableFile) else { return nil }
    let t = (try? await run(bin, ["auth", "token", "--hostname", "github.com"] + extra))?.trimmingCharacters(in: .whitespacesAndNewlines)
    return t?.isEmpty == false ? t : nil
  }
  // GitHub hands the download to its storage service; the sign-in must not travel along
  func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest q: URLRequest) async -> URLRequest? {
    var q = q; if q.url?.host != task.originalRequest?.url?.host { q.setValue(nil, forHTTPHeaderField: "Authorization") }; return q
  }

  // MARK: Download and check
  private func fetch(_ link: URL, _ token: String?, _ digest: String, _ v: String) async throws -> URL {
    let (file, res) = try await URLSession.shared.download(for: request(link, token, "application/octet-stream"), delegate: self)
    defer { try? FileManager.default.removeItem(at: file) }
    guard (res as? HTTPURLResponse)?.statusCode == 200 else { throw Problem("The update did not download. OpenMCAT will try again later.") }
    let same = try await Task.detached { () -> Bool in
      let h = try FileHandle(forReadingFrom: file); defer { try? h.close() }; var sum = SHA256()
      while let d = try h.read(upToCount: 1 << 20), !d.isEmpty { sum.update(data: d) }
      return sum.finalize().map { String(format: "%02x", $0) }.joined() == digest.lowercased()
    }.value
    guard same else { throw Problem("The update was damaged on the way, so it was not installed.") }
    // On the same disk as the app, so the swap is a single step
    let dir = try FileManager.default.url(for: .itemReplacementDirectory, in: .userDomainMask, appropriateFor: here, create: true)
    do {
      _ = try await Self.run("/usr/bin/ditto", ["-x", "-k", file.path, dir.path])
      let new = dir.appendingPathComponent("OpenMCAT.app"), plist = NSDictionary(contentsOf: new.appendingPathComponent("Contents/Info.plist"))
      guard plist?["CFBundleIdentifier"] as? String == bundle.bundleIdentifier, plist?["CFBundleShortVersionString"] as? String == v else { throw Problem("The update is not the app it says it is, so it was not installed.") }
      do { _ = try await Self.run("/usr/bin/codesign", ["--verify", "--deep", "--strict", new.path]) } catch { throw Problem("The update's signature is broken, so it was not installed.") }
      // Once the app is signed by a developer, only that developer can update it
      if let team = Self.team(here), Self.team(new) != team { throw Problem("The update was signed by someone else, so it was not installed.") }
      return new
    } catch { try? FileManager.default.removeItem(at: dir); throw error }
  }
  static func team(_ u: URL) -> String? {
    var c: SecStaticCode?, i: CFDictionary?
    guard SecStaticCodeCreateWithPath(u as CFURL, [], &c) == errSecSuccess, let c, SecCodeCopySigningInformation(c, SecCSFlags(rawValue: kSecCSSigningInformation), &i) == errSecSuccess else { return nil }
    return (i as? [String: Any])?[kSecCodeInfoTeamIdentifier as String] as? String
  }
  static func run(_ bin: String, _ args: [String]) async throws -> String {
    try await withCheckedThrowingContinuation { k in
      DispatchQueue.global().async {
        let p = Process(), o = Pipe(); p.executableURL = URL(fileURLWithPath: bin); p.arguments = args; p.standardOutput = o; p.standardError = FileHandle.nullDevice; p.standardInput = FileHandle.nullDevice
        do { try p.run() } catch { return k.resume(throwing: error) }
        let d = o.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit()
        p.terminationStatus == 0 ? k.resume(returning: String(decoding: d, as: UTF8.self)) : k.resume(throwing: Problem("\(bin) failed"))
      }
    }
  }

  // MARK: Install, after the server has saved and stopped
  func install() {
    guard let new = staged else { return }
    staged = nil
    if renamex_np(new.path, here.path, UInt32(RENAME_SWAP)) != 0 { NSLog("OpenMCAT update: could not swap (%d)", errno) }
    try? FileManager.default.removeItem(at: new.deletingLastPathComponent()) // The old copy, now in the temporary folder
  }
  func reopen() {
    let p = Process(); p.executableURL = URL(fileURLWithPath: "/bin/sh")
    p.arguments = ["-c", "while kill -0 \"$1\" 2>/dev/null; do sleep 0.1; done; exec /usr/bin/open \"$2\"", "sh", String(getpid()), here.path]; try? p.run()
  }
}
