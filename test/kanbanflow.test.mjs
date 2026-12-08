// Unit tests for KanbanFlow's core behaviour, run against the gas-mock Apps Script runtime.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createAddonRuntime } from '../tools/gas-mock/index.mjs';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const DAY = 86400000;
const TASK_HEADERS = [
  'ID', 'Title', 'Description', 'Board', 'Column', 'Priority', 'Assignee', 'Reporter', 'Due Date',
  'Estimated Hours', 'Actual Hours', 'Labels', 'Status', 'Created Date', 'Updated Date', 'Completed Date',
];

function emptyRuntime(options = {}) {
  return createAddonRuntime(SRC, { spreadsheet: { name: 'Project', sheets: { Sheet1: [['Notes']] } }, ...options });
}

/** A spreadsheet after Setup KanbanFlow, plus the default board's ID. */
function setUp(options = {}) {
  const rt = emptyRuntime(options);
  rt.call('setupKanbanFlow');
  const boardId = rt.callFromClient('getKanbanFlowData', null).currentBoard.id;
  return { rt, boardId };
}

const boardsOf = rt => rt.callFromClient('getKanbanFlowData', null).boards;
const membersOf = rt => rt.callFromClient('getKanbanFlowData', null).members;

function taskRow(rt, id) {
  const [headers, ...rows] = rt.values('KanbanFlow Tasks');
  const row = rows.find(r => r[headers.indexOf('ID')] === id);
  return row && Object.fromEntries(headers.map((h, i) => [h, row[i]]));
}

