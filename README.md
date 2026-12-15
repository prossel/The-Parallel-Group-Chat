# The Parallel Group Chat

A complete game for **From Play to Prevention**, based only on
`The_Parallel_Group_Chat_Game_Design.docx` (version 1.0, 17 November 2026).

## Play

1. Extract this archive.
2. Open **The_Parallel_Group_Chat.html** in a modern browser.
3. Choose **Begin the story**.

The browser edition is self-contained and works without an internet connection.
Choose a response for both Noah and Léa, then submit the pair. Each can reverse
their initial position once, at the cafeteria. There are no default selections,
points, timers or random outcomes. Selecting **Stop the game** in either question,
or using the stop button, ends the game immediately.

The game includes all **four opening paths, sixteen complete routes and four
endings**. After an ending, discuss it, replay from the cafeteria or restart from
the library. Replaying the cafeteria restores the library choices and clears
the subsequent choices. After two endings in a session, discussion compares the
most recent two versions. Restart resets the run; closing or refreshing the file
resets the session. The game makes no network requests and does not save player
choices to a server or persistent browser storage.

The design's premade choices are implemented. The optional free-text response
field is omitted so this standalone version stays within the sixteen specified
routes and does not need an AI or facilitator to interpret additional answers.

## Edit in Twine

Use Twine 2's **Import from File** command and select
**The_Parallel_Group_Chat.html**. The HTML contains a standard Twine story archive:
29 passages, a start passage, positions for the passage map, Story JavaScript,
Story Stylesheet and a stable story IFID.

Select the **SugarCube 2** story format. The project's format metadata targets
**SugarCube 2.37.3**. Play or publish from Twine to use the SugarCube runtime.

You can also open **The_Parallel_Group_Chat.twee** in a Twee-compatible editor or
compiler. For a command-line SugarCube build with Tweego and the story format
installed:

```sh
tweego -f sugarcube-2 -o published.html The_Parallel_Group_Chat.twee
```

Passages use a custom SugarCube `<<pgc>>` macro. The authored passage map includes
the start, library, four opening bridges, cafeteria, sixteen route passages,
four ending passages, discussion and stop. Comments contain map links so the
branches appear in the Twine editor. Actual navigation is controlled by the
paired forms; commented links are not player choices.

Narrative and response wording are centralized in `window.PGC_STORY` in **Story
JavaScript**, alongside the macro and UI code. Presentation is in **Story
Stylesheet**. This keeps the offline and Twine editions on the same story data.

**Runtime distinction:** the supplied HTML uses a small bundled browser player
for immediate offline play. It embeds the complete SugarCube project for Twine
import, but does not bundle the third-party SugarCube engine itself. Publishing
the imported project in Twine uses the selected SugarCube engine. No custom story
format needs to be installed.

## Rebuild from the source files

The `source` folder contains:

- `src/story.json` — all narrative, responses, cast, sixteen routes and endings.
- `src/game.js` — the paired forms, state management and SugarCube macro adapter.
- `src/style.css` — responsive layout and appearance, with no external assets.
- `build.py` — generates both HTML and Twee using Python 3's standard library.
- `tests/state-tests.cjs` — deterministic route and interaction checks.
- `tests/playthrough.cjs` — optional Playwright browser suite.
- `verification/state-test-results.json` — results from the completed state tests.

After editing the source, run:

```sh
cd source
python3 build.py
node tests/state-tests.cjs
```

The outputs appear in `source/dist`. When publishing for the launcher, keep
`icon.svg`, `experience.json` and `preview.webp` beside
`The_Parallel_Group_Chat.html`. The launcher discovers the icon from the HTML
and reads the Feed cover URL from `experience.json`.
The original Word document is not required
to rebuild. Its filename and SHA-256 hash are recorded in `src/story.json` for
provenance; the design document itself is not included in this archive.

The optional browser suite needs Node.js, Playwright and Chromium. Install those
in your own development environment, then run:

```sh
node tests/playthrough.cjs
```

Use `PGC_CHROMIUM` to select a Chromium executable and `PGC_PLAYWRIGHT` to select
a nonstandard Playwright module location if needed.

## Verification and limits

Completed checks execute the game's actual form event handlers and scene
renderer inside a minimal DOM test host:

- All sixteen complete routes in the offline host.
- All sixteen routes through the SugarCube public-API adapter host.
- Thirty stop cases across both hosts, including either character's form and
  every stage of play.
- Missing-answer validation and collecting both decisions before advancing.
- Replaying, resetting change counts, restarting and comparing endings.
- All 29 archive passages and their navigation targets.

These are logic and markup checks. A complete SugarCube distribution was not
available for testing here. Chromium could not launch because this environment
restricts socket creation, so visual layout and real-browser end-to-end checks
remain unverified. The browser suite is provided for those checks; it is not
reported as passed.

## Discussion

Use the in-game prompts about responsibility, bystanders, restored trust and
access to shared information. The game does not grade the player, require
forgiveness or ask for personal disclosures. In every ending, distinguish actions
that the characters take from outcomes they cannot guarantee, including complete
screenshot deletion or renewed friendship.
