# Build plan, round two

Goal: a Mac app that feels like OpenCode or OpenChamber, built for a student rather than a programmer.

## Layout

```
┌ sidebar ───────┐┌ session ──────────────┐┌ workspace (tabs) ─────┐┌rail┐
│ new, search    ││ title                 ││ Cards · Practice · …  ││icon│
│ exam countdown ││ transcript + visuals  ││ any study tool, or a  ││icon│
│ sessions       ││ composer              ││ visual opened large   ││icon│
│ settings, timer││                       ││                       ││    │
└────────────────┘└───────────────────────┘└───────────────────────┘└────┘
```

The chat is always there. Tools open beside it. Only a timed exam takes the whole window.

## Students, not programmers

- Plain labels: "Tutor", not "agent". No token counts.
- A first-run setup: exam date, target, study days, account. It ends with a plan, not an empty box.
- One obvious next step at all times.
- The tutor sees how you did on quizzes without being told.

## Steps

1. **Shell**: panes, tabs, rail, sidebar, palette, shortcuts, themes, status card, queue, selection menu
2. **Visuals**: diagram, cycle, figure, worked steps, comparison, 3D structure, plus 12 more interactive models. Every one can be opened large, and labels can be hidden for recall
3. **Study**: day-by-day plan, exam mode with real test tools, confidence ratings, a review queue, score tracker, focus timer, Teach back mode
4. **Material**: science passages with data, CARS up to nine passages, psychology and sociology terms, more Chem/Phys questions
5. **Mac app**: Swift window, compiled server, native menus, file dialogs, camera, icon, disk image
6. **Test** in the packaged app, not only in a browser

## Unchanged

Login only, no API keys. Everything stays on this computer. Study chats cannot reach other tools.

# Round three: closer to the real thing (22 December 2026)

Measured against OpenChamber 2.9.0 running on a blank profile, Anki 26.11 with the December 2026 AnkiConnect, and a public Google Sheet.

## Interface: match OpenChamber's structure, not just its mood
- Flat canvas. No frame, no rounded panes. Sidebar 280px on a slightly darker tone; the session sits directly on the background.
- Mac system font. 13.5px labels, 14/23px answers, 12.5px details, 18px headings.
- Sidebar: icon row, Search, **Pages** (Plan, Cards, Practice, Mistakes, Progress), then sessions.
- Center shows a session or a page. Pages have a back arrow and can move beside a session.
- Right rail: icons only. Library, Notes, Visuals, reference, timer. They open in one floating rounded panel with underlined tabs.
- Floating session card at top right when no panel is open: work done, sources, due today, plan limits, getting started.
- Finished steps fold into one line: "Worked · Made 5 questions · Searched the library".
- Composer tile with layered shadow, topic picker above it, real popover menus in place of system dropdowns.
- Settings is a dialog with its own sidebar and search. Themes with previews.
- OpenChamber's spring motion for popovers and panels, off with Reduce Motion.

## Anki, UWorld, Sheets
- Two-way progress: the newest review wins in both directions. Only changed cards move after the first sync.
- UWorld: paste question IDs you missed. OpenMCAT finds cards tagged with those IDs in Anki or in imported decks, turns them on, and can log the IDs as mistakes. No UWorld text is read or copied.
- Sheets: accept every normal link form, name the columns found when a sheet does not fit, remember linked sheets and refresh them.

## First-time introduction
Under two minutes, skippable, replayable from Help. Each step is something to do, not a slide: watch a session, hide a diagram's labels, answer a question, connect Anki or a sheet, sign in and set the date. Ends in a clearly marked sample session and a short checklist that ticks itself.

## Speed
- No Rust. The server answers in 1 to 5 ms and uses about 52 MB, so a rewrite would not be noticed. The waits are in the page and in calls to other programs.
- Load maths, diagrams and each page only when needed. Show saved usage at once and refresh behind it. Send the library list without text.
- Render only the part of an answer that changed while it streams.
- Compile the server ahead of time; ask the server for the page sooner.