function dayKey(date, timeZone = 'America/New_York') {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

test('setup creates the KanbanFlow sheets, a default board and the current user as owner', () => {
  const { rt } = setUp();
  assert.deepEqual(rt.sheetNames(), ['Sheet1', 'KanbanFlow Tasks', 'KanbanFlow Boards', 'KanbanFlow Members', 'KanbanFlow Activity']);
  assert.deepEqual(rt.values('KanbanFlow Tasks')[0], TASK_HEADERS);
  const boards = boardsOf(rt);
  assert.equal(boards.length, 1);
  assert.deepEqual(boards[0].columns.map(c => c.name), ['Backlog', 'To Do', 'In Progress', 'Review', 'Done']);
  assert.deepEqual(membersOf(rt).map(m => [m.email, m.role]), [['tester@example.com', 'Owner']]);
  assert.match(rt.state.alerts[0].prompt, /setup completed/);
  assert.equal(rt.lastUi().file, 'KanbanBoard');

  rt.call('setupKanbanFlow'); // running it again must not duplicate anything
  assert.equal(boardsOf(rt).length, 1);
  assert.equal(membersOf(rt).length, 1);
});

test('reading data on a fresh spreadsheet creates no sheets and adding a task explains what is missing', () => {
  const rt = emptyRuntime();
  const data = rt.callFromClient('getKanbanFlowData', null);
  assert.ok(data, 'board data must reach the dialog');
  assert.equal(data.currentBoard, null);
  assert.deepEqual(data.boards, []);
  assert.deepEqual(rt.sheetNames(), ['Sheet1']);
  assert.deepEqual(rt.callFromClient('createTask', { title: 'Orphan' }), { success: false, error: 'Please choose a board for the task.' });
  assert.equal(rt.callFromClient('createTask', { title: 'Orphan', board: 'missing' }).success, false);
});

test('createTask validates input and stores dates, numbers and text safely', () => {
  const { rt, boardId } = setUp();
  assert.equal(rt.callFromClient('createTask', { title: '  ', board: boardId }).error, 'Please enter a task title.');
  assert.match(rt.callFromClient('createTask', { title: 'Bad date', board: boardId, dueDate: '2024-02-31' }).error, /not a valid calendar date/);
  assert.match(rt.callFromClient('createTask', { title: 'Bad hours', board: boardId, estimatedHours: '-2' }).error, /0 or more/);
  assert.match(rt.callFromClient('createTask', { title: 'Bad column', board: boardId, column: 'Nope' }).error, /no column named "Nope"/);
  assert.match(rt.callFromClient('createTask', { title: 'Bad assignee', board: boardId, assignee: 'bob' }).error, /not a valid email/);

  const result = rt.callFromClient('createTask', {
    title: '=IMPORTXML("x")', board: boardId, column: 'to do', dueDate: '2024-06-15',
    estimatedHours: '2.5', labels: 'docs, Docs, v1 ,', priority: 'HIGH',
  });
  assert.deepEqual(result, { success: true, taskId: 'TASK-000001' });
  const row = taskRow(rt, 'TASK-000001');
  assert.equal(row['Title'], '=IMPORTXML("x")', 'a title starting with = is stored as text, not as a formula');
  assert.equal(rt.formulas('KanbanFlow Tasks').length, 0);
  assert.equal(row['Column'], 'To Do');
  assert.equal(row['Priority'], 'high');
  assert.equal(row['Estimated Hours'], 2.5);
  assert.equal(row['Labels'], 'docs, v1');
  assert.ok(row['Due Date'] instanceof Date);
  assert.equal(dayKey(row['Due Date']), '2024-06-15', 'due date is midnight in the spreadsheet time zone');
  assert.ok(row['Created Date'] instanceof Date);
  assert.equal(row['Reporter'], 'tester@example.com');
});

test('task IDs count up from the highest existing ID and never collide', () => {
  const { rt, boardId } = setUp();
  const header = rt.values('KanbanFlow Tasks')[0];
  const legacy = header.map(h => ({ ID: 'TASK-482913517', Title: 'From 1.0.0', Board: boardId, Column: 'Backlog', Status: 'active' }[h] ?? ''));
  rt.setValues('KanbanFlow Tasks', [header, legacy]);
  const ids = Array.from({ length: 30 }, (_, i) => rt.callFromClient('createTask', { title: `Task ${i}`, board: boardId }).taskId);
  assert.equal(new Set(ids).size, 30);
  assert.equal(ids[0], 'TASK-482913518');
  assert.equal(ids[29], 'TASK-482913547');
});

test('the board payload is plain data in the spreadsheet time zone, with due-date status', () => {
  const { rt, boardId } = setUp({ timeZone: 'Asia/Tokyo' });
  const today = dayKey(new Date(), 'Asia/Tokyo');
  const shift = days => new Date(Date.parse(`${today}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
  rt.callFromClient('createTask', { title: 'Due today', board: boardId, dueDate: today });
  rt.callFromClient('createTask', { title: 'Late', board: boardId, dueDate: shift(-1) });
  rt.callFromClient('createTask', { title: 'Soon', board: boardId, dueDate: shift(2) });
  rt.callFromClient('createTask', { title: 'Done late', board: boardId, dueDate: shift(-5), column: 'Done' });

  const data = rt.callFromClient('getKanbanFlowData', boardId);
  assert.ok(data, 'getKanbanFlowData must not return Date objects (google.script.run would deliver null)');
  const byTitle = Object.fromEntries(data.tasks.map(t => [t.title, t]));
  assert.equal(byTitle['Due today'].due_date, today);
  assert.equal(byTitle['Due today'].due_status, 'today');
  assert.equal(byTitle['Late'].due_status, 'overdue');
  assert.equal(byTitle['Soon'].due_status, 'soon');
  assert.equal(byTitle['Soon'].due_in_days, 2);
  assert.equal(byTitle['Done late'].due_status, '', 'finished tasks are never overdue');
  assert.match(byTitle['Late'].created_date, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(data.stats, { total: 4, open: 3, done: 1, overdue: 1 });
});

test('the selected board, then the default board from Settings, is the one shown', () => {
  const { rt, boardId } = setUp();
  const second = rt.callFromClient('createBoard', { name: 'Marketing', columns: [{ name: 'Ideas' }, { name: 'Live' }] }).boardId;
  rt.callFromClient('createTask', { title: 'Campaign', board: second });
  assert.equal(rt.callFromClient('getKanbanFlowData', '').currentBoard.id, boardId);
  const shown = rt.callFromClient('getKanbanFlowData', second);
  assert.equal(shown.currentBoard.name, 'Marketing');
  assert.deepEqual(shown.tasks.map(t => t.title), ['Campaign']);
  assert.deepEqual(rt.callFromClient('saveSettings', { defaultBoard: 'gone' }).success, false);
  assert.equal(rt.callFromClient('saveSettings', { defaultBoard: second, wipEnforcement: 'block' }).success, true);
  assert.equal(rt.callFromClient('getKanbanFlowData', null).currentBoard.id, second);
  assert.deepEqual(rt.callFromClient('getSettings'), { defaultBoard: second, autoAssign: false, wipEnforcement: 'block', swimlaneField: 'none', startColumn: '' });
});

test('moving into Done sets the completed date, moving out clears it, same column is a no-op', () => {
  const { rt, boardId } = setUp();
  rt.callFromClient('createTask', { title: 'Ship it', board: boardId, column: 'Review' });
  assert.deepEqual(rt.callFromClient('moveTask', 'TASK-000001', 'Done', boardId), { success: true });
  assert.ok(taskRow(rt, 'TASK-000001')['Completed Date'] instanceof Date);

  assert.deepEqual(rt.callFromClient('moveTask', 'TASK-000001', 'In Progress', boardId), { success: true });
  assert.equal(taskRow(rt, 'TASK-000001')['Completed Date'], '', 'a reopened task is no longer completed');

  const logged = rt.values('KanbanFlow Activity').length;
  assert.deepEqual(rt.callFromClient('moveTask', 'TASK-000001', 'In Progress', boardId), { success: true, unchanged: true });
  assert.equal(rt.values('KanbanFlow Activity').length, logged, 'no activity entry for a move that changes nothing');
  assert.match(rt.callFromClient('moveTask', 'TASK-000404', 'Done', boardId).error, /Task not found/);
});

test('WIP limits: warn (the default) allows the move and says so, block refuses it with details, off only counts', () => {
  const { rt, boardId } = setUp();
  for (let i = 0; i < 4; i++) rt.callFromClient('createTask', { title: `T${i}`, board: boardId, column: i < 3 ? 'Review' : 'To Do' });
  assert.equal(rt.callFromClient('getSettings').wipEnforcement, 'warn');

  const warned = rt.callFromClient('moveTask', 'TASK-000004', 'Review', boardId);
  assert.equal(warned.success, true, 'over the limit is allowed in warn mode');
  assert.deepEqual([warned.wipExceeded, warned.wipMode, warned.column, warned.limit, warned.current], [true, 'warn', 'Review', 3, 3]);
  assert.match(warned.warning, /Column "Review" already holds 3 of its WIP limit of 3\. Adding another one puts it over the limit/);
  assert.equal(taskRow(rt, 'TASK-000004')['Column'], 'Review');
  const created = rt.callFromClient('createTask', { title: 'One more', board: boardId, column: 'Review' });
  assert.equal(created.success, true);
  assert.equal(created.wipExceeded, true);
  assert.equal(rt.callFromClient('moveTask', 'TASK-000004', 'To Do', boardId).wipExceeded, undefined, 'a column without a limit never warns');

  rt.callFromClient('moveTask', 'TASK-000005', 'To Do', boardId);
  assert.equal(rt.callFromClient('saveSettings', { wipEnforcement: 'block' }).success, true);
  rt.callFromClient('moveTask', 'TASK-000005', 'Backlog', boardId);
  rt.callFromClient('createTask', { title: 'Filler', board: boardId, column: 'Review' });
  const blocked = rt.callFromClient('moveTask', 'TASK-000004', 'Review', boardId);
  assert.equal(blocked.success, false);
  assert.deepEqual([blocked.wipExceeded, blocked.wipMode, blocked.column, blocked.limit, blocked.current], [true, 'block', 'Review', 3, 3]);
  assert.match(blocked.error, /Column "Review" already holds 3 of its WIP limit of 3\. The task was not moved\./);
  assert.equal(taskRow(rt, 'TASK-000004')['Column'], 'To Do');
  const refused = rt.callFromClient('createTask', { title: 'Refused', board: boardId, column: 'Review' });
  assert.deepEqual([refused.success, refused.wipExceeded], [false, true]);
  assert.match(refused.error, /The task was not created\./);
  assert.equal(rt.callFromClient('updateTask', 'TASK-000004', { column: 'Review' }).wipExceeded, true, 'the task dialog is subject to the limit too');
  assert.equal(taskRow(rt, 'TASK-000004')['Column'], 'To Do');

  assert.equal(rt.callFromClient('saveSettings', { wipEnforcement: 'off' }).success, true);
  const off = rt.callFromClient('moveTask', 'TASK-000004', 'Review', boardId);
  assert.deepEqual(off, { success: true });
  assert.match(rt.callFromClient('saveSettings', { wipEnforcement: 'maybe' }).error, /block, warn or off/);
});

test('updateTask changes only editable fields, and archiving hides a task but keeps its row', () => {
  const { rt, boardId } = setUp();
  rt.callFromClient('createTask', { title: 'Draft', board: boardId });
  const result = rt.callFromClient('updateTask', 'TASK-000001', {
    title: 'Final', actualHours: '3', ID: 'HACKED', Status: 'archived', 'Created Date': 'x', column: 'Done',
  });
  assert.deepEqual(result, { success: true, changed: ['title', 'column', 'actualHours'] });
  const row = taskRow(rt, 'TASK-000001');
  assert.equal(row['Title'], 'Final');
  assert.equal(row['Status'], 'active');
  assert.ok(row['Completed Date'] instanceof Date);
  assert.deepEqual(rt.callFromClient('updateTask', 'TASK-000001', { title: 'Final' }), { success: true, unchanged: true });
  assert.match(rt.callFromClient('updateTask', 'TASK-000001', { title: '' }).error, /cannot be empty/);

  assert.deepEqual(rt.callFromClient('archiveTask', 'TASK-000001'), { success: true });
  assert.equal(taskRow(rt, 'TASK-000001')['Status'], 'archived');
  assert.deepEqual(rt.callFromClient('getKanbanFlowData', boardId).tasks, []);
});

test('editing a board renames columns with their tasks and moves tasks out of removed columns', () => {
  const { rt, boardId } = setUp();
  rt.callFromClient('createTask', { title: 'In review', board: boardId, column: 'Review' });
  rt.callFromClient('createTask', { title: 'Backlogged', board: boardId, column: 'Backlog' });
  rt.callFromClient('createTask', { title: 'Finished', board: boardId, column: 'Done' });
  const result = rt.callFromClient('updateBoard', boardId, {
    name: 'Delivery',
    columns: [
      { name: 'To Do', originalName: 'To Do' },
      { name: 'Doing', originalName: 'In Progress', wipLimit: 2 },
      { name: 'QA', originalName: 'Review', color: '#123456' },
      { name: 'Shipped', originalName: 'Done' },
    ],
  });
  assert.equal(result.success, true);
  assert.equal(taskRow(rt, 'TASK-000001')['Column'], 'QA');
  assert.equal(taskRow(rt, 'TASK-000002')['Column'], 'To Do', 'tasks of a removed column move to the first column');
  assert.equal(taskRow(rt, 'TASK-000003')['Column'], 'Shipped');
  assert.ok(taskRow(rt, 'TASK-000003')['Completed Date'] instanceof Date, 'the renamed done column keeps completed tasks completed');
  const board = boardsOf(rt)[0];
  assert.equal(board.name, 'Delivery');
  assert.equal(board.doneColumn, 'Shipped', 'without a column named Done, the last column counts as done');
  assert.deepEqual(board.columns.map(c => [c.name, c.wipLimit]), [['To Do', null], ['Doing', 2], ['QA', null], ['Shipped', null]]);

  assert.match(rt.callFromClient('updateBoard', boardId, { name: 'X', columns: [{ name: 'A' }, { name: 'a' }] }).error, /Column names must be different/);
  assert.match(rt.callFromClient('updateBoard', boardId, { name: 'X', columns: [{ name: 'A', wipLimit: '1.5' }] }).error, /whole number/);
  assert.deepEqual(rt.callFromClient('archiveBoard', boardId), { success: true });
  assert.deepEqual(boardsOf(rt), []);
});

test('team members: email validation, no duplicates, removal and re-adding', () => {
  const { rt } = setUp();
  assert.match(rt.callFromClient('addTeamMember', { name: 'Bob', email: 'bob@' }).error, /not a valid email/);
  assert.equal(rt.callFromClient('addTeamMember', { name: '', email: 'bob@example.com' }).error, 'Name and email are required.');
  const added = rt.callFromClient('addTeamMember', { name: 'Bob', email: 'bob@example.com', role: 'admin' });
  assert.equal(added.success, true);
  assert.match(rt.callFromClient('addTeamMember', { name: 'Bobby', email: 'BOB@example.com' }).error, /already on the team/);

  assert.deepEqual(rt.callFromClient('updateTeamMember', added.memberId, { role: 'Viewer' }), { success: true });
  assert.deepEqual(rt.callFromClient('removeTeamMember', added.memberId), { success: true });
  assert.deepEqual(membersOf(rt).map(m => m.email), ['tester@example.com']);
  const again = rt.callFromClient('addTeamMember', { name: 'Bob B.', email: 'bob@example.com' });
  assert.deepEqual(again, { success: true, memberId: added.memberId, reactivated: true });
  const bob = membersOf(rt).find(m => m.email === 'bob@example.com');
  assert.deepEqual([bob.name, bob.role], ['Bob B.', 'Member']);
});

test('assignTasks updates several assignees at once and reports workload', () => {
  const { rt, boardId } = setUp();
  rt.callFromClient('addTeamMember', { name: 'Bob', email: 'bob@example.com' });
  rt.callFromClient('createTask', { title: 'A', board: boardId, estimatedHours: 2 });
  rt.callFromClient('createTask', { title: 'B', board: boardId, estimatedHours: 3 });
  rt.callFromClient('createTask', { title: 'C', board: boardId, column: 'Done' });
  const result = rt.callFromClient('assignTasks', [
    { taskId: 'TASK-000001', assignee: 'bob@example.com' },
    { taskId: 'TASK-000002', assignee: 'bob@example.com' },
  ]);
  assert.deepEqual(result, { success: true, updated: 2 });
  assert.match(rt.callFromClient('assignTasks', [{ taskId: 'TASK-000001', assignee: 'not an email' }]).error, /not a valid email/);

  const data = rt.callFromClient('getTaskAssignmentData', boardId);
  assert.deepEqual(data.tasks.map(t => t.id), ['TASK-000001', 'TASK-000002'], 'done tasks are not offered for assignment');
  const bob = data.members.find(m => m.email === 'bob@example.com');
  assert.deepEqual([bob.openTasks, bob.openHours], [2, 5]);
  const activity = rt.callFromClient('getRecentActivity', 2);
  assert.deepEqual(activity.map(a => a.action), ['task_assigned', 'task_assigned']);
  assert.match(activity[0].timestamp, /^\d{4}-\d{2}-\d{2}T/);
});

test('analytics: burndown, velocity without gaps between weeks, cycle time and overdue counts', () => {
  const { rt, boardId } = setUp();
  rt.callFromClient('addTeamMember', { name: 'Bob', email: 'bob@example.com' });
  const today = dayKey(new Date());
  for (const title of ['Old', 'Six and a half days', 'Seven days', 'Open']) {
    rt.callFromClient('createTask', { title, board: boardId, column: title === 'Open' ? 'To Do' : 'Done', assignee: 'bob@example.com' });
  }
  rt.callFromClient('createTask', { title: 'Due today', board: boardId, dueDate: today });
  const now = Date.now();
  const values = rt.values('KanbanFlow Tasks');
  const col = name => values[0].indexOf(name);
  const backdate = (row, createdDaysAgo, completedDaysAgo) => {
    values[row][col('Created Date')] = new Date(now - createdDaysAgo * DAY);
    if (completedDaysAgo !== null) values[row][col('Completed Date')] = new Date(now - completedDaysAgo * DAY);
  };
  backdate(1, 40, 30);
  backdate(2, 10, 6.5); // the original code counted this in neither week
  backdate(3, 9, 7);
  backdate(4, 3, null);
  rt.setValues('KanbanFlow Tasks', values);

  const a = rt.callFromClient('getAnalyticsData', boardId).analytics;
  assert.ok(a && !a.error);
  assert.deepEqual([a.totalTasks, a.openTasks, a.completedTasks, a.overdueTasks], [5, 2, 3, 0], 'a task due today is not overdue yet');
  assert.equal(a.velocityData.length, 12);
  assert.equal(a.velocityData.reduce((s, w) => s + w.completed, 0), 3, 'every completion in the last 12 weeks is counted once');
  assert.equal(a.velocityData[11].end, today);
  assert.equal(a.burndownData.length, 30);
  assert.equal(a.burndownData[29].date, today);
  assert.equal(a.burndownData[29].remaining, 2);
  assert.equal(a.averageCycleTime, round1((10 + 3.5 + 2) / 3));
  const bob = a.teamPerformance.find(r => r.email === 'bob@example.com');
  assert.deepEqual([bob.open, bob.completed], [1, 3]);
});

test('works with columns reordered by hand, extra user columns and rows typed into the sheet', () => {
  const { rt, boardId } = setUp();
  const reordered = ['Title', 'My notes', ...TASK_HEADERS.filter(h => h !== 'Title')];
  const typed = { Title: 'Typed by hand', 'My notes': 'keep me', ID: 'TASK-000007', Board: 'default project board', Column: 'in progress', Status: '' };
  rt.setValues('KanbanFlow Tasks', [reordered, reordered.map(h => typed[h] ?? '')]);

  const data = rt.callFromClient('getKanbanFlowData', boardId);
  assert.deepEqual(data.tasks.map(t => [t.id, t.title, t.column]), [['TASK-000007', 'Typed by hand', 'In Progress']]);

  assert.equal(rt.callFromClient('createTask', { title: 'New', board: boardId, column: 'Review' }).taskId, 'TASK-000008');
  const [headers, , created] = rt.values('KanbanFlow Tasks');
  assert.equal(created[headers.indexOf('Title')], 'New');
  assert.equal(created[headers.indexOf('Column')], 'Review');
  assert.equal(created[headers.indexOf('My notes')], '');
  rt.callFromClient('moveTask', 'TASK-000007', 'Done', boardId);
  assert.equal(rt.values('KanbanFlow Tasks')[1][headers.indexOf('My notes')], 'keep me');
});

test('1.0.0 sheets are adopted only when their header row matches exactly', () => {
  const legacyMembers = [['ID', 'Name', 'Email', 'Role', 'Avatar', 'Active', 'Joined Date'], ['m1', 'Ann', 'ann@example.com', 'Owner', '', true, '']];
  const ownActivity = [['ID', 'User', 'Action'], ['A-1', 'Someone', 'Wrote a report']];
  const rt = createAddonRuntime(SRC, { spreadsheet: { name: 'P', sheets: { 'Team Members': legacyMembers, 'Activity Log': ownActivity } } });
  assert.deepEqual(membersOf(rt).map(m => m.email), ['ann@example.com']);
  assert.ok(rt.sheetNames().includes('KanbanFlow Members'));
  rt.call('setupKanbanFlow');
  assert.deepEqual(rt.values('Activity Log'), ownActivity, "the user's own Activity Log sheet is left untouched");
  assert.ok(rt.sheetNames().includes('KanbanFlow Activity'));
});

test('a task ID is never reissued, even after the highest row is deleted, and a failed create does not use one up', () => {
  const { rt, boardId } = setUp();
  assert.equal(rt.callFromClient('createTask', { title: 'Bad date', board: boardId, dueDate: '2024-02-31' }).success, false);
  assert.equal(rt.callFromClient('createTask', { title: 'First', board: boardId }).taskId, 'TASK-000001');
  assert.equal(rt.callFromClient('createTask', { title: 'Second', board: boardId }).taskId, 'TASK-000002');
  rt.eval(`SpreadsheetApp.getActive().getSheetByName('KanbanFlow Tasks').deleteRow(3)`);
  assert.equal(rt.callFromClient('createTask', { title: 'Third', board: boardId }).taskId, 'TASK-000003', 'TASK-000002 is not recycled');
});

test('settings: defaults, validation, merging and the start column', () => {
  const { rt } = setUp();
  assert.deepEqual(rt.callFromClient('getSettings'), { defaultBoard: '', autoAssign: false, wipEnforcement: 'warn', swimlaneField: 'none', startColumn: '' });
  assert.match(rt.callFromClient('saveSettings', { swimlaneField: 'colour' }).error, /how to group the swimlanes/);
  assert.deepEqual(rt.callFromClient('saveSettings', { swimlaneField: 'label', startColumn: 'In Progress' }).settings,
    { defaultBoard: '', autoAssign: false, wipEnforcement: 'warn', swimlaneField: 'label', startColumn: 'In Progress' });
  assert.equal(rt.callFromClient('saveSettings', { autoAssign: true }).settings.swimlaneField, 'label', 'keys that are not sent keep their value');
  rt.state.properties.document.set('kanbanflow_settings', '{not json');
  assert.equal(rt.callFromClient('getSettings').wipEnforcement, 'warn', 'unreadable settings fall back to the defaults');
  const data = rt.callFromClient('getSettingsData');
  assert.deepEqual(data.wipModes.map(m => m.value), ['block', 'warn', 'off']);
  assert.deepEqual(data.swimlaneFields.map(f => f.value), ['none', 'assignee', 'priority', 'label']);
  rt.callFromClient('saveSettings', { autoAssign: true });
  const { boardId } = { boardId: rt.callFromClient('getKanbanFlowData', null).currentBoard.id };
  assert.equal(rt.callFromClient('createTask', { title: 'Mine', board: boardId }).success, true);
  assert.equal(taskRow(rt, 'TASK-000001')['Assignee'], 'tester@example.com', 'a task without an assignee goes to its creator when auto-assign is on');
});

test('swimlanes group the board by assignee, priority or first label, with the empty lane last', () => {
  const { rt, boardId } = setUp();
  rt.callFromClient('addTeamMember', { name: 'Bob Brown', email: 'bob@example.com' });
  rt.callFromClient('createTask', { title: 'A', board: boardId, assignee: 'bob@example.com', priority: 'low', labels: 'web, api' });
  rt.callFromClient('createTask', { title: 'B', board: boardId, priority: 'critical', labels: 'Web' });
  rt.callFromClient('createTask', { title: 'C', board: boardId, assignee: 'tester@example.com', priority: 'critical' });
  const lanes = field => {
    rt.callFromClient('saveSettings', { swimlaneField: field });
    return rt.callFromClient('getKanbanFlowData', boardId);
  };

  const none = lanes('none');
  assert.deepEqual(none.swimlanes.map(l => [l.id, l.count]), [['all', 3]]);
  assert.equal(none.swimlaneField, 'none');
  const byAssignee = lanes('assignee');
  assert.deepEqual(byAssignee.swimlanes.map(l => [l.label, l.count]), [['Bob Brown', 1], ['tester', 1], ['Unassigned', 1]]);
  assert.deepEqual(byAssignee.swimlanes[0].taskIds, ['TASK-000001']);
  const byPriority = lanes('priority');
  assert.deepEqual(byPriority.swimlanes.map(l => [l.label, l.count]), [['Critical', 2], ['Low', 1]], 'most urgent lane first');
  const byLabel = lanes('label');
  assert.deepEqual(byLabel.swimlanes.map(l => [l.label, l.count]), [['web', 1], ['Web', 1], ['No label', 1]].slice(0, 0).concat([['web', 2], ['No label', 1]]), 'a card sits in the lane of its first label, case-insensitively');
  assert.equal(new Set(byLabel.swimlanes.flatMap(l => l.taskIds)).size, 3, 'every card appears in exactly one lane');
  assert.equal(byLabel.wipEnforcement, 'warn');

  const empty = emptyRuntime();
  empty.call('setupKanbanFlow');
  const none2 = empty.callFromClient('getKanbanFlowData', null);
  assert.deepEqual(none2.swimlanes.map(l => [l.id, l.count]), [['all', 0]]);
});

test('lead time and cycle time come only from recorded transitions and say how many tasks they rest on', () => {
  const { rt, boardId } = setUp();
  const empty = rt.callFromClient('getFlowMetrics', boardId);
  assert.equal(empty.success, true);
  assert.deepEqual([empty.leadTime, empty.cycleTime], [{ sampleSize: 0 }, { sampleSize: 0 }]);
  assert.match(empty.note, /nothing to measure/);
  assert.deepEqual([empty.startColumn, empty.doneColumn], ['To Do', 'Done'], 'the start column is the first one after the backlog');

  for (const title of ['One', 'Two', 'Never finished']) rt.callFromClient('createTask', { title, board: boardId });
  // Back-date the log so the durations are known: TASK-1 created 10 days ago, started 4 days ago, done today
  const log = rt.values('KanbanFlow Activity');
  const col = name => log[0].indexOf(name);
  const at = daysAgo => new Date(Date.now() - daysAgo * DAY);
  rt.callFromClient('moveTask', 'TASK-000001', 'To Do', boardId);
  rt.callFromClient('moveTask', 'TASK-000001', 'Done', boardId);
  rt.callFromClient('moveTask', 'TASK-000002', 'To Do', boardId);
  rt.callFromClient('updateTask', 'TASK-000002', { column: 'Done' });
  const rows = rt.values('KanbanFlow Activity');
  const stamp = (taskId, action, to, when) => {
    const row = rows.findIndex(r => r[col('Entity ID')] === taskId && r[col('Action')] === action && (to === null || String(r[col('Details')]).endsWith(`to "${to}"`)));
    assert.ok(row > 0, `${taskId} ${action} ${to}`);
    rows[row][col('Timestamp')] = when;
  };
  stamp('TASK-000001', 'task_created', null, at(10));
  stamp('TASK-000001', 'task_moved', 'To Do', at(4));
  stamp('TASK-000001', 'task_moved', 'Done', at(0));
  stamp('TASK-000002', 'task_created', null, at(3));
  stamp('TASK-000002', 'task_moved', 'To Do', at(2));
  stamp('TASK-000002', 'task_moved', 'Done', at(1));
  rt.setValues('KanbanFlow Activity', rows);

  const metrics = rt.callFromClient('getFlowMetrics', boardId);
  assert.equal(metrics.success, true, metrics.error);
  assert.deepEqual(metrics.leadTime, { sampleSize: 2, averageDays: 6, medianDays: 6, minDays: 2, maxDays: 10 });
  assert.deepEqual(metrics.cycleTime, { sampleSize: 2, averageDays: 2.5, medianDays: 2.5, minDays: 1, maxDays: 4 });
  assert.equal(metrics.tasksWithRecordedHistory, 3);
  assert.match(metrics.note, /^Measured from \d+ Activity Log rows covering 3 tasks/);

  rt.callFromClient('saveSettings', { startColumn: 'Backlog' });
  assert.equal(rt.callFromClient('getFlowMetrics', boardId).startColumn, 'Backlog');
  rt.callFromClient('saveSettings', { startColumn: 'No such column' });
  assert.equal(rt.callFromClient('getFlowMetrics', boardId).startColumn, 'To Do', 'an unknown start column falls back to the automatic one');
  assert.equal(rt.callFromClient('getFlowMetrics', 'missing-board').boardId, boardId, 'an unknown board falls back to the default board');
});

test('data written by the August 2026 revision (ISO text timestamps, Team Members, Activity Log, free-text moves) keeps working', () => {
  const iso = daysAgo => new Date(Date.now() - daysAgo * DAY).toISOString();
  const boardId = 'b-1';
  const columns = JSON.stringify([
    { name: 'Backlog', color: '#9E9E9E', order: 1, wipLimit: null },
    { name: 'In Progress', color: '#FF9800', order: 2, wipLimit: 5 },
    { name: 'Ready to Ship to Done', color: '#9C27B0', order: 3, wipLimit: 3 },
    { name: 'Done', color: '#4CAF50', order: 4, wipLimit: null },
  ]);
  const taskRows = [
    TASK_HEADERS,
    ['TASK-000001', 'Old task', '', boardId, 'Done', 'high', 'ann@example.com', 'ann@example.com', '2026-03-10', '', '', 'a, b', 'active', iso(9), iso(1), iso(1)],
    ['TASK-000002', 'Open task', '', boardId, 'In Progress', 'medium', '', 'ann@example.com', '', '', '', '', 'active', iso(3), iso(2), ''],
  ];
  const activity = [
    ['ID', 'User', 'Action', 'Entity Type', 'Entity ID', 'Details', 'Timestamp'],
    ['1', 'ann@example.com', 'task_created', 'task', 'TASK-000001', 'Created task "Old task" in column "Backlog"', iso(9)],
    ['2', 'ann@example.com', 'task_moved', 'task', 'TASK-000001', 'Moved from Backlog to In Progress', iso(6)],
    ['3', 'ann@example.com', 'task_moved', 'task', 'TASK-000001', 'Moved from In Progress to Ready to Ship to Done', iso(3)],
    ['4', 'ann@example.com', 'task_moved', 'task', 'TASK-000001', 'Moved from "Ready to Ship to Done" to "Done"', iso(1)],
  ];
  const rt = createAddonRuntime(SRC, { timeZone: 'America/New_York', spreadsheet: { name: 'Owner copy', sheets: {
    'KanbanFlow Tasks': taskRows,
    'KanbanFlow Boards': [['ID', 'Name', 'Description', 'Owner', 'Columns', 'Created Date', 'Updated Date', 'Active'], [boardId, 'Default Project Board', '', 'ann@example.com', columns, iso(30), iso(30), true]],
    'Team Members': [['ID', 'Name', 'Email', 'Role', 'Avatar', 'Active', 'Joined Date'], ['m1', 'ann', 'ann@example.com', 'Owner', '', true, iso(30)]],
    'Activity Log': activity,
  } } });
  const data = rt.callFromClient('getKanbanFlowData', null);
  assert.ok(data, 'the board loads');
  assert.deepEqual(data.tasks.map(t => [t.id, t.column, t.done, t.due_date]), [['TASK-000001', 'Done', true, '2026-03-10'], ['TASK-000002', 'In Progress', false, '']]);
  assert.deepEqual(data.members.map(m => m.email), ['ann@example.com']);

  const metrics = rt.callFromClient('getFlowMetrics', boardId);
  assert.deepEqual([metrics.startColumn, metrics.leadTime.sampleSize, metrics.leadTime.averageDays, metrics.cycleTime.sampleSize, metrics.cycleTime.averageDays], ['In Progress', 1, 8, 1, 5],
    'the free-text row with a column named "... to Done" is split with the board\'s own column names');
  assert.equal(rt.callFromClient('createTask', { title: 'New', board: boardId }).taskId, 'TASK-000003');
  assert.deepEqual(rt.sheetNames().filter(n => /Members|Activity/.test(n)).sort(), ['KanbanFlow Activity', 'KanbanFlow Members'], 'the generic sheet names are adopted by renaming, not duplicated');
  assert.equal(rt.values('KanbanFlow Activity').length, 6, 'the old rows are kept and the new entries are added to them');
});

function round1(value) {
  return Math.round(value * 10) / 10;
}
