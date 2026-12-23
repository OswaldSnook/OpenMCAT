# OpenMCAT

By Oswald Snook.

An AI study app for the MCAT that runs on your Mac. You sign in with your ChatGPT or Claude plan; there are no API keys.

## Install

Download `OpenMCAT-<version>-arm64.dmg` from [Releases](https://github.com/OswaldSnook/OpenMCAT/releases/latest), open it, and drag OpenMCAT to Applications. The repository is private, so you need a GitHub account that can see it.

The app is not signed with an Apple Developer ID, so macOS blocks a copy downloaded in a browser the first time. Open System Settings > Privacy & Security, scroll down, and choose Open Anyway.

## Updates

The app looks for a new release when it opens and every six hours, downloads it in the background, and installs it when you quit or choose **Restart to update**. Settings > About shows the version and has an off switch. Your study data is not touched.

Because the repository is private, the app uses the GitHub command line tool's sign-in to reach it: `brew install gh`, then `gh auth login`. No token is stored in the app. If the repository becomes public, updates work without signing in.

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

This makes `dist/OpenMCAT.app` and `dist/OpenMCAT.dmg`. Drag the app to Applications and open it. You need an Apple silicon or Intel Mac with macOS 14 or later; the build matches the Mac it runs on.

Setup needs [Bun](https://bun.sh) and, for animations, [uv](https://docs.astral.sh/uv) plus `brew install cairo pkgconf`. The app also needs [Codex](https://developers.openai.com/codex) for ChatGPT or [Claude Code](https://code.claude.com) for Claude. A short introduction runs on first launch; replay it from the Help menu.

To use a browser instead, run `bun start` and open http://localhost:4600.

To show it off with six weeks of made-up study history, run `bun run demo`. It makes and opens `dist/OpenMCAT Demo.app`, which keeps its own data in `~/Library/Application Support/OpenMCAT Demo`. Run it again to reset the demo. `bun run fresh` opens an empty copy the same way, starting at the introduction, to see what a new student sees.

## What it does

- **Sessions** with a tutor that searches the library, makes quizzes and flashcards, reads your mistakes, changes your plan, and draws. Modes: Tutor, Socratic, Drill, Plan. Type `/` for commands and `@` to cite a source. Messages you send during an answer wait their turn. Select any text to ask about it or make a card.
- **Visuals in the chat**: flow and cycle diagrams with hidden-label recall, data figures, step-by-step solutions, comparison tables, 3D protein structures, 26 interactive models, and Manim animations (the 3Blue1Brown library).
- **Plan** built from your exam date, study days and hours. It covers every topic, spreads out full practice exams, and leads with weak topics.
- **Practice** from about 2,200 questions, including data and CARS passages. Learn as you go, or take a timed block with the test's highlight, strikeout, flag, periodic table and review screen. Missed and unsure questions come back after 1, 3 and 7 days.
- **Flashcards** scheduled with FSRS. Import and export Anki `.apkg` files, or keep Anki in step: with the AnkiConnect add-on and Anki open, reviews and cards sync both ways and each review counts once. Paste UWorld question IDs to switch on the matching cards in decks such as AnKing.
- **Mistake log** synced both ways with an Excel file. Imports Excel and CSV. Link a Google Sheet (shared as "Anyone with the link") and new rows arrive when you open the log; if the column names are unfamiliar, OpenMCAT asks which is which.
- **Progress** by topic, skill and pace, and your real practice exam scores against AAMC percentiles.
- **Notes** from photos of handwriting: upload, webcam, or phone (QR code, same Wi-Fi).
- **Nine color themes**, light and dark.

Press `⌘K` to search everything and `⌘/` for shortcuts.

## Your data

Everything you make is in `~/Library/Application Support/OpenMCAT`. Back up that folder. In the app, choose File > Show Study Data in Finder. `data/` in this project only holds the starter library.

The server only listens on this computer; the phone upload page opens on your Wi-Fi only while its window is open. What you type, photos you send, and study material the tutor looks up go to OpenAI or Anthropic under your own account.

The tutor cannot use a shell, browse the web, or reach other tools set up in Codex or Claude Code. AI-written animation code runs in a macOS sandbox with no network and no access to your files; on other systems it is turned off.

## Limits

- **Claude sign-in is for your own use.** Anthropic does not let third-party products offer Claude.ai login without approval. OpenMCAT runs your own copy of Claude Code and never handles the credentials. Do not distribute it with Claude sign-in enabled. See [Anthropic's terms](https://code.claude.com/docs/en/legal-and-compliance).
- **OpenStax text is not sent to the AI by default**, because of [OpenStax's AI rules](https://help.openstax.org/s/article/Using-OpenStax-Content-with-AI-Tools). A setting changes this.
- **The app is signed for this Mac only.** On another Mac, macOS blocks it until the owner allows it in System Settings. Sharing it properly needs an Apple Developer ID: `SIGN_ID="Developer ID Application: ..." bun run build:mac`, then notarization.
- **No predicted score.** The question bank is not the real exam, so OpenMCAT only charts scores you enter from full-length exams. Study passage data is invented for practice.
- AAMC, UWorld and shared Anki decks are not included. Import your own.
- UWorld has no public way to connect, so you paste question IDs. The app never reads UWorld itself.
- The AI can be wrong. Check anything surprising against the library.

## Sources

- OpenStax textbooks, Rice University, CC BY-NC-SA 4.0. Access for free at openstax.org. Text converted to Markdown; not for commercial use.
- Wikipedia contributors, CC BY-SA 4.0.
- CARS passages from public domain books.
- Protein structures from the [RCSB Protein Data Bank](https://www.rcsb.org), CC0, drawn with [3Dmol.js](https://3dmol.org), BSD.
- Topic codes follow the AAMC's *What's on the MCAT Exam*. MCAT is a trademark of the AAMC, which is not affiliated with this project.

- The interface follows measurements and colors from [OpenChamber](https://github.com/openchamber/openchamber), MIT, Copyright (c) 2025 Bohdan Triapitsyn.

## Development

`bun run dev` (then open http://localhost:5173), `bun run typecheck`, `bun run test`. The Mac window is `mac/main.swift`; the server log is `~/Library/Logs/OpenMCAT/server.log`. `OUT=/some/folder bun run build:mac` builds without touching the copy in `dist/`. Design notes: [docs/PLAN.md](docs/PLAN.md), research: [docs/RESEARCH.md](docs/RESEARCH.md).
