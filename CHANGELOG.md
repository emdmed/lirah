# Changelog

All notable changes to Lirah will be documented in this file.

## [Unreleased]

### Added

- **Paste an image into the prompt box** - A pasted image is saved under `~/.lirah/pastes` and its path goes into the prompt, so the agent reads it (it works in the sandbox too). The agent view shows it as a picture mark.

### Changed

- **Agent view: colour and separation** - Your prompt sits in a box tinted with the theme's accent, so each turn opens on a clear block. Steps that change something and steps that only look take two of the terminal's colours, in the rows and in a folded run's signature. Reply headings are set in the name face over a hairline, code is coloured, and code blocks wrap inside a well.

## [0.58.0] - 2026-12-02

### Added

- **Slash-command hints** - Typing `/` in the prompt box lists Claude's matching skills and commands with their descriptions; Tab or Enter completes the name. The list comes from the session (agent view on) and is remembered per project.

### Changed

- **Enter sends the prompt** - In the prompt box Enter sends and Shift+Enter starts a new line. Ctrl+Enter still sends.
- **Agent view from the start** - The view covers the terminal as soon as Claude's session is up, not after the first prompt, and stays up through `/clear`. Its live line has a `[clear]` key (Ctrl+Shift+L).
- **Agent view: slash commands** - A slash command sent from the prompt box (`/model`, `/resume`, `/context`) shows Claude's terminal for its menu or readout; Enter or Esc there brings the view back. A skill run as a slash command shows as its name and arguments, marked `skill`, not as raw tags.

## [0.57.0] - 2026-12-01

### Added

- **Agent view: type to prompt** - Typing a character while the agent view has focus moves to the prompt box and writes it there.

## [0.56.0] - 2026-12-01

### Added

- **Agent view (off by default)** - Claude Code's conversation as turns over its terminal. Each turn has a numbered head with its length and time, and its steps hang on one line down to the reply. Three or more finished steps fold into a strip that draws each step as a mark as long as it took. Rows show lines changed, lines read or failed, and open to the command, its output or the diff. Agents sent out together are drawn on orbits. A line at the bottom says what Claude is doing and has a bar per turn to jump to (`[` and `]` step through them). Prompts go through the prompt box and Esc interrupts a turn. The terminal comes back for permission prompts, questions and plan approval, and with Alt+G. Turn it on in Settings, Agent, or with `:agent-view on`.
- **Agent view: labels in replies** - A line that opens with a flag (`⚠ F1:`), a suggestion (`R1:`), `Decision:` or `Assumed:` gets that label in a box, and a flag sits on a warn tint. An image attached to a prompt shows as a picture icon with its number.

### Fixed

- **Numbered lists in markdown** - Numbered lists show their numbers again in the markdown viewer, task rows and the log.

## [0.55.0] - 2026-12-01

### Changed

- **Terminal header** - The terminal has the same header row as the side panes: its number, its name with an ink run under it, then what it runs. The launch screen starts under it.
- **Agent menu on the terminal** - The agent, sandbox, network and index switches left the top row. The terminal's line now reads what it runs (`claude · sandboxed · no net · index`) and opens one menu to change it, also on the launch screen.
- **Top row in a narrow window** - The row no longer overlaps. It drops the branch, then the ceiling, then shortens the gauge, then the word "settings".
- **Attached pane** - Pane 3 is named "Attached", so "context" only means the agent's context window. Empty, it is one header row. Adding is one run (`+ files + repos + feature + instructions + saved set`) that folds into `+ add` in a narrow pane. Filled, it is the header row and one run of chips.
- **Saved sets** - Context sets are called saved sets; adding and removing read "attach" and "detach".

## [0.54.0] - 2026-12-01

### Added

- **Dev channel** - Releases from the `dev` branch are published as prereleases. `LIRAH_CHANNEL=dev` on the install script picks them, and `lirah update` stays on the chosen channel. Stable stays the default.

## [0.53.0] - 2026-12-01

### Changed

- **Side pane headers** - The files and workspace panes have a header row on the title bar's background: the pane number, the sections and the pane keys in one line. The chosen section is set as the pane's name with an ink run under it. Counts sit small against their word, sections give up their name for an icon one at a time when the pane is narrow, and the widen and collapse keys stay faint until the pane is in use. A running job or subagent lights only its own section.
- **Tighter gutters** - 4px between panes and at the window edge, down from 12px.

### Removed

- **Workspace orrery (FIG.44)** - The drawing of the workspace under the tab list is gone; the pane's foot names the tabs that need you again.

## [0.52.0] - 2026-11-30

### Added

- **Workspace orrery (FIG.44)** - The free space under the tab list draws the workspace: a body per tab on an orbit, sized by its uncommitted lines, gold for a tab that is working or needs you, with live, needs-you and uncommitted totals. Click a body to switch to that tab.
- **Master strokes** - The workspace terminal row draws a stroke per tab: ink for a tab that finished the work master sent it, gold for one still on it, faint for the rest. The words now read `drives 3 of 10` for tabs sent work.
- **Task status filter** - A line under the task composer filters the list: `all`, `backlog`, `planned`, `done`, each with its count (and `planning` while a task is planning). Arrow keys move along it; the choice is kept per workspace. It replaces the done fold.
- **Artifact papers** - Artifact rows show the saved date, and hovering a name shows a card with its size, page title, save time and keys. `e` now renames an artifact, like F2.
- **Job step code** - A job card draws a block per step, as wide as the step took: ink for done, gold for running, red for the one that failed, an outline for steps not reached. Hover a block for its time. Jobs started before this update keep the old bar.

### Changed

- **Chunk strokes** - Long plans no longer stretch the row: past 72px the strokes pack closer, down to a hatch rule, and the exact count stays beside them.
- **Plan rows** - A plan row shows its number (`P / 08`), a stroke per chunk with `done/total`, and the same state tag as the plan's plate. The node chain is in plan detail only.
- **Task rows** - A title like `Plans: improve the sidebar` sets `PLANS` in its own column. A task with a plan shows it on one line under the title: plan number, chunk strokes, count, stage and `[open]`.
- **Context chips** - Attached context sits in a well: each chip has an icon for its kind (file, symbol, repo, feature, instructions), file chips have a bar for their share of tokens, and the total is on the right. Cost and breakdown moved to the total's tooltip.
- **Log days** - In `all logs`, each day opens with its weekday, date, prompts, busiest hour and time working, and each entry ends in a turn mark: a dash as long as the turn when it edited files, a dot when it did not, gold while it runs.
- **Narrow section tabs** - In a narrow pane, unselected section tabs (tasks, plans, artifacts, log, jobs, agents; tabs, files, features) show their icon instead of an initial.

## [0.51.1] - 2026-11-30

### Fixed

- **Release build** - v0.51.0 shipped no installers: the startup bundle check failed. The dev-only figure sheets are now left out of production builds and the startup budget is 1.7 MB.

## [0.51.0] - 2026-11-30

### Added

- **Turn signal** - A tab row draws the session's last turns as a dash-dot line: a dash for a turn that edited files (longer for a longer turn), a dot for a talk turn, gold for the turn still running.
- **Tab papers** - Hovering a tab row shows a card with the tab's name, number and path, then what it is doing, branch and diff, context, plan, last turn and note, and the session's turns with their total time.
- **Context rings (FIG.42)** - Hovering a tab's context moon draws what fills the context: one ring per source, a dot per 1k tokens, gold for what the last turn added, with used / window and what is left.
- **Decisions dialog** - The plan's decisions section has an `open` link to a fullscreen dialog: every decision in full, by the chunk that made it, with the later chunks that built on it, beside FIG.39.
- **Week of prompts (FIG.43)** - The log summary's `7 days` period shows a day by hour grid of prompts, the current hour in gold, with the week's prompts, busiest day and peak hour.

