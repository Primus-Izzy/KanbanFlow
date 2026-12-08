# KanbanFlow test report

Version 1.1.0, tested 2026-12-08. This version starts from the owner's August 2026 revision (manifest, WIP enforcement modes, swimlanes, lead and cycle time from the Activity Log, filter bar, Add Board dialog, formula-injection guard) and adds the fixes and the missing features of an independent review of the January code.

## How it was tested

| Layer | Command | What it covers | Result |
|---|---|---|---|
| Static checks | `npm run check` (also part of `npm test`) | Syntax, sidebar to server wiring, menu handlers, Apps Script API usage typechecked against `@types/google-apps-script`, manifest scopes, inline handlers, unescaped `innerHTML` | 0 errors, 0 warnings |
| Runtime smoke tests | `npm test` | The add-on loads, `onOpen` builds the menu in `AuthMode.NONE` and `FULL`, `onInstall` works, every menu item runs on a sample spreadsheet, alone and one after another | pass |
| Unit tests | `npm test` (`test/kanbanflow.test.mjs`) | 20 tests, listed below | 20/20 pass |
| Browser tests | `npm run test:ui` | The generic walk opens every dialog and sidebar (board, Add Task, Add/Edit Board, Assign Tasks, Analytics, Manage Members, Activity Log, Settings), fills the forms and clicks every button; `test-ui/board-flows.test.mjs` drives the board with real data (2 tests) | pass |
| The owner's checkers | `tools/*.js` of the August revision on the final `src/` | see "The owner's checkers" | clean, with two false positives explained |

Totals: `npm test` 40 tests, 40 pass, 0 fail; `npm run test:ui` 11 tests, 11 pass, 0 fail.

### Unit tests (`test/kanbanflow.test.mjs`)

1. **Setup** creates the four sheets, a default board and the current user as owner; running it again duplicates nothing.
2. **Reading** on a fresh spreadsheet creates no sheets; adding a task without a board explains what is missing.
3. **createTask** validation (title, calendar date, hours, column, assignee email); due dates stored as dates in the spreadsheet's time zone; `=IMPORTXML(...)` stored as text; labels de-duplicated.
4. **Task IDs** count up from the highest existing ID (including 1.0.0-style IDs) and never collide.
5. **Board payload** is plain data (no `Date`), with due-date status computed in the spreadsheet's zone (tested in Asia/Tokyo).
6. **Selected board, then the default board** from Settings is shown; unknown default boards are rejected.
7. **Completed Date** is set on entering Done, cleared on leaving it; a move to the same column changes and logs nothing.
8. **WIP modes**: warn (the default) allows the move and returns `wipExceeded`, the column, limit, count and a warning; block refuses with the same details for a move, a create and a column change in the task dialog and leaves the card where it was; off only counts; unknown modes are rejected.
9. **updateTask** changes only editable fields; archiving hides a task but keeps its row.
10. **Editing a board** renames columns together with their tasks, moves tasks out of removed columns, keeps completed tasks completed, rejects duplicate names and bad WIP limits, archives.
11. **Team members**: email validation, no duplicates (case-insensitive), role change, removal and re-adding.
12. **assignTasks** and the workload numbers; activity entries with ISO timestamps.
13. **Analytics**: burndown, velocity with no gap between weeks, days to done, a task due today is not overdue.
14. **Reordered columns, extra user columns and rows typed by hand** (board name instead of ID, blank status).
15. **1.0.0 sheets** are adopted only if their header row matches exactly; a user's own `Activity Log` sheet is never touched.
16. **Task IDs are never reissued**, even after the highest row is deleted, and a create that fails validation does not use up an ID.
17. **Settings**: defaults, validation, merging (keys not sent keep their value), unreadable JSON, auto-assign.
18. **Swimlanes** by assignee (names from the member list), priority (most urgent first) and first label (case-insensitive), the empty lane last, every card in exactly one lane, an empty board.
19. **Lead and cycle time** from back-dated Activity Log rows: average, median, fastest, slowest and sample size; no history gives `sampleSize: 0` and no figures; the start column setting and the fallbacks for an unknown start column or board.
20. **Data from the August 2026 revision** (ISO text timestamps, `Team Members` and `Activity Log` sheets, free-text `Moved from X to Y` rows including a column called "Ready to Ship to Done") loads, is adopted and measured, and new tasks continue the ID sequence.

### Browser flows (`test-ui/board-flows.test.mjs`)

1. **The board**: drag a card into Done, edit a task (due date, assignee), add a task from a column, search with "Showing 1 of 3 cards", filter by assignee, archive, switch boards; titles with HTML stay text.
2. **Swimlanes, WIP and the flow tab**: lane headers with counts, the WIP badge counting the whole column, a blocked move leaves the card in place and keeps a dismissible banner, warn mode moves it and shows an amber banner, a task whose ID is `x');window.pwned=1;//` is shown and opened without running anything, and the menu item Analytics > Lead and Cycle Time opens the tab (empty history message, then a measured lead time with its sample size).

