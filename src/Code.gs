/**
 * KanbanFlow - Kanban Board Project Management for Google Sheets
 * Author: Isreal Oyarinde
 * Description: Kanban boards that live in your spreadsheet
 */

// Default workflow for new boards (the "Software development" template).
const DEFAULT_BOARD_COLUMNS = [
  { name: 'Backlog', color: '#9E9E9E', order: 1, wipLimit: null },
  { name: 'To Do', color: '#2196F3', order: 2, wipLimit: 10 },
  { name: 'In Progress', color: '#FF9800', order: 3, wipLimit: 5 },
  { name: 'Review', color: '#9C27B0', order: 4, wipLimit: 3 },
  { name: 'Done', color: '#4CAF50', order: 5, wipLimit: null }
];

// Global configuration
const CONFIG = {
  VERSION: '1.1.0',
  PROPERTIES_KEYS: {
    SETTINGS: 'kanbanflow_settings'
  },
  SHEET_NAMES: {
    TASKS: 'KanbanFlow Tasks',
    BOARDS: 'KanbanFlow Boards',
    MEMBERS: 'KanbanFlow Members',
    ACTIVITY: 'KanbanFlow Activity'
  },
  // Names used by version 1.0.0. They are generic enough to clash with a user's own sheets,
  // so such a sheet is only adopted (renamed) when its header row is exactly KanbanFlow's.
  LEGACY_SHEET_NAMES: {
    MEMBERS: 'Team Members',
    ACTIVITY: 'Activity Log'
  },
  SHEET_HEADERS: {
    TASKS: [
      'ID', 'Title', 'Description', 'Board', 'Column', 'Priority',
      'Assignee', 'Reporter', 'Due Date', 'Estimated Hours', 'Actual Hours',
      'Labels', 'Status', 'Created Date', 'Updated Date', 'Completed Date'
    ],
    BOARDS: ['ID', 'Name', 'Description', 'Owner', 'Columns', 'Created Date', 'Updated Date', 'Active'],
    MEMBERS: ['ID', 'Name', 'Email', 'Role', 'Avatar', 'Active', 'Joined Date'],
    ACTIVITY: ['ID', 'User', 'Action', 'Entity Type', 'Entity ID', 'Details', 'Timestamp']
  },
  HEADER_COLORS: {
    TASKS: '#4285f4',
    BOARDS: '#34a853',
    MEMBERS: '#ff9800',
    ACTIVITY: '#9c27b0'
  },
  DEFAULT_COLUMNS: DEFAULT_BOARD_COLUMNS,
  BOARD_TEMPLATES: [
    { id: 'software', name: 'Software development', columns: DEFAULT_BOARD_COLUMNS },
    {
      id: 'simple',
      name: 'Simple (To Do, Doing, Done)',
      columns: [
        { name: 'To Do', color: '#2196F3', order: 1, wipLimit: null },
        { name: 'Doing', color: '#FF9800', order: 2, wipLimit: 3 },
        { name: 'Done', color: '#4CAF50', order: 3, wipLimit: null }
      ]
    },
    {
      id: 'content',
      name: 'Content pipeline',
      columns: [
        { name: 'Ideas', color: '#9E9E9E', order: 1, wipLimit: null },
        { name: 'Writing', color: '#2196F3', order: 2, wipLimit: 3 },
        { name: 'Editing', color: '#FF9800', order: 3, wipLimit: 2 },
        { name: 'Scheduled', color: '#9C27B0', order: 4, wipLimit: null },
        { name: 'Published', color: '#4CAF50', order: 5, wipLimit: null }
      ]
    }
  ],
  TASK_PRIORITIES: [
    { label: 'Critical', value: 'critical', color: '#F44336', weight: 4 },
    { label: 'High', value: 'high', color: '#FF9800', weight: 3 },
    { label: 'Medium', value: 'medium', color: '#2196F3', weight: 2 },
    { label: 'Low', value: 'low', color: '#4CAF50', weight: 1 }
  ],
  MEMBER_ROLES: ['Owner', 'Admin', 'Member', 'Viewer'],
  // How a WIP limit behaves when a card would push a column past it.
  WIP_MODES: [
    { label: 'Block the move', value: 'block' },
    { label: 'Warn but allow it', value: 'warn' },
    { label: 'Off (show the count only)', value: 'off' }
  ],
  // Fields a board can be grouped into horizontal lanes by. Every one of these already exists on a
  // task row, so no new Tasks column is needed.
  SWIMLANE_FIELDS: [
    { label: 'No swimlanes', value: 'none' },
    { label: 'Assignee', value: 'assignee' },
    { label: 'Priority', value: 'priority' },
    { label: 'Label', value: 'label' }
  ],
  DEFAULT_SETTINGS: {
    defaultBoard: '',
    autoAssign: false,
    wipEnforcement: 'warn',
    swimlaneField: 'none',
    startColumn: ''
  },
  // A column with one of these names counts as "done"; otherwise the board's last column does.
  DONE_COLUMN_NAMES: ['done', 'completed', 'complete', 'closed', 'finished'],
  COLUMN_COLORS: ['#9E9E9E', '#2196F3', '#FF9800', '#9C27B0', '#4CAF50', '#F44336', '#009688', '#795548'],
  MAX_COLUMNS: 12,
  LIMITS: { TITLE: 200, DESCRIPTION: 5000, NAME: 100, COLUMN: 40, LABELS: 500 },
  ACTION_LABELS: {
    setup: 'Set up KanbanFlow',
    task_created: 'Created task',
    task_moved: 'Moved task',
    task_updated: 'Updated task',
    task_assigned: 'Assigned task',
    task_archived: 'Archived task',
    board_created: 'Created board',
    board_updated: 'Updated board',
    board_archived: 'Archived board',
    member_added: 'Added member',
    member_updated: 'Updated member',
    member_removed: 'Removed member',
    settings_updated: 'Changed settings'
  }
};

const TASK_COUNTER_PROPERTY = 'KANBANFLOW_SEQ_TASK';

// Fields a task update may change, keyed by the name the dialogs use.
const EDITABLE_TASK_FIELDS = {
  title: 'Title',
  description: 'Description',
  column: 'Column',
  priority: 'Priority',
  assignee: 'Assignee',
  dueDate: 'Due Date',
  estimatedHours: 'Estimated Hours',
  actualHours: 'Actual Hours',
  labels: 'Labels'
};

/**
 * Initialize KanbanFlow when spreadsheet is opened. Only builds the menu, so it also works in
 * AuthMode.NONE (add-on installed but not yet used in this file).
 * @param {GoogleAppsScript.Events.SheetsOnOpen} e
 */
function onOpen(e) {
  const ui = SpreadsheetApp.getUi();
  ui.createAddonMenu()
    .addItem('Open Kanban Board', 'showKanbanBoard')
    .addSeparator()
    .addSubMenu(ui.createMenu('Quick Actions')
      .addItem('Add Task', 'showAddTask')
      .addItem('Add Board', 'showAddBoard'))
    .addSubMenu(ui.createMenu('Team')
      .addItem('Manage Members', 'showTeamManagement')
      .addItem('Assign Tasks', 'showTaskAssignment')
      .addItem('Activity Log', 'showActivityLog'))
    .addSubMenu(ui.createMenu('Analytics')
      .addItem('Burndown Chart', 'showBurndownChart')
      .addItem('Velocity Report', 'showVelocityReport')
      .addItem('Team Performance', 'showTeamPerformance')
      .addItem('Lead and Cycle Time', 'showFlowMetrics'))
    .addSeparator()
    .addItem('Setup KanbanFlow', 'setupKanbanFlow')
    .addItem('Settings', 'showSettings')
    .addToUi();
}

/**
 * Runs when the add-on is installed from the Google Workspace Marketplace, so the menu
 * appears without reloading the spreadsheet.
 * @param {GoogleAppsScript.Events.AddonOnInstall} e
 */
function onInstall(e) {
  onOpen(e);
}

/**
 * Show the main Kanban board interface
 * @param {string=} boardId Board to open (defaults to the default board)
 */
function showKanbanBoard(boardId) {
  showModal_('KanbanBoard', 'KanbanFlow - Project Management Board', 1200, 800, { boardId: idParam_(boardId) });
}

/**
 * Setup KanbanFlow sheets and initial data
 */
function setupKanbanFlow() {
  const ui = SpreadsheetApp.getUi();
  try {
    withDocumentLock_(() => {
      createKanbanFlowSheets_();
      const boardCreated = initializeDefaultBoard_();
      initializeTeamMembers_();
      logActivity_('setup', 'setup', '', boardCreated ? 'Created the KanbanFlow sheets and a default board' : 'Checked the KanbanFlow sheets');
    });
    ui.alert('KanbanFlow setup completed! You can now start managing your projects with Kanban boards.');
    showKanbanBoard();
  } catch (error) {
    console.error('Error setting up KanbanFlow:', error);
    ui.alert('Error setting up KanbanFlow: ' + errorMessage_(error));
  }
}

/**
 * Create the KanbanFlow sheets that do not exist yet.
 */
function createKanbanFlowSheets_() {
  Object.keys(CONFIG.SHEET_NAMES).forEach(key => getOrCreateSheet_(key));
}

/**
 * Write the header row and formatting of a new KanbanFlow sheet.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {string} key Key of CONFIG.SHEET_NAMES
 */
function setupSheetStructure_(sheet, key) {
  const headers = CONFIG.SHEET_HEADERS[key];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers])
    .setBackground(CONFIG.HEADER_COLORS[key])
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  sheet.setFrozenRows(1);

  if (key === 'TASKS') {
    [80, 200, 250, 120, 120, 80, 160, 160].forEach((width, index) => sheet.setColumnWidth(index + 1, width));
  }
  // Date columns: due dates are plain dates, the others are timestamps.
  const dateFormats = {
    'Due Date': 'yyyy-mm-dd',
    'Created Date': 'yyyy-mm-dd hh:mm',
    'Updated Date': 'yyyy-mm-dd hh:mm',
    'Completed Date': 'yyyy-mm-dd hh:mm',
    'Joined Date': 'yyyy-mm-dd hh:mm',
    'Timestamp': 'yyyy-mm-dd hh:mm'
  };
  if (sheet.getMaxRows() > 1) {
    headers.forEach((header, index) => {
      if (dateFormats[header]) sheet.getRange(2, index + 1, sheet.getMaxRows() - 1, 1).setNumberFormat(dateFormats[header]);
    });
  }
}

/**
 * Task Management
 */

/**
 * Create a new task
 * @param {Object} taskData - Task details (title, board, column, priority, assignee, dueDate,
 *     estimatedHours, labels, description)
 * @return {Object} Result object
 */