### Changed

- **Chunk strokes** - A plan's chunks are drawn as a tally of slashes in the tab's plan line and the zen strip: ink for done, gold for the one in hand, faint for the rest, cut short for skipped.
- **Plan plate** - Plan detail opens with a plate: the plan's name and record on the left, its number (`P / 03`) and run state on the right, then a stroke per chunk and three totals (done, stage and time in that stage).

## [0.50.0] - 2026-11-29

### Changed

- **Quieter side panes** - Panes 1 and 4 carry less chrome; every fact and action is still there.
  - Section names (tabs, files, features; tasks, plans, log, jobs) sit in the pane's frame line, each in its own notch; `[` and `]` step through them in both panes, and a narrow pane shows initials.
  - Rules are drawn between groups only, not between rows, and labels are lowercase.
  - Tab rows show name and lamp at rest; the other marks appear on the selected or hovered row.
  - The workspace terminal is a plain first row: `master drives 1 of 10`, with `changes` and `open` on hover or focus.
  - The tabs footer shows only while a tab needs you or a run stopped; the marks legend moved to the `?` key.
  - Files header is one row: search, `md` and `git`. Collapse-all is on `X` and in the tree's new right-click menu; sync shows only when file watching is off.
  - The task composer is one line at rest and grows as you type, up to 8 lines; hints and `plan contexts` show while it has focus.
  - A task's plan is one action at the end of its title line; the file name is in its tooltip.
  - Log views and scope share one row; scope is one menu.
  - The plans row reads `new plan in <project>`; the constant "all repos" and "all tabs" captions moved to the section tooltips.

## [0.49.0] - 2026-11-29

### Added

- **Atlas themes** - Two new themes styled after an 18th-century star atlas: **Atlas** (light: aged paper, iron-gall ink, Prussian blue lines, vermilion for live work) and **Atlas Night** (dark Prussian-blue panes with gold-leaf lines on a dark leather background). Legends are set in serif capitals, pane numbers in old-style figures, and each pane carries a faint plate mark that becomes a double rule when it has focus. Other themes are unchanged.

## [0.48.0] - 2026-11-26

### Added

- **Workspace changes** - A `changes` button on the master strip (or `:changes workspace`) lists this week's changes for every tab in the workspace: open flags, assumptions and decisions, features, changes, turns, lines and releases. Pick a tab to see its full Changes view in place; Esc goes back to the list.

## [0.47.0] - 2026-11-26

### Added

- **Changes review** - The Changes dialog now shows what the agent flagged, assumed and decided under each change and in the talk row. Ask the agent about a flag or dismiss it, mark an assumption right or wrong, and undo either. Each change also lists its tests or QA recipe and its plan chunk, with a warning when it touched far more files than the chunk named.
- **Day review queue** - Day view opens with the open flags, unchecked assumptions and untested changes for that day, numbered like FIG.41; week view counts them. Press `f` to jump to the next open flag.

### Changed

- **Changes dialog** - Bolder hierarchy: feature names are headings, counts lead with their numbers, open features are framed and changes inside them are split by dashed rules. A change's lamp now says whether it shipped, is committed or was never committed, and "no commit" outranks "no unit test".
- **Review markers** - Flags are filled warn tags, assumptions dashed outlines, decisions filled plates. A checked assumption turns ok or fault, and handled markers go quiet.
- **Release labels** - Release labels that would overlap on the day figure (FIG.41) no longer collide.

## [0.46.0] - 2026-11-25

### Changed

- **Notifications** - Toasts now stack as framed panes centred below the top bar, newest on top, instead of one message line above the status bar.
- **Day figure** - Change titles moved off the bars into a numbered list under the chart (FIG.41); each bar carries its number, and hovering a bar or a title lights both. Click a title to show it in the list.

## [0.45.1] - 2026-11-25

### Fixed
- Release build: v0.45.0 installers failed to build (path-check lint).


## [0.45.0] - 2026-11-25

### Added

- **Changes dialog** - The log's new changes view (or `:changes`) shows what the agent changed from your prompts, grouped by feature, for a day or a week: when, how many prompts, the lines changed, the version that shipped it and the decisions made, with a model-written title and summary. ← → step back a day or a week, and c copies the notes.
- **Week and day figures** - The week view draws a feature × day grid with the releases on top (FIG.40); the day view draws one lane per feature on an hour ruler (FIG.41). Click a change to show it in the list.
- **Plan drift** - A plan's drift toggle draws each chunk's planned files against the files it actually touched, so sweeps stand out (FIG.38).
- **Decisions carried** - A plan's decisions section shows which later chunks built on each numbered decision, and which ones nothing picked up (FIG.39).

## [0.44.0] - 2026-11-25

### Added

- **Code comments setting** - Settings → Agent → Code comments: "Decisions" tells the agent to write comments only for important, non-obvious decisions, and to delete comments that repeat the code, excuse a hack or are out of date. Claude Code only; applies to new launches.
- **Diff from a tab row** - Click a row's changed-lines readout, or press d, to see that tab's uncommitted changes in the diff viewer.
- **Numbered plan decisions** - The decisions a plan chunk passes on are numbered D1, D2… across the plan, so you can reply "undo D5". Each one is a short, plain bullet above the PLAN-STATUS line, not a long run-on line.

### Changed

- **Row menu** - A tab row's role, link, folder and close actions are now behind one ⋯ button that is always in the same place, so hovering no longer moves the readout or rewraps the name.
- **Complete stamp** - A plan's complete stamp presses in only when the plan finishes while you watch; reopening a finished plan shows it still. A chunk that finishes while you watch lands in place once.

## [0.43.0] - 2026-11-25

### Added

- **Numbered flags and suggestions** - In the plain agent voice, warnings are numbered F1, F2… and suggestions R1, R2…, never reused in a conversation, so you can reply "address f2 and f5, also implement r1".

## [0.42.0] - 2026-11-22

### Added

- **Guilloché patterns** - Settings → Appearance → Guilloché engraves faint lines on the panels: waves, swell, current or moiré. Terminal screens stay plain.
- **Scenes** - Settings → Appearance → Scene engraves a landscape along the foot of each panel: dunes, peaks or sea.
- **Plan in its own tab** - With worktrees on, a plan's git setup can open the worktree as a standalone project tab instead of inside the current one.

### Removed

- **Regalia** - The wax seal, illuminated initial, coronet, tooled corners, heraldic shields, beaded border and ermine desk are gone. If you had the engraved ground on, it carries over as the waves guilloché.

## [0.41.0] - 2026-11-19

### Added

- **Royal themes** - Four new themes, each after a royal craft: Fabergé (blue enamel over engraved waves, beaded gold), Bindery (red leather with a double gilt border, on laid paper), Sèvres (a light theme in white porcelain with a gold and cobalt rim, on sky blue) and Maki-e (black lacquer with gold dust, on red).
- **Regalia** - Small royal details you can switch on in any theme from Settings → Appearance: a wax seal for "needs you", an illuminated initial on the focused pane, a coronet on the current tab, tooled corners, heraldic shields for workspaces, a beaded focus border, an engraved panel ground and an ermine desk.
- **Lamp style** - Lamps can be drawn as the reticle, a domed gem or a twelve-petal crest that turns while a tab waits on you.

## [0.40.0] - 2026-11-19

### Changed

