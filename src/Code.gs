/**
 * KanbanFlow - Kanban Board Project Management for Google Sheets
 * Author: Isreal Oyarinde
 * Description: Kanban boards that live in your spreadsheet
 */

// Global configuration
const CONFIG = {
  VERSION: '1.1.0',
  PROPERTIES_KEYS: {
    SETTINGS: 'kanbanflow_settings',
    BOARDS: 'kanbanflow_boards',
    TASKS: 'kanbanflow_tasks',
    MEMBERS: 'kanbanflow_members',
    ANALYTICS: 'kanbanflow_analytics',
    ACTIVITY: 'kanbanflow_activity'
  },
  SHEET_NAMES: {
    TASKS: 'KanbanFlow Tasks',
    BOARDS: 'KanbanFlow Boards',
    MEMBERS: 'Team Members',
    ACTIVITY: 'Activity Log'
  },
  DEFAULT_COLUMNS: [
    { name: 'Backlog', color: '#9E9E9E', order: 1, wipLimit: null },
    { name: 'To Do', color: '#2196F3', order: 2, wipLimit: 10 },
    { name: 'In Progress', color: '#FF9800', order: 3, wipLimit: 5 },
    { name: 'Review', color: '#9C27B0', order: 4, wipLimit: 3 },
    { name: 'Done', color: '#4CAF50', order: 5, wipLimit: null }
  ],
  TASK_PRIORITIES: [
    { label: 'Critical', value: 'critical', color: '#F44336', weight: 4 },
    { label: 'High', value: 'high', color: '#FF9800', weight: 3 },
    { label: 'Medium', value: 'medium', color: '#2196F3', weight: 2 },
    { label: 'Low', value: 'low', color: '#4CAF50', weight: 1 }
  ],
  // How a WIP limit behaves when a card would push a column past it.
  WIP_MODES: [
    { label: 'Block the move', value: 'block' },
    { label: 'Warn but allow it', value: 'warn' },
    { label: 'Off (show the count only)', value: 'off' }
  ],
  // Fields a board can be grouped into horizontal lanes by. Every one of these
  // already exists on a task row, so no new Tasks column is needed.
  SWIMLANE_FIELDS: [
    { label: 'No swimlanes', value: 'none' },
    { label: 'Assignee', value: 'assignee' },
    { label: 'Priority', value: 'priority' },
    { label: 'Label', value: 'label' }
  ],
  // Column names treated as "work finished" for completion and flow metrics.
  DONE_COLUMN_NAMES: ['done', 'completed'],
  DEFAULT_SETTINGS: {
    defaultBoard: null,
    autoAssign: false,
    notifications: true,
    theme: 'light',
    wipEnforcement: 'warn',
    swimlaneField: 'none',
    startColumn: ''
  }
};

/**
 * Initialize KanbanFlow when spreadsheet is opened
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createAddonMenu()
    .addItem('Open Kanban Board', 'showKanbanBoard')
    .addSeparator()
    .addSubMenu(ui.createMenu('Quick Actions')
      .addItem('Add Task', 'showAddTask')
      .addItem('Add Board', 'showAddBoard')
      .addItem('Refresh Board', 'refreshBoardDataFromMenu'))
    .addSubMenu(ui.createMenu('Team')
      .addItem('Manage Members', 'showTeamManagement')
      .addItem('Activity Log', 'showActivityLog'))
    .addSeparator()
    .addItem('Setup KanbanFlow', 'setupKanbanFlow')
    .addItem('Settings', 'showSettings')
    .addToUi();
}

/**
 * Show the main Kanban board interface
 */
function showKanbanBoard() {
  const html = HtmlService.createTemplateFromFile('KanbanBoard');
  html.data = getKanbanFlowData();
  
  const htmlOutput = html.evaluate()
    .setTitle('KanbanFlow Board')
    .setWidth(1200)
    .setHeight(800);
    
  SpreadsheetApp.getUi().showModalDialog(htmlOutput, 'KanbanFlow - Project Management Board');
}

/**
 * Setup KanbanFlow sheets and initial data
 */
function setupKanbanFlow() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    
    // Create necessary sheets
    createKanbanFlowSheets();
    
    // Initialize default board and columns
    initializeDefaultBoard();
    
    // Initialize team members
    initializeTeamMembers();
    
    SpreadsheetApp.getUi().alert('KanbanFlow setup completed! You can now start managing your projects with Kanban boards.');
    
    // Open the Kanban board after setup
    showKanbanBoard();
    
  } catch (error) {
    console.error('Error setting up KanbanFlow:', error);
    SpreadsheetApp.getUi().alert('Error setting up KanbanFlow: ' + error.toString());
  }
}

/**
 * Create necessary sheets for KanbanFlow
 */
function createKanbanFlowSheets() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  
  Object.values(CONFIG.SHEET_NAMES).forEach(sheetName => {
    if (!spreadsheet.getSheetByName(sheetName)) {
      const sheet = spreadsheet.insertSheet(sheetName);
      setupSheetStructure(sheet, sheetName);
    }
  });
}

/**
 * Setup structure for specific sheets
 * @param {Sheet} sheet - The sheet to setup
 * @param {string} sheetName - Name of the sheet
 */
function setupSheetStructure(sheet, sheetName) {
  switch (sheetName) {
    case CONFIG.SHEET_NAMES.TASKS:
      setupTasksSheet(sheet);
      break;
    case CONFIG.SHEET_NAMES.BOARDS:
      setupBoardsSheet(sheet);
      break;
    case CONFIG.SHEET_NAMES.MEMBERS:
      setupMembersSheet(sheet);
      break;
    case CONFIG.SHEET_NAMES.ACTIVITY:
      setupActivitySheet(sheet);
      break;
  }
}

/**
 * Setup tasks sheet structure
 * @param {Sheet} sheet - Tasks sheet
 */