function createTask(taskData) {
  return runAction_('Error creating task:', () => {
    const data = taskData || {};
    const title = cleanText_(data.title, CONFIG.LIMITS.TITLE, 'Title');
    if (!title) throw new Error('Please enter a task title.');
    if (!data.board) throw new Error('Please choose a board for the task.');
    const board = requireBoard_(data.board);
    const column = data.column ? requireColumn_(board, data.column) : board.columns[0].name;
    const settings = getSettings();
    const tasks = readTasks_();
    const wip = evaluateWip_(board, column, tasks, null, settings);
    if (wip.exceeded && wip.mode === 'block') throw wipRefusal_(wip, 'created');

    let assignee = cleanEmail_(data.assignee, 'Assignee');
    if (!assignee && settings.autoAssign) assignee = currentUserEmail_();
    const timeZone = spreadsheetTimeZone_();
    const now = new Date();
    const taskId = generateTaskId_(tasks.map(task => task.id));

    appendRecord_('TASKS', {
      'ID': taskId,
      'Title': asText_(title),
      'Description': asText_(cleanText_(data.description, CONFIG.LIMITS.DESCRIPTION, 'Description')),
      'Board': board.id,
      'Column': asText_(column),
      'Priority': normalizePriority_(data.priority),
      'Assignee': assignee,
      'Reporter': cleanEmail_(data.reporter, 'Reporter') || currentUserEmail_(),
      'Due Date': parseDueDate_(data.dueDate, timeZone),
      'Estimated Hours': parseHours_(data.estimatedHours, 'Estimated hours'),
      'Actual Hours': '',
      'Labels': asText_(cleanLabels_(data.labels)),
      'Status': 'active',
      'Created Date': now,
      'Updated Date': now,
      'Completed Date': isDoneColumn_(board, column) ? now : ''
    });

    rememberTaskId_(taskId);
    logActivity_('task_created', 'task', taskId, formatCreateDetail_(title, column));
    return withWipResult_({ success: true, taskId: taskId }, wip, 'created');
  });
}

/**
 * Move a task to another column of its board.
 * @param {string} taskId - Task ID
 * @param {string} newColumn - New column name
 * @param {string=} boardId - Board ID (optional; the task's own board is used)
 * @return {Object} Result object
 */
function moveTask(taskId, newColumn, boardId) {
  return runAction_('Error moving task:', () => {
    const table = readTable_('TASKS');
    const row = findTaskRow_(table, taskId);
    const task = taskFromRecord_(row.record, row.rowNumber);
    const board = requireBoard_(task.board || boardId);
    const column = requireColumn_(board, newColumn);
    const oldColumn = canonicalColumn_(board, task.column);
    if (oldColumn === column) return { success: true, unchanged: true };

    const wip = evaluateWip_(board, column, tableTasks_(table), task.id, getSettings());
    if (wip.exceeded && wip.mode === 'block') throw wipRefusal_(wip, 'moved');
    const now = new Date();
    const changes = { 'Column': asText_(column), 'Updated Date': now };
    Object.assign(changes, completionChanges_(isDoneColumn_(board, task.column), isDoneColumn_(board, column), task, now));
    updateCells_(table, row.rowNumber, changes);

    logActivity_('task_moved', 'task', task.id, formatMoveDetail_(oldColumn || task.column, column));
    return withWipResult_({ success: true }, wip, 'moved');
  });
}

/**
 * Update task details
 * @param {string} taskId - Task ID
 * @param {Object} updates - Fields to update. Keys are the names in EDITABLE_TASK_FIELDS
 *     (title, column, dueDate, ...) or the matching sheet headers ('Title', 'Due Date', ...).
 * @return {Object} Result object
 */
function updateTask(taskId, updates) {
  return runAction_('Error updating task:', () => {
    const requested = normalizeTaskUpdates_(updates);
    const table = readTable_('TASKS');
    const row = findTaskRow_(table, taskId);
    const task = taskFromRecord_(row.record, row.rowNumber);
    const timeZone = spreadsheetTimeZone_();
    const board = findBoard_(readBoards_(timeZone), task.board);
    const changes = {};
    const changed = [];
    const now = new Date();
    let wip = null;
    let movedFrom = null;
    let movedTo = '';

    let title = task.title;
    if ('title' in requested) {
      title = cleanText_(requested.title, CONFIG.LIMITS.TITLE, 'Title');
      if (!title) throw new Error('The task title cannot be empty.');
      if (title !== task.title) changes['Title'] = asText_(title);
    }
    if ('description' in requested) {
      const description = cleanText_(requested.description, CONFIG.LIMITS.DESCRIPTION, 'Description');
      if (description !== task.description) changes['Description'] = asText_(description);
    }
    if ('priority' in requested) {
      const priority = normalizePriority_(requested.priority);
      if (priority !== task.priority) changes['Priority'] = priority;
    }
    if ('assignee' in requested) {
      const assignee = String(requested.assignee || '').trim();
      if (assignee.toLowerCase() !== task.assignee.toLowerCase()) changes['Assignee'] = cleanEmail_(assignee, 'Assignee');
    }
    if ('dueDate' in requested) {
      const dueDate = parseDueDate_(requested.dueDate, timeZone);
      const newKey = dueDate ? dayKey_(dueDate, timeZone) : '';
      if (newKey !== dueDateKey_(task.dueRaw, timeZone) || (!newKey && String(task.dueRaw).trim())) changes['Due Date'] = dueDate;
    }
    if ('estimatedHours' in requested) {
      const hours = parseHours_(requested.estimatedHours, 'Estimated hours');
      if (hours !== (task.estimatedHours === null ? '' : task.estimatedHours)) changes['Estimated Hours'] = hours;
    }
    if ('actualHours' in requested) {
      const hours = parseHours_(requested.actualHours, 'Actual hours');
      if (hours !== (task.actualHours === null ? '' : task.actualHours)) changes['Actual Hours'] = hours;
    }
    if ('labels' in requested) {
      const labels = cleanLabels_(requested.labels);
      if (labels !== task.labels) changes['Labels'] = asText_(labels);
    }
    if ('column' in requested) {
      if (!board) throw new Error('This task belongs to a board that no longer exists, so it cannot be moved.');
      const column = requireColumn_(board, requested.column);
      if (column !== canonicalColumn_(board, task.column)) {
        wip = evaluateWip_(board, column, tableTasks_(table), task.id, getSettings());
        if (wip.exceeded && wip.mode === 'block') throw wipRefusal_(wip, 'moved');
        movedFrom = canonicalColumn_(board, task.column) || task.column;
        movedTo = column;
        changes['Column'] = asText_(column);
        Object.assign(changes, completionChanges_(isDoneColumn_(board, task.column), isDoneColumn_(board, column), task, now));
      }
    }

    Object.keys(EDITABLE_TASK_FIELDS).forEach(field => {
      if (EDITABLE_TASK_FIELDS[field] in changes) changed.push(field);
    });
    if (changed.length === 0) return { success: true, unchanged: true };

    changes['Updated Date'] = now;
    updateCells_(table, row.rowNumber, changes);
    logActivity_('task_updated', 'task', task.id, `Updated "${title}": ${changed.join(', ')}`);
    if (movedFrom !== null) {
      // A column change made in the task dialog is a move too, so the flow metrics see it.
      logActivity_('task_moved', 'task', task.id, formatMoveDetail_(movedFrom, movedTo));
    }
    return withWipResult_({ success: true, changed: changed }, wip, 'moved');
  });
}

/**
 * Archive (soft-delete) a task. The row stays in the sheet with Status "archived".
 * @param {string} taskId
 * @return {Object} Result object
 */
function archiveTask(taskId) {
  return runAction_('Error archiving task:', () => {
    const table = readTable_('TASKS');
    const row = findTaskRow_(table, taskId);
    const task = taskFromRecord_(row.record, row.rowNumber);
    updateCells_(table, row.rowNumber, { 'Status': 'archived', 'Updated Date': new Date() });
    logActivity_('task_archived', 'task', task.id, `Archived "${task.title}"`);
    return { success: true };
  });
}

/**
 * Change the assignee of several tasks at once (Assign Tasks dialog).
 * @param {Array<{taskId: string, assignee: string}>} assignments
 * @return {Object} Result object with the number of tasks updated
 */
function assignTasks(assignments) {
  return runAction_('Error assigning tasks:', () => {
    if (!Array.isArray(assignments) || assignments.length === 0) throw new Error('There are no assignment changes to save.');
    const table = readTable_('TASKS');
    const now = new Date();
    let updated = 0;
    assignments.forEach(item => {
      const row = findTaskRow_(table, item && item.taskId);
      const task = taskFromRecord_(row.record, row.rowNumber);
      const assignee = String((item && item.assignee) || '').trim();
      if (assignee.toLowerCase() === task.assignee.toLowerCase()) return;
      updateCells_(table, row.rowNumber, { 'Assignee': cleanEmail_(assignee, 'Assignee'), 'Updated Date': now });
      logActivity_('task_assigned', 'task', task.id, assignee ? `Assigned "${task.title}" to ${assignee}` : `Unassigned "${task.title}"`);
      updated++;
    });
    return { success: true, updated: updated };
  });
}

/**
 * Board Management
 */

/**
 * Create a new board
 * @param {Object} boardData - Board details (name, description, columns)
 * @return {Object} Result object
 */
function createBoard(boardData) {
  return runAction_('Error creating board:', () => {
    const board = createBoardRecord_(boardData);
    return { success: true, boardId: board.id };
  });
}

/**
 * Update a board's name, description and columns. Renamed columns carry their tasks along
 * (columns send their previous name as originalName); tasks in removed columns move to the
 * first column.
 * @param {string} boardId
 * @param {Object} boardData - name, description, columns [{ name, color, wipLimit, originalName }]
 * @return {Object} Result object
 */