- **One card per job** - Re-running a job no longer adds a new card. Each job keeps a single card showing its latest run and how many times it ran; opening it lists every run with its time, duration and report. Jobs are sorted by their latest run, and re-running an archived job brings its card back to the list.

## [0.39.1] - 2026-11-19

### Changed

- **Clearer work log header** - The decisions / all logs / summary switch is now a framed key bank on its own row, with decision and prompt counts. The repo and branch filters sit on a quieter line below, written as `repo / all repos · all branches / branch`, and no longer wrap into the view switch.

## [0.39.0] - 2026-11-19

### Added

- **Flagged replies mark their tab** - When an agent's last reply has a line starting with ⚠, its tab shows a ⚠ beside the number until you look, moves up the waiting-on-you queue (after permission prompts), and the desktop notification quotes the flagged line.
- **Decisions log** - The work log opens on a new "decisions" view: the `Decision:` lines agents write when you answer a question or pick an option, by day, with the prompt in the tooltip. "all logs" shows every prompt as before.

### Changed

- **Agent voice asks less of you** - Plain now keeps ⚠ for what you must act on (assumptions go on an "Assumed:" line), asks one question at a time with a recommended answer, records your answers as `Decision:` lines, and merges closing notes into one block.

## [0.38.0] - 2026-11-18

### Added

- **Agent voice** - A new setting (Settings → Agent → Launch) makes Claude Code answer briefly, in simple words, and flag problems up front with ⚠. On by default ("Plain"); set it to "Off" for the CLI's own style. Applies to new launches.

## [0.37.1] - 2026-11-17

### Changed

- **The current tab is set in crop ticks** - Corner brackets, like the dialogs' plate corners, mark the tab on screen instead of a gold `›`, so gold on a tab row only means it waits on you. Its number is drawn in full ink.

### Fixed

- **Gilt trim no longer looks frayed at panel edges** - Row hairlines stop at the gilt inlay instead of crossing it.

## [0.37.0] - 2026-11-17

### Added

- **Shire theme** - Bottle-green velvet panels on an ivory marble desk, with gilt fittings.
- **Rivendell Silver and Lothlórien Birch themes** - Rivendell and Lothlórien on pale stone desks; pick the plain theme for the dark desk, so either look is one switch away.
- **Gilt trim** - Shire, Rivendell, Lothlórien and Orrery draw a gilt hairline inside each panel, outline keycaps, and mark what is chosen with a gilt rule instead of a tint.

### Changed

- **Orrery sits on a parchment desk, and Lothlórien's palette is quieter** - Gold is kept for what is lit, and the borders are warm hairlines.
- **Tab rows hide their readouts in narrow panes** instead of crowding the tab name.

### Fixed

- **Dialogs with long titles or paths no longer overflow.**

## [0.36.1] - 2026-11-17

### Fixed

- **Jobs found no `claude` when Lirah started from the app launcher** - The check before a job starts now searches your terminal's PATH, so a CLI in `~/.local/bin` (the usual place on Ubuntu) is found instead of failing with "claude is not installed".

## [0.36.0] - 2026-11-17

### Added

- **Save job recipes from the CLI** - `lirah jobs save <name> <prompt> [--cli C]` saves a one-step recipe in the tab's repo, and `--steps '<json>'` saves several steps in order. Saving under an existing name replaces that recipe, so agents can now make the recipes they run with `lirah jobs run --recipe`.

## [0.35.0] - 2026-11-17

### Added

- **Session usage in the context peek** - The context meter's hover card and the zen context drawer show the session's tokens split into cache read, cache write, output and uncached, with each share.
- **Omarchy bar widget** - An Omarchy plugin shows every tab's agent state and plan in the bar, and Lirah's notifications with a way back to the tab. Lirah keeps its own notifications quiet while the widget is polling.

## [0.34.0] - 2026-11-15

### Added

- **Plan terminal label** - A tab showing its plan's terminal names the plan in the pane title, keeps a dashed frame, and has a `tab terminal` button to go back. The buttons in the plan card and the run panel now read `plan terminal` and `tab terminal`.

### Changed

- **Empty context pane** - With nothing attached, the Context pane folds to one line of links that jump to whatever fills it.
- **Quieter workspace panes** - The task, plan and job lists use calmer type and spacing.
- **Plan chunk rows** - A closed chunk shows its title on one line; the full title is in the tooltip.
- **Plan card** - The card's note has its own line, so it no longer clips beside the buttons.
- **Tab row diffs** - The diff figures share one zero tick down the list, so their sizes compare at a glance.

## [0.33.0] - 2026-11-14

### Added

- **Artifacts** - Each repo keeps its own HTML artifacts in `~/.lirah/artifacts`. A Workspace pane lists them and a viewer opens them inside Lirah. Agents manage them with `lirah artifacts list|add|open|rename|remove`.
- **Job recipes** - A job is now an ordered list of steps, each with its own agent and prompt, run one after another in the repo. A failing step stops the run. Run a job once, or save it as a recipe and run it again from the Jobs pane or with `lirah jobs run --recipe <name>`. `lirah jobs recipes` lists them.

### Changed

- **Fonts** - Content and the terminal use Martian Mono; legends use Chivo Mono.
- **Terminal text** - The terminal is set at 13px with 1.2 line height, so wrapped agent replies no longer sit on each other. A terminal that opens before its font has loaded now re-measures its grid once the font arrives.
- **Dialog type** - Every dialog shares one type scale: a larger italic title in the frame, 13px content, inputs and descriptions, and 11px legends.
- **New job dialog** - Steps hang on the same spine as plan chunks, with the agent picker in each step's header. The main button is Run once until you name the job, then Save & run.
- **Tab rows** - Rows unfold only when you ask (the chevron or →/←). Each row shows its repo's pending plan count, replacing the "plans not on a tab" list.

### Removed

- **Isolated and raced jobs** - Worktree isolation, races, the compare dialog, reconcile, revise from the diff review and apply are gone, as is `lirah jobs apply`. Jobs edit the working tree directly.

## [0.32.0] - 2026-11-14

### Added

- **Launch on tab switch** - New setting under Settings → Agent → Launch. With auto-launch on, a restored tab starts its agent the first time you switch to it. Turn it off and the tab waits with a launch plate instead.
- **Settings icon** - The `settings` key in the status bar now shows a gear icon.

### Changed

- **Settings panel layout** - In a wide window, the controls form one column and each setting's explanation sits beside it instead of under it. The "this workspace" line under a setting is now one quiet line: `all workspaces [this workspace only]`, or both values with a `[reset]` once it's set for this workspace. Section titles are set in the italic name face.
- **Workspaces in the status bar** - Workspaces moved from the Workspace pane's legend to a dropdown next to the project name. It switches workspaces, and n / r / x add, rename and remove them. Double-click or F2 renames the active one.
- **Launch plate** - With no agent running, the terminal pane shows a plate with the project and the orbits from the startup screen, instead of a slim bar.
- **Planning mode folds the files pane** - Entering planning mode folds the files pane to a narrow rail. Its key unfolds it, and leaving planning resets it.
- **Plan detail** - Re-split, shelve, cancel and delete moved into an `options` menu, with delete last. A live run sits right under the plan title. The COMPLETE and CANCELLED stamps carry the done and failed glyphs.
- **Tasks pane** - The scope picker is now a switch between the workspace name and `global`, on its own band above the list. A task's notes show above its plan line. Code in a note preview reads as part of the sentence.

### Fixed

- **Ctrl+S in tree view** - With the file tree already open and no agent running, the shortcut now launches the agent instead of doing nothing.

## [0.31.0] - 2026-11-13

