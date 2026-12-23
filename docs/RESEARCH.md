# Research notes

Checked 22 December 2026.

## OpenChamber and OpenCode

OpenChamber (MIT, about 14k stars) is a desktop, web and mobile workspace on top of OpenCode (MIT, about 235k stars). OpenCode is a local server that owns sessions, tools and providers; the apps are clients of it.

| What they do | What OpenMCAT takes from it |
| --- | --- |
| A local server owns the state and the UI is a thin client | One Bun server on localhost, SQLite on disk, React client |
| Three zones: session list, one reading column, a status panel with an icon rail | Same skeleton. The status panel shows what is due, weak topics and sources instead of git |
| The composer holds everything: `+` attach, `/` commands, `@` mentions, model, effort, agent | Same composer. Agents become study modes: Tutor, Socratic, Drill, Plan |
| Tool calls are quiet rows that expand | Same rows. Study tools render as live cards: quiz, flashcards, animation |
| Semantic colour tokens, hairline edges, three elevation levels, warm ink dark theme | Semantic tokens and the same edge and elevation idea, with our own palette |
| Uses the installed Claude Code CLI for Claude login | Same approach for both Claude and ChatGPT |

Sources: `openchamber/openchamber` (`design-system.css`, `components/chat`, `chat-input.mdx`, `integrations.mdx`) and `anomalyco/opencode`.

## Login without API keys

**ChatGPT.** `codex app-server` is OpenAI's documented way to embed Codex. It speaks JSON-RPC over stdio and runs the browser login itself (`account/login/start`, type `chatgpt`). Usage counts against the ChatGPT plan. <https://developers.openai.com/codex/app-server>

**Claude.** Anthropic does not let third-party products offer Claude.ai login or handle those credentials. It does allow a person to sign in to the *unmodified* Claude Code program with their own subscription. So OpenMCAT never touches a Claude token: it starts your installed `claude` program, which does its own login. This suits personal use on your own computer. Offering OpenMCAT to other people as a product with Claude login would need Anthropic's approval. <https://code.claude.com/docs/en/legal-and-compliance>

**Isolation.** Codex loads every tool server in your personal Codex config. OpenMCAT turns all of them off for study chats, along with the shell, and allows only its own study tools.

## Visualizations