function updateBoard(boardId, boardData) {
  return runAction_('Error updating board:', () => {
    const data = boardData || {};
    const boardsTable = readTable_('BOARDS');
    const boardRow = boardsTable.rows.find(row => String(row.record['ID']).trim() === String(boardId || '').trim());
    if (!boardRow) throw new Error('That board no longer exists. Reopen the board and try again.');
    const timeZone = spreadsheetTimeZone_();
    const oldBoard = boardFromRecord_(boardRow.record, timeZone);
    const name = cleanText_(data.name, CONFIG.LIMITS.NAME, 'Board name');
    if (!name) throw new Error('Please enter a board name.');
    const columns = normalizeColumns_(data.columns);

    // Map every old column name to its new name.
    const renames = {};
    (Array.isArray(data.columns) ? data.columns : []).forEach((column, index) => {
      const original = String((column && column.originalName) || '').trim().toLowerCase();
      if (original) renames[original] = columns[index].name;
    });
    const newBoard = { id: oldBoard.id, name: name, columns: columns };
    const fallbackColumn = columns[0].name;

    const tasksTable = readTable_('TASKS');
    const now = new Date();
    let movedTasks = 0;
    tableTasks_(tasksTable, timeZone).forEach(task => {
      if (!isActiveTask_(task) || !taskOnBoard_(task, oldBoard)) return;
      const oldName = canonicalColumn_(oldBoard, task.column);
      if (!oldName) return; // not in one of the board's columns: leave it as the user typed it
      const newColumn = renames[oldName.toLowerCase()] || canonicalColumn_(newBoard, oldName) || fallbackColumn;
      const changes = {};
      if (newColumn !== task.column) {
        changes['Column'] = asText_(newColumn);
        if (newColumn !== oldName) movedTasks++;
      }
      Object.assign(changes, completionChanges_(isDoneColumn_(oldBoard, oldName), isDoneColumn_(newBoard, newColumn), task, now));
      if (Object.keys(changes).length) {
        changes['Updated Date'] = now;
        updateCells_(tasksTable, task.rowNumber, changes);
      }
    });

    updateCells_(boardsTable, boardRow.rowNumber, {
      'Name': asText_(name),
      'Description': asText_(cleanText_(data.description, CONFIG.LIMITS.DESCRIPTION, 'Description')),
      'Columns': JSON.stringify(columns),
      'Updated Date': now
    });
    logActivity_('board_updated', 'board', oldBoard.id, `Updated board "${name}"` + (movedTasks ? ` (${movedTasks} task(s) moved to renamed or remaining columns)` : ''));
    return { success: true, boardId: oldBoard.id, movedTasks: movedTasks };
  });
}

/**
 * Archive a board. Its tasks stay in the sheet but no longer appear anywhere.
 * @param {string} boardId
 * @return {Object} Result object
 */
function archiveBoard(boardId) {
  return runAction_('Error archiving board:', () => {
    const table = readTable_('BOARDS');
    const row = table.rows.find(r => String(r.record['ID']).trim() === String(boardId || '').trim());
    if (!row) throw new Error('That board no longer exists.');
    const board = boardFromRecord_(row.record, spreadsheetTimeZone_());
    updateCells_(table, row.rowNumber, { 'Active': false, 'Updated Date': new Date() });
    const settings = getSettings();
    if (settings.defaultBoard === board.id) {
      settings.defaultBoard = '';
      storeSettings_(settings);
    }
    logActivity_('board_archived', 'board', board.id, `Archived board "${board.name}"`);
    return { success: true };
  });
}

/**
 * Create the default board when there is no board yet.
 * @return {boolean} true when a board was created
 */
function initializeDefaultBoard_() {
  if (readBoards_().length > 0) return false;
  createBoardRecord_({
    name: 'Default Project Board',
    description: 'Your first KanbanFlow board for project management',
    columns: CONFIG.DEFAULT_COLUMNS
  });
  return true;
}

/**
 * Team Management
 */

/**
 * Add team member (or re-activate a removed member with the same email).
 * @param {Object} memberData - name, email, role
 * @return {Object} Result object
 */
function addTeamMember(memberData) {
  return runAction_('Error adding team member:', () => {
    const member = addMemberRecord_(memberData);
    return { success: true, memberId: member.id, reactivated: member.reactivated };
  });
}

/**
 * Change a member's name or role.
 * @param {string} memberId
 * @param {Object} updates - name, role
 * @return {Object} Result object
 */
function updateTeamMember(memberId, updates) {
  return runAction_('Error updating team member:', () => {
    const table = readTable_('MEMBERS');
    const row = findMemberRow_(table, memberId);
    const data = updates || {};
    const changes = {};
    if ('name' in data) {
      const name = cleanText_(data.name, CONFIG.LIMITS.NAME, 'Name');
      if (!name) throw new Error('The member name cannot be empty.');
      changes['Name'] = asText_(name);
    }
    if ('role' in data) changes['Role'] = normalizeRole_(data.role);
    if (Object.keys(changes).length === 0) return { success: true, unchanged: true };
    updateCells_(table, row.rowNumber, changes);
    logActivity_('member_updated', 'member', String(row.record['ID']), `Updated ${row.record['Email']}: ${Object.keys(changes).join(', ').toLowerCase()}`);
    return { success: true };
  });
}

/**
 * Remove a member from the team list (the row is kept with Active = FALSE). Their tasks keep
 * their assignee so nothing is lost; reassign them in Assign Tasks.
 * @param {string} memberId
 * @return {Object} Result object
 */
function removeTeamMember(memberId) {
  return runAction_('Error removing team member:', () => {
    const table = readTable_('MEMBERS');
    const row = findMemberRow_(table, memberId);
    updateCells_(table, row.rowNumber, { 'Active': false });
    logActivity_('member_removed', 'member', String(row.record['ID']), `Removed ${row.record['Name']} (${row.record['Email']}) from the team`);
    return { success: true };
  });
}

/**
 * Add the current user as the first team member.
 * @return {boolean} true when a member was added
 */
function initializeTeamMembers_() {
  if (readMembers_().length > 0) return false;
  const email = currentUserEmail_();
  if (!email) return false;
  addMemberRecord_({ name: email.split('@')[0], email: email, role: 'Owner' });
  return true;
}

/**
 * Analytics and Reporting
 */

/**
 * Compute counts, cycle time, burndown, velocity and team performance for one board.
 * @param {Object} board
 * @param {Array<Object>} tasks Active tasks of the board (from taskFromRecord_)
 * @param {Array<Object>} members Active members
 * @param {string} timeZone Spreadsheet time zone
 * @return {Object}
 */
function computeAnalytics_(board, tasks, members, timeZone) {
  const todayKey = dayKey_(new Date(), timeZone);
  const items = tasks.map(task => taskTimeline_(task, board, timeZone, todayKey));
  const analytics = {
    totalTasks: items.length,
    openTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    averageCycleTime: 0,
    tasksByColumn: {},
    tasksByPriority: {},
    tasksByAssignee: {},
    columns: [],
    burndownData: generateBurndownData_(items, 30, todayKey),
    velocityData: generateVelocityData_(items, 12, todayKey),
    averageVelocity: 0,
    teamPerformance: generateTeamPerformance_(items, members),
    doneColumn: doneColumnName_(board),
    today: todayKey,
    todayLabel: formatDayKey_(todayKey, 'MMM d, yyyy')
  };

  board.columns.forEach(column => {
    analytics.tasksByColumn[column.name] = 0;
  });
  CONFIG.TASK_PRIORITIES.forEach(priority => {
    analytics.tasksByPriority[priority.value] = 0;
  });

  let totalCycleTime = 0;
  let cycleTimeCount = 0;
  items.forEach(item => {
    const column = canonicalColumn_(board, item.task.column);
    if (column) analytics.tasksByColumn[column]++;
    if (analytics.tasksByPriority[item.task.priority] !== undefined) analytics.tasksByPriority[item.task.priority]++;
    const assignee = item.task.assignee || 'Unassigned';
    analytics.tasksByAssignee[assignee] = (analytics.tasksByAssignee[assignee] || 0) + 1;
    if (item.done) {
      analytics.completedTasks++;
      if (item.cycleDays !== null) {
        totalCycleTime += item.cycleDays;
        cycleTimeCount++;
      }
    } else {
      analytics.openTasks++;
      if (item.overdue) analytics.overdueTasks++;
    }
  });
  if (cycleTimeCount > 0) analytics.averageCycleTime = round1_(totalCycleTime / cycleTimeCount);

  analytics.columns = board.columns.map(column => ({
    name: column.name,
    color: column.color,
    wipLimit: column.wipLimit,
    count: analytics.tasksByColumn[column.name]
  }));
  const weeks = analytics.velocityData;
  if (weeks.length) analytics.averageVelocity = round1_(weeks.reduce((sum, week) => sum + week.completed, 0) / weeks.length);
  return analytics;
}

/**
 * Day keys (yyyy-MM-dd in the spreadsheet time zone) describing when a task was created and done.
 */
function taskTimeline_(task, board, timeZone, todayKey) {
  const done = isDoneColumn_(board, task.column);
  const completedAt = done ? (task.completedAt || task.updatedAt || task.createdAt) : null;
  const dueKey = dueDateKey_(task.dueRaw, timeZone);
  return {
    task: task,
    done: done,
    createdKey: task.createdAt ? dayKey_(task.createdAt, timeZone) : '',
    completedKey: done ? (completedAt ? dayKey_(completedAt, timeZone) : todayKey) : '',
    overdue: !done && !!dueKey && dueKey < todayKey,
    cycleDays: done && task.createdAt && completedAt && completedAt >= task.createdAt ?
      (completedAt.getTime() - task.createdAt.getTime()) / 86400000 : null
  };
}

/**
 * Burndown: open tasks at the end of each of the last `days` days.
 */
function generateBurndownData_(items, days, todayKey) {
  const data = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = shiftDayKey_(todayKey, -i);
    const remaining = items.filter(item =>
      (!item.createdKey || item.createdKey <= key) && (!item.completedKey || item.completedKey > key)).length;
    data.push({ date: key, label: formatDayKey_(key, 'MMM d'), remaining: remaining });
  }
  return data;
}

/**
 * Velocity: tasks finished in each of the last `weeks` seven-day periods ending today.
 */
function generateVelocityData_(items, weeks, todayKey) {
  const data = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const endKey = shiftDayKey_(todayKey, -7 * i);
    const startKey = shiftDayKey_(endKey, -6);
    const finished = items.filter(item => item.completedKey && item.completedKey >= startKey && item.completedKey <= endKey);
    data.push({
      week: formatDayKey_(startKey, 'MMM d'),
      start: startKey,
      end: endKey,
      completed: finished.length,
      hours: round1_(finished.reduce((sum, item) => sum + (item.task.estimatedHours || 0), 0))
    });
  }
  return data;
}

/**
 * Team performance: workload and throughput per assignee (members without tasks included).
 */
function generateTeamPerformance_(items, members) {
  const rows = {};
  const rowFor = (email, name) => {
    const key = String(email || '').toLowerCase();
    if (!rows[key]) {
      rows[key] = { name: name, email: email, open: 0, completed: 0, overdue: 0, openHours: 0, actualHours: 0, cycleTotal: 0, cycleCount: 0 };
    }
    return rows[key];
  };
  members.forEach(member => rowFor(member.email, member.name));
  items.forEach(item => {
    const row = rowFor(item.task.assignee, item.task.assignee || 'Unassigned');
    if (item.done) {
      row.completed++;
      row.actualHours += item.task.actualHours || 0;
      if (item.cycleDays !== null) {
        row.cycleTotal += item.cycleDays;
        row.cycleCount++;
      }
    } else {
      row.open++;
      row.openHours += item.task.estimatedHours || 0;
      if (item.overdue) row.overdue++;
    }
  });
  return Object.keys(rows).map(key => {
    const row = rows[key];
    return {
      name: row.name,
      email: row.email,
      open: row.open,
      completed: row.completed,
      overdue: row.overdue,
      openHours: round1_(row.openHours),
      actualHours: round1_(row.actualHours),
      averageCycleTime: row.cycleCount ? round1_(row.cycleTotal / row.cycleCount) : null
    };
  }).sort((a, b) => (b.open + b.completed) - (a.open + a.completed) || a.name.localeCompare(b.name));
}

