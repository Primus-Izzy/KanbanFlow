# Changelog

## 1.1.0 - 2026-12-08

### Fixed

- The board stopped loading as soon as any task had a due date (dates cannot be sent to dialogs); all dialog data is now plain text and numbers.
- Switching boards always jumped back to the first board.
- Search did not filter the board.
- Moving a task out of Done kept its completed date, so reopened tasks still counted as completed and never became overdue. Moving a task to its own column logged a fake move.
- Boards without a column named "done" or "completed" never recorded completions; the done column is now the one named Done, Completed, Complete, Closed or Finished, or else the last column.
- Velocity skipped one day between consecutive weeks; tasks finished on that day were never counted.
- Tasks were overdue from the start of their due day; dates and chart labels used UTC or the browser's time zone instead of the spreadsheet's.
- Task IDs could collide when two people created a task at the same moment (the ID was read and used without a lock) and an ID was lost when a task failed validation after its ID had been counted. IDs are `TASK-000001`, `TASK-000002`, ... counting up from the highest of the existing IDs and a counter that never decreases, and are issued under the document lock.
- Opening a dialog created the KanbanFlow sheets as a side effect, and the generic sheet names `Team Members` and `Activity Log` could be a user's own sheets, which KanbanFlow then wrote into.
- New rows were written in a fixed column order, so reordering columns in the sheet scrambled new tasks. Updates no longer rewrite whole rows, so formulas in your own columns are kept.
- Text starting with `=` was stored as a formula when a task was edited; text such as `1/2` became a date. All free text is stored as text.
- Task updates could overwrite any column, including ID and status.
- Team members could be added twice or with an invalid email address.
- Simultaneous edits by two people could overwrite each other (changes now run under a document lock).
- Task IDs were pasted into inline `onclick` JavaScript (`showTaskDetails('...')`): an ID typed into the sheet as `x');...//` ran as script on the board. Cards and buttons now read their IDs from `data-` attributes. Board, column, task and member names are escaped everywhere.
- The Add Task form offered the default columns on every board.
- Statistics crashed on non-text column values; the loading indicator disappeared after the first load.
- The Done column was off-screen in the board dialog and the statistics box covered the last column.
- Unreadable settings broke every dialog. The `autoAssign` setting did nothing; it now assigns a new task without an assignee to its creator.

### Added

- **Add Task** dialog (Quick Actions) for adding a task to any board.
- **Create Board** dialog with templates and a column editor (name, colour, WIP limit, order), and **Edit Board** from the board: renamed columns keep their tasks; boards can be archived.
- Editing and archiving tasks from the board; tasks in a column the board does not have are shown in an "Other columns" lane.
- Assignee and priority filters on the board, with a note of how many cards they hide.
- **WIP limit enforcement modes** (block, warn, off) with a banner that stays until dismissed, WIP badges that count the whole column, and a structured result (`wipExceeded`, `column`, `limit`, `current`) for blocked and warned moves.
- **Swimlanes** by assignee, priority or label.
- **Lead time and cycle time** from the Activity Log (average, median, fastest, slowest and sample size), a start column setting, and the Analytics > Lead and Cycle Time menu item.
- **Assign Tasks** dialog with per-person workload and bulk saving.
- **Manage Members** sidebar (add, change role, remove, re-add).
- **Activity Log** sidebar with filters.
- **Analytics** dialog with Burndown, Velocity, Team Performance and Lead & Cycle Time tabs (open by the four Analytics menu items or the board's Analytics button).
- **Settings** sidebar: board to open first, WIP limit enforcement, swimlane grouping, cycle time start column, assign new tasks to their creator.
- `onInstall`, `appsscript.json` with the narrowest scopes, and unit and browser tests.

### Changed

- The sheets for members and activity are named `KanbanFlow Members` and `KanbanFlow Activity`. A 1.0.0 `Team Members` or `Activity Log` sheet is renamed automatically when its header row is exactly KanbanFlow's.
- Dates (due, created, updated, completed, joined, activity time) are stored as real date values instead of ISO text.
- The dialogs use system fonts and text labels instead of Google Fonts and Font Awesome, so they make no third-party requests.
- The menu is built with `createAddonMenu()` so it appears under Extensions.
- Activity entries for task creation and moves are written as `Created task "..." in column "..."` and `Moved from "..." to "..."` so that the flow metrics can read them; rows written by earlier versions in the free-text form are still understood.
- The analytics key figure "cycle time" is now called *average days to done* (creation to done); *lead time* and *cycle time* are the Activity Log measures.

### Removed

- **Quick Actions > Refresh Board** menu item: it fetched the board data and then only showed "Done." in an alert, because the board is a dialog that cannot be refreshed from the menu. Use the Refresh button inside the board.
- The daily task counters stored in document properties: nothing read them, and they would have outgrown the property size limit. Analytics are calculated from the task rows.
- The unused `notifications` and `theme` settings, and the unused reader functions `getTasks`, `getBoards`, `getTeamMembers` and `getBoardAnalytics` (the dialogs read their data through `getKanbanFlowData`, `getTaskFormData`, `getAnalyticsData` and the other dialog loaders).

## 1.0.0

- Original release: Kanban board dialog with drag and drop, task creation, setup of the KanbanFlow sheets, default board and team member.