Manim Community 0.22.1 (the maintained fork of 3Blue1Brown's library) installs without LaTeX and typesets maths with Typst. A short scene takes 5 to 30 seconds to render, too slow for exploring. So there are two kinds:

1. **Interactive models** drawn in the browser, with sliders, for things you learn by changing a value.
2. **Manim animations** for things you learn by watching a sequence. The AI can write new ones; they run in a macOS sandbox with no network and one writable folder.

## MCAT material

| Source | Licence | Use |
| --- | --- | --- |
| AAMC "What's on the MCAT Exam?" | AAMC copyright | Only category codes, short titles, weights and timings (facts). Links to the original |
| OpenStax, 8 textbooks | CC BY-NC-SA 4.0 | Reader, search, glossary cards, practice questions |
| Wikipedia | CC BY-SA 4.0 | Reader, search and AI context |
| Project Gutenberg | Public domain | CARS passages |
| OpenMCAT originals | This project | High-yield cards, questions, equations |

OpenStax's books say their text may not be put into generative AI products without permission, though its help page allows AI-assisted personal study. So by default the AI sees only OpenStax section *titles*, and can point you to them; the full text stays between you and the reader. A setting changes this. <https://help.openstax.org/s/article/Using-OpenStax-Content-with-AI-Tools>

AAMC practice exams, UWorld, and shared Anki decks such as AnKing or MileDown are not bundled: they are not ours to redistribute. You can import decks you have.

## Anki

An `.apkg` is a zip around an SQLite file. Current Anki writes `collection.anki21b` (zstd) and older versions write `collection.anki21` or `collection.anki2`. OpenMCAT reads all three and writes the older layout, which every Anki version imports. AnkiConnect (localhost:8765) is used for direct sync when Anki is open. Scheduling uses FSRS, the algorithm in current Anki.

---

# Round two: harness, study science, Mac app (22 December 2026)

## What makes OpenCode and OpenChamber feel like a harness

Read from their public source (both MIT) and their own screenshots.

| Pattern | Before | Now |
| --- | --- | --- |
| The conversation stays in the centre. Files, terminal and changes open **beside** it, in a resizable panel with tabs and an icon rail | Each tool was a separate web page that replaced the chat | Every study tool opens beside the chat |
| Session rows have two lines: title and time, then context | One truncated line | Title and time, then topic and mode. Running, pinned and earlier groups |
| A status card beside the transcript | Small static panel | Session results, due work, sources, plan limits |
| Reply footer: model, effort, mode, duration, time | None | Same |
| Finished tool steps fold away | Always listed | Folded into one line; visuals and quizzes stay in view |
| Select text in a reply to act on it | None | Ask, make a card, save to notes |
| Command palette, shortcuts, message queue, prompt markers | One shortcut | All four |
| Near-black frame, slightly lighter rounded panes, hairline edges, neutral controls | Web-page look | Same approach, with themes |
| Replies can contain live interface blocks | Quizzes, cards, sliders | Adds diagrams, cycles, figures, worked steps, comparisons, 3D structures |

## How to study for this exam

- **Practice testing and spacing** are the only two techniques rated high utility in the main review of learning techniques. Self-explanation and asking "why" are moderate. Rereading and highlighting are low. <https://www.psychologicalscience.org/publications/journals/pspi/learning-techniques.html>
- AAMC's learning specialist advises a cold baseline exam, sorting topics by low, medium or high confidence, retrieval practice **5 to 6 days a week**, and practice exams at regular intervals. <https://students-residents.aamc.org/premed-navigator/preparing-mcat-exam-advice-medical-education-learning-specialist>
- Advice from past students, compiled by the University of Colorado: plan **250 to 400 hours**; most competitive scorers took **6 to 8 practice exams**; do questions in blocks of 10 to 40 at about **96 seconds each**; keep a list of answers you were **not confident** in and review those with the ones you missed; keep an error journal; make cards from misses; set flexible days but firm weeks. <https://www.colorado.edu/ceprehealth/media/44>
- One small study (about 17 students) found practice exam scores predicted MCAT scores. Direct evidence for any particular MCAT schedule is thin. <https://pmc.ncbi.nlm.nih.gov/articles/PMC7780194>

## Exam facts used in the app

- 59 questions in 95 minutes for each science section; 53 in 90 for CARS. Science sections have 10 passage sets and 15 standalone questions; CARS has 9 passages. Breaks are 10, 30 and 10 minutes. (AAMC section pages; passage counts and breaks from UWorld.)
- Science reasoning skills: concepts 35%, problem solving 45%, research design 10%, data and statistics 10%. CARS: comprehension 30%, reasoning within the text 30%, beyond the text 40%. <https://students-residents.aamc.org/whats-mcat-exam/scientific-inquiry-reasoning-skills-overview>
- Percentile ranks for May 2026 to April 2027: mean 500.6, SD 11.2. <https://www.aamc.org/media/89826/download>
- On-screen tools: highlight, strikethrough, flag, navigator, periodic table, review screen. No calculator. Shortcuts use Option on a Mac. <https://gradschool.uworld.com/blog/mcat-exam/keyboard-shortcuts/>

The app does **not** predict a scaled score from its own questions. AAMC's scaling is not public, so any such number would be invented. It records scores from real practice exams and looks up their official percentile.

## Material added

- Protein Data Bank structures are CC0. <https://www.wwpdb.org/about/usage-policies>
- More public-domain CARS passages, enough for a full nine-passage section.
- Original science passages with figures and data, original questions for thin Chem/Phys topics, and an original psychology and sociology term deck.
- WikiPremed refused automated access, so its licence could not be checked. Not used.

## Mac app

OpenChamber uses Electron; OpenCode's new app is native. OpenMCAT uses a small Swift window around the system web view, plus the server compiled to a single program. That avoids shipping a browser. Bun documents the signing steps: <https://bun.com/docs/guides/runtime/codesign-macos-executable>

# Round three: the real thing, sync, introduction, speed (22 December 2026)

## Interface

OpenChamber's own source (MIT) was read for its measurements: type sizes, corner radii, header height, column width, shadows and spring timing. OpenCode's desktop changelogs show the same direction: sessions in a quiet sidebar, tabs for open work, tool use folded into one line. <https://openchamber.dev/changelog>, <https://opencode.ai/changelog/v2.6.4>, <https://opencode.ai/changelog/v2.6.0.md>

## Anki, UWorld, Sheets

- AnkiConnect is the supported way to read and write a running Anki. Tested against Anki 26.11.
- The AnKing MCAT deck is tagged by UWorld question ID, so students unsuspend the cards for what they missed. <https://community.ankihub.net/t/anking-mcat-deck-wiki/132979>, <https://www.ankihub.net/mcat-deck>. The tag shape `...#UWorld::<id>` was not checked against the paid deck itself.
- UWorld has no public interface. The app takes pasted IDs or a pasted results table and never visits UWorld.
- A Google Sheet shared by link can be read as CSV without an API key. Private sheets cannot.

## First launch

Show value first, ask for setup last, let people skip, and use real examples instead of blank screens. <https://nngroup.com/articles/empty-state-interface-design>, <https://smashingmagazine.com/2017/02/user-onboarding-empty-states-mobile-apps>

## Speed: is Rust worth it?

No. Measured in the packaged app on this Mac, the server answers the ordinary requests timed in 1 to 9 ms and starts in about 0.12 s (0.5 s on a first launch, which copies in the starter library). Old and new builds start equally fast. The waits were in the page and in other programs:

| | Before | After |
|---|---|---|
| Main script | 909 KB | 470 KB |
| Library search list | 15 ms | 6 ms |
| ChatGPT limit on screen | after 1 to 3 s | at once, from the last known value |

Also done: page data arrives with the page, heavy parts load when idle, finished paragraphs are not redrawn while an answer streams. A 24-paragraph test answer with math, tables and a diagram never blocked the page for more than 55 ms. Compiling to bytecode made no difference (85 to 87 ms either way), so it is not used.