### Changed

- **Tasks plan in planning mode** - A task's plan button now opens planning mode in the active tab on a draft folder and sends the task there, like `lirah plans draft`. You approve and split the draft from the planning panel. A task that is still a draft shows "open draft", which reopens it.

### Removed

- **Plan menu options** - The "Write as" and "Then" choices in the plan button's menu, and the "Split task plans into chunks" setting, are gone. Every task plan is now a draft.

## [0.30.1] - 2026-11-13

### Changed

- **Bolder plans sidebar** - The plans list and its file list now have header bands with strong rules, a gap between them, and heavier plan titles. The project name above them has room to breathe.
- **"Not imported"** - The list of plan files waiting in `~/.lirah/plans` is now headed "not imported" instead of "found here".

## [0.30.0] - 2026-11-13

### Added

- **Plan stamps** - A finished plan's detail shows a COMPLETE stamp with its chunk count, working time and end-to-end time. A cancelled plan shows a red CANCELLED stamp with how far it got and when it was cancelled.

### Changed

- **Cancelled plans in red** - In the plans list (under "show done/shelved"), a cancelled plan's status reads red and its title is dimmed.
- **Dialogs share one shape** - Forms, pickers, git dialogs, the run job and new plan dialogs, and the viewers now use the same rows, fields, group headings, status lamp and empty states.
- **QA runs on one verified instance** - `npm run qa` attaches to a single registered QA instance (identity-checked with `lirah qa whoami`) or starts one, resets it between recipes instead of restarting, and keeps it up until `--down`. New `--up`, `--status`, `--down` and `--fresh` flags.

### Fixed

- **Tooltips** - One hint per hover, no doubled native SVG titles, and a tooltip no longer changes under you while it's shown.

## [0.29.0] - 2026-11-12

### Added

- **Worktrees on tab rows** - A tab whose repo has other worktrees shows a branch mark with their count. Click it (or press `w` on the row) for the list: review a worktree's changes, merge it into the tab's branch, or delete it. Delete asks first, warns about uncommitted files and keeps the branch.
- **Changed files beside the diff** - The diff viewer lists every changed file down the left, grouped by folder with its M/A/D/R letter; click one to jump to it. Worktree reviews and plan reviews use it. A worktree review covers everything since it split from the tab's branch, uncommitted and untracked work included.

### Changed

- **Thin diff map** - The diff's change map is a slim strip (spans, unchanged stretches, the view bracket), so the diff keeps its width. Review notes are listed under the diff.

### Fixed

- **Submenus** - Submenus in dropdown menus are no longer clipped by the menu they open from.
- **Release build** - 0.28.0's installers failed a path check in CI and were never published; 0.29.0 ships planning mode with them.

## [0.28.0] - 2026-11-12

### Added

- **Planning mode** - Alt+P, `:plan-mode` or `planning mode` in the plans pane splits the tab: the agent's terminal on the left, the plan on the right. Pick or start a draft folder, have the agent write its parts (architecture, ui, backend, database, qa, or your own with `+ part`), split them into chunks, revise and re-chunk, then approve it into the plans pane as pending. A step orbit shows draft · split · review · pending.
- **Draft all** - One button (or Shift+D) asks the agent for all five parts in order, asking you what it needs first. The ui part can come with an artifact mockup, which ui.md must link before the draft is approved.
- **Your turn** - A part sent to the agent lights the gold lamp when the agent stops to ask you something.
- **Stale chunks** - Revising or redrafting after the split marks the chunks "draft changed since the split", and the plan can't be approved until you re-chunk.
- **`lirah plans draft <title>`** - Lets the agent start planning mode on a new draft folder itself.

### Fixed

- **`lirah` on PATH** - When the app's launcher comes first on PATH, `lirah plans ...` and the other agent commands now reach the CLI instead of opening a new window.

## [0.27.1] - 2026-11-12

### Fixed

- **Release build** - 0.27.0's installers failed a path check in CI and were never published; 0.27.1 ships its changes.

## [0.27.0] - 2026-11-12

### Added

- **Draft plans** - A plan can be a draft folder `~/.lirah/plans/<YYYY-MM>/<topic>_plan/` of .md files (architecture.md, feature.md, qa.md...) instead of one file. Importing joins them, plan.md first and then by name, into one plan. Editing a file later marks the plan as updated, and re-chunk reads the folder again. The task plan menu can ask the agent for a draft folder ("Write as"), and `lirah plans import|revise|rechunk` and the Lirah skill handle folders too.
- **Read a draft** - The found plans list shows a draft's files by name. Each one opens in the markdown viewer, and ^[ / ^] steps through the rest. An imported draft plan has a `files` button.
- **Plan timeline** - `timeline` in the plans pane draws every plan of the repo on one calendar, from planned to merged (FIG.37). Picking one opens it.
- **Merge a finished plan** - A finished plan in worktrees gets a `merge` button on its tab card, which opens the merge dialog on the plan's worktree with its base branch selected.

## [0.26.1] - 2026-11-12

### Fixed

- **Windows paths** - Agent file marks, the git filter, git stats, file groups and prompt file detection work with Windows paths (`C:\...`). Thanks @facus26.
- **Per-tab tokens on Windows** - Each tab shows its own session's token usage instead of the project's newest session.
- **Launch on Windows** - The workspace terminal's prompt no longer gets cut in Windows PowerShell 5.1, and the launch button and Relaunch pass it too.
- **Session start** - The "Started without the Lirah plugin" bar no longer shows on every new session until the first prompt, and the autopilot hears the session restart after `/clear`.
- **Relaunch** - Stopping the CLI waits until it has really exited, clears leftover mouse input from the shell, and shows a toast instead of typing into a CLI it could not stop.

## [0.26.0] - 2026-11-11

### Added

- **Omarchy theme** - Follows the active Omarchy desktop palette and updates live when you switch desktop themes.

### Changed

- **Icons** - A new in-house icon set replaces the old one.
- **CLI picker** - The CLI name in the status bar opens a dropdown to switch between Claude Code and opencode. The lamp before it is gone.
- **Task rows** - A "Scope:" prefix in a task title is dimmed so related tasks group by eye, and a task's plan is labelled.
- **No more blinking** - Dialogs, tooltips, menus and popups appear and close at once, without fades or a flash across their top edge.

## [0.25.2] - 2026-11-11

### Changed

- **Tab rows** - Long branch names are cut to one line, with the full name in the tooltip. Hovering a folded row swaps its diff and status readout for the row's buttons, so the tab name keeps its width.
- **Default panes** - The files pane opens on tabs and the right pane opens on tasks.

## [0.25.1] - 2026-11-11

### Changed

- **Plans run in worktrees by default** - New plans start with "Run in worktrees" on, so your checkout stays untouched. Turn it off in the plan's git section before the first chunk is sent.

## [0.25.0] - 2026-11-11

### Changed

- **Files pane** - The tabs list and the feature map moved from the right pane into the files pane. A tabs / files switch sits at its top, and files has a tree / features toggle.
- **Right pane** - Its sections are now tasks, plans, log and jobs, in that order.
- **Plans** - Plans are stored in one global folder, `~/.lirah/plans/<YYYY-MM>/`, since a plan can span repos. Existing plans are copied there once.
- **Plans** - Each plan runs in its own terminal inside its project tab, opened on the first send and reused after that. A terminal button on the plan's card and in the plans view switches between your terminal and the plan's.

## [0.24.0] - 2026-11-10

### Added

- **Lirah CLI on Windows** - The `lirah` command now works on Windows through a `lirah.cmd` wrapper, and the app serves its control channel on a named pipe so the CLI can talk to a running instance.