/**
 * Activity Logging
 */

/**
 * Log activity. Never throws: a failed log entry must not fail the action itself.
 * @param {string} action - Action performed
 * @param {string} entityType - Type of entity (task, board, member)
 * @param {string} entityId - Entity ID
 * @param {string} details - Activity details
 */
function logActivity_(action, entityType, entityId, details) {
  try {
    appendRecord_('ACTIVITY', {
      'ID': Utilities.getUuid(),
      'User': currentUserEmail_() || 'Unknown user',
      'Action': action,
      'Entity Type': entityType,
      'Entity ID': entityId,
      'Details': asText_(details),
      'Timestamp': new Date()
    });
  } catch (error) {
    console.error('Error logging activity:', error);
  }
}

/**
 * Detail string written for a move. Quoting both column names keeps the row readable in the sheet and
 * unambiguous to parse, even when a column is called something like "Ready to Ship".
 */
function formatMoveDetail_(fromColumn, toColumn) {
  return 'Moved from "' + String(fromColumn === null || fromColumn === undefined ? '' : fromColumn) + '" to "' +
    String(toColumn === null || toColumn === undefined ? '' : toColumn) + '"';
}

/** Detail string written when a task is created: it records the column the task started in. */
function formatCreateDetail_(title, column) {
  return 'Created task "' + String(title === null || title === undefined ? '' : title) + '" in column "' +
    String(column === null || column === undefined ? '' : column) + '"';
}

/**
 * Reads a column transition out of an Activity Log details string. Handles the quoted format and
 * the older free-text form ("Moved from X to Y") written by version 1.0.0.
 * @param {string} details Details cell content
 * @param {Array<string>} columnNames Column names of the board, used to split old rows safely
 * @return {?{from: string, to: string}} The transition, or null when the row records none
 */
function parseActivityDetails_(details, columnNames) {
  const text = String(details === null || details === undefined ? '' : details).trim();
  if (!text) return null;
  const quotedMove = /^Moved from "([\s\S]*)" to "([\s\S]*)"$/.exec(text);
  if (quotedMove) return { from: quotedMove[1], to: quotedMove[2] };
  const quotedCreate = /^Created task "[\s\S]*" in column "([\s\S]*)"$/.exec(text);
  if (quotedCreate) return { from: '', to: quotedCreate[1] };
  const prefix = 'Moved from ';
  if (text.indexOf(prefix) === 0) {
    const rest = text.substring(prefix.length);
    // Old rows are unquoted and a column name can contain " to ": match the end of the text against
    // the board's real column names first, the longest name wins.
    const names = (columnNames || []).map(name => String(name || '')).filter(name => name).sort((a, b) => b.length - a.length);
    for (let i = 0; i < names.length; i++) {
      const suffix = ' to ' + names[i];
      if (rest.length > suffix.length && rest.substring(rest.length - suffix.length) === suffix) {
        return { from: rest.substring(0, rest.length - suffix.length), to: names[i] };
      }
    }
    const split = rest.indexOf(' to ');
    if (split > 0) return { from: rest.substring(0, split), to: rest.substring(split + 4) };
  }
  return null;
}

/**
 * Flow Metrics (lead time and cycle time)
 */

/**
 * The column that marks work as started: the one chosen in Settings, or else the first column after
 * the backlog.
 */
function resolveStartColumn_(board, settings) {
  const names = board.columns.map(column => column.name);
  const configured = settings && settings.startColumn ? String(settings.startColumn) : '';
  if (configured) {
    const match = names.find(name => name.toLowerCase() === configured.toLowerCase());
    if (match) return match;
  }
  const working = names.filter(name => !isDoneColumn_(board, name));
  if (working.length > 1) return working[1];
  return working.length ? working[0] : '';
}

/**
 * Reduces a list of measured durations (days) to the figures the dialog shows. Returns
 * { sampleSize: 0 } and nothing else when there is nothing to measure, so no number can be shown that
 * was not computed from recorded rows.
 */
function describeDurations_(values) {
  const list = (values || []).filter(v => typeof v === 'number' && isFinite(v)).sort((a, b) => a - b);
  if (!list.length) return { sampleSize: 0 };
  const total = list.reduce((sum, v) => sum + v, 0);
  const mid = Math.floor(list.length / 2);
  const median = list.length % 2 === 0 ? (list[mid - 1] + list[mid]) / 2 : list[mid];
  // Two decimals under a day, so a same-day transition reports what it measured instead of a flat zero.
  const round = n => (n < 1 ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10);
  return {
    sampleSize: list.length,
    averageDays: round(total / list.length),
    medianDays: round(median),
    minDays: round(list[0]),
    maxDays: round(list[list.length - 1])
  };
}

/**
 * Lead time and cycle time for a board, computed only from transitions the Activity Log recorded.
 * Lead time runs from the task_created row to the first recorded move into the done column; cycle
 * time from the first recorded move into the start column to that same move. Tasks whose history is
 * not in the log are left out rather than estimated, and every measure carries its own sample size.
 * @param {string=} boardId Board ID (the default board when omitted)
 * @return {Object} Metrics, each measure carrying a sampleSize
 */
function getFlowMetrics(boardId) {
  try {
    const settings = getSettings();
    const board = pickBoard_(readBoards_(), boardId, settings);
    if (!board) {
      return {
        success: true, boardId: '', boardName: '', startColumn: '', doneColumn: '', activityRowsUsed: 0,
        tasksWithRecordedHistory: 0, leadTime: { sampleSize: 0 }, cycleTime: { sampleSize: 0 },
        note: 'There is no board to measure yet.'
      };
    }
    const columnNames = board.columns.map(column => column.name);
    const doneColumn = doneColumnName_(board);
    const startColumn = resolveStartColumn_(board, settings);
    const boardTasks = {};
    readTasks_().forEach(task => {
      if (isActiveTask_(task) && taskOnBoard_(task, board)) boardTasks[task.id] = true;
    });

    const history = {};
    let rowsUsed = 0;
    readTable_('ACTIVITY').rows.forEach(row => {
      const record = row.record;
      const taskId = String(record['Entity ID'] === undefined ? '' : record['Entity ID']).trim();
      const action = String(record['Action'] || '').trim();
      if (!taskId || !boardTasks[taskId] || (action !== 'task_created' && action !== 'task_moved')) return;
      const at = toDate_(record['Timestamp']);
      if (!at) return;
      const entry = history[taskId] || (history[taskId] = { createdAt: null, moves: [] });
      if (action === 'task_created') {
        if (!entry.createdAt || at.getTime() < entry.createdAt.getTime()) entry.createdAt = at;
        rowsUsed++;
        return;
      }
      const parsed = parseActivityDetails_(textValue_(record['Details'], spreadsheetTimeZone_()), columnNames);
      if (parsed && parsed.to) {
        entry.moves.push({ from: parsed.from, to: parsed.to, at: at });
        rowsUsed++;
      }
    });

    const leadTimes = [];
    const cycleTimes = [];
    Object.keys(history).forEach(taskId => {
      const entry = history[taskId];
      const moves = entry.moves.sort((a, b) => a.at.getTime() - b.at.getTime());
      const doneMove = moves.find(move => canonicalColumn_(board, move.to) === doneColumn);
      if (!doneMove) return;
      if (entry.createdAt && doneMove.at.getTime() >= entry.createdAt.getTime()) {
        leadTimes.push((doneMove.at.getTime() - entry.createdAt.getTime()) / 86400000);
      }
      if (startColumn) {
        const startMove = moves.find(move => move.to.toLowerCase() === startColumn.toLowerCase() && move.at.getTime() <= doneMove.at.getTime());
        if (startMove) cycleTimes.push((doneMove.at.getTime() - startMove.at.getTime()) / 86400000);
      }
    });

    const leadTime = describeDurations_(leadTimes);
    const cycleTime = describeDurations_(cycleTimes);
    const taskCount = Object.keys(history).length;
    return {
      success: true,
      boardId: board.id,
      boardName: board.name,
      startColumn: startColumn,
      doneColumn: doneColumn,
      activityRowsUsed: rowsUsed,
      tasksWithRecordedHistory: taskCount,
      leadTime: leadTime,
      cycleTime: cycleTime,
      note: leadTime.sampleSize || cycleTime.sampleSize
        ? 'Measured from ' + rowsUsed + ' Activity Log rows covering ' + taskCount + ' tasks on this board.'
        : 'The Activity Log holds no completed transitions for this board yet, so there is nothing to measure.'
    };
  } catch (error) {
    console.error('Error computing flow metrics:', error);
    return {
      success: false, error: errorMessage_(error), leadTime: { sampleSize: 0 }, cycleTime: { sampleSize: 0 },
      note: 'Flow metrics could not be read.'
    };
  }
}

/**
 * Get recent activity, most recent first.
 * @param {number=} limit - Number of activities to return (1-500, default 50)
 * @return {Array} Array of activities (plain objects; timestamps as ISO strings and labels)
 */
function getRecentActivity(limit) {
  try {
    const max = Math.min(Math.max(Math.floor(Number(limit) || 50), 1), 500);
    const timeZone = spreadsheetTimeZone_();
    const names = {};
    readMembers_().forEach(member => {
      names[member.email.toLowerCase()] = member.name;
    });
    return readTable_('ACTIVITY').rows
      .map(row => {
        const record = row.record;
        const timestamp = toDate_(record['Timestamp']);
        const user = String(record['User'] || '').trim();
        const action = String(record['Action'] || '').trim();
        return {
          id: String(record['ID'] || ''),
          user: user,
          user_name: names[user.toLowerCase()] || user,
          action: action,
          action_label: CONFIG.ACTION_LABELS[action] || action,
          entity_type: String(record['Entity Type'] || ''),
          entity_id: String(record['Entity ID'] || ''),
          details: textValue_(record['Details'], timeZone),
          timestamp: timestamp ? timestamp.toISOString() : '',
          timestamp_label: timestamp ? formatTimestamp_(timestamp, timeZone) : textValue_(record['Timestamp'], timeZone),
          sortKey: timestamp ? timestamp.getTime() : 0,
          row: row.rowNumber
        };
      })
      .sort((a, b) => b.sortKey - a.sortKey || b.row - a.row)
      .slice(0, max)
      .map(item => {
        delete item.sortKey;
        delete item.row;
        return item;
      });
  } catch (error) {
    console.error('Error getting recent activity:', error);
    return [];
  }
}

/**
 * Data for the dialogs and sidebars
 */

/**
 * Get comprehensive data for the board dialog.
 * @param {string=} boardId - Board to show (defaults to the default board, then the first board)
 * @return {Object} All data the board needs, as plain values
 */
function getKanbanFlowData(boardId) {
  const timeZone = spreadsheetTimeZone_();
  const todayKey = dayKey_(new Date(), timeZone);
  const settings = getSettings();
  const boards = readBoards_();
  const board = pickBoard_(boards, boardId, settings);
  const members = readMembers_();
  const tasks = board ? readTasks_().filter(task => isActiveTask_(task) && taskOnBoard_(task, board)) : [];
  const serialized = tasks.map(task => serializeTask_(task, board, timeZone, todayKey));
  const open = serialized.filter(task => !task.done);

  return {
    boards: boards.map(item => boardSummary_(item, timeZone)),
    currentBoard: board ? boardSummary_(board, timeZone) : null,
    tasks: serialized,
    members: members.map(member => memberSummary_(member, timeZone)),
    priorities: CONFIG.TASK_PRIORITIES,
    settings: settings,
    wipEnforcement: settings.wipEnforcement,
    swimlaneField: settings.swimlaneField,
    swimlanes: buildSwimlanes_(serialized, settings.swimlaneField, members),
    stats: {
      total: serialized.length,
      open: open.length,
      done: serialized.length - open.length,
      overdue: open.filter(task => task.due_status === 'overdue').length
    },
    today: todayKey,
    setupDone: !!getSheet_('BOARDS')
  };
}

/**
 * Data for the Add Task dialog.
 * @param {string=} boardId - Board to preselect
 * @return {Object}
 */
function getTaskFormData(boardId) {
  const timeZone = spreadsheetTimeZone_();
  const settings = getSettings();
  const boards = readBoards_();
  const board = pickBoard_(boards, boardId, settings);
  return {
    boards: boards.map(item => boardSummary_(item, timeZone)),
    boardId: board ? board.id : '',
    members: readMembers_().map(member => memberSummary_(member, timeZone)),
    priorities: CONFIG.TASK_PRIORITIES,
    settings: settings
  };
}

/**
 * Data for the Create/Edit Board dialog.
 * @param {string=} boardId - Board to edit; empty to create a new board
 * @return {Object}
 */
function getBoardEditorData(boardId) {
  const board = boardId ? findBoard_(readBoards_(), boardId) : null;
  if (boardId && !board) throw new Error('That board no longer exists.');
  const counts = {};
  if (board) {
    readTasks_().filter(task => isActiveTask_(task) && taskOnBoard_(task, board)).forEach(task => {
      const column = canonicalColumn_(board, task.column);
      if (column) counts[column] = (counts[column] || 0) + 1;
    });
  }
  return {
    board: board ? boardSummary_(board, spreadsheetTimeZone_()) : null,
    taskCounts: counts,
    templates: CONFIG.BOARD_TEMPLATES,
    maxColumns: CONFIG.MAX_COLUMNS,
    colors: CONFIG.COLUMN_COLORS
  };
}

/**
 * Data for the Assign Tasks dialog: open tasks of a board and each member's workload.
 * @param {string=} boardId
 * @return {Object}
 */
function getTaskAssignmentData(boardId) {
  const timeZone = spreadsheetTimeZone_();
  const todayKey = dayKey_(new Date(), timeZone);
  const boards = readBoards_();
  const board = pickBoard_(boards, boardId, getSettings());
  const members = readMembers_();
  const allOpen = readTasks_()
    .filter(isActiveTask_)
    .map(task => ({ task: task, board: findBoard_(boards, task.board) }))
    .filter(item => item.board && !isDoneColumn_(item.board, item.task.column));
  const workload = {};
  allOpen.forEach(item => {
    const key = item.task.assignee.toLowerCase();
    if (!workload[key]) workload[key] = { open: 0, hours: 0 };
    workload[key].open++;
    workload[key].hours += item.task.estimatedHours || 0;
  });
  const tasks = board ? allOpen.filter(item => item.board.id === board.id) : [];
  return {
    boards: boards.map(item => boardSummary_(item, timeZone)),
    currentBoard: board ? boardSummary_(board, timeZone) : null,
    tasks: tasks.map(item => serializeTask_(item.task, item.board, timeZone, todayKey)),
    members: members.map(member => {
      const load = workload[member.email.toLowerCase()] || { open: 0, hours: 0 };
      return Object.assign(memberSummary_(member, timeZone), { openTasks: load.open, openHours: round1_(load.hours) });
    }),
    unassignedOpen: (workload[''] || { open: 0 }).open
  };
}

/**
 * Data for the Manage Members sidebar.
 * @return {Object}
 */
function getTeamData() {
  const timeZone = spreadsheetTimeZone_();
  const boards = readBoards_();
  const counts = {};
  readTasks_().filter(isActiveTask_).forEach(task => {
    const board = findBoard_(boards, task.board);
    if (!board || isDoneColumn_(board, task.column) || !task.assignee) return;
    const key = task.assignee.toLowerCase();
    counts[key] = (counts[key] || 0) + 1;
  });
  return {
    members: readMembers_().map(member => Object.assign(memberSummary_(member, timeZone), { openTasks: counts[member.email.toLowerCase()] || 0 })),
    roles: CONFIG.MEMBER_ROLES,
    currentUser: currentUserEmail_()
  };
}

/**
 * Data for the Analytics dialog.
 * @param {string=} boardId
 * @return {Object}
 */
function getAnalyticsData(boardId) {
  const timeZone = spreadsheetTimeZone_();
  const boards = readBoards_();
  const board = pickBoard_(boards, boardId, getSettings());
  let analytics = null;
  if (board) {
    const tasks = readTasks_().filter(task => isActiveTask_(task) && taskOnBoard_(task, board));
    analytics = computeAnalytics_(board, tasks, readMembers_(), timeZone);
  }
  return {
    boards: boards.map(item => boardSummary_(item, timeZone)),
    currentBoard: board ? boardSummary_(board, timeZone) : null,
    analytics: analytics
  };
}

/**
 * Data for the Settings sidebar.
 * @return {Object}
 */
function getSettingsData() {
  const timeZone = spreadsheetTimeZone_();
  return {
    settings: getSettings(),
    boards: readBoards_().map(board => boardSummary_(board, timeZone)),
    wipModes: CONFIG.WIP_MODES,
    swimlaneFields: CONFIG.SWIMLANE_FIELDS,
    version: CONFIG.VERSION,
    timeZone: timeZone
  };
}

/**
 * Settings (document properties, shared by everyone who uses this spreadsheet)
 */

/**
 * Reads the settings, filling in any key a spreadsheet saved before that key existed.
 * @return {{defaultBoard: string, autoAssign: boolean, wipEnforcement: string, swimlaneField: string, startColumn: string}}
 */
function getSettings() {
  let stored = {};
  try {
    stored = JSON.parse(PropertiesService.getDocumentProperties().getProperty(CONFIG.PROPERTIES_KEYS.SETTINGS) || '{}') || {};
  } catch (error) {
    console.error('Ignoring unreadable KanbanFlow settings:', error);
    stored = {};
  }
  const defaults = CONFIG.DEFAULT_SETTINGS;
  return {
    defaultBoard: typeof stored.defaultBoard === 'string' ? stored.defaultBoard : defaults.defaultBoard,
    autoAssign: stored.autoAssign === true,
    wipEnforcement: normalizeWipMode_(stored.wipEnforcement),
    swimlaneField: normalizeSwimlaneField_(stored.swimlaneField),
    startColumn: typeof stored.startColumn === 'string' ? stored.startColumn.trim() : defaults.startColumn
  };
}

/**
 * Save settings from the Settings sidebar. Keys that are not sent keep their stored value.
 * @param {Object} settings - defaultBoard (board ID or ''), autoAssign, wipEnforcement (block, warn,
 *     off), swimlaneField (none, assignee, priority, label), startColumn (column name or '')
 * @return {Object} Result object with the saved settings
 */
function saveSettings(settings) {
  return runAction_('Error saving settings:', () => {
    const input = settings || {};
    const current = getSettings();
    const pick = key => (input[key] === undefined ? current[key] : input[key]);
    const defaultBoard = typeof pick('defaultBoard') === 'string' ? pick('defaultBoard').trim() : '';
    if (defaultBoard && !findBoard_(readBoards_(), defaultBoard)) {
      throw new Error('The selected default board no longer exists. Reopen Settings and choose another board.');
    }
    const wipEnforcement = String(pick('wipEnforcement')).toLowerCase();
    if (!CONFIG.WIP_MODES.some(m => m.value === wipEnforcement)) throw new Error('Choose block, warn or off for the WIP limit setting.');
    const swimlaneField = String(pick('swimlaneField')).toLowerCase();
    if (!CONFIG.SWIMLANE_FIELDS.some(f => f.value === swimlaneField)) throw new Error('Choose how to group the swimlanes.');
    const startColumn = cleanText_(pick('startColumn'), CONFIG.LIMITS.COLUMN, 'Start column');
    const clean = {
      defaultBoard: defaultBoard,
      autoAssign: pick('autoAssign') === true,
      wipEnforcement: wipEnforcement,
      swimlaneField: swimlaneField,
      startColumn: startColumn
    };
    storeSettings_(clean);
    logActivity_('settings_updated', 'settings', '', 'Changed KanbanFlow settings');
    return { success: true, settings: clean };
  });
}

function storeSettings_(settings) {
  PropertiesService.getDocumentProperties().setProperty(CONFIG.PROPERTIES_KEYS.SETTINGS, JSON.stringify(settings));
}

/**
 * UI Functions
 */

/**
 * Quick Actions > Add Task
 * @param {string=} boardId - Board to preselect
 */
function showAddTask(boardId) {
  showModal_('AddTask', 'Add New Task', 520, 640, { boardId: idParam_(boardId) });
}

/**
 * Quick Actions > Add Board
 */
function showAddBoard() {
  showModal_('AddBoard', 'Create New Board', 700, 640, { boardId: '' });
}

/**
 * Opened from the board's "Edit Board" button.
 * @param {string} boardId
 */
function showEditBoard(boardId) {
  showModal_('AddBoard', 'Edit Board', 700, 640, { boardId: idParam_(boardId) });
}

/**
 * Team > Assign Tasks
 * @param {string=} boardId
 */
function showTaskAssignment(boardId) {
  showModal_('TaskAssignment', 'Assign Tasks', 860, 620, { boardId: idParam_(boardId) });
}

