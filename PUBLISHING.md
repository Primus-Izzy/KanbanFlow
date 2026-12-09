# Publishing KanbanFlow on the Google Workspace Marketplace

This guide takes KanbanFlow from this repository to a public listing on the
[Google Workspace Marketplace](https://workspace.google.com/marketplace). Steps 1 to 3 are done once
per Google account; the rest once per add-on. Google's reference:
[Publish an add-on](https://developers.google.com/workspace/add-ons/how-tos/publish-add-on-overview),
[Configure the Marketplace SDK](https://developers.google.com/workspace/marketplace/enable-configure-sdk),
[Create a store listing](https://developers.google.com/workspace/marketplace/create-listing).

**OAuth verification needed:** yes, sensitive-scope verification (free; Google asks for a demo video and it typically takes up to about 10 days).
Check the classification Google shows for each scope on the consent screen's Data Access page; it is authoritative.

## 1. Prepare your computer (once)

1. Install [Node.js](https://nodejs.org) 22 or later and [Git](https://git-scm.com).
2. Turn on the Apps Script API for your Google account: <https://script.google.com/home/usersettings>.
3. In this folder: `npm install`, then `npm run deploy -- login` (opens a browser to sign in).

## 2. Website and domain (once for all add-ons)

The listing needs a homepage, privacy policy, terms of service and support URL. They are already
written for KanbanFlow and served by GitHub Pages:

| Page | URL |
|---|---|
| Homepage | https://primus-izzy.github.io/KanbanFlow/ |
| Privacy policy | https://primus-izzy.github.io/KanbanFlow/privacy.html |
| Terms of service | https://primus-izzy.github.io/KanbanFlow/terms.html |
| Support | https://github.com/Primus-Izzy/KanbanFlow/issues |

They are published from the `Primus-Izzy.github.io` repository (Settings > Pages > Deploy from
branch `main`, folder `/`). For the OAuth consent screen, Google must see that you own the domain:
in [Google Search Console](https://search.google.com/search-console) add the URL-prefix property
`https://primus-izzy.github.io/`, choose *HTML file* verification, and put the downloaded file in `publish/site-extra/` of
the GSheet-Addons repository (the website is rebuilt from that repository each time it is published,
so a file committed straight to `Primus-Izzy.github.io` would be removed). Once the website has been
published again with the file, press Verify. One verification covers all add-ons.

## 3. Create the Apps Script project

```bash
npm run deploy -- setup
npm run deploy -- push
```

`setup` creates a standalone Apps Script project called "KanbanFlow" and writes `.clasp.json`
(keep it; it is ignored by git). To try the add-on before publishing: `npm run deploy -- open`, then
in the Apps Script editor **Deploy > Test deployments > Install**, open any spreadsheet and use
**Extensions > KanbanFlow**.

## 4. Google Cloud project

1. In the [Google Cloud console](https://console.cloud.google.com/projectcreate) create a project
   named `kanbanflow`. Note its **project number** (Dashboard).
   Publishing needs this *standard* project; the default one Apps Script creates cannot be used.
2. In the Apps Script editor: **Project Settings > Google Cloud Platform (GCP) Project > Change
   project**, paste the project number, and confirm.

## 5. OAuth consent screen (Google Auth Platform)

In the Cloud console open **Google Auth Platform** (formerly *OAuth consent screen*):

- **Branding**: App name `KanbanFlow` (50 characters max, must not contain "Google"); user support
  email; app logo `docs/assets/logo-120.png`; app homepage, privacy policy and terms links from the
  table above; authorized domain `primus-izzy.github.io`; developer contact email.
- **Audience**: User type **External**, then **Publish app** so the status is *In production* (an app
  left in *Testing* or set to *Internal* is a common rejection reason).
- **Data access**: add exactly these scopes (the same list as `src/appsscript.json`):

| Scope | What users see | Justification to paste |
|---|---|---|
| `https://www.googleapis.com/auth/script.container.ui` | Display and run third-party web content in prompts and sidebars inside Google applications | Shows the KanbanFlow menu, the board and the other dialogs and sidebars inside Google Sheets. |
| `https://www.googleapis.com/auth/spreadsheets.currentonly` | View and manage the spreadsheet you use the add-on in | Reads and writes the KanbanFlow sheets (tasks, boards, members, activity) in the spreadsheet where the add-on is used. No other files are accessed. |
| `https://www.googleapis.com/auth/userinfo.email` | See your primary Google Account email address | Reads the user's email address to record who created each task and who made each change in the activity log, and to add the user as the first team member. |

- **Verification**: submit the app for verification. Record a short screen video (unlisted YouTube
  link) that shows installing KanbanFlow, the consent screen with the scopes above, and each feature
  that uses them.
  You can configure the Marketplace listing while verification is pending, but cannot publish until
  it is approved.

## 6. Google Workspace Marketplace SDK

1. **APIs & Services > Library**: enable **Google Workspace Marketplace SDK**.
2. Create a version to publish:
   ```bash
   npm run deploy -- release "KanbanFlow 1.1.0"
   ```
   It prints the **Script ID** and **version number**.
3. Marketplace SDK > **App Configuration**:
   - App visibility: **Public**. This choice is permanent.
   - Installation settings: Individual + Admin install.
   - App integration: **Google Workspace add-on > Editor add-on > Sheets add-on**: enter the Script
     ID and the version number.
   - OAuth scopes: the same scopes as in step 5.
   - Developer information: name, website `https://primus-izzy.github.io/KanbanFlow/`, email.
4. Marketplace SDK > **Store Listing**:

| Field | Value |
|---|---|
| App name | KanbanFlow |
| Short description (200 characters max) | Turn a spreadsheet into Kanban boards: drag tasks between columns, group them in swimlanes, set WIP limits, assign work and measure lead time, cycle time, burndown and velocity. |
| Detailed description | the `description` text in `marketplace.json` (copy below) |
| Category | Task management |
| Application icon 128x128 | `docs/assets/icon-128.png` |
| Application icon 32x32 | `docs/assets/icon-32.png` |
| Card banner 220x140 | `docs/assets/banner-220x140.png` |
| Screenshots (1280x800) | `docs/assets/screenshot-1.png`; add real screenshots from your own spreadsheets too |
| Terms of service URL | https://primus-izzy.github.io/KanbanFlow/terms.html |
| Privacy policy URL | https://primus-izzy.github.io/KanbanFlow/privacy.html |
| Support URL | https://github.com/Primus-Izzy/KanbanFlow/issues |

Detailed description to paste:

```text
KanbanFlow adds Kanban boards to Google Sheets. Open the board from the Extensions menu to see your tasks as cards in columns, drag them from Backlog to Done, and click a card to edit or archive it.

Create as many boards as you need from templates or with your own columns, colours and work-in-progress (WIP) limits. Choose what a full column does: block the move, warn but allow it, or only show the count. Group the board into swimlanes by assignee, priority or label, and search or filter it by assignee or priority.

Keep a list of team members, see how many open tasks each person has, and assign or reassign many tasks at once. Every change made through KanbanFlow is recorded in an activity log with who made it and when.

The Analytics dialog shows open tasks over the last 30 days, tasks completed per week, the average days from creation to done, overdue work, a per-person table, and lead time and cycle time measured from the transitions recorded in the activity log (with the number of tasks behind each figure).

Everything is stored in ordinary sheets in your spreadsheet, so you can sort, filter, chart or share the data like any other spreadsheet data. KanbanFlow only accesses the spreadsheet you use it in and sends nothing outside your Google account.

Features:
- Kanban board dialog with drag-and-drop between columns
- Multiple boards per spreadsheet, created from templates or custom columns
- Edit board columns later; renamed columns keep their tasks
- Tasks with priority, assignee, due date, estimated and actual hours and labels
- Search and filter by assignee or priority, with a count of what is hidden
- WIP limits per column: block, warn or show only the count
- Swimlanes by assignee, priority or label
- Automatic completion dates when tasks reach the done column
- Team member list and bulk task assignment with workload overview
- Activity log of every change
- Burndown, velocity and team performance analytics
- Lead time and cycle time measured from the activity log
- All data stored in the spreadsheet's own sheets

How to use:
1. Open Extensions > KanbanFlow > Setup KanbanFlow to create the KanbanFlow sheets and a default board.
2. Use + Add Task on the board, or Quick Actions > Add Task, to add tasks.
3. Drag cards between columns; click a card to edit or archive it.
4. Create more boards with Quick Actions > Add Board, or change a board with Edit Board.
5. Add your team in Team > Manage Members and assign work in Team > Assign Tasks.
6. Follow progress in Analytics > Burndown Chart, Velocity Report, Team Performance and Lead and Cycle Time.
7. In Settings choose the board to open first, how WIP limits are enforced, the swimlane grouping and the cycle time start column.

KanbanFlow is free and open source: https://github.com/Primus-Izzy/KanbanFlow
```

5. Press **Publish**. Google reviews the listing (and the OAuth verification if needed) and emails
   you the result.

## 7. Releasing updates

```bash
npm test && npm run test:ui
npm run deploy -- release "What changed"
```

Then change the version number on the Marketplace SDK **App Configuration** page and save. Do not
create a new *deployment* for updates; editor add-ons are published by version number.