### Fixed

- **Work log on Windows** - Changed files are now matched correctly when tool paths and git paths use different separators.

## [0.23.0] - 2026-11-10

### Added

- **Work log pane** - Records each Claude Code prompt you send and the files it changed, so you can look back over a session.

### Fixed

- **Dialog frames** - Auto commit, Auto merge, Settings, Keyboard shortcuts, Features, Run background agent and Context breakdown now show the corner ticks like every other dialog. Auto commit and Auto merge no longer show a stray horizontal scrollbar or a cut-off message box edge.
- **Menus** - Dropdown menus have a solid background, and the context sets menu drops its redundant label.

## [0.22.1] - 2026-11-10

### Fixed

- **Smooth Zen transition** - Switching Zen on or off now dims the screen to the terminal's colour for a moment while a thin line draws across the edge where the panes go, then fades back in once the terminal has redrawn. Before, the layout jumped, the terminal went blank and its text popped in after the fade, and the prompt box arrived late. Reduced motion keeps the dim and draws the line whole.

## [0.22.0] - 2026-11-10

### Added

- **Zen mode** - Alt+Z (or `:zen`) hides the tab bar, sidebars and status bar so only the terminal is left. A strip above each terminal shows the tab, its branch and the current turn, and a line at the bottom holds workspaces, tabs, waiting agents, running jobs and today's tokens. Files, tabs, plan and context open as drawers from that line. Switching in and out fades and settles the layout.
- **Zen columns** - Show up to three tabs side by side from the tabs drawer (1-3 on a row, or `:column`). Ctrl+Alt+1-3 focuses a column, and Alt+A jumps to the tab that waits for you.
- **Shelve plans** - Take a plan off its tab from the tab card or the plan detail. A shelved plan stays under all plans, and a running auto-pilot is stopped first. Done and shelved plans are hidden behind a show/hide toggle.

### Changed

- **Quieter tabs and context panes** - The summary footer names the stopped run, idle rows drop the "clean" readout and numbered key boxes, the context list is tighter, and the focused pane frame is ink instead of gold.
- **Sidebar section tabs** - Underlined tabs that join the strip rule, with quiet counts and a small mark when the feature map is stale.

## [0.21.0] - 2026-11-09

### Added

- **Auto-pilot catches up after the app closes** - If the agent kept committing chunks while Lirah was closed, the plan picks them up as soon as it loads. The paused run then says which chunks are done and that resume sends the next one.
- **Resume from tab rows** - A paused auto-pilot run can be resumed from its tab row.

### Changed

- **Clearer auto-pilot loop** - All four steps of the loop drawing are named (implement, check, nudge, next), and the chips no longer carry numbers that read as chunk numbers. The drawing shows only while the run is going. A paused run shows its message and resume instead of a red mark.
- **Less repetition in the plan pane** - During a run the timeline drops its count and "slowest" note, and the plan git drawing shrinks to one line, so the chunk list shows without scrolling.
- **Button roles in plans** - Stop no longer looks like a checkbox, "go to tab" is a plain tool, a finished plan's "review all" is the main action, and the revise, chunk edit and decisions forms use a filled save with an outline cancel.
- **Plainer messages** - Commits read as "chunk 11 · title", and a paused run says "Resume to pick up where it stopped".

## [0.20.1] - 2026-11-09

### Fixed

- **No more stutter every few seconds with several tabs open** - The background check for running agents no longer re-renders every tab each time it polls.
- **Typing in tasks stays smooth** - The quick-add box no longer re-renders every task's notes on each keystroke.
- **Huge diffs no longer freeze the window** - A diff that takes longer than half a second to compute (a regenerated lockfile, a minified bundle) is shown as one replaced block.
- **Smoother sidebars** - Streaming job output no longer re-renders the open sidebar section. Dragging a sidebar refits the terminal and figures when you pause instead of on every frame.
- **Fewer git runs** - The feature map only reloads for its own project's changes, not every project's.
- **File tree keeps its place** - Deleting a tracked file updates the tree without the loading flash or losing scroll position.
- **Lighter animations and diff map** - Live race lanes crawl in steps instead of repainting every frame, and the diff map no longer re-lays out its labels while you scroll.

### Changed

- **README** - A new introduction: what Lirah is for, how its gains were measured, and its main features.
- **Commit preview** - The dashed subject-limit line is gone from the commit log figure; characters past the limit are still red.

## [0.20.0] - 2026-11-09

### Changed

- **One button set** - Every button now uses one of a few familiar roles: filled for the main action, outline for the action beside it (Cancel in dialogs), ghost for tools in bars, rows and pane headers, red for destructive actions, and bracketed text for inline actions. Secondary buttons have a visible frame instead of an italic word, and button labels are mono.
- **Focus is an ink ring** - Keyboard focus on buttons and links is an ink ring set 2px off, no longer gold. Gold is kept for live work and things waiting on you.
- **Segmented controls and the launch bar** - Segmented controls sit in one frame with the chosen option tinted. The launch bar's split key is a filled primary.
- **Busy buttons** - A button that is running shows the orbit scanner and stays readable instead of greying out.
- **App icon** - The Lirah icon is a deep slate lyre on a pale-gold tile.
- **Pinned features send every file** - Features pinned to a prompt now send all their files, without the 3-feature / 40-file cap. The feature explorer gets an orbit layout, a restyled details sheet and hover actions on its rows.
- **Context chips** - Chips are split into hairline click areas and spaced further apart.

## [0.19.0] - 2026-11-08

### Added

- **Feature map** - `:features build` asks Claude to map the project's features to their files. Later builds only send changed files. When a prompt names a feature, its files are added to the prompt automatically.
- **FEATURES tab** - The right sidebar lists the mapped features with file counts, how fresh the map is (commits behind, new and missing files) and the build status.
- **Feature explorer** - `:features` opens a full-screen drawing of how features use each other. From there you can open a feature's files, or mark them in the file tree without expanding any folders.
- **Pin features to a prompt** - Add features to the context pane (Alt+5 or the + toggle on a row). Their files go into the next prompt, up to 3 features and 40 files.

### Changed

- **Tab rows** - Tab rows have a fixed height, with one status line and a plan card.
- **Blocked plan runs** - A blocked run now shows as "waiting" in the warning colour instead of as a fault. Paused and failed plans show a hint to open the plan to resume.

## [0.18.0] - 2026-11-08

### Added

- **Status from any CLI** - Programs that report their state with OSC 7501 (the Program Status Protocol) now drive a tab's agent state, the same way Claude Code's hooks do. Lirah answers the protocol's "do you support this?" question, so Claude Code reports its own state too.
- **Wait on several workers** - `lirah tabs wait --any` returns the next worker reply as it lands, `--all` waits for every worker you sent work to.
- **Read, press keys, interrupt** - `lirah tabs read` prints a tab's screen, `lirah tabs keys` presses keys in it (enter, esc, arrows, ctrl+c) and `lirah tabs interrupt` stops its agent's turn. Keys and interrupt refuse a tab waiting on a permission prompt.
- **Wait for output** - `lirah tabs wait <tab> --output <text>` waits until a tab prints that text, such as a dev server's "ready" line.

### Changed

- **Safer sends** - `lirah tabs send` refuses a tab that is waiting on a permission prompt (unless `--force`), and says when a prompt shows no sign of arriving.
- **Full-screen settings** - The settings dialog fills the window; its rows keep a readable width.

### Fixed

- **Interrupted turns end** - Pressing Esc or Ctrl+C on a Claude Code tab (or `lirah tabs interrupt`) no longer leaves it marked as working. Claude sends no hook for an interrupt; Lirah now hears it from Claude's own status report, with the transcript as a backup.

## [0.17.0] - 2026-11-07

### Added

- **Step orbit in git dialogs** - Auto commit, auto merge, auto changelog and race compare show their steps as bodies on one orbit line, so you can see which step is running, waiting on you or failed.

### Changed

- **New Lirah mark** - The logo and app icon are redrawn as a bare lyre with one body in its ring, and the install script now installs the app icon.
- **Simpler tab row** - The tab row's second tier is simplified.
- **Quieter status rail** - The "waiting" and "auto-pilot blocked" notices next to the context meter are gone. Tab rows, the tabs pane and the sidebar still show who needs you.

### Fixed

- **Auto commit failed with a staged deletion** - Auto commit stopped with "Couldn't stage the changes" when a deleted file was already staged. It now commits normally.

## [0.16.0] - 2026-11-07

### Added

- **Orrery theme** - A new night-sky theme. Busy states show an orbit scanner, lamps become reticle marks, there's a startup orrery and splash, and empty panes show an empty-orbit plate.

### Changed

- **Orrery redesign** - New type: Typestar OCR for content and the terminal, Geist Mono for legends, and Spectral italic for names and button labels. The status rail, pane legends, buttons, tooltips and dialogs (with crop ticks) are restyled. Plans get a chunk spine and the tabs pane reads as a ledger. The file tree gets guides and agent marks, and the context chips and Fig. 19 get measure lines.

### Fixed

- **Button labels were hard to read** - Panel buttons such as source, revise and delete now use a regular italic instead of a light one, so the text no longer breaks up on dark panels.

## [0.15.1] - 2026-11-07

### Fixed

- **0.15.0 never shipped** - Its build stopped at the startup size check, so there are no 0.15.0 installers. This release has everything listed under 0.15.0. Task notes now load their markdown renderer when first shown, which takes about 150 KB off the app's startup.

## [0.15.0] - 2026-11-07

### Added

- **Claude mark in the terminal legend** - While `claude` runs in a terminal, its legend shows the Claude mark.
- **Workspace pane keys** - `[` and `]` cycle the pane's sections, `?` opens help at the current section with a legend of its glyphs, each row shows its keys, and `:tabs` joins `:jobs` (which now works).

### Changed

- **Master terminal is now the workspace terminal** - Renamed, with a larger worker fan and a working/total box. The workspace pane is clearer: the TABS count shows who is waiting, each tab is counted once, state words and colours match across sections, row actions show on hover or focus, and workspaces collapse to a chip only when they don't fit.
- **New icons** - Every icon in the app now comes from Iconoir instead of Lucide.
- **Folders open as tabs** - The file tree marks folders that are open as tabs.

### Fixed

- **Failed auto-pilot runs** - A failed run lights a fault lamp on its tab row and names the chunk it stopped on and why (git error, tab closed, blocked). A blocked agent pauses the run instead of failing it.
- **Jobs** - The jobs list shows a single count, the repo on each card, and toasts name the right branch.

## [0.14.1] - 2026-11-06

### Fixed

- **0.14.0 never shipped** - Its build stopped at the startup size check, so there are no 0.14.0 installers. This release has everything listed under 0.14.0. The QA driver now loads only in QA instances, which keeps it out of the app's startup.

## [0.14.0] - 2026-11-06

### Added

- **Agentic QA for contributors** - `npm run qa` starts a throwaway copy of Lirah (its own profile and port, nothing touches your real `~/.lirah`) and has Claude Haiku use it the way a person would, following one recipe per feature in `qa/recipes/`, and reports which steps broke. Nine features have recipes so far: terminal, file tree, tabs, tasks, settings, workspaces, starred projects, the command palette and keyboard shortcuts. New recipes are written by Opus with `/qa-recipes <feature>`. See `qa/README.md`.

### Changed

- **Backups before a data migration** - Before Lirah rewrites a file in `~/.lirah` in a newer format, it saves a copy to `~/.lirah/backups/` (the newest three per file are kept).

## [0.13.0] - 2026-11-06

### Added

- **A plan's whole life, idea to merged** - Each plan now shows its stage: planned, building, implemented, PR open or merged. The plan detail draws a short lifecycle line (idea → planned → building → … → merged) with how long each step took, and links the PR when there is one (found with `gh`). Merge is detected from the plan's commit trailers on the base branch, so it works for merges, rebases and squash merges. When a plan is merged, its task is marked done.
- **Revise and re-chunk a plan** - "revise" in the plan detail sends your notes to the agent in the tab, which edits only the plan file. "re-chunk" splits the plan again from its file while keeping the chunks already done. Agents get the same with `lirah plans revise` and `lirah plans rechunk`, and `lirah plans` lists each plan's stage.

### Changed

- **Auto commit no longer pops up** - When the commit message is ready, the dialog stays closed. The tab shows a green "commit" lamp and the status bar a "commit · ready" chip; click the chip or run auto commit again to review and commit.

## [0.12.0] - 2026-11-05

### Added

- **Plugins: bring your own tools and skills** - Settings → Agent → Plugins takes a folder (say, a CLI wrapper and some skills) and a prompt that says how to use it. Each Claude Code launch loads the folder's skills, tells the agent the folder's path, its scripts and your prompt at session start, and gives it access to the folder. Each plugin has its own on/off switch, and edits in the folder show up in the next session.

## [0.11.0] - 2026-11-04

### Added

- **Workspaces are groups of tabs** - The Workspace pane's legend lists your workspaces: click one to switch, double-click to rename, + to add, × to remove (it asks, then closes its tabs). Alt+W cycles them, and the `workspace <name>` command switches or adds one. Each workspace lists only its own tabs and comes back to the tab you were on; tabs in the other workspaces keep running, and a green dot marks a workspace whose agent is waiting on you. Your open tabs start in a workspace called `main`.
- **Agents manage tasks, plans and jobs** - The `lirah` CLI in a tab gains `lirah tasks` (add, list, done, reopen, edit, remove, move), `lirah plans` (list, import, finish, debug) and `lirah jobs` (list, show, run, cancel, apply).

### Removed

- **Symlink workspaces** - The old workspaces that linked several projects into one folder are gone, with the project picker before lazygit, auto-commit and auto-merge. Folders already in `~/.lirah/workspaces` are left on disk.

## [0.10.0] - 2026-11-04

### Added

- **Format a task as a user story** - A task can be rewritten by a model (Claude Haiku, no tools) into a user story with acceptance criteria. Edits you make while it runs win. Settings → Agent → Tasks has a field for your own formatting prompt; empty uses the user story. Task rows show their notes as markdown, and opening a task edits the whole text in one field.

### Changed

- **Sharper small text** - Legends, keycaps, menu labels and task and plan rows no longer drop below 11px, so the pixel legend face stays crisp. Text no longer uses faked bold, and the terminal uses the same font fallbacks as the rest of the app.

### Fixed

- **Windows** - Agent jobs and their processes stop together and report CPU, workspace projects link with a junction fallback, the terminal PATH is joined per platform, and the sandbox and its palette commands are off on Windows.

## [0.9.0] - 2026-11-04

### Added

- **Send as prompt** - The new plan dialog (now "New plan or prompt") can send the text straight to the tab's agent as a prompt, for tasks that don't need a plan. Ctrl+Enter sends, Ctrl+Shift+Enter splits into chunks. Sending is off while no agent is running in the tab, so the text is never typed into a bare shell.
- **Claude start command** - Settings → Agent → Launch has a field for the command a tab starts Claude Code with, for setups where Lirah can't find `claude` and falls back to `npx`. The row shows the command Lirah uses now. Applies to agents launched after the change.