function setupTasksSheet(sheet) {
  const headers = [
    'ID', 'Title', 'Description', 'Board', 'Column', 'Priority', 
    'Assignee', 'Reporter', 'Due Date', 'Estimated Hours', 'Actual Hours', 
    'Labels', 'Status', 'Created Date', 'Updated Date', 'Completed Date'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  
  // Format header row
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setBackground('#4285f4')
           .setFontColor('white')
           .setFontWeight('bold')
           .setHorizontalAlignment('center');
  
  // Set column widths
  sheet.setColumnWidth(1, 80);  // ID
  sheet.setColumnWidth(2, 200); // Title
  sheet.setColumnWidth(3, 250); // Description
  sheet.setColumnWidth(4, 120); // Board
  sheet.setColumnWidth(5, 120); // Column
  sheet.setColumnWidth(6, 80);  // Priority
  sheet.setColumnWidth(7, 120); // Assignee
  sheet.setColumnWidth(8, 120); // Reporter
  
  sheet.setFrozenRows(1);
}

/**
 * Setup boards sheet structure
 * @param {Sheet} sheet - Boards sheet
 */
function setupBoardsSheet(sheet) {
  const headers = [
    'ID', 'Name', 'Description', 'Owner', 'Columns', 
    'Created Date', 'Updated Date', 'Active'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  
  // Format header row
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setBackground('#34a853')
           .setFontColor('white')
           .setFontWeight('bold')
           .setHorizontalAlignment('center');
  
  sheet.setFrozenRows(1);
}

/**
 * Setup members sheet structure
 * @param {Sheet} sheet - Members sheet
 */
function setupMembersSheet(sheet) {
  const headers = [
    'ID', 'Name', 'Email', 'Role', 'Avatar', 'Active', 'Joined Date'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  
  // Format header row
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setBackground('#ff9800')
           .setFontColor('white')
           .setFontWeight('bold')
           .setHorizontalAlignment('center');
  
  sheet.setFrozenRows(1);
}

/**
 * Setup activity sheet structure
 * @param {Sheet} sheet - Activity sheet
 */
function setupActivitySheet(sheet) {
  const headers = [
    'ID', 'User', 'Action', 'Entity Type', 'Entity ID', 'Details', 'Timestamp'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  
  // Format header row
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setBackground('#9c27b0')
           .setFontColor('white')
           .setFontWeight('bold')
           .setHorizontalAlignment('center');
  
  sheet.setFrozenRows(1);
}

/**
 * Task Management
 */

/**
 * Create a new task
 * @param {Object} taskData - Task details
 * @return {Object} Result object
 */
function createTask(taskData) {
  try {
    if (!taskData.title || !taskData.board) {
      return { success: false, error: 'Task title and board are required' };
    }
    
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.TASKS);
    const targetColumn = taskData.column || 'Backlog';

    // One batched read of the whole sheet feeds the WIP count. The rows are
    // counted in memory, never re-read per task.
    const wip = evaluateWipLimit(sheet.getDataRange().getValues(), taskData.board, targetColumn, null);
    if (wip.exceeded && wip.mode === 'block') {
      return buildWipRefusal(wip);
    }

    const taskId = generateTaskId(sheet);

    const task = [
      taskId,
      taskData.title,
      taskData.description || '',
      taskData.board,
      targetColumn,
      taskData.priority || 'medium',
      taskData.assignee || '',
      taskData.reporter || Session.getActiveUser().getEmail(),
      taskData.dueDate || '',
      taskData.estimatedHours || '',
      '', // Actual Hours (initially empty)
      taskData.labels || '',
      'active',
      new Date().toISOString(),
      new Date().toISOString(),
      '' // Completed Date (initially empty)
    ];
    
    sheet.appendRow(sanitizeRowValues_(task));

    // Log activity
    logActivity('task_created', 'task', taskId, formatCreateDetail(taskData.title, targetColumn));

    // Update analytics
    updateTaskAnalytics('created');

    const result = { success: true, taskId: taskId };

    // Only reachable in 'warn' mode: 'block' returned above and 'off' never
    // marks a column as exceeded.
    if (wip.exceeded) {
      result.wipExceeded = true;
      result.wipMode = wip.mode;
      result.column = wip.column;
      result.limit = wip.limit;
      result.current = wip.current;
      result.warning = buildWipMessage(wip);
    }

    return result;

  } catch (error) {
    console.error('Error creating task:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Update task status/column
 * @param {string} taskId - Task ID
 * @param {string} newColumn - New column name
 * @param {string} boardId - Board ID
 * @return {Object} Result object
 */
function moveTask(taskId, newColumn, boardId) {
  try {
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.TASKS);
    const data = sheet.getDataRange().getValues();
    
    if (data.length <= 1) {
      return { success: false, error: 'No tasks found' };
    }
    
    const headers = data[0];
    const taskIdIndex = headers.indexOf('ID');
    const boardIndex = headers.indexOf('Board');
    const columnIndex = headers.indexOf('Column');
    const updatedDateIndex = headers.indexOf('Updated Date');
    const completedDateIndex = headers.indexOf('Completed Date');

    for (let i = 1; i < data.length; i++) {
      if (data[i][taskIdIndex] === taskId) {
        const oldColumn = data[i][columnIndex];
        const now = new Date().toISOString();

        // The rows read above are the only read this check needs: the
        // destination column is counted in memory.
        const targetBoardId = boardId || (boardIndex !== -1 ? data[i][boardIndex] : null);
        const wip = String(oldColumn) === String(newColumn)
          ? { mode: normalizeWipMode(getSettings().wipEnforcement), column: newColumn, limit: null, current: 0, exceeded: false }
          : evaluateWipLimit(data, targetBoardId, newColumn, taskId);

        if (wip.exceeded && wip.mode === 'block') {
          return buildWipRefusal(wip);
        }

        // Mutate the row in memory, then write it in one call instead of
        // two or three separate per-cell setValue round-trips.
        const row = data[i].slice();
        row[columnIndex] = newColumn;
        row[updatedDateIndex] = now;

        // If moved to 'Done', set completed date
        const isDone = isDoneColumnName(newColumn);
        if (isDone) {
          row[completedDateIndex] = now;
        }

        sheet.getRange(i + 1, 1, 1, row.length).setValues([row]);

        if (isDone) {
          updateTaskAnalytics('completed');
        }

        // Log activity in the machine-readable form the flow metrics parse.
        logActivity('task_moved', 'task', taskId, formatMoveDetail(oldColumn, newColumn));

        const result = { success: true };

        // Only reachable in 'warn' mode, as 'block' returned above.
        if (wip.exceeded) {
          result.wipExceeded = true;
          result.wipMode = wip.mode;
          result.column = wip.column;
          result.limit = wip.limit;
          result.current = wip.current;
          result.warning = buildWipMessage(wip);
        }

        return result;
      }
    }
    
    return { success: false, error: 'Task not found' };
    
  } catch (error) {
    console.error('Error moving task:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Update task details
 * @param {string} taskId - Task ID
 * @param {Object} updates - Fields to update
 * @return {Object} Result object
 */
function updateTask(taskId, updates) {
  try {
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.TASKS);
    const data = sheet.getDataRange().getValues();
    
    if (data.length <= 1) {
      return { success: false, error: 'No tasks found' };
    }
    
    const headers = data[0];
    const taskIdIndex = headers.indexOf('ID');
    const updatedDateIndex = headers.indexOf('Updated Date');
    
    for (let i = 1; i < data.length; i++) {
      if (data[i][taskIdIndex] === taskId) {
        // Apply every field change in memory, then write the row once instead of
        // one API call per changed field plus another for the modified date.
        const row = data[i].slice();

        Object.keys(updates).forEach(field => {
          const fieldIndex = headers.indexOf(field);
          if (fieldIndex !== -1) {
            row[fieldIndex] = updates[field];
          }
        });

        // Update modified date
        row[updatedDateIndex] = new Date().toISOString();

        sheet.getRange(i + 1, 1, 1, row.length).setValues([row]);

        // Log activity
        const changedFields = Object.keys(updates).join(', ');
        logActivity('task_updated', 'task', taskId, `Updated fields: ${changedFields}`);
        
        return { success: true };
      }
    }
    
    return { success: false, error: 'Task not found' };
    
  } catch (error) {
    console.error('Error updating task:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Get all tasks for a specific board
 * @param {string} boardId - Board ID
 * @return {Array} Array of tasks
 */
function getTasks(boardId = null) {
  try {
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.TASKS);
    const data = sheet.getDataRange().getValues();
    
    if (data.length <= 1) return [];
    
    const headers = data[0];
    const tasks = [];
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const task = {};
      
      headers.forEach((header, index) => {
        task[header.toLowerCase().replace(/\s+/g, '_')] = row[index];
      });
      
      // Filter by board if specified
      if (!boardId || task.board === boardId) {
        tasks.push(task);
      }
    }
    
    return tasks.filter(task => task.status === 'active');
    
  } catch (error) {
    console.error('Error getting tasks:', error);
    return [];
  }
}

/**
 * WIP Limits
 */

/**
 * Coerces a stored enforcement mode into one KanbanFlow understands.
 * @param {string} mode - Mode from settings
 * @return {string} block, warn or off
 */
function normalizeWipMode(mode) {
  const value = String(mode == null ? '' : mode).toLowerCase();
  const known = CONFIG.WIP_MODES.some(m => m.value === value);
  return known ? value : CONFIG.DEFAULT_SETTINGS.wipEnforcement;
}

/**
 * Finds a column definition (colour, order, wipLimit) on a board.
 * @param {string} boardId - Board ID; the first board when omitted
 * @param {string} columnName - Column name to look up
 * @return {Object} The column definition, or null when the board has no such column
 */
function getColumnDefinition(boardId, columnName) {
  const boards = getBoards();
  const board = boardId ? boards.find(b => b.id === boardId) : boards[0];
  const columns = (board && board.columns) ? board.columns : CONFIG.DEFAULT_COLUMNS;
  const target = String(columnName == null ? '' : columnName).toLowerCase();

  return columns.find(column => String(column.name == null ? '' : column.name).toLowerCase() === target) || null;
}

/**
 * Counts the tasks sitting in one column of one board, from rows already read.
 * @param {Array<Array>} taskRows - Full Tasks sheet values, header row included
 * @param {string} boardId - Board to count within
 * @param {string} columnName - Column to count
 * @param {string} excludeTaskId - Task being moved, so it is not counted twice
 * @return {number} Number of active tasks in that column
 */
function countTasksInColumn(taskRows, boardId, columnName, excludeTaskId) {
  if (!taskRows || taskRows.length <= 1) return 0;

  const headers = taskRows[0];
  const idIndex = headers.indexOf('ID');
  const boardIndex = headers.indexOf('Board');
  const columnIndex = headers.indexOf('Column');
  const statusIndex = headers.indexOf('Status');

  if (columnIndex === -1) return 0;

  const target = String(columnName == null ? '' : columnName).toLowerCase();
  let count = 0;

  for (let i = 1; i < taskRows.length; i++) {
    const row = taskRows[i];
    if (excludeTaskId && idIndex !== -1 && row[idIndex] === excludeTaskId) continue;
    if (boardId && boardIndex !== -1 && row[boardIndex] !== boardId) continue;
    if (statusIndex !== -1 && row[statusIndex] && row[statusIndex] !== 'active') continue;
    if (String(row[columnIndex] == null ? '' : row[columnIndex]).toLowerCase() !== target) continue;
    count++;
  }

  return count;
}

/**
 * Works out whether placing one more task in a column would break its WIP limit.
 * Columns with a null or zero wipLimit are unlimited.
 * @param {Array<Array>} taskRows - Task rows already read by the caller
 * @param {string} boardId - Board the task belongs to
 * @param {string} columnName - Destination column
 * @param {string} excludeTaskId - Task being moved, so it is not counted twice
 * @return {Object} { mode, column, limit, current, exceeded }
 */
function evaluateWipLimit(taskRows, boardId, columnName, excludeTaskId) {
  const mode = normalizeWipMode(getSettings().wipEnforcement);
  const result = { mode: mode, column: columnName, limit: null, current: 0, exceeded: false };

  if (mode === 'off') return result;

  const column = getColumnDefinition(boardId, columnName);
  const limit = column ? Number(column.wipLimit) : 0;
  if (!limit || isNaN(limit) || limit <= 0) return result;

  result.limit = limit;
  result.current = countTasksInColumn(taskRows, boardId, columnName, excludeTaskId);
  result.exceeded = (result.current + 1) > limit;

  return result;
}

/**
 * Wording shared by the block and warn paths, so the board says the same thing
 * either way and always names the column, the count and the limit.
 * @param {Object} wip - Result of evaluateWipLimit
 * @return {string} Message for the UI
 */
function buildWipMessage(wip) {
  const base = 'Column "' + wip.column + '" already holds ' + wip.current + ' of its WIP limit of ' + wip.limit + '.';

  return wip.mode === 'block'
    ? base + ' The card was not moved. Finish or move a task out first.'
    : base + ' Adding another one puts it over the limit.';
}

/**
 * The structured refusal both createTask and moveTask return when the WIP limit
 * is enforced as a block.
 * @param {Object} wip - Result of evaluateWipLimit
 * @return {Object} Result object the UI can act on
 */
function buildWipRefusal(wip) {
  return {
    success: false,
    wipExceeded: true,
    wipMode: wip.mode,
    column: wip.column,
    limit: wip.limit,
    current: wip.current,
    error: buildWipMessage(wip)
  };
}

/**
 * Swimlanes
 */

/**
 * Coerces a stored swimlane choice into a field KanbanFlow can group by.
 * @param {string} field - Field from settings
 * @return {string} none, assignee, priority or label
 */
function normalizeSwimlaneField(field) {
  const value = String(field == null ? '' : field).toLowerCase();
  const known = CONFIG.SWIMLANE_FIELDS.some(f => f.value === value);
  return known ? value : CONFIG.DEFAULT_SETTINGS.swimlaneField;
}

/**
 * Reads the lane a task belongs to off the task row itself.
 * @param {Object} task - Task as returned by getTasks
 * @param {string} field - assignee, priority or label
 * @param {Array} members - Team members, used to show a name instead of an email
 * @return {Object} { key, label, isNone, weight }
 */
function getSwimlaneValue(task, field, members) {
  if (field === 'assignee') {
    const email = String(task.assignee == null ? '' : task.assignee).trim();
    if (!email) return { key: 'none', label: 'Unassigned', isNone: true, weight: 0 };
    const member = (members || []).find(m => m.email === email);
    return { key: 'assignee:' + email, label: member ? member.name : email, isNone: false, weight: 0 };
  }

  if (field === 'priority') {
    const value = String(task.priority == null ? '' : task.priority).trim().toLowerCase();
    if (!value) return { key: 'none', label: 'No priority', isNone: true, weight: 0 };
    const priority = CONFIG.TASK_PRIORITIES.find(p => p.value === value);
    return { key: 'priority:' + value, label: priority ? priority.label : value, isNone: false, weight: priority ? priority.weight : 0 };
  }

  // Labels are stored as a comma separated string; a card sits in the lane of
  // its first label so it appears exactly once on the board.
  const labels = String(task.labels == null ? '' : task.labels).split(',').map(l => l.trim()).filter(l => l);
  if (!labels.length) return { key: 'none', label: 'No label', isNone: true, weight: 0 };
  return { key: 'label:' + labels[0].toLowerCase(), label: labels[0], isNone: false, weight: 0 };
}

/**
 * Groups tasks into horizontal lanes on a field the task row already carries,
 * so boards created before swimlanes existed keep working unchanged.
 * @param {Array} tasks - Tasks as returned by getTasks
 * @param {string} field - none, assignee, priority or label
 * @param {Array} members - Team members, for assignee lane names
 * @return {Array} Lanes, each { id, label, field, count, taskIds }
 */
function buildSwimlanes(tasks, field, members) {
  const list = tasks || [];
  const laneField = normalizeSwimlaneField(field);

  if (laneField === 'none') {
    return [{ id: 'all', label: 'All tasks', field: 'none', count: list.length, isNone: false, weight: 0, taskIds: list.map(t => t.id) }];
  }

  const lanes = [];
  const index = {};

  list.forEach(function(task) {
    const value = getSwimlaneValue(task, laneField, members);

    if (!index[value.key]) {
      index[value.key] = { id: value.key, label: value.label, field: laneField, count: 0, isNone: value.isNone, weight: value.weight, taskIds: [] };
      lanes.push(index[value.key]);
    }

    index[value.key].count++;
    index[value.key].taskIds.push(task.id);
  });

  if (!lanes.length) {
    return [{ id: 'all', label: 'All tasks', field: laneField, count: 0, isNone: false, weight: 0, taskIds: [] }];
  }

  lanes.sort(function(a, b) {
    if (a.isNone !== b.isNone) return a.isNone ? 1 : -1;
    if (laneField === 'priority') return b.weight - a.weight;
    return String(a.label).localeCompare(String(b.label));
  });

  return lanes;
}

/**
 * Board Management
 */

/**
 * Create a new board
 * @param {Object} boardData - Board details
 * @return {Object} Result object
 */
function createBoard(boardData) {
  try {
    if (!boardData.name) {
      return { success: false, error: 'Board name is required' };
    }
    
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.BOARDS);
    const boardId = Utilities.getUuid();
    
    const columns = boardData.columns || CONFIG.DEFAULT_COLUMNS;
    
    const board = [
      boardId,
      boardData.name,
      boardData.description || '',
      boardData.owner || Session.getActiveUser().getEmail(),
      JSON.stringify(columns),
      new Date().toISOString(),
      new Date().toISOString(),
      true
    ];
    
    sheet.appendRow(sanitizeRowValues_(board));
    
    // Log activity
    logActivity('board_created', 'board', boardId, `Created board: ${boardData.name}`);
    
    return { success: true, boardId: boardId };
    
  } catch (error) {
    console.error('Error creating board:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Get all boards
 * @return {Array} Array of boards
 */
function getBoards() {
  try {
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.BOARDS);
    const data = sheet.getDataRange().getValues();
    
    if (data.length <= 1) return [];
    
    const headers = data[0];
    const boards = [];
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const board = {};
      
      headers.forEach((header, index) => {
        if (header === 'Columns') {
          try {
            board[header.toLowerCase()] = JSON.parse(row[index]);
          } catch (e) {
            board[header.toLowerCase()] = CONFIG.DEFAULT_COLUMNS;
          }
        } else {
          board[header.toLowerCase()] = row[index];
        }
      });
      
      if (board.active) {
        boards.push(board);
      }
    }
    
    return boards;
    
  } catch (error) {
    console.error('Error getting boards:', error);
    return [];
  }
}

/**
 * Initialize default board
 */
function initializeDefaultBoard() {
  const existingBoards = getBoards();
  
  if (existingBoards.length === 0) {
    createBoard({
      name: 'Default Project Board',
      description: 'Your first KanbanFlow board for project management',
      columns: CONFIG.DEFAULT_COLUMNS
    });
  }
}

/**
 * Team Management
 */

/**
 * Add team member
 * @param {Object} memberData - Member details
 * @return {Object} Result object
 */
function addTeamMember(memberData) {
  try {
    if (!memberData.name || !memberData.email) {
      return { success: false, error: 'Name and email are required' };
    }
    
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.MEMBERS);
    const memberId = Utilities.getUuid();
    
    const member = [
      memberId,
      memberData.name,
      memberData.email,
      memberData.role || 'Member',
      memberData.avatar || '',
      true,
      new Date().toISOString()
    ];
    
    sheet.appendRow(sanitizeRowValues_(member));
    
    // Log activity
    logActivity('member_added', 'member', memberId, `Added team member: ${memberData.name}`);
    
    return { success: true, memberId: memberId };
    
  } catch (error) {
    console.error('Error adding team member:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Get all team members
 * @return {Array} Array of team members
 */
function getTeamMembers() {
  try {
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.MEMBERS);
    const data = sheet.getDataRange().getValues();
    
    if (data.length <= 1) return [];
    
    const headers = data[0];
    const members = [];
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const member = {};
      
      headers.forEach((header, index) => {
        member[header.toLowerCase().replace(/\s+/g, '_')] = row[index];
      });
      
      if (member.active) {
        members.push(member);
      }
    }
    
    return members;
    
  } catch (error) {
    console.error('Error getting team members:', error);
    return [];
  }
}

/**
 * Initialize team members with current user
 */
function initializeTeamMembers() {
  const existingMembers = getTeamMembers();
  
  if (existingMembers.length === 0) {
    const currentUser = Session.getActiveUser();
    addTeamMember({
      name: currentUser.getEmail().split('@')[0],
      email: currentUser.getEmail(),
      role: 'Owner'
    });
  }
}

/**
 * Analytics and Reporting
 */

/**
 * Get board analytics
 * @param {string} boardId - Board ID
 * @return {Object} Analytics data
 */
function getBoardAnalytics(boardId) {
  try {
    const tasks = getTasks(boardId);
    const boards = getBoards();
    const board = boards.find(b => b.id === boardId);
    
    if (!board) {
      return { error: 'Board not found' };
    }
    
    const columns = board.columns || CONFIG.DEFAULT_COLUMNS;
    
    const analytics = {
      totalTasks: tasks.length,
      tasksByColumn: {},
      tasksByPriority: {},
      tasksByAssignee: {},
      averageCycleTime: 0,
      completedTasks: 0,
      overdueTasks: 0,
      burndownData: [],
      velocityData: []
    };
    
    // Initialize column counts
    columns.forEach(column => {
      analytics.tasksByColumn[column.name] = 0;
    });
    
    // Initialize priority counts
    CONFIG.TASK_PRIORITIES.forEach(priority => {
      analytics.tasksByPriority[priority.value] = 0;
    });
    
    const now = new Date();
    let totalCycleTime = 0;
    let cycleTimeCount = 0;
    
    // Analyze tasks
    tasks.forEach(task => {
      // Count by column
      if (analytics.tasksByColumn[task.column] !== undefined) {
        analytics.tasksByColumn[task.column]++;
      }
      
      // Count by priority
      if (analytics.tasksByPriority[task.priority] !== undefined) {
        analytics.tasksByPriority[task.priority]++;
      }
      
      // Count by assignee
      const assignee = task.assignee || 'Unassigned';
      analytics.tasksByAssignee[assignee] = (analytics.tasksByAssignee[assignee] || 0) + 1;
      
      // Check if completed
      if (task.completed_date) {
        analytics.completedTasks++;
        
        // Calculate cycle time
        const createdDate = new Date(task.created_date);
        const completedDate = new Date(task.completed_date);
        const cycleTime = (completedDate - createdDate) / (1000 * 60 * 60 * 24); // Days
        
        totalCycleTime += cycleTime;
        cycleTimeCount++;
      }
      
      // Check if overdue
      if (task.due_date) {
        const dueDate = new Date(task.due_date);
        if (dueDate < now && !task.completed_date) {
          analytics.overdueTasks++;
        }
      }
    });
    
    // Calculate average cycle time
    if (cycleTimeCount > 0) {
      analytics.averageCycleTime = Math.round(totalCycleTime / cycleTimeCount * 10) / 10;
    }
    
    // Generate burndown data (last 30 days)
    analytics.burndownData = generateBurndownData(tasks, 30);
    
    // Generate velocity data (last 12 weeks)
    analytics.velocityData = generateVelocityData(tasks, 12);
    
    return analytics;
    
  } catch (error) {
    console.error('Error getting board analytics:', error);
    return { error: error.toString() };
  }
}

/**
 * Generate burndown chart data
 * @param {Array} tasks - Task array
 * @param {number} days - Number of days to include
 * @return {Array} Burndown data points
 */
function generateBurndownData(tasks, days) {
  const data = [];
  const endDate = new Date();
  
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(endDate);
    date.setDate(date.getDate() - i);
    
    const remaining = tasks.filter(task => {
      const createdDate = new Date(task.created_date);
      const completedDate = task.completed_date ? new Date(task.completed_date) : null;
      
      return createdDate <= date && (!completedDate || completedDate > date);
    }).length;
    
    data.push({
      date: date.toISOString().split('T')[0],
      remaining: remaining
    });
  }
  
  return data;
}

/**
 * Generate velocity chart data
 * @param {Array} tasks - Task array
 * @param {number} weeks - Number of weeks to include
 * @return {Array} Velocity data points
 */
function generateVelocityData(tasks, weeks) {
  const data = [];
  const endDate = new Date();
  
  for (let i = weeks - 1; i >= 0; i--) {
    const weekEnd = new Date(endDate);
    weekEnd.setDate(weekEnd.getDate() - (i * 7));
    
    const weekStart = new Date(weekEnd);
    weekStart.setDate(weekStart.getDate() - 6);
    
    const completed = tasks.filter(task => {
      if (!task.completed_date) return false;
      
      const completedDate = new Date(task.completed_date);
      return completedDate >= weekStart && completedDate <= weekEnd;
    }).length;
    
    data.push({
      week: `${weekStart.getMonth() + 1}/${weekStart.getDate()}`,
      completed: completed
    });
  }
  
  return data;
}

/**
 * Activity Logging
 */

/**
 * Detail string written for a move. Quoting both column names keeps the row
 * readable in the sheet and unambiguous to parse, even when a column is called
 * something like "Ready to Ship".
 * @param {string} fromColumn - Column the task left
 * @param {string} toColumn - Column the task landed in
 * @return {string} Details cell content
 */
function formatMoveDetail(fromColumn, toColumn) {
  return 'Moved from "' + String(fromColumn == null ? '' : fromColumn) + '" to "' + String(toColumn == null ? '' : toColumn) + '"';
}

/**
 * Detail string written when a task is created, recording the column it started
 * in so the flow metrics can see where a card entered the board.
 * @param {string} title - Task title
 * @param {string} column - Column the task was created in
 * @return {string} Details cell content
 */
function formatCreateDetail(title, column) {
  return 'Created task "' + String(title == null ? '' : title) + '" in column "' + String(column == null ? '' : column) + '"';
}

/**
 * Reads a column transition out of an Activity Log details string. Handles the
 * quoted format written from v1.1 on, and the older free-text form
 * ("Moved from X to Y") still sitting in logs written before that.
 * @param {string} details - Details cell content
 * @param {Array} columnNames - Column names on the board, used to split legacy rows safely
 * @return {Object} { from, to }, or null when the row records no transition
 */
function parseActivityDetails(details, columnNames) {
  const text = String(details == null ? '' : details).trim();
  if (!text) return null;

  const quotedMove = /^Moved from "([\s\S]*)" to "([\s\S]*)"$/.exec(text);
  if (quotedMove) return { from: quotedMove[1], to: quotedMove[2] };

  const quotedCreate = /^Created task "[\s\S]*" in column "([\s\S]*)"$/.exec(text);
  if (quotedCreate) return { from: '', to: quotedCreate[1] };

  const prefix = 'Moved from ';
  if (text.indexOf(prefix) === 0) {
    const rest = text.substring(prefix.length);

    // Legacy rows are unquoted and a column name can itself contain " to ", so
    // match the end of the string against the board's real column names first,
    // longest name wins.
    const names = (columnNames || [])
      .map(n => String(n == null ? '' : n))
      .filter(n => n)
      .sort((a, b) => b.length - a.length);

    for (let i = 0; i < names.length; i++) {
      const suffix = ' to ' + names[i];
      if (rest.length > suffix.length && rest.substring(rest.length - suffix.length) === suffix) {
        return { from: rest.substring(0, rest.length - suffix.length), to: names[i] };
      }
    }

    const loose = /^([\s\S]+?) to ([\s\S]+)$/.exec(rest);
    if (loose) return { from: loose[1], to: loose[2] };
  }

  return null;
}

/**
 * Log activity
 * @param {string} action - Action performed
 * @param {string} entityType - Type of entity (task, board, member)
 * @param {string} entityId - Entity ID
 * @param {string} details - Activity details; use formatMoveDetail or
 *   formatCreateDetail for task rows so the flow metrics can parse them
 */
function logActivity(action, entityType, entityId, details) {
  try {
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.ACTIVITY);
    const activityId = Utilities.getUuid();
    const user = Session.getActiveUser().getEmail();
    
    const activity = [
      activityId,
      user,
      action,
      entityType,
      entityId,
      details,
      new Date().toISOString()
    ];
    
    sheet.appendRow(activity);
    
  } catch (error) {
    console.error('Error logging activity:', error);
  }
}

/**
 * Get recent activity
 * @param {number} limit - Number of activities to return
 * @return {Array} Array of activities
 */
function getRecentActivity(limit = 50) {
  try {
    const sheet = getOrCreateSheet(CONFIG.SHEET_NAMES.ACTIVITY);
    const data = sheet.getDataRange().getValues();
    
    if (data.length <= 1) return [];
    
    const headers = data[0];
    const activities = [];
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const activity = {};
      
      headers.forEach((header, index) => {
        activity[header.toLowerCase().replace(/\s+/g, '_')] = row[index];
      });
      
      activities.push(activity);
    }
    
    // Sort by timestamp (most recent first) and limit
    return activities
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
    
  } catch (error) {
    console.error('Error getting recent activity:', error);
    return [];
  }
}

/**
 * Flow Metrics (cycle time and lead time)
 */

/**
 * True when a column name means the work is finished.
 * @param {string} name - Column name
 * @return {boolean} Whether the column counts as done
 */
function isDoneColumnName(name) {
  return CONFIG.DONE_COLUMN_NAMES.indexOf(String(name == null ? '' : name).toLowerCase()) !== -1;
}

/**
 * The column that marks work as started: the one the user configured, or else
 * the first column after the backlog.
 * @param {Object} board - Board record
 * @param {Object} settings - KanbanFlow settings
 * @return {string} Column name, or an empty string when the board has none
 */
function resolveStartColumn(board, settings) {
  const columns = (board && board.columns) ? board.columns : CONFIG.DEFAULT_COLUMNS;
  const names = columns.map(c => String(c.name == null ? '' : c.name)).filter(n => n);
  const configured = settings && settings.startColumn ? String(settings.startColumn) : '';

  if (configured) {
    const match = names.find(n => n.toLowerCase() === configured.toLowerCase());
    if (match) return match;
  }

  const working = names.filter(n => !isDoneColumnName(n));
  if (working.length > 1) return working[1];
  return working.length ? working[0] : '';
}

/**
 * Converts a cell value to a Date, or null when it is not a usable date.
 * @param {*} value - Cell value
 * @return {Date} Parsed date or null
 */
function toDate(value) {
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (!value) return null;

  const parsed = new Date(value);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Whole days between two dates, keeping the fraction.
 * @param {Date} from - Start
 * @param {Date} to - End
 * @return {number} Days elapsed
 */
function daysBetween(from, to) {
  return (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
}

/**
 * Reduces a list of measured durations to the figures the UI shows. Returns
 * { sampleSize: 0 } and nothing else when there is nothing to measure, so no
 * number can be shown that was not computed from recorded rows.
 * @param {Array} values - Durations in days
 * @return {Object} Summary with sampleSize
 */
function describeDurations(values) {
  const list = (values || []).filter(v => typeof v === 'number' && isFinite(v)).sort((a, b) => a - b);
  if (!list.length) return { sampleSize: 0 };

  let total = 0;
  list.forEach(function(v) { total += v; });

  const mid = Math.floor(list.length / 2);
  const median = list.length % 2 === 0 ? (list[mid - 1] + list[mid]) / 2 : list[mid];
  // Two decimals under a day, so a same-day transition reports what it measured
  // instead of collapsing to a flat zero.
  const round = (n) => (n < 1 ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10);

  return {
    sampleSize: list.length,
    averageDays: round(total / list.length),
    medianDays: round(median),
    minDays: round(list[0]),
    maxDays: round(list[list.length - 1])
  };
}

/**
 * Cycle time and lead time for a board, computed only from transitions the
 * Activity Log actually recorded.
 *
 * Lead time runs from the task_created row to the first recorded move into a
 * done column. Cycle time runs from the first recorded move into the start
 * column to that same done move. Tasks whose history is not in the log are left
 * out of the sample rather than estimated, and every measure carries its own
 * sample size so a figure is never read as more history than stands behind it.
 *
 * @param {string} boardId - Board ID; the first board when omitted
 * @return {Object} Metrics, each measure carrying a sampleSize
 */
function getFlowMetrics(boardId) {
  try {
    const boards = getBoards();
    const board = boardId ? boards.find(b => b.id === boardId) : boards[0];

    if (!board) {
      return {
        success: true,
        boardId: boardId || '',
        boardName: '',
        startColumn: '',
        doneColumns: [],
        activityRowsUsed: 0,
        tasksWithRecordedHistory: 0,
        leadTime: { sampleSize: 0 },
        cycleTime: { sampleSize: 0 },
        note: 'There is no board to measure yet.'
      };
    }

    const settings = getSettings();
    const columns = board.columns || CONFIG.DEFAULT_COLUMNS;
    const columnNames = columns.map(c => String(c.name == null ? '' : c.name)).filter(n => n);
    const doneColumns = columnNames.filter(isDoneColumnName);
    const startColumn = resolveStartColumn(board, settings);

    // Two batched reads: the task rows say which tasks belong to this board,
    // the activity rows carry the transitions.
    const taskRows = getOrCreateSheet(CONFIG.SHEET_NAMES.TASKS).getDataRange().getValues();
    const activityRows = getOrCreateSheet(CONFIG.SHEET_NAMES.ACTIVITY).getDataRange().getValues();

    const boardTasks = {};
    if (taskRows.length > 1) {
      const taskHeaders = taskRows[0];
      const idIndex = taskHeaders.indexOf('ID');
      const taskBoardIndex = taskHeaders.indexOf('Board');

      for (let i = 1; i < taskRows.length; i++) {
        const id = idIndex !== -1 ? taskRows[i][idIndex] : '';
        if (!id) continue;
        if (taskBoardIndex !== -1 && taskRows[i][taskBoardIndex] !== board.id) continue;
        boardTasks[id] = true;
      }
    }

    const history = {};
    let rowsUsed = 0;

    if (activityRows.length > 1) {
      const activityHeaders = activityRows[0];
      const actionIndex = activityHeaders.indexOf('Action');
      const entityIdIndex = activityHeaders.indexOf('Entity ID');
      const detailsIndex = activityHeaders.indexOf('Details');
      const timestampIndex = activityHeaders.indexOf('Timestamp');

      if (actionIndex !== -1 && entityIdIndex !== -1 && timestampIndex !== -1) {
        for (let i = 1; i < activityRows.length; i++) {
          const row = activityRows[i];
          const taskId = row[entityIdIndex];
          if (!taskId || !boardTasks[taskId]) continue;

          const action = String(row[actionIndex] == null ? '' : row[actionIndex]);
          if (action !== 'task_created' && action !== 'task_moved') continue;

          const at = toDate(row[timestampIndex]);
          if (!at) continue;

          if (!history[taskId]) history[taskId] = { createdAt: null, moves: [] };
          const entry = history[taskId];

          if (action === 'task_created') {
            if (!entry.createdAt || at.getTime() < entry.createdAt.getTime()) entry.createdAt = at;
            rowsUsed++;
          } else {
            const parsed = parseActivityDetails(detailsIndex === -1 ? '' : row[detailsIndex], columnNames);
            if (parsed && parsed.to) {
              entry.moves.push({ from: parsed.from, to: parsed.to, at: at });
              rowsUsed++;
            }
          }
        }
      }
    }

    const leadTimes = [];
    const cycleTimes = [];

    Object.keys(history).forEach(function(taskId) {
      const entry = history[taskId];
      const moves = entry.moves.sort((a, b) => a.at.getTime() - b.at.getTime());
      const doneMove = moves.find(m => isDoneColumnName(m.to));
      if (!doneMove) return;

      if (entry.createdAt && doneMove.at.getTime() >= entry.createdAt.getTime()) {
        leadTimes.push(daysBetween(entry.createdAt, doneMove.at));
      }

      if (startColumn) {
        const startMove = moves.find(m =>
          String(m.to).toLowerCase() === startColumn.toLowerCase() &&
          m.at.getTime() <= doneMove.at.getTime());
        if (startMove) cycleTimes.push(daysBetween(startMove.at, doneMove.at));
      }
    });

    const leadTime = describeDurations(leadTimes);
    const cycleTime = describeDurations(cycleTimes);
    const measured = leadTime.sampleSize || cycleTime.sampleSize;

    return {
      success: true,
      boardId: board.id,
      boardName: board.name,
      startColumn: startColumn,
      doneColumns: doneColumns,
      activityRowsUsed: rowsUsed,
      tasksWithRecordedHistory: Object.keys(history).length,
      leadTime: leadTime,
      cycleTime: cycleTime,
      note: measured
        ? 'Measured from ' + rowsUsed + ' Activity Log rows covering ' + Object.keys(history).length + ' tasks on this board.'
        : 'The Activity Log holds no completed transitions for this board yet, so there is nothing to measure.'
    };

  } catch (error) {
    console.error('Error computing flow metrics:', error);
    return {
      success: false,
      error: error.toString(),
      leadTime: { sampleSize: 0 },
      cycleTime: { sampleSize: 0 },
      note: 'Flow metrics could not be read.'
    };
  }
}

/**
 * Utility Functions
 */

/**
 * Generate unique task ID
 * @return {string} Task ID
 */
/**
 * Issues the next task ID. Takes the highest of the IDs already in the sheet
 * and a counter that never decrements, so deleting rows cannot recycle an ID
 * (two tasks created in the same millisecond used to be able to collide).
 * @param {Sheet} sheet - Tasks sheet, used to read existing IDs
 * @return {string} Task ID
 */
function generateTaskId(sheet) {
  const prefix = 'TASK-';
  let max = 0;

  if (sheet && sheet.getLastRow() > 1) {
    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < values.length; i++) {
      const id = String(values[i][0] || '');
      if (id.indexOf(prefix) === 0) {
        const n = parseInt(id.substring(prefix.length), 10);
        if (!isNaN(n) && n > max) max = n;
      }
    }
  }

  const props = PropertiesService.getDocumentProperties();
  const key = 'KANBANFLOW_SEQ_TASK';
  const issued = parseInt(props.getProperty(key) || '0', 10);
  if (!isNaN(issued) && issued > max) max = issued;

  const next = max + 1;
  props.setProperty(key, String(next));

  return prefix + String(next).padStart(6, '0');
}

/**
 * Get or create a sheet by name
 * @param {string} sheetName - Name of the sheet
 * @return {Sheet} The sheet object
 */
function getOrCreateSheet(sheetName) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(sheetName);
  
  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
    setupSheetStructure(sheet, sheetName);
  }
  
  return sheet;
}

/**
 * Update task analytics
 * @param {string} action - Action type (created, completed, etc.)
 */
function updateTaskAnalytics(action) {
  try {
    const analytics = getAnalytics();
    const today = new Date().toISOString().split('T')[0];
    
    if (!analytics.daily) analytics.daily = {};
    if (!analytics.daily[today]) {
      analytics.daily[today] = { created: 0, completed: 0, moved: 0 };
    }
    
    analytics.daily[today][action] = (analytics.daily[today][action] || 0) + 1;
    analytics.total = (analytics.total || 0) + 1;
    
    saveAnalytics(analytics);
    
  } catch (error) {
    console.error('Error updating task analytics:', error);
  }
}

/**
 * Data Storage Functions
 */

/**
 * Read settings, filling in any key a document saved before that key existed so
 * older documents pick up new defaults instead of undefined.
 * @return {Object} Settings
 */
function getSettings() {
  const settingsJson = PropertiesService.getDocumentProperties().getProperty(CONFIG.PROPERTIES_KEYS.SETTINGS);
  let stored = {};

  if (settingsJson) {
    try {
      stored = JSON.parse(settingsJson) || {};
    } catch (error) {
      console.error('Stored settings could not be parsed, falling back to defaults:', error);
      stored = {};
    }
  }

  const settings = Object.assign({}, CONFIG.DEFAULT_SETTINGS, stored);
  settings.wipEnforcement = normalizeWipMode(settings.wipEnforcement);
  settings.swimlaneField = normalizeSwimlaneField(settings.swimlaneField);

  return settings;
}

/**
 * Save settings, merging over what is already stored so a form that only knows
 * about some of the keys cannot drop the others.
 * @param {Object} settings - Settings to apply
 * @return {Object} Result object with the settings as stored
 */
function saveSettings(settings) {
  const merged = Object.assign({}, getSettings(), settings || {});
  merged.wipEnforcement = normalizeWipMode(merged.wipEnforcement);
  merged.swimlaneField = normalizeSwimlaneField(merged.swimlaneField);
  merged.startColumn = String(merged.startColumn == null ? '' : merged.startColumn);

  PropertiesService.getDocumentProperties().setProperty(CONFIG.PROPERTIES_KEYS.SETTINGS, JSON.stringify(merged));

  return { success: true, settings: merged };
}

function getAnalytics() {
  const analyticsJson = PropertiesService.getDocumentProperties().getProperty(CONFIG.PROPERTIES_KEYS.ANALYTICS);
  return analyticsJson ? JSON.parse(analyticsJson) : {
    total: 0,
    daily: {}
  };
}

function saveAnalytics(analytics) {
  PropertiesService.getDocumentProperties().setProperty(CONFIG.PROPERTIES_KEYS.ANALYTICS, JSON.stringify(analytics));
}

/**
 * UI Functions
 */

function showAddTask() {
  const html = HtmlService.createTemplateFromFile('AddTask');
  html.boards = getBoards();
  html.members = getTeamMembers();
  html.priorities = CONFIG.TASK_PRIORITIES;
  
  const htmlOutput = html.evaluate()
    .setTitle('Add Task')
    .setWidth(500)
    .setHeight(600);
    
  SpreadsheetApp.getUi().showModalDialog(htmlOutput, 'Add New Task');
}

function showAddBoard() {
  const html = HtmlService.createTemplateFromFile('AddBoard');
  html.defaultColumns = CONFIG.DEFAULT_COLUMNS;
  
  const htmlOutput = html.evaluate()
    .setTitle('Add Board')
    .setWidth(600)
    .setHeight(500);
    
  SpreadsheetApp.getUi().showModalDialog(htmlOutput, 'Create New Board');
}

function showTeamManagement() {
  const html = HtmlService.createTemplateFromFile('TeamManagement');
  html.members = getTeamMembers();
  
  const htmlOutput = html.evaluate()
    .setTitle('Team Management')
    .setWidth(700)
    .setHeight(500);
    
  SpreadsheetApp.getUi().showSidebar(htmlOutput);
}

function showActivityLog() {
  const html = HtmlService.createTemplateFromFile('ActivityLog');
  html.activities = getRecentActivity();
  
  const htmlOutput = html.evaluate()
    .setTitle('Activity Log')
    .setWidth(600)
    .setHeight(500);
    
  SpreadsheetApp.getUi().showSidebar(htmlOutput);
}

function showSettings() {
  const html = HtmlService.createTemplateFromFile('Settings');
  html.settings = getSettings();
  html.boards = getBoards();
  html.wipModes = CONFIG.WIP_MODES;
  html.swimlaneFields = CONFIG.SWIMLANE_FIELDS;

  const htmlOutput = html.evaluate()
    .setTitle('KanbanFlow Settings')
    .setWidth(500);
    
  SpreadsheetApp.getUi().showSidebar(htmlOutput);
}

function refreshBoardData() {
  // This function is called from the UI to refresh data
  return getKanbanFlowData();
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Get comprehensive data for UI
 * @return {Object} All KanbanFlow data
 */
function getKanbanFlowData() {
  const boards = getBoards();
  const settings = getSettings();
  let defaultBoard = boards.length > 0 ? boards[0] : null;
  if (settings.defaultBoard) {
    const preferred = boards.find(b => b.id === settings.defaultBoard);
    if (preferred) defaultBoard = preferred;
  }
  
  // Read the tasks and members once and reuse them, rather than reading the
  // same sheets again to build the swimlanes.
  const tasks = defaultBoard ? getTasks(defaultBoard.id) : [];
  const members = getTeamMembers();

  return {
    boards: boards,
    currentBoard: defaultBoard,
    tasks: tasks,
    members: members,
    analytics: defaultBoard ? getBoardAnalytics(defaultBoard.id) : {},
    recentActivity: getRecentActivity(10),
    settings: settings,
    priorities: CONFIG.TASK_PRIORITIES,
    wipEnforcement: settings.wipEnforcement,
    swimlaneField: settings.swimlaneField,
    swimlanes: buildSwimlanes(tasks, settings.swimlaneField, members)
  };
}

/**
 * Menu wrapper for refreshBoardData.
 *
 * refreshBoardData is a sidebar API function: it hands a result object back to
 * google.script.run. Wired straight to a menu item that object went nowhere,
 * so clicking "Refresh Board" did nothing the user could see, including
 * when it failed. This reports the outcome either way.
 */
function refreshBoardDataFromMenu() {
  var ui = SpreadsheetApp.getUi();
  var result;

  try {
    result = refreshBoardData();
  } catch (error) {
    ui.alert('Refresh Board', 'That did not finish: ' + (error && error.message ? error.message : error), ui.ButtonSet.OK);
    return;
  }

  // A declined confirmation is the user's own answer, not something to report back at them.
  if (result && result.cancelled) return;

  if (result && result.success === false) {
    ui.alert('Refresh Board', String(result.error || result.message || 'That did not complete.'), ui.ButtonSet.OK);
    return;
  }

  var note = result && (result.message || result.summary);
  ui.alert('Refresh Board', String(note || 'Done.'), ui.ButtonSet.OK);
}

/**
 * Neutralises spreadsheet formula injection on the way into a cell.
 *
 * A cell whose value starts with = + - or @ is a formula, not text. Anything
 * that reached this add-on from outside — something typed into a form, pasted
 * from a spreadsheet, imported from a file — would otherwise be written as a
 * LIVE formula: =IMPORTXML(...) can post a neighbouring cell to another site,
 * and =HYPERLINK(...) puts a link in the sheet that its owner never wrote.
 *
 * A leading apostrophe tells Sheets to store the value as literal text. The
 * apostrophe is a formatting marker, not part of the value, so what the user
 * typed is what they read back.
 */
function sanitizeCellValue_(value) {
  if (typeof value !== 'string') {
    return value;
  }
  // A plain number, signed or not, cannot be a formula. Left alone so "-2"
  // stays a number rather than becoming text.
  if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(value.trim())) {
    return value;
  }
  // The formula parser ignores leading whitespace, so look past it.
  if (/^\s*[=+\-@]/.test(value)) {
    return "'" + value;
  }
  return value;
}

/**
 * sanitizeCellValue_ across one row.
 */
function sanitizeRowValues_(row) {
  return (row || []).map(sanitizeCellValue_);
}


/**
 * Runs once, the moment the add-on is installed.
 *
 * Without this the menu only appears the next time the file is opened, so a
 * new user installs the add-on, looks at an unchanged spreadsheet, and
 * reasonably concludes it is broken. onOpen builds the same menu, so this
 * simply runs it now.
 */
function onInstall(e) {
  onOpen(e);
}