/**
 * Analytics > Burndown Chart
 * @param {string=} boardId
 */
function showBurndownChart(boardId) {
  showAnalytics_('burndown', boardId);
}

/**
 * Analytics > Velocity Report
 * @param {string=} boardId
 */
function showVelocityReport(boardId) {
  showAnalytics_('velocity', boardId);
}

/**
 * Analytics > Team Performance
 * @param {string=} boardId
 */
function showTeamPerformance(boardId) {
  showAnalytics_('team', boardId);
}

/**
 * Analytics > Lead and Cycle Time
 * @param {string=} boardId
 */
function showFlowMetrics(boardId) {
  showAnalytics_('flow', boardId);
}

function showAnalytics_(tab, boardId) {
  showModal_('Analytics', 'KanbanFlow Analytics', 920, 660, { boardId: idParam_(boardId), initialTab: tab });
}

/**
 * Team > Manage Members
 */
function showTeamManagement() {
  showSidebar_('TeamManagement', 'Team Members');
}

/**
 * Team > Activity Log
 */
function showActivityLog() {
  showSidebar_('ActivityLog', 'Activity Log');
}

/**
 * Settings
 */
function showSettings() {
  showSidebar_('Settings', 'KanbanFlow Settings');
}

/**
 * Include another HTML file (shared styles) in a template.
 * @param {string} filename
 * @return {string}
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function showModal_(file, title, width, height, variables) {
  const template = HtmlService.createTemplateFromFile(file);
  Object.keys(variables || {}).forEach(key => {
    template[key] = variables[key];
  });
  const output = template.evaluate().setTitle(title).setWidth(width).setHeight(height);
  SpreadsheetApp.getUi().showModalDialog(output, title);
}

function showSidebar_(file, title) {
  const output = HtmlService.createTemplateFromFile(file).evaluate().setTitle(title);
  SpreadsheetApp.getUi().showSidebar(output);
}

/**
 * Sheet access helpers. Columns are located by their header, so users may reorder columns
 * or add their own columns to the KanbanFlow sheets.
 */

/**
 * @param {string} key Key of CONFIG.SHEET_NAMES
 * @return {GoogleAppsScript.Spreadsheet.Sheet|null} The sheet, or null if it does not exist yet
 */
function getSheet_(key) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAMES[key]);
  if (sheet) return sheet;
  const legacyName = CONFIG.LEGACY_SHEET_NAMES[key];
  const legacy = legacyName ? spreadsheet.getSheetByName(legacyName) : null;
  const expected = CONFIG.SHEET_HEADERS[key];
  if (legacy && sheetHeaders_(legacy).slice(0, expected.length).join('|') === expected.join('|')) {
    legacy.setName(CONFIG.SHEET_NAMES[key]);
    return legacy;
  }
  return null;
}

/**
 * Get or create a sheet, making sure all KanbanFlow headers exist.
 * @param {string} key Key of CONFIG.SHEET_NAMES
 * @return {GoogleAppsScript.Spreadsheet.Sheet}
 */
function getOrCreateSheet_(key) {
  const existing = getSheet_(key);
  if (existing) {
    ensureHeaders_(existing, key);
    return existing;
  }
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const activeSheet = spreadsheet.getActiveSheet();
  const sheet = spreadsheet.insertSheet(CONFIG.SHEET_NAMES[key]);
  setupSheetStructure_(sheet, key);
  if (activeSheet) spreadsheet.setActiveSheet(activeSheet); // insertSheet activates the new sheet
  return sheet;
}

function sheetHeaders_(sheet) {
  const lastColumn = sheet.getLastColumn();
  if (lastColumn < 1) return [];
  return sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(header => String(header).trim());
}

function ensureHeaders_(sheet, key) {
  const headers = sheetHeaders_(sheet);
  if (headers.every(header => header === '')) {
    setupSheetStructure_(sheet, key);
    return;
  }
  const missing = CONFIG.SHEET_HEADERS[key].filter(header => headers.indexOf(header) === -1);
  if (missing.length) sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
}

/**
 * Read a whole sheet in one call.
 * @param {string} key Key of CONFIG.SHEET_NAMES
 * @return {{sheet: ?GoogleAppsScript.Spreadsheet.Sheet, headers: string[], rows: Array<{rowNumber: number, record: Object}>}}
 */
function readTable_(key) {
  const sheet = getSheet_(key);
  if (!sheet) return { sheet: null, headers: CONFIG.SHEET_HEADERS[key].slice(), rows: [] };
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(header => String(header).trim());
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(cell => cell === '' || cell === null)) continue;
    const record = {};
    headers.forEach((header, index) => {
      if (header && !(header in record)) record[header] = row[index];
    });
    rows.push({ rowNumber: i + 1, record: record });
  }
  return { sheet: sheet, headers: headers, rows: rows };
}

/**
 * Append one row, placing each value under its header.
 */
function appendRecord_(key, record) {
  const sheet = getOrCreateSheet_(key);
  const headers = sheetHeaders_(sheet);
  sheet.appendRow(headers.map(header => (Object.prototype.hasOwnProperty.call(record, header) ? record[header] : '')));
}

/**
 * Write only the changed cells of a row, so formulas in other columns are kept.
 */
function updateCells_(table, rowNumber, changes) {
  Object.keys(changes).forEach(header => {
    const index = table.headers.indexOf(header);
    if (index !== -1) table.sheet.getRange(rowNumber, index + 1).setValue(changes[header]);
  });
}

/**
 * Record helpers
 */

function readTasks_(timeZone) {
  return tableTasks_(readTable_('TASKS'), timeZone);
}

function tableTasks_(table, timeZone) {
  const tz = timeZone || spreadsheetTimeZone_();
  return table.rows.map(row => taskFromRecord_(row.record, row.rowNumber, tz)).filter(task => task.id);
}

function taskFromRecord_(record, rowNumber, timeZone) {
  timeZone = timeZone || spreadsheetTimeZone_();
  return {
    rowNumber: rowNumber,
    id: String(record['ID'] === undefined ? '' : record['ID']).trim(),
    title: textValue_(record['Title'], timeZone),
    description: textValue_(record['Description'], timeZone),
    board: String(record['Board'] === undefined ? '' : record['Board']).trim(),
    column: textValue_(record['Column'], timeZone),
    priority: String(record['Priority'] || '').trim().toLowerCase() || 'medium',
    assignee: String(record['Assignee'] || '').trim(),
    reporter: String(record['Reporter'] || '').trim(),
    dueRaw: record['Due Date'] === undefined ? '' : record['Due Date'],
    estimatedHours: numberOrNull_(record['Estimated Hours']),
    actualHours: numberOrNull_(record['Actual Hours']),
    labels: textValue_(record['Labels'], timeZone),
    status: String(record['Status'] || '').trim().toLowerCase(),
    createdAt: toDate_(record['Created Date']),
    updatedAt: toDate_(record['Updated Date']),
    completedAt: toDate_(record['Completed Date']),
    completedRaw: isDate_(record['Completed Date']) ? 'date' : String(record['Completed Date'] === undefined ? '' : record['Completed Date']).trim()
  };
}

function isActiveTask_(task) {
  return task.status !== 'archived' && task.status !== 'deleted';
}

/** Tasks reference their board by ID; a board name typed by hand also works. */
function taskOnBoard_(task, board) {
  return task.board === board.id || (task.board !== '' && task.board.toLowerCase() === board.name.toLowerCase());
}

function findTaskRow_(table, taskId) {
  const id = String(taskId === undefined || taskId === null ? '' : taskId).trim();
  const row = id ? table.rows.find(r => String(r.record['ID']).trim() === id) : null;
  if (!row) throw new Error('Task not found. It may have been archived or deleted; refresh and try again.');
  return row;
}

function readBoards_(timeZone) {
  const tz = timeZone || spreadsheetTimeZone_();
  return readTable_('BOARDS').rows
    .map(row => boardFromRecord_(row.record, tz))
    .filter(board => board.id && board.active);
}

function boardFromRecord_(record, timeZone) {
  const active = record['Active'];
  timeZone = timeZone || spreadsheetTimeZone_();
  return {
    id: String(record['ID'] === undefined ? '' : record['ID']).trim(),
    name: textValue_(record['Name'], timeZone) || 'Untitled board',
    description: textValue_(record['Description'], timeZone),
    owner: String(record['Owner'] || '').trim(),
    columns: parseColumns_(record['Columns']),
    createdAt: toDate_(record['Created Date']),
    updatedAt: toDate_(record['Updated Date']),
    active: !(active === false || /^(false|no|0|archived)$/i.test(String(active).trim()))
  };
}

function findBoard_(boards, idOrName) {
  const key = String(idOrName === undefined || idOrName === null ? '' : idOrName).trim();
  if (!key) return null;
  return boards.find(board => board.id === key) ||
    boards.find(board => board.name.toLowerCase() === key.toLowerCase()) || null;
}

function requireBoard_(idOrName) {
  const board = findBoard_(readBoards_(), idOrName);
  if (!board) throw new Error('That board no longer exists. Choose another board or run Setup KanbanFlow.');
  return board;
}

function pickBoard_(boards, boardId, settings) {
  return findBoard_(boards, boardId) || findBoard_(boards, settings.defaultBoard) || boards[0] || null;
}

function createBoardRecord_(boardData) {
  const data = boardData || {};
  const name = cleanText_(data.name, CONFIG.LIMITS.NAME, 'Board name');
  if (!name) throw new Error('Please enter a board name.');
  const columns = normalizeColumns_(data.columns === undefined ? CONFIG.DEFAULT_COLUMNS : data.columns);
  const boardId = Utilities.getUuid();
  const now = new Date();
  appendRecord_('BOARDS', {
    'ID': boardId,
    'Name': asText_(name),
    'Description': asText_(cleanText_(data.description, CONFIG.LIMITS.DESCRIPTION, 'Description')),
    'Owner': currentUserEmail_(),
    'Columns': JSON.stringify(columns),
    'Created Date': now,
    'Updated Date': now,
    'Active': true
  });
  logActivity_('board_created', 'board', boardId, `Created board "${name}" with ${columns.length} columns`);
  return { id: boardId, name: name, columns: columns };
}

/**
 * Validate the columns a user entered for a board.
 * @param {Array<Object>} columns [{ name, color, wipLimit }]
 * @return {Array<Object>} Clean columns with order 1..n
 */