## [0.8.0] - 2026-11-03

### Added

- **Choose where the first tab opens** - When Lirah starts with no tabs to restore and no folder given on the command line, it opens no tab and asks where the first one works: pick any folder, your home folder, or a starred project. It used to open a tab in your home folder and offer the project picker on top.
- **Change an unstarted plan's git setup** - The git section of a plan no chunk has started has a `change` button. It removes the worktrees, keeps the branches and unlocks the setup, so the next send prepares it again.
- **Auto-pilot opens its own tab** - Auto-pilot and resume open a new tab in the plan's worktrees, launch Claude there and wait for it to report in, instead of asking you to do it.

### Changed

- **Auto commit recovers from failures** - If the message can't be written, the dialog opens with an empty message to write by hand. If git rejects the commit (a hook, a signing failure), the message and staged files are kept and the button reads `Retry commit`. Enter before the message is ready commits as soon as it is. The done line shows the commit's short hash, and a clean working tree reads as a quiet "nothing to commit" instead of a failure.
- **Window controls in the header** - The separate title bar is gone. Minimize, maximize and close sit in the header (at the left on macOS), and the header drags the window while they are shown. The setting is now Settings → Appearance → Window controls. The window also remembers its size, position and maximized state between launches.

### Fixed

- **Windows** - Spawned processes no longer flash a console window. Login shell scripts and the agent launch use PowerShell syntax, and plugin paths are quoted correctly for PowerShell.

## [0.7.0] - 2026-11-03

### Added

- **Tasks** - A `tasks` tab in the workspace pane keeps a backlog: one list per project and a list of global tasks shared by all projects, saved in `~/.lirah/tasks`. Alt+Q (or `:task <text>`) adds one from anywhere. Tasks have notes, reorder by dragging, and can be marked done or moved between the project and the global list. The `plan` button sends a task to the active tab's agent with a plan context in front, and asks for the plan as `<title>_plan.md` at the repo root. The task then reads `planning`, `planned` once the file is written, and links to the plan once it is imported in the plans pane.
- **Task plans split into chunks** - A task you send to plan goes straight on to the plans pane: once the agent has written the plan file and finished its turn, the plan is imported and split into chunks, with a toast to open it. The plan itself is still written with your plan context. On by default; the plan button's menu switches between *Split into chunks* and *Keep the plan file* (git repos only), and a kept file imports with `import & chunk` on the row. Sending asks first when the active tab has no agent or it is busy, so a task is never typed into a bare shell.
- **Plan contexts** - Named instructions sent ahead of a task when you plan it, such as "Create the plan with the grill-me skill". One is the default; the arrow beside `plan` picks another. Edit them from the tasks pane or Settings → Agent → Tasks.
- **`lirah update`** - Run `lirah update` to install the latest release, for user and system installs alike. It skips the install when the latest release is already installed.

## [0.6.0] - 2026-11-02

### Changed

- **Auto commit runs in the background** - Starting an auto commit no longer opens a dialog that blocks the window. The tab row shows a scanner and `commit` where the diff count sits while it stages and writes the message, so you can keep working or switch tabs. When the message is ready the scanner becomes a lit lamp and the dialog opens for review, or when you return to that tab. A failed run reads `commit failed`. Esc on the ready dialog hides it; the `commit · ready` chip in the status bar or the shortcut brings it back, and only Cancel unstages.

### Fixed

- **Plan pane scrolling** - Auto-pilot no longer scrolls the plan pane when it moves to the next chunk; only your own actions do.

## [0.5.7] - 2026-11-02

### Added

- **Calibrated figures** - Small measured drawings, in the manner of an engineering drawing, now explain the features that are hard to put in a sentence. Each replaces the text or progress bar it explains, and each falls back to that text in narrow panes:
  - FIG.06 context window, split into the last turn's cache read, cache write and input, magnified in an inset
  - FIG.09 auto-pilot loop, FIG.16 chunk ruler, FIG.20 plan timeline, FIG.21 plan branch with chunk commits and FIG.22 files by chunk
  - FIG.10 sandbox section, FIG.11 auto-merge plan with the commands it will run, FIG.12 race lanes and FIG.13 subagent fan-out
  - FIG.14 budget ruler with today's pace, FIG.15 keyboard plate for held modifiers, FIG.19 file detail levels with token counts
- **Open a tab's folder** - A folder button on each tab row, the `f` key on a focused row, and `:explore` (alias `:finder`) open the tab's project folder in the system file manager. The file manager runs outside the bubblewrap sandbox, like any app the desktop opens.
- **Figures setting** - Settings → Appearance → Figures (`:figures full|compact`). Compact keeps the previous text-only UI.
- **Fullscreen shell** - Alt+T opens a plain shell in the project directory as terminal 2, maximized to fill the window. Press Alt+T again, or exit the shell, to close it and return focus to the agent terminal. The shell is also in the terminal 2 picker and the palette (`:shell`). Like nvim and lazygit, terminal 2 runs unsandboxed. Inside Lirah, Alt+T no longer reaches readline's transpose-words.

### Changed

- **File tree** - Hidden folders sit under a labelled rule, and the md/git filter keys show how many files they match. While a filter is on, the legend reads "N of M".
- **Empty context** - With nothing attached, the context manifest shows dashed FILES and REPOS chips that jump to the pane that fills them, and the status line reads "nothing attached · prompts go as typed".
- **Confirm dialogs** - Confirmations can list the facts of what they act on, and destructive ones get a fault-coloured confirm button.
- **Menus** - Destructive items sit last, below a rule, and the focused item gets an ink outline.
- **Undo toast** - The toast's top edge drains to show the time left to undo.
- The live star in a figure glides to its next place and takes the lamps' softer glow in light themes; reduced motion snaps it.

## [0.1.13] - 2026-02-16

### Added

- **Token Usage Dashboard v2** - Complete overhaul of token analytics with comprehensive visualizations:
  - Calendar heatmap showing daily token usage patterns
  - Historical browser for exploring past sessions with detailed metrics
  - Model insights panel breaking down usage by AI model (Claude 3.5 Sonnet, GPT-4o, etc.)
  - Model pie chart for visual cost distribution
  - Project comparison tool for analyzing token usage across multiple projects
  - Session efficiency panel tracking cost per message and success rates
  - Interactive token line chart with time range filtering and cache token toggle
  - Usage summary panel with real-time statistics
  - Export functionality for generating detailed usage reports
  - Filter panel with date range, project, and model filtering capabilities

- **Flowchart Generation** - Generate visual flowcharts from natural language descriptions using Mermaid syntax. Accessible from the textarea panel to create diagrams for architecture, workflows, and processes.

- **Auto Commit** - Automatic commit generation and staging with AI assistance. Features configurable commit message templates, keyboard shortcuts in the commit dialog (Ctrl+Enter to commit, Escape to cancel), and integration with the existing git workflow.

- **Auto Changelog** - Automated changelog generation based on recent commits. Analyzes commit history and suggests changelog entries following Keep a Changelog format.

- **nvim & lazygit Shortcuts** - Quick launch shortcuts for opening neovim and lazygit directly in the current working directory. Accessible via the secondary terminal picker or dedicated keybindings.

- **Token Alert Banner** - Visual warning banner when approaching or exceeding configured token budget thresholds.

- **Token Cost Estimation** - Real-time cost estimates displayed in the textarea panel showing anticipated token usage before sending prompts.

