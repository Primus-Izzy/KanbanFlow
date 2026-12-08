# KanbanFlow

**Kanban boards that live in your Google Sheets spreadsheet: drag tasks between columns, group them in swimlanes, enforce WIP limits, assign them to your team and track progress with burndown, velocity, lead time and cycle time.**

**Author:** [Isreal Oyarinde](https://github.com/Primus-Izzy)
Repository: <https://github.com/Primus-Izzy/KanbanFlow> · Website: <https://primus-izzy.github.io/KanbanFlow/>

## Features

- **Kanban board dialog**: tasks shown as cards in columns. Drag a card to another column to move it, or click it to edit it. Each card shows priority, assignee, due date (with *Overdue*, *Due today* and *in N days* hints) and labels.
- **Several boards per spreadsheet**: switch boards from the board header. Create boards from a template (*Software development*, *Simple*, *Content pipeline*) or define your own columns, colours and WIP limits.
- **Edit boards later**: rename, recolour, reorder, add or remove columns. Renamed columns keep their tasks; tasks in a removed column move to the first column. Boards can be archived.
- **Tasks**: title, description, column, priority, assignee, due date, estimated and actual hours, labels. Edit or archive any task from the board. Archived tasks stay in the sheet with status `archived`.
- **Search and filters**: search titles, descriptions, IDs and labels; filter by assignee or priority. The board says how many cards the filters hide ("Showing 3 of 12 cards").
- **WIP limits**: columns show how close the whole column is to its limit. Settings > *WIP limit enforcement* chooses what happens when a card would exceed it: *Block the move*, *Warn but allow it* (the default) or *Off* (show the count only). A refused move leaves the card where it was and keeps a banner on screen until you dismiss it; a warning does the same in amber.
- **Swimlanes**: Settings > *Swimlanes* groups the board into horizontal lanes by assignee, priority or label (a card sits in the lane of its first label). WIP badges still count the whole column, and each lane header shows its own task count.
- **Completion tracking**: moving a task into the done column records its completion time; moving it out clears it. The done column is the one named Done, Completed, Complete, Closed or Finished, or else the board's last column.
- **Team**: keep a list of team members (name, email, role), see each person's open tasks, and assign or reassign many tasks at once in the **Assign Tasks** dialog.
- **Activity log**: every change made through KanbanFlow is recorded with who made it and when.
- **Analytics**: open tasks over the last 30 days (burndown), tasks completed per week over the last 12 weeks (velocity), the average days from creation to done, overdue counts, tasks per column, and a per-person table of open work, completed tasks, hours and days to done.
- **Lead time and cycle time**: measured only from the transitions recorded in the Activity Log (lead time: creation to the first move into the done column; cycle time: the first move into the *start column* to that move). Tasks whose history is not in the log are left out, every figure shows its sample size, and nothing is estimated. The start column defaults to the first column after the backlog and can be chosen in Settings.
- **Settings**: board to open first, WIP limit enforcement (block, warn, off), swimlane grouping, the cycle time start column, and assigning new tasks to their creator.
- **Your data stays a spreadsheet**: everything is stored in four sheets (`KanbanFlow Tasks`, `KanbanFlow Boards`, `KanbanFlow Members`, `KanbanFlow Activity`). Columns are found by their header, so you can reorder them, add your own columns, sort and filter.

## Install

**Google Workspace Marketplace:** coming soon.

### Try it from source

**(a) Without any tools**

1. Create a new Google Sheets spreadsheet.
2. Open **Extensions > Apps Script**.
3. In **Project Settings** (gear icon), tick **Show "appsscript.json" manifest file in editor**.
4. For every file in [`src/`](src/), create a file with the same name in the editor and paste its contents:
   `Code.gs` (script file), `appsscript.json` (replace the existing one), and the HTML files
   `KanbanBoard`, `AddTask`, `AddBoard`, `TaskAssignment`, `TeamManagement`, `ActivityLog`, `Analytics`, `Settings` and `Styles`
   (**+ > HTML**, enter the name without `.html`).
5. Save, then reload the spreadsheet. The menu appears under **Extensions** (as **KanbanFlow** once installed as an add-on; a script added this way may show it under the project's name).
6. The first time you use a menu item, Google asks you to authorize the script.

**(b) With [clasp](https://github.com/google/clasp)** (Node.js 20 or later)

1. Turn on the Apps Script API at <https://script.google.com/home/usersettings>.
2. In this folder run:
   ```bash
   npm install
   npm run deploy -- login
   npm run deploy -- setup
   npm run deploy -- push
   ```
3. Open the project (`npm run deploy -- open`, or <https://script.google.com>) and choose **Deploy > Test deployments > Install**, then open a spreadsheet and use **Extensions > KanbanFlow**.

## Usage

1. Open **Extensions > KanbanFlow > Setup KanbanFlow**. This creates the four KanbanFlow sheets, a *Default Project Board* (Backlog, To Do, In Progress, Review, Done) and adds you as the first team member, then opens the board. Running it again is safe; it only adds what is missing.
2. **Open Kanban Board** shows the board. Use **+ Add Task** (or the **+** at the top of a column) to create a task. Drag cards between columns, click a card to edit or archive it, and use the search box and filters to narrow the board.
3. **Quick Actions > Add Task** opens a small form to add a task to any board without opening the board.
4. **Quick Actions > Add Board** creates a board. Pick a template, then rename columns, change colours, set WIP limits (empty means no limit), reorder or remove columns. On the board, **Edit Board** changes an existing board or archives it.
5. **Team > Manage Members** adds people (name, email, role), changes roles and removes members. Roles are labels for your team; who can open or edit the spreadsheet is controlled by the spreadsheet's **Share** settings.
6. **Team > Assign Tasks** lists the open tasks of a board with an assignee menu per task and each person's current workload. Change as many as you like, then click **Save Assignments**.
7. **Team > Activity Log** shows the latest changes, newest first, filterable by tasks, boards, team and settings.
8. **Analytics > Burndown Chart / Velocity Report / Team Performance / Lead and Cycle Time** open the analytics dialog on that tab. **Back to Board** returns to the board.
9. **Settings** chooses the board that opens first, how WIP limits are enforced, the swimlane grouping, the cycle time start column, and whether tasks created without an assignee go to their creator.

Dates are shown in the spreadsheet's time zone (**File > Settings > Time zone**).

## Permissions

| Scope | Why |
|---|---|
| `https://www.googleapis.com/auth/spreadsheets.currentonly` | Read and write the KanbanFlow sheets in the spreadsheet where you use the add-on (no other files). |
| `https://www.googleapis.com/auth/script.container.ui` | Show the KanbanFlow menu, dialogs and sidebars inside Google Sheets. |
| `https://www.googleapis.com/auth/userinfo.email` | Read your email address to record who created a task, who made each change in the activity log, and to add you as the first team member. |

## Privacy

KanbanFlow stores all data in the spreadsheet you use it in (the four KanbanFlow sheets) and its settings in that spreadsheet's document properties. Nothing is sent outside your Google account: the add-on calls no external services and its dialogs load no third-party scripts, fonts or images. Your email address is only written into the spreadsheet (as task reporter, activity log user and team member).

## Development

```bash
npm install
npm test          # static checks, runtime smoke tests and unit tests (node:test)
npm run test:ui   # renders every dialog and sidebar in headless Chromium and clicks through it
npm run check     # readable static-check report
```

`npm run test:ui` needs Chromium for Playwright: `npx playwright install chromium`.

Layout:

- `src/` - the add-on: `Code.gs` (server code), the HTML dialogs and sidebars, `Styles.html` (shared CSS) and `appsscript.json`.
- `test/` - static, smoke and unit tests (`kanbanflow.test.mjs`), run against an in-memory Apps Script mock.
- `test-ui/` - browser tests.
- `tools/` - the Apps Script mock (`gas-mock`), the static checker, the browser harness and the clasp deploy helper.
- `specs/` - the original design documents. They describe a much larger long-term vision; this README describes what the add-on does today.

See [TESTING.md](TESTING.md) for the test report and [CHANGELOG.md](CHANGELOG.md) for changes.

## Contributing

Issues and pull requests are welcome on GitHub: <https://github.com/Primus-Izzy/KanbanFlow/issues>. Please run `npm test` and `npm run test:ui` before opening a pull request.

## License

MIT - see [LICENSE](LICENSE).