## What the owner's version had already fixed

Of the 28 bugs of the independent review, the owner's revision had fixed 5; 23 were still present (counting partial fixes as present):

| # | Bug | Their fix | Decision |
|---|---|---|---|
| 1 | Menu items for functions that do not exist | The four menu items were removed (Code.gs:70-82) | Their fix removed the features; the review's implementation of **Assign Tasks** and of the analytics (Burndown, Velocity, Team Performance) is kept and ported, see "Features ported" |
| 2 | Five dialogs whose HTML did not exist | `AddTask`, `AddBoard`, `TeamManagement`, `ActivityLog`, `Settings` written | Kept the files and their roles; the review's dialogs replace their contents (see below), keeping every control theirs had |
| 6 | Search never filtered | `visibleTasks()` (KanbanBoard.html:1036) | Kept (the same behaviour exists in the merged board) |
| 7 | Filters, Analytics and Create Board said "coming soon" | Filter bar (KanbanBoard.html:1466-1522), Add Board button (1524), flow metrics (1533) | Kept: filter bar with the "Showing N of M cards" note, Add Board, flow metrics (now a tab of the Analytics dialog) |
| 13 | Random task IDs | `generateTaskId` with a counter that never decreases (Code.gs:1470) | Kept in the `TASK-000001` format; in the merged code the counter is only advanced after the row is written, so a create that fails validation does not use up an ID (unit test 16) |

## Bugs still present in the owner's version (fixed)

Their file:line refers to `/home/user/gsheet/KanbanFlow/` as received. Where the symptom was reproduced in the mock with their code it says so.

| # | Where (owner's) | Symptom | Fix |
|---|---|---|---|
| 3 | Code.gs:75, 1713-1734 | **Refresh Board** was rewired to an alert that always says "Done." although nothing is refreshed (the board is a dialog) | Menu item removed again; the board has its own Refresh button |
| 4 | Code.gs:477-501, 1676-1703 | `getTasks` returned `Date` cells (due dates), so `getKanbanFlowData` reached the board as `null` as soon as one task had a due date and the board never loaded (reproduced) | All dialog data is plain: dates as ISO text plus formatted labels |
| 5 | Code.gs:1676, KanbanBoard.html:1318-1328 | `getKanbanFlowData()` ignored the selected board: switching boards always snapped back to the default board | `getKanbanFlowData(boardId)`; the page remembers the selection |
| 8 | Code.gs:342-417 | Completed Date was never cleared when a task left Done (reproduced: still set after reopening) and a move to the same column logged a fake move | `completionChanges_`; same-column move is a no-op |
| 9 | Code.gs:52, 1228 | Only columns named "done" or "completed" counted as done: other boards never recorded completions and had no flow metrics | A column named Done, Completed, Complete, Closed or Finished, else the board's last column; the flow metrics use it too |
| 10 | Code.gs:1053-1078 | Velocity weeks were `[now-6d, now]`, `[now-13d, now-7d]`: one day between weeks belonged to no week | Calendar days in the spreadsheet's zone without gaps |
| 11 | Code.gs:990-995, KanbanBoard.html:1397 | A task was overdue from midnight at the start of its due day | Overdue means the due date is before today |
| 12 | Code.gs:1039, 1072, KanbanBoard.html:1168, 1357-1359 | Burndown, velocity and the cards computed days in UTC or the browser's zone (`toISOString`, `toLocaleDateString`) | All day logic on the server in the spreadsheet's zone |
| 14 | Code.gs:1517-1535 | `updateTaskAnalytics` grew a per-day map in one document property that nothing read (it would hit the 9 KB limit and then fail silently) | Removed |
| 15 | Code.gs:21-22, 1501-1511 | Reads created sheets as a side effect (reproduced: a read added three sheets), and the generic names `Team Members` and `Activity Log` could be the user's own sheets, which KanbanFlow then wrote into | Reads create nothing; sheets are `KanbanFlow Members` and `KanbanFlow Activity`; a sheet with the old name is adopted (renamed) only when its header row matches exactly, so the owner's existing data keeps working |
| 16 | Code.gs:287-306, 376-386, 442-454 | Rows were appended in a fixed column order while reads used the headers, and every update rewrote the whole row with `setValues` (formulas in user columns became values) | Values are placed by header name; updates write only the changed cells |
| 17 | Code.gs:425-470 | `updateTask` wrote any column with any value (reproduced: `ID` replaced, `Title: '=1+1'` became a formula) and was unreachable from the UI (task details were read-only) | Only editable fields, validated; the board's task dialog edits and archives |
| 18 | Code.gs:830-860 | Team members: no email validation, duplicates allowed (reproduced) | Validation, case-insensitive duplicates, re-adding |
| 19 | whole file | No `LockService`: simultaneous creates or edits could take the same ID or overwrite each other | Every change runs under the document lock |
| 20 | Code.gs:447 | The formula guard covered the create paths but not `updateTask`; text such as `1/2` still became a date | `asText_` on every text write |
| 21 | Code.gs:53-61, 1583-1589 | `autoAssign`, `notifications` and `theme` were saved and never used; `getAnalytics()` parsed JSON without a guard | `autoAssign` works; the unused settings are removed |
| 22 | KanbanBoard.html:1148-1149 | Cards used `onclick="showTaskDetails('${escapeHtml(task.id)}')"`: `escapeHtml` turns `'` into `&#39;`, which the browser decodes back to `'` inside the attribute, so an ID typed into the sheet as `x');...//` runs as script (the owner's `xss.js` treats a call result as safe and misses it) | `data-` attributes and event delegation; regression test with such an ID |
| 23 | KanbanBoard.html:810-820, Code.gs:276, 342-417 | The in-board Add Task form offered the five default columns on every board, `createTask` defaulted to a column called "Backlog" and `moveTask` accepted any column name: tasks could land in a column the board does not have and vanish | Columns come from the board and are validated; tasks in an unknown column are shown in an "Other columns" lane |
| 24 | KanbanBoard.html:1370-1385 | Statistics counted only columns named "done" and "in progress" and called `.toLowerCase()` on non-text values | Statistics come from the server |
| 25 | KanbanBoard.html:755-758, 1439-1444 | The loading indicator was inside the board and destroyed by the first render | Separate loading indicator |
| 26 | KanbanBoard.html:162-166, 762 | 300 px columns pushed the last column off-screen and the floating statistics box covered it | Flexible columns; statistics in the toolbar |
| 27 | all `.html` files | Google Fonts and Font Awesome were loaded from third-party CDNs | System fonts and text labels; no external requests |
| 28 | Code.gs:90 | Opening the board evaluated `getKanbanFlowData()` into a template variable that the page ignored, then loaded it again | Removed the duplicate load |

## New bugs found in the owner's version (fixed)

| # | Where (owner's) | Symptom | Fix |
|---|---|---|---|
| N1 | Code.gs:1631, 1643, 1658 | `showTeamManagement`, `showActivityLog` and `showSettings` called `setWidth(700)`, `setWidth(600)`, `setWidth(500)` on sidebars: Apps Script sidebars are always 300 px wide, so the layouts built for 500-700 px were cramped | Sidebars designed for 300 px |
| N2 | Code.gs:1572-1581 | `saveSettings` stored whatever it received (unknown board, any start column, wrong types) | Validation of every key; unknown values are rejected with a message |
| N3 | Code.gs:653-658 | Assignee swimlanes matched members by exact email, so `Bob@Example.com` was labelled with the email and not the member's name | Case-insensitive matching (and one lane per email regardless of case) |
| N4 | Code.gs:456-458, 1319-1453 | A column change made through `updateTask` was logged as `task_updated` ("Updated fields: Column"), not as a move, so the lead and cycle time could not see it, and the log row held no from/to columns | A column change in the task dialog logs the same `task_moved` row as a drag

## Features of the owner's version

Kept: **WIP enforcement modes** (`block`, `warn`, `off`; default `warn`) with the structured refusal and warning fields (`wipExceeded`, `wipMode`, `column`, `limit`, `current`), the persistent banner and the board-wide WIP badge text; **swimlanes** by assignee, priority or first label with lane headers and counts; **flow metrics** (lead time and cycle time from the Activity Log with sample sizes, the start column setting, the legacy free-text move rows, `parseActivityDetails`), the quoted activity detail formats, **filter bar** by assignee and priority with a count of hidden cards, **Add Board** from the board, `onInstall`, and the TASK-000001 ID format. Unit tests 8, 16-20 and browser flow 2 cover them.

Changed: the flow metrics moved from a modal on the board's Analytics button into a tab of the Analytics dialog (the button now opens the Burndown tab; the menu has Analytics > Lead and Cycle Time); the done column used by the flow metrics is the board-aware one of finding 9; the Settings controls moved to a 300 px sidebar and gained the cycle time start column list of the chosen board.

## Features ported from the independent review

Create/Edit Board dialog with templates and a column editor (name, colour, WIP limit, order); editing and archiving tasks; Assign Tasks dialog with workload; Manage Members with roles; Activity Log with filters; Analytics dialog (Burndown, Velocity, Team Performance); an "Other columns" lane; multiple boards with a selector; Settings with default board and auto-assign; per-header column access; `userinfo.email`-only identity.

## Removed from the owner's version

- The **Refresh Board** menu item and `refreshBoardDataFromMenu` (finding 3): it alerted "Done." without doing anything.
- `updateTaskAnalytics`, `getAnalytics`, `saveAnalytics` and the `kanbanflow_analytics` property (finding 14), and the `notifications` and `theme` settings (finding 21).
- `getTasks`, `getBoards`, `getTeamMembers` and `getBoardAnalytics`: nothing calls them any more (the owner's `dead.js` flags them); the dialogs use `getKanbanFlowData`, `getTaskFormData`, `getAnalyticsData` and the other loaders.
- Google Fonts and Font Awesome (finding 27).

## The owner's checkers

Run on the final `src/` laid out as their root: `wiring`, `smoke`, `xss`, `honesty`, `callgraph`, `scopes`, `apisig`, `run`, `idtest`, `crud`, `formula`, `injection`, `undo`, `logic`, `tz`, `locale`, `silent`, `stub`, `dead`, `blast`: clean (`idtest` cannot call `generateTaskId_` because it needs arguments; `crud` is told "no board" for `createTask`, which is validation working). Disagreements, both false positives of the checkers:

- `ux.js` reports `WIDE-TABLE` for `AddBoard.html` (4 columns) and `TaskAssignment.html` (5 columns) "in a 300px sidebar". They are modal dialogs 700 and 860 px wide; the checker only recognises `createTemplateFromFile('Name')` followed by `showModalDialog` within 500 characters, and KanbanFlow opens its dialogs through the helper `showModal_(file, ...)`. The tiny fonts it reported (10 px) were raised to 11 px.
- Before the fix, `callgraph.js` read the regular expression `/^([\s\S]+?) to ([\s\S]+)$/` in the legacy-move parser as a call to `to(`; the parser now splits with `indexOf(' to ')`.

## Known limitations

- Roles (Owner, Admin, Member, Viewer) are labels only; access to the data is controlled by the spreadsheet's sharing settings.
- The board does not update live when someone else changes it; use **Refresh**.
- No email notifications or calendar integration (the design specs list these as future work).
- Very large boards (thousands of tasks) load more slowly because each dialog reads the KanbanFlow sheets in full.
- Due dates typed by hand as text other than `YYYY-MM-DD` are shown as typed and are not used for overdue checks.
- Archived boards and tasks can be restored by editing the sheet (`Active` = TRUE, `Status` = active); there is no restore button.
- Lead and cycle time need Activity Log history written by version 1.1.0 or by the August 2026 revision; tasks that were created or moved by editing the sheet by hand are not in the log and are left out (the sample size says how many tasks each figure uses).
- With the default WIP mode `warn`, a column can go over its limit; choose `block` in Settings to prevent it.

## Manual checklist for real Google Sheets

1. Install the test deployment, open a new spreadsheet, and check **Extensions > KanbanFlow** shows all menu items (including Analytics > Lead and Cycle Time and no Refresh Board) before authorizing.
2. Run **Setup KanbanFlow**: four sheets appear, the board opens with five columns, you are listed in Manage Members. Run it again: nothing is duplicated.
3. Add a task with a due date of today from the board and one from **Quick Actions > Add Task**: both appear; today's task says *Due today*; the sheet shows the dates in the spreadsheet time zone. (The board used to stay empty once a task had a due date.)
4. Drag a task to Done and back: the Completed Date cell fills, then empties.
5. Edit a task title to `=1+1` in the task dialog: the sheet shows the text `=1+1`, not 2.
6. In Settings set WIP limit enforcement to **Block**, fill a column to its limit and drag one more card in: a red banner stays until dismissed and the card does not move. Switch to **Warn**: the card moves and an amber banner appears. Switch to **Off**: no banner; the column badge still shows the count.
7. In Settings choose **Swimlanes: Assignee**: the board splits into lanes with task counts; WIP badges still count the whole column.
8. Move a task To Do > In Progress > Done through the board, then open **Analytics > Lead and Cycle Time**: lead and cycle time appear with a sample size of 1. Change the start column in Settings and reopen: the basis text changes.
9. Create a board from the *Simple* template, switch to it and back; the board you switched to stays selected after a refresh.
10. Edit the board: rename *Doing* to *In flight*; its tasks follow.
11. Add a team member, assign two tasks in **Assign Tasks**, check the workload chips and the Activity Log (move rows read `Moved from "A" to "B"`).
12. Open the Burndown, Velocity and Team Performance menu items; each opens on its tab.
13. Open the board in two browser windows and move different tasks at the same time: both changes are kept.
14. Open a spreadsheet written by the August 2026 revision (sheets `Team Members` and `Activity Log`): after the first use they are renamed to `KanbanFlow Members` and `KanbanFlow Activity` with their rows intact.
15. Live-test findings that apply: every menu item that does work reports its outcome (the only message-only item, Setup, alerts), editing a task does not turn formulas in other columns into values, and a text starting with `=` stays text.