- **Export Report Dialog** - Dedicated dialog for exporting token usage data in multiple formats (JSON, CSV) with date range and filter selection.

### Changed

- **Major App Refactoring** - Significant restructuring of React components and hooks for improved maintainability and performance
- **Improved File Context & Orchestration** - Enhanced file selection context with better state management and orchestration workflow integration
- **Token Dashboard Performance** - Optimized rendering with deferred loading, data caching, and improved chart performance
- **Splash Screen Improvements** - Enhanced loading experience with better visual feedback
- **Install Script** - Robust installation script with dependency checks, CLI symlink creation, and improved fetch handling
- **Secondary Terminal** - Better integration with quick-launch shortcuts and directory synchronization

### Fixed

- Token calculation accuracy for various file types
- Dashboard data loading and caching issues
- File tree selection state management
- Dialog focus and keyboard navigation

## [0.1.12] - 2026-02-11

### Security

- **Bubblewrap Sandbox** - Optional sandboxing for terminal sessions using bubblewrap (bwrap). Wraps the PTY shell in a Linux namespace with defense-in-depth filesystem and process isolation:
  - Read-only root filesystem (`--ro-bind / /`)
  - Read-only home directory with scoped write access to the active project, `~/.claude`, and `~/.config`
  - Isolated `/tmp` via private tmpfs
  - PID namespace isolation (`--unshare-pid`) — sandboxed processes cannot see or signal host processes
  - UTS namespace isolation (`--unshare-uts`) — hostname changes don't leak to the host
  - IPC namespace isolation (`--unshare-ipc`) — prevents shared memory attacks across boundary
  - Scoped writable paths for `~/.claude`, `~/.config`, `~/.cache`, `~/.npm`, `~/.local` — only essential directories are writable

### Added

- **Secondary Terminal** - Open a second terminal side-by-side with `Ctrl+\``. Supports launching predefined commands (lazygit, nvim, etc.) via a picker dialog. Opens in the same working directory as the primary terminal.
- **Windows Support** - Full Windows compatibility with PowerShell integration, Windows CWD detection via `sysinfo` crate, and platform-aware path handling throughout the app
- **macOS Support** - Full macOS compatibility with platform-aware PTY spawning, CWD detection via `lsof`, and conditional sandbox support (Linux-only)
- **Sandbox Toggle** - Toggle sandbox on/off from the StatusBar settings dropdown. Terminal automatically restarts with the new setting. State persisted in localStorage.
- **Sandbox Indicator** - Lock/unlock icon in the sidebar badge shows sandbox status at a glance
- **Terminal Restart on Toggle** - Toggling sandbox cleanly closes the old PTY session and spawns a fresh one with the updated config
- **Retro Theme** - New retro-inspired theme option in the theme selector
- **Compact Sections Dialog** - New dialog for selectively compacting project sections instead of the entire project at once
- **Show Dotfiles** - Dotfiles are now visible in the file tree
- **Orchestration Token Estimation** - Orchestration mode now estimates and displays the additional tokens used by workflow templates
- **Orchestration Auto-Detection** - Orchestration mode now automatically disables when a project has no `.orchestration/` folder, with updated status bar indicator

### Changed

- **Rust `fs` Module Split** - Refactored monolithic `fs.rs` into submodules (`commands`, `cwd`, `directory`, `git`, `tokens`) for better maintainability
- **Keyboard Shortcuts Dialog** - Fixed "Open Projects Palette" label to "Open Bookmarks Palette" to match actual functionality
- Renamed orchestration command from `npx claude-orchestration` to `npx agentic-orchestration`
- Consistent button styling across dialogs and panels
- Refined input background colors across all themes

### Fixed

- Slow UI when opening secondary terminal — debounced ResizeObserver callbacks, added `overflow-hidden` to primary terminal container, wrapped terminal components in `React.memo()`
- Secondary terminal now spawns in the primary terminal's working directory instead of defaulting to home
- CWD detection for sandboxed terminals by resolving bwrap's child process PID via `/proc/[pid]/task/[tid]/children`
- Leaked PTY sessions when restarting terminal by explicitly closing the old session before remounting
- Sandbox compatibility on Ubuntu
- Path normalization across platforms with new `pathUtils.js` utility module
- File tree view rendering issues on Windows (hidden/system directories, symlink traversal)
- Flat view navigation for Windows path separators
- Shell path escaping for PowerShell compatibility
- `notify` crate configuration for cross-platform support

### Dependencies

- Added `sysinfo = "0.33"` (Windows) for process CWD detection
- Updated `notify` to use default features for cross-platform support

## [0.1.11] - 2026-02-07

### Added

- **Element Picker** - Select specific code elements (functions, components, classes, hooks) from files instead of entire files. Features Python parser via rustpython-parser, enhanced JS/TS symbol extraction, and interactive dialog with bulk selection capabilities.
- **@-Mention File Search** (`@` in textarea) - Type `@` in the textarea to search and insert file paths inline. Fast recursive search with keyboard navigation.
- **Initial Project Dialog** - On launch, presents bookmarked projects for quick selection with keyboard navigation and auto-launch into Claude mode.
- **Enhanced Compact Project** (`Ctrl+Shift+P`) - Extended project compaction with Python support and useEffect hook detection. Generate intelligent representations of your entire project optimized for token efficiency.
- **Theme System** - New theme configuration with Catppuccin Mocha dark theme and Typestar-OCR font support.
- **File Groups** - Save and restore frequently used file selections. Groups are persisted in localStorage and filtered by current project path.
- **Token Usage Display** - Real-time session token usage (input/output) shown in the status bar, polling Claude Code's session files every 5 seconds.
- **Last Prompt Restoration** (`Ctrl+Shift+Z`) - Restore your previous prompt when the textarea is empty.
- **Token Benchmarking Tools** - Scripts for measuring and comparing token improvements.
- **Install Dependencies Script** - New `scripts/install-deps.sh` to simplify dependency setup.

### Changed

- Enhanced JavaScript/TypeScript symbol extraction and new Python symbol parser for better code analysis
- Improved detection for React hooks, custom hooks, classes with decorators, and TypeScript interfaces
- Better handling of file and element selection states with enhanced clearing functionality
- Improved parsing error management with better fallback behavior for unparsable files
- Keyboard shortcuts dialog layout and styling improvements
- Initial project dialog styling with dashed borders, selected item outline, and keyboard hints
- File tree visual hierarchy with better spacing, compact node heights, and refined git badge integration
- Terminal focus indicator with ring border outline
- Element picker integration with search icon buttons for parseable files in Claude mode
- Dialog layout spacing, button layout, and loading states
- Smoother transitions, better hover states, and improved checkbox styling
- Consistent font sizing using CSS variables and improved line heights
- Consistent dashed border styling across dialogs and panels

### Fixed

- Git diff mismatch between git status and displayed diffs
- Claude project path parsing and detection
- Babel symbol parser for extracting function signatures
- Token estimation and formatting
- Template selector functionality issues
- Dependency installation issues
- @-mention modal selection and search behavior
- Scrollbar styling
- Handling of large files with forced grep

### Dependencies

- Added `rustpython-parser = "0.4"` for Python code parsing capability

## [Unreleased]

## [0.57.0] - 2026-12-01

## [0.1.9] - 2025-01-15

Initial tracked release.

### Added

- Embedded terminal with PTY support
- File browser sidebar with bidirectional sync
- Prompt textarea for multi-line prompts
- File context selection (modify, do-not-modify, use-as-example)
- Smart token optimization for JS/TS files
- Prompt templates
- Git filter mode
- Claude orchestration workflow templates
