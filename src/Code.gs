/**
 * KanbanFlow - Kanban Board Project Management for Google Sheets
 * Author: Isreal Oyarinde
 * Description: Kanban boards that live in your spreadsheet
 */

// Global configuration
const CONFIG = {
  VERSION: '1.0.0',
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
  ]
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
      .addItem('Refresh Board', 'refreshBoardData'))
    .addSubMenu(ui.createMenu('Team')
      .addItem('Manage Members', 'showTeamManagement')
      .addItem('Assign Tasks', 'showTaskAssignment')
      .addItem('Activity Log', 'showActivityLog'))
    .addSubMenu(ui.createMenu('Analytics')
      .addItem('Burndown Chart', 'showBurndownChart')
      .addItem('Velocity Report', 'showVelocityReport')
      .addItem('Team Performance', 'showTeamPerformance'))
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
    const taskId = generateTaskId();
    
    const task = [
      taskId,
      taskData.title,
      taskData.description || '',
      taskData.board,
      taskData.column || 'Backlog',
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
    
    sheet.appendRow(task);
    
    // Log activity
    logActivity('task_created', 'task', taskId, `Created task: ${taskData.title}`);
    
    // Update analytics
    updateTaskAnalytics('created');
    
    return { success: true, taskId: taskId };
    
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
    const columnIndex = headers.indexOf('Column');
    const updatedDateIndex = headers.indexOf('Updated Date');
    const completedDateIndex = headers.indexOf('Completed Date');
    
    for (let i = 1; i < data.length; i++) {
      if (data[i][taskIdIndex] === taskId) {
        const oldColumn = data[i][columnIndex];
        
        // Update column
        sheet.getRange(i + 1, columnIndex + 1).setValue(newColumn);
        sheet.getRange(i + 1, updatedDateIndex + 1).setValue(new Date().toISOString());
        
        // If moved to 'Done', set completed date
        if (newColumn.toLowerCase() === 'done' || newColumn.toLowerCase() === 'completed') {
          sheet.getRange(i + 1, completedDateIndex + 1).setValue(new Date().toISOString());
          updateTaskAnalytics('completed');
        }
        
        // Log activity
        logActivity('task_moved', 'task', taskId, `Moved from ${oldColumn} to ${newColumn}`);
        
        return { success: true };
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
        // Update specified fields
        Object.keys(updates).forEach(field => {
          const fieldIndex = headers.indexOf(field);
          if (fieldIndex !== -1) {
            sheet.getRange(i + 1, fieldIndex + 1).setValue(updates[field]);
          }
        });
        
        // Update modified date
        sheet.getRange(i + 1, updatedDateIndex + 1).setValue(new Date().toISOString());
        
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
    
    sheet.appendRow(board);
    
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
    
    sheet.appendRow(member);
    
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
 * Log activity
 * @param {string} action - Action performed
 * @param {string} entityType - Type of entity (task, board, member)
 * @param {string} entityId - Entity ID
 * @param {string} details - Activity details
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
 * Utility Functions
 */

/**
 * Generate unique task ID
 * @return {string} Task ID
 */
function generateTaskId() {
  const prefix = 'TASK';
  const timestamp = new Date().getTime().toString().slice(-6);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}-${timestamp}${random}`;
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

function getSettings() {
  const settingsJson = PropertiesService.getDocumentProperties().getProperty(CONFIG.PROPERTIES_KEYS.SETTINGS);
  return settingsJson ? JSON.parse(settingsJson) : {
    defaultBoard: null,
    autoAssign: false,
    notifications: true,
    theme: 'light'
  };
}

function saveSettings(settings) {
  PropertiesService.getDocumentProperties().setProperty(CONFIG.PROPERTIES_KEYS.SETTINGS, JSON.stringify(settings));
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
  const defaultBoard = boards.length > 0 ? boards[0] : null;
  
  return {
    boards: boards,
    currentBoard: defaultBoard,
    tasks: defaultBoard ? getTasks(defaultBoard.id) : [],
    members: getTeamMembers(),
    analytics: defaultBoard ? getBoardAnalytics(defaultBoard.id) : {},
    recentActivity: getRecentActivity(10),
    settings: getSettings(),
    priorities: CONFIG.TASK_PRIORITIES
  };
}