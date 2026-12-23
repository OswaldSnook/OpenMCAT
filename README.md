# OpenMCAT
Shoutout to my girlfriend's sister for graduating. This is a study tool for the MCAT developed around her specific requests.

## Install

1. **[Download OpenMCAT](https://github.com/OswaldSnook/OpenMCAT/releases/latest/download/OpenMCAT.dmg)**. It works on every Mac with macOS 14 or later.
2. Open the download and drag OpenMCAT onto Applications.
3. Open OpenMCAT. macOS blocks it the first time, because the app is not signed with an Apple Developer ID. Choose **Done**, open **System Settings > Privacy & Security**, scroll down, and choose **Open Anyway**. You do this once.
4. The introduction sets up the rest: your ChatGPT or Claude plan, your exam date and, if you like, Anki.

Or paste this into Terminal. It does steps 1 to 3, checks the download, and needs no password:

```bash
curl -fsSL https://raw.githubusercontent.com/OswaldSnook/OpenMCAT/main/scripts/install.sh | bash
```

## Updates

The app looks for a new release when it opens and every six hours, downloads it in the background, and installs it when you quit or choose **Restart to update**. Settings > About shows the version and has an off switch. Your study data is not touched.

To publish a version: raise `version` in `package.json`, add a section for it to `CHANGELOG.md`, commit, and run:

```bash
bun run release
```

## Build it yourself

```bash
bun run setup
```

```bash
bun run build:mac
```

This makes `dist/OpenMCAT.app` and `dist/OpenMCAT.dmg`. Drag the app to Applications and open it. You need a Mac with macOS 14 or later. The build matches the Mac it runs on; `UNIVERSAL=1` makes one for every Mac.

Setup needs [Bun](https://bun.sh) and, for animations, [uv](https://docs.astral.sh/uv) plus `brew install pkgconf`. The app also needs [Codex](https://developers.openai.com/codex) for ChatGPT or [Claude Code](https://code.claude.com) for Claude. A short introduction runs on first launch and can install either one, Anki and custom animations; replay it from the Help menu.

To use a browser instead, run `bun start` and open http://localhost:4600.

To show it off with six weeks of made-up study history, run `bun run demo`. It makes and opens `dist/OpenMCAT Demo.app`, which keeps its own data in `~/Library/Application Support/OpenMCAT Demo`. Run it again to reset the demo. `bun run fresh` opens an empty copy the same way, starting at the introduction, to see what a new student sees.

## Your data

Everything you make is in `~/Library/Application Support/OpenMCAT`. Back up that folder. In the app, choose File > Show Study Data in Finder. `data/` in this project only holds the starter library.

The server only listens on this computer; the phone upload page opens on your Wi-Fi only while its window is open. What you type, photos you send, and study material the tutor looks up go to OpenAI or Anthropic under your own account.

The tutor cannot use a shell, browse the web, or reach other tools set up in Codex or Claude Code. AI-written animation code runs in a macOS sandbox with no network and no access to your files; on other systems it is turned off.

## Sources

- OpenStax textbooks, Rice University, CC BY-NC-SA 4.0. Access for free at openstax.org. Text converted to Markdown; not for commercial use.
- Wikipedia contributors, CC BY-SA 4.0.
- CARS passages from public domain books.
- Custom animations use [Manim](https://www.manim.community), MIT. The app includes [pycairo](https://pycairo.readthedocs.io) and [Cairo](https://cairographics.org), LGPL 2.1 or MPL 1.1, built by `scripts/build-pycairo.sh`.
- Protein structures from the [RCSB Protein Data Bank](https://www.rcsb.org), CC0, drawn with [3Dmol.js](https://3dmol.org), BSD.
- Topic codes follow the AAMC's *What's on the MCAT Exam*. MCAT is a trademark of the AAMC, which is not affiliated with this project.

- The interface follows measurements and colors from [OpenChamber](https://github.com/openchamber/openchamber), MIT, Copyright (c) 2025 Bohdan Triapitsyn.