function normalizeColumns_(columns) {
  if (!Array.isArray(columns) || columns.length === 0) throw new Error('A board needs at least one column.');
  if (columns.length > CONFIG.MAX_COLUMNS) throw new Error(`A board can have at most ${CONFIG.MAX_COLUMNS} columns.`);
  const seen = {};
  return columns.map((column, index) => {
    const name = cleanText_(column && column.name, CONFIG.LIMITS.COLUMN, 'Column name');
    if (!name) throw new Error(`Column ${index + 1} needs a name.`);
    if (seen[name.toLowerCase()]) throw new Error(`Two columns are named "${name}". Column names must be different.`);
    seen[name.toLowerCase()] = true;
    const rawLimit = column.wipLimit;
    let wipLimit = null;
    if (rawLimit !== null && rawLimit !== undefined && String(rawLimit).trim() !== '') {
      wipLimit = Number(rawLimit);
      if (!Number.isInteger(wipLimit) || wipLimit < 1 || wipLimit > 999) {
        throw new Error(`The WIP limit of "${name}" must be a whole number from 1 to 999, or empty for no limit.`);
      }
    }
    return {
      name: name,
      color: validColor_(column.color) || CONFIG.COLUMN_COLORS[index % CONFIG.COLUMN_COLORS.length],
      order: index + 1,
      wipLimit: wipLimit
    };
  });
}

/**
 * Read the Columns JSON of a board leniently (invalid entries are skipped).
 */
function parseColumns_(value) {
  let parsed = null;
  try {
    parsed = JSON.parse(String(value || ''));
  } catch (error) {
    parsed = null;
  }
  const seen = {};
  const columns = (Array.isArray(parsed) ? parsed : [])
    .filter(column => column && String(column.name || '').trim())
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
    .filter(column => {
      const key = String(column.name).trim().toLowerCase();
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    })
    .map((column, index) => {
      const limit = Number(column.wipLimit);
      return {
        name: String(column.name).trim(),
        color: validColor_(column.color) || CONFIG.COLUMN_COLORS[index % CONFIG.COLUMN_COLORS.length],
        order: index + 1,
        wipLimit: Number.isInteger(limit) && limit > 0 ? limit : null
      };
    });
  return columns.length ? columns : CONFIG.DEFAULT_COLUMNS.map(column => Object.assign({}, column));
}

function validColor_(value) {
  const color = String(value || '').trim();
  return /^#[0-9a-f]{6}$/i.test(color) ? color : '';
}

/** The board's column with this name (case-insensitive), or '' if there is none. */
function canonicalColumn_(board, name) {
  const key = String(name || '').trim().toLowerCase();
  const column = board.columns.find(c => c.name.toLowerCase() === key);
  return column ? column.name : '';
}

function requireColumn_(board, name) {
  const column = canonicalColumn_(board, name);
  if (!column) throw new Error(`The board "${board.name}" has no column named "${String(name || '').trim()}".`);
  return column;
}

function doneColumnName_(board) {
  const named = board.columns.find(column => CONFIG.DONE_COLUMN_NAMES.indexOf(column.name.toLowerCase()) !== -1);
  return named ? named.name : board.columns[board.columns.length - 1].name;
}

function isDoneColumn_(board, columnName) {
  return !!board && canonicalColumn_(board, columnName) === doneColumnName_(board);
}

/** Completed Date is set when a task enters the done column and cleared when it leaves it. */
function completionChanges_(wasDone, nowDone, task, now) {
  if (nowDone && !wasDone) return { 'Completed Date': now };
  if (!nowDone && (task.completedAt || task.completedRaw !== '')) return { 'Completed Date': '' };
  return {};
}

/**
 * Works out whether placing one more task in a column would break its WIP limit. Columns without a
 * limit are unlimited, and in "off" mode nothing is ever exceeded (the badge still shows the count).
 * @return {{mode: string, column: string, limit: ?number, current: number, exceeded: boolean}}
 */
function evaluateWip_(board, columnName, tasks, movingTaskId, settings) {
  const mode = normalizeWipMode_(settings.wipEnforcement);
  const result = { mode: mode, column: columnName, limit: null, current: 0, exceeded: false };
  if (mode === 'off') return result;
  const column = board.columns.find(c => c.name === columnName);
  if (!column || !column.wipLimit) return result;
  result.limit = column.wipLimit;
  result.current = tasks.filter(task => isActiveTask_(task) && taskOnBoard_(task, board) &&
    canonicalColumn_(board, task.column) === columnName && task.id !== movingTaskId).length;
  result.exceeded = result.current + 1 > column.wipLimit;
  return result;
}

/**
 * Wording shared by the block and warn paths: always names the column, the count and the limit.
 * @param {Object} wip Result of evaluateWip_
 * @param {string} action 'created' or 'moved'
 */
function wipMessage_(wip, action) {
  const base = 'Column "' + wip.column + '" already holds ' + wip.current + ' of its WIP limit of ' + wip.limit + '.';
  if (wip.mode === 'block') {
    return base + (action === 'created' ? ' The task was not created.' : ' The task was not moved.') +
      ' Finish or move a task out first, or change the WIP limit setting.';
  }
  return base + ' Adding another one puts it over the limit.';
}

/** The error runAction_ turns into a structured refusal the board can show as a banner. */
function wipRefusal_(wip, action) {
  const error = new Error(wipMessage_(wip, action));
  error.wip = wip;
  return error;
}

/** Adds the WIP warning to a successful result (only reachable in "warn" mode). */
function withWipResult_(result, wip, action) {
  if (wip && wip.exceeded) {
    Object.assign(result, wipFields_(wip), { warning: wipMessage_(wip, action) });
  }
  return result;
}

function wipFields_(wip) {
  return { wipExceeded: true, wipMode: wip.mode, column: wip.column, limit: wip.limit, current: wip.current };
}

function normalizeWipMode_(mode) {
  const value = String(mode === null || mode === undefined ? '' : mode).toLowerCase();
  return CONFIG.WIP_MODES.some(m => m.value === value) ? value : CONFIG.DEFAULT_SETTINGS.wipEnforcement;
}

function normalizeSwimlaneField_(field) {
  const value = String(field === null || field === undefined ? '' : field).toLowerCase();
  return CONFIG.SWIMLANE_FIELDS.some(f => f.value === value) ? value : CONFIG.DEFAULT_SETTINGS.swimlaneField;
}

function readMembers_(timeZone) {
  timeZone = timeZone || spreadsheetTimeZone_();
  return readTable_('MEMBERS').rows
    .map(row => memberFromRecord_(row.record, row.rowNumber, timeZone))
    .filter(member => member.active && member.email);
}

function memberFromRecord_(record, rowNumber, timeZone) {
  const active = record['Active'];
  return {
    rowNumber: rowNumber,
    id: String(record['ID'] === undefined ? '' : record['ID']).trim(),
    name: textValue_(record['Name'], timeZone),
    email: String(record['Email'] || '').trim(),
    role: String(record['Role'] || '').trim() || 'Member',
    avatar: String(record['Avatar'] || '').trim(),
    active: !(active === false || /^(false|no|0)$/i.test(String(active).trim())),
    joinedAt: toDate_(record['Joined Date'])
  };
}

function findMemberRow_(table, memberId) {
  const id = String(memberId === undefined || memberId === null ? '' : memberId).trim();
  const row = id ? table.rows.find(r => String(r.record['ID']).trim() === id) : null;
  if (!row) throw new Error('Team member not found. Refresh the list and try again.');
  return row;
}

function addMemberRecord_(memberData) {
  const data = memberData || {};
  const name = cleanText_(data.name, CONFIG.LIMITS.NAME, 'Name');
  const email = cleanEmail_(data.email, 'Email');
  if (!name || !email) throw new Error('Name and email are required.');
  const role = normalizeRole_(data.role);
  const table = readTable_('MEMBERS');
  const timeZone = spreadsheetTimeZone_();
  const existing = table.rows
    .map(row => memberFromRecord_(row.record, row.rowNumber, timeZone))
    .find(member => member.email.toLowerCase() === email.toLowerCase());
  if (existing && existing.active) throw new Error(`${email} is already on the team.`);
  if (existing) {
    updateCells_(table, existing.rowNumber, { 'Name': asText_(name), 'Role': role, 'Active': true });
    logActivity_('member_added', 'member', existing.id, `Re-added ${name} (${email}) as ${role}`);
    return { id: existing.id, reactivated: true };
  }
  const memberId = Utilities.getUuid();
  appendRecord_('MEMBERS', {
    'ID': memberId,
    'Name': asText_(name),
    'Email': email,
    'Role': role,
    'Avatar': '',
    'Active': true,
    'Joined Date': new Date()
  });
  logActivity_('member_added', 'member', memberId, `Added ${name} (${email}) as ${role}`);
  return { id: memberId, reactivated: false };
}

function normalizeRole_(role) {
  const value = String(role || '').trim().toLowerCase();
  return CONFIG.MEMBER_ROLES.find(r => r.toLowerCase() === value) || 'Member';
}

function normalizePriority_(priority) {
  const value = String(priority || '').trim().toLowerCase();
  return CONFIG.TASK_PRIORITIES.some(p => p.value === value) ? value : 'medium';
}

function normalizeTaskUpdates_(updates) {
  if (!updates || typeof updates !== 'object') throw new Error('No changes were sent.');
  const out = {};
  Object.keys(updates).forEach(key => {
    if (EDITABLE_TASK_FIELDS[key]) {
      out[key] = updates[key];
      return;
    }
    const field = Object.keys(EDITABLE_TASK_FIELDS).find(name => EDITABLE_TASK_FIELDS[name] === key);
    if (field) out[field] = updates[key];
  });
  return out;
}

/**
 * Swimlanes
 */

/**
 * The lane a task belongs to, read off the task itself.
 * @param {Object} task Serialized task
 * @param {string} field assignee, priority or label
 * @param {Array<Object>} members Team members, so a lane shows a name instead of an email
 * @return {{key: string, label: string, isNone: boolean, weight: number}}
 */
function getSwimlaneValue_(task, field, members) {
  if (field === 'assignee') {
    const email = String(task.assignee || '').trim();
    if (!email) return { key: 'none', label: 'Unassigned', isNone: true, weight: 0 };
    const member = (members || []).find(m => m.email.toLowerCase() === email.toLowerCase());
    return { key: 'assignee:' + email.toLowerCase(), label: member ? member.name : email, isNone: false, weight: 0 };
  }
  if (field === 'priority') {
    const value = String(task.priority || '').trim().toLowerCase();
    if (!value) return { key: 'none', label: 'No priority', isNone: true, weight: 0 };
    const priority = CONFIG.TASK_PRIORITIES.find(p => p.value === value);
    return { key: 'priority:' + value, label: priority ? priority.label : value, isNone: false, weight: priority ? priority.weight : 0 };
  }
  // Labels are a comma separated list; a card sits in the lane of its first label so it appears once.
  const labels = String(task.labels || '').split(',').map(label => label.trim()).filter(Boolean);
  if (!labels.length) return { key: 'none', label: 'No label', isNone: true, weight: 0 };
  return { key: 'label:' + labels[0].toLowerCase(), label: labels[0], isNone: false, weight: 0 };
}

