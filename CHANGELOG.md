# Changelog

## 1.0.11

- Labels in the visuals stay inside the picture and off each other, even with a slider pushed all the way.
- Long axis names and group names in charts take more lines, or are tilted, so they can be read. They used to be cut off or run into each other.
- Labels in drawn visuals are larger in the side panel.
- Very large and very small numbers read like 3.9×10⁻³, as on the exam.
- 3D lookups never show a molecule without its metal. Ferrocene used to open as cyclopentadiene.
- Vitamin D, triglyceride, ceramide, ubiquinone, starch, cellulose, prostaglandin and bile acid open in 3D. For a long chain or a whole group, the name says which piece or member you see.

## 1.0.10

- See the real 3D structure of almost any molecule or protein. Ask the tutor, search with ⌘K, or use the box on the Visuals page. Small molecules come from PubChem, and proteins from the Protein Data Bank. Only the name or formula is sent. What you open is kept, and the tutor's structures open again without internet.
- Small molecules can be shown as ball and stick, space-filling or sticks. Molecules the tutor draws flat have a See in 3D button.
- 3D structures fit their box and open from their widest side.
- Diagrams always fit. Arrows and labels at the edge used to be cut off, even in the large view. Wide diagrams now use narrower boxes, and Open large fills the window.
- OpenMCAT opens a little smaller, at 90%, so more fits on the screen. If you already picked a size with Zoom In or Zoom Out, it stays. Default Size (⌘0) goes back to 90%.
- The side panel opens in place. It used to fly across the screen first.
- The window buttons line up with the top bar at every size.
- The electrode menus in the galvanic cell stay open, so you can choose a metal. They used to close as soon as they opened.
- Clicks and keyboard focus are no longer lost in the question list of a timed block.

## 1.0.9

- Quitting, closing the window or reloading saves what you just typed, including your latest answers in a timed block. If a form is half filled in or a message is still waiting to be sent, OpenMCAT asks first.
- Unsent messages and their photos stay with their session, even after you quit.
- The study plan no longer asks for more questions than a topic has, and its CARS task is done after one passage, so both can be finished.
- Molecules appear as soon as the tutor has written them. Some stayed as plain text until you reopened the session.
- The text size you choose with Zoom In and Zoom Out is remembered.
- An exam date with a mistyped year is refused instead of breaking the plan.
- Making a card you already have now says so.

## 1.0.8

- Going back to a backup no longer sends the same reviews to Anki a second time.
- Card edits are no longer lost if Anki closes during a sync, and a sync that stops half-way no longer counts reviews twice.
- Cards and decks you delete in OpenMCAT stay deleted. They used to come back at the next sync.
- One card that cannot be shown, such as a sound-only card, no longer makes every sync copy the whole deck again.
- Cards in an Anki filtered deck arrive with the right deck and due date, and one damaged picture no longer stops an import.
- Cards switched on for UWorld while Anki is closed stay on.
- Settings and "Why I missed it" notes are saved even if you leave right after typing. Shortcuts ask before closing a form you have started.
- Forms open with the cursor in the first field.
- Security: deck files that unpack to something huge are refused, and custom animations cannot signal other programs.

## 1.0.7

- Charts no longer rely on color. Each group has its own point shape, line style or bar pattern, so they are readable with any kind of color blindness and in black and white.
- Small error bars stay visible behind their points.
- The oxygen curve shows normal blood as a dashed line and your settings as a solid one.
- Practice data from the tutor says what error bars and stars mean, and it is asked to give the sample size and a control.
- Data questions from the tutor focus on what results do and do not support.

## 1.0.6

- Ions such as HCO3- show properly in the textbooks, on imported Anki cards and in questions. They used to show as raw code.
- Electron configurations and concentrations stay on one line in the chemistry chapters.
- Questions in the mistakes spreadsheet are readable text, not code.
- A whole quiz can be done from the keyboard. Enter and A to E used to stop working after the first answer.
- Stop always stops an answer, and the app no longer waits forever if ChatGPT does not start.
- Words no longer go missing while an answer is being written.

## 1.0.5

- A badly formed quiz or diagram from the AI can no longer blank the window. What the tutor sends is checked first, and if one part still cannot be shown, only that part says so.
- A quiz the tutor got wrong no longer leaves loose questions in your practice.
- Pages open right away the first time.
- Study streaks count past 84 days.
- Text you clear in the mistakes spreadsheet stays cleared.

## 1.0.4

- One download, OpenMCAT.dmg, for Apple silicon and Intel Macs. It shows what to do, including when macOS blocks the first open.
- Opened from Downloads or the disk image, the app offers to move itself to Applications, so it can keep itself up to date.
- A one-line install for Terminal, in the README.
- Skipping the introduction goes to setup, and the app tells you when signing in has worked.
- Custom animations install from a fixed list of parts with checksums, so a change elsewhere cannot break them.
- Every release is first tried on a clean setup, for both kinds of Mac.

## 1.0.3

- Install buttons for Codex, Claude Code, Anki and custom animations, in the introduction and in Settings. No Terminal needed.
- Installing Anki also adds AnkiConnect, the add-on that syncing needs.
- Custom animations now install on Macs without developer tools. Before, they failed there.

## 1.0.2

Your work is safer.
- A daily backup of your cards, reviews, answers, mistakes, notes, chats and plan, with a Restore button in Settings, Backups. If the data file is ever damaged, the app goes back to the last copy by itself.
- Notes save while you type. Text you add to a photo note is no longer replaced when the handwriting has been read.
- Updates and Anki imports keep the cards you reworded.
- An answer cut off by quitting keeps what was written, and older chats go on after the AI has dropped its session.
- Undo the last flashcard rating with Z. Deleting a card or a mistake asks first.

Better questions.
- Fifteen wrong answer keys in the textbooks are corrected, and your past answers to them are regraded.
- Forty-three textbook questions that were wrong, out of date, unclear or missing their figure are gone.
- In OpenMCAT's own questions, the right answer no longer stands out as the longest one.
- Remove this question, under any answer, keeps one you do not trust from coming back.
- Textbook formulas that showed up as code are typeset.

Security and speed.
- Other accounts on the same Mac can no longer read your study data through the app.
- Animations written by the tutor cannot start programs, read the clipboard or read shared folders.
- The home screen, history and progress load several times faster with a large collection.
- Menus no longer run off the top of the window.

## 1.0.1

- Updates come straight from the public releases. The app no longer looks for a GitHub sign-in on your Mac.

## 1.0.0

The first official release.

- An AI tutor that signs in with your ChatGPT or Claude plan, with no API keys. It teaches, quizzes, makes flashcards, reads your mistakes and draws.
- Visuals in the chat: diagrams you can cover and recall, data figures, worked problems, 3D proteins, 26 interactive models and animations.
- A study plan built from your exam date, about 2,200 practice questions, timed blocks with a test-day layout, and missed questions that come back on schedule.
- Flashcards with FSRS, Anki import, export and two-way sync, and UWorld question IDs.
- A mistake log that syncs with Excel and reads Google Sheets.
- Notes from photos of handwriting, by upload, webcam or phone.
- Updates itself from GitHub.
- The page, sidebar and side panel now share narrow windows without overlapping.