/**
 * Groups tasks into horizontal lanes on a field the task row already carries, so boards created
 * before swimlanes existed keep working unchanged.
 * @param {Array<Object>} tasks Serialized tasks
 * @param {string} field none, assignee, priority or label
 * @param {Array<Object>} members Team members
 * @return {Array<{id: string, label: string, field: string, count: number, isNone: boolean, weight: number, taskIds: string[]}>}
 */
function buildSwimlanes_(tasks, field, members) {
  const list = tasks || [];
  const laneField = normalizeSwimlaneField_(field);
  const all = (count, ids) => [{ id: 'all', label: 'All tasks', field: laneField, count: count, isNone: false, weight: 0, taskIds: ids }];
  if (laneField === 'none') return all(list.length, list.map(task => task.id));
  const lanes = [];
  const index = {};
  list.forEach(task => {
    const value = getSwimlaneValue_(task, laneField, members);
    if (!index[value.key]) {
      index[value.key] = { id: value.key, label: value.label, field: laneField, count: 0, isNone: value.isNone, weight: value.weight, taskIds: [] };
      lanes.push(index[value.key]);
    }
    index[value.key].count++;
    index[value.key].taskIds.push(task.id);
  });
  if (!lanes.length) return all(0, []);
  lanes.sort((a, b) => {
    if (a.isNone !== b.isNone) return a.isNone ? 1 : -1;
    if (laneField === 'priority') return b.weight - a.weight;
    return String(a.label).localeCompare(String(b.label));
  });
  return lanes;
}

/**
 * Plain objects for the dialogs (google.script.run cannot send Date objects)
 */

function serializeTask_(task, board, timeZone, todayKey) {
  const due = describeDueDate_(task.dueRaw, timeZone, todayKey);
  const done = isDoneColumn_(board, task.column);
  const column = board ? canonicalColumn_(board, task.column) : '';
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    board: board ? board.id : task.board,
    column: column || task.column,
    column_known: !!column,
    priority: task.priority,
    assignee: task.assignee,
    reporter: task.reporter,
    due_date: due.key || due.text,
    due_label: due.label,
    due_status: done ? '' : due.status,
    due_in_days: due.days,
    estimated_hours: task.estimatedHours === null ? '' : task.estimatedHours,
    actual_hours: task.actualHours === null ? '' : task.actualHours,
    labels: task.labels,
    status: task.status || 'active',
    done: done,
    created_date: task.createdAt ? task.createdAt.toISOString() : '',
    updated_date: task.updatedAt ? task.updatedAt.toISOString() : '',
    completed_date: task.completedAt ? task.completedAt.toISOString() : '',
    created_label: formatTimestamp_(task.createdAt, timeZone),
    updated_label: formatTimestamp_(task.updatedAt, timeZone),
    completed_label: formatTimestamp_(task.completedAt, timeZone)
  };
}

function boardSummary_(board, timeZone) {
  return {
    id: board.id,
    name: board.name,
    description: board.description,
    owner: board.owner,
    columns: board.columns.map(column => Object.assign({}, column)),
    doneColumn: doneColumnName_(board),
    created_date: board.createdAt ? board.createdAt.toISOString() : '',
    updated_date: board.updatedAt ? board.updatedAt.toISOString() : '',
    created_label: formatTimestamp_(board.createdAt, timeZone)
  };
}

function memberSummary_(member, timeZone) {
  return {
    id: member.id,
    name: member.name || member.email.split('@')[0],
    email: member.email,
    role: member.role,
    joined_date: member.joinedAt ? member.joinedAt.toISOString() : '',
    joined_label: formatTimestamp_(member.joinedAt, timeZone)
  };
}

/**
 * Value helpers
 */

/**
 * Generate a unique task ID (TASK-000001, TASK-000002, ...): one higher than the highest of the IDs
 * in the sheet and of a counter that never decreases (see rememberTaskId_), so deleting rows cannot
 * recycle an ID. Callers hold the document lock while creating the task.
 * @param {Array<string>} existingIds
 * @return {string} Task ID
 */
function generateTaskId_(existingIds) {
  let highest = 0;
  existingIds.forEach(id => {
    const match = /^TASK-(\d+)$/i.exec(String(id).trim());
    if (match) highest = Math.max(highest, Number(match[1]));
  });
  const properties = PropertiesService.getDocumentProperties();
  const issued = parseInt(properties.getProperty(TASK_COUNTER_PROPERTY) || '0', 10);
  const next = Math.max(highest, isNaN(issued) ? 0 : issued) + 1;
  return 'TASK-' + String(next).padStart(6, '0');
}

/** Remembers the highest ID issued; called after the task row has been written. */
function rememberTaskId_(taskId) {
  const number = Number(String(taskId).replace(/^TASK-/, ''));
  if (number > 0) PropertiesService.getDocumentProperties().setProperty(TASK_COUNTER_PROPERTY, String(number));
}

function cleanText_(value, maxLength, label) {
  const text = String(value === null || value === undefined ? '' : value).trim();
  if (maxLength && text.length > maxLength) throw new Error(`${label || 'Text'} is too long (at most ${maxLength} characters).`);
  return text;
}

/**
 * Store user-typed text as text: a leading apostrophe stops Sheets from turning values such as
 * "=1+1", "2024-01-31" or "007" into formulas, dates or numbers. It is not part of the value.
 */
function asText_(value) {
  const text = String(value === null || value === undefined ? '' : value);
  return text === '' ? '' : `'${text}`;
}

function cleanEmail_(value, label) {
  const email = String(value === null || value === undefined ? '' : value).trim();
  if (!email) return '';
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) throw new Error(`${label || 'Email'} "${email}" is not a valid email address.`);
  return email;
}

function cleanLabels_(value) {
  const seen = {};
  const labels = String(value === null || value === undefined ? '' : value)
    .split(',')
    .map(label => label.trim())
    .filter(label => {
      if (!label || seen[label.toLowerCase()]) return false;
      seen[label.toLowerCase()] = true;
      return true;
    })
    .join(', ');
  if (labels.length > CONFIG.LIMITS.LABELS) throw new Error(`Labels are too long (at most ${CONFIG.LIMITS.LABELS} characters).`);
  return labels;
}

function parseHours_(value, label) {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  const hours = Number(value);
  if (!isFinite(hours) || hours < 0 || hours > 100000) throw new Error(`${label} must be a number of 0 or more.`);
  return Math.round(hours * 100) / 100;
}

/**
 * Parse a due date from a date input (YYYY-MM-DD) into a Date at midnight in the spreadsheet's
 * time zone, so the sheet shows the same calendar date the user picked.
 */
function parseDueDate_(value, timeZone) {
  const text = String(value === null || value === undefined ? '' : value).trim();
  if (!text) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new Error(`Due date "${text}" is not a date. Use the date picker (YYYY-MM-DD).`);
  const date = Utilities.parseDate(text, timeZone, 'yyyy-MM-dd');
  if (Utilities.formatDate(date, timeZone, 'yyyy-MM-dd') !== text) throw new Error(`Due date "${text}" is not a valid calendar date.`);
  return date;
}

function describeDueDate_(raw, timeZone, todayKey) {
  const key = dueDateKey_(raw, timeZone);
  if (!key) {
    const text = isDate_(raw) ? '' : String(raw === null || raw === undefined ? '' : raw).trim();
    return { key: '', text: text, label: text, status: '', days: null };
  }
  const days = daysBetweenKeys_(todayKey, key);
  return {
    key: key,
    text: '',
    label: formatDayKey_(key, 'MMM d, yyyy'),
    status: days < 0 ? 'overdue' : days === 0 ? 'today' : days <= 3 ? 'soon' : 'later',
    days: days
  };
}

/** yyyy-MM-dd of a due date cell (a Date, or text typed as YYYY-MM-DD), or ''. */
function dueDateKey_(value, timeZone) {
  if (isDate_(value)) return isNaN(value.getTime()) ? '' : Utilities.formatDate(value, timeZone, 'yyyy-MM-dd');
  const text = String(value === null || value === undefined ? '' : value).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
}

function toDate_(value) {
  if (isDate_(value)) return isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value.trim());
  return isNaN(date.getTime()) ? null : date;
}

function isDate_(value) {
  return Object.prototype.toString.call(value) === '[object Date]';
}

function textValue_(value, timeZone) {
  if (value === null || value === undefined) return '';
  if (isDate_(value)) return isNaN(value.getTime()) ? '' : Utilities.formatDate(value, timeZone, 'yyyy-MM-dd');
  return String(value).trim();
}

function numberOrNull_(value) {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  return isFinite(number) ? number : null;
}

function round1_(value) {
  return Math.round(value * 10) / 10;
}

function spreadsheetTimeZone_() {
  return SpreadsheetApp.getActive().getSpreadsheetTimeZone() || Session.getScriptTimeZone();
}

function dayKey_(date, timeZone) {
  return Utilities.formatDate(date, timeZone, 'yyyy-MM-dd');
}

function dayKeyToUtc_(key) {
  const parts = key.split('-').map(Number);
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function shiftDayKey_(key, days) {
  const parts = key.split('-').map(Number);
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days)).toISOString().slice(0, 10);
}

function daysBetweenKeys_(fromKey, toKey) {
  return Math.round((dayKeyToUtc_(toKey) - dayKeyToUtc_(fromKey)) / 86400000);
}

function formatDayKey_(key, pattern) {
  return Utilities.formatDate(new Date(dayKeyToUtc_(key)), 'UTC', pattern);
}

function formatTimestamp_(date, timeZone) {
  return date ? Utilities.formatDate(date, timeZone, 'MMM d, yyyy h:mm a') : '';
}

function idParam_(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function currentUserEmail_() {
  try {
    return Session.getActiveUser().getEmail() || '';
  } catch (error) {
    return '';
  }
}

function errorMessage_(error) {
  return error && error.message ? error.message : String(error);
}

/**
 * Run a change while holding the document lock, so two people editing the board at the same
 * time cannot overwrite each other's rows.
 */
function withDocumentLock_(callback) {
  const lock = LockService.getDocumentLock();
  if (lock && !lock.tryLock(15000)) {
    throw new Error('Another KanbanFlow change is being saved. Please try again in a few seconds.');
  }
  try {
    const result = callback();
    SpreadsheetApp.flush();
    return result;
  } finally {
    if (lock) lock.releaseLock();
  }
}

/**
 * Run a change under the lock and turn errors into { success: false, error } for the dialogs.
 */
function runAction_(label, callback) {
  try {
    return withDocumentLock_(callback);
  } catch (error) {
    console.error(label, error);
    const result = { success: false, error: errorMessage_(error) };
    if (error && error.wip) Object.assign(result, wipFields_(error.wip));
    return result;
  }
}
