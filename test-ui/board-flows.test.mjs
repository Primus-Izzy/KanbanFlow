// Browser test of the Kanban board with real data: drag and drop, editing, archiving, search,
// filters and switching boards. The generic ui.test.mjs only sees an empty spreadsheet.
//
// Requires Playwright with Chromium: npx playwright install chromium
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createAddonRuntime } from '../tools/gas-mock/index.mjs';
import { loadPlaywright } from '../tools/ui-harness.mjs';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const pw = loadPlaywright();

/** Open an rt.state.ui entry in Chromium with google.script.run wired to the mock runtime. */
async function openUi(browser, rt, ui, readySelector = '.task-card') {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(`page error: ${e.message}`));
  page.on('console', m => m.type() === 'error' && errors.push(`console.error: ${m.text()}`));
  page.on('dialog', d => d.accept());
  await page.exposeBinding('__gasCall', async (_source, name, argsJson) => {
    try {
      const value = rt.callFromClient(name, ...JSON.parse(argsJson));
      for (const p of rt.state.clientProblems.splice(0)) errors.push(`unsendable: ${p.problems.join('; ')}`);
      return JSON.stringify({ ok: true, value: value === undefined ? null : value });
    } catch (e) {
      errors.push(`server: ${name}: ${e.message}`);
      return JSON.stringify({ ok: false, error: e.message });
    }
  });
  const names = JSON.stringify(rt.functionNames().filter(n => !n.endsWith('_')));
  const bridge = `<script>(function () {
    function runner(onOk, onFail) {
      var r = { withSuccessHandler: function (f) { return runner(f, onFail); }, withFailureHandler: function (f) { return runner(onOk, f); } };
      ${names}.forEach(function (n) {
        r[n] = function () {
          window.__gasCall(n, JSON.stringify([].slice.call(arguments))).then(function (raw) {
            var res = JSON.parse(raw);
            setTimeout(function () { if (res.ok) { if (onOk) onOk(res.value); } else if (onFail) { onFail(new Error(res.error)); } }, 0);
          });
        };
      });
      return r;
    }
    window.google = { script: { run: runner(null, null), host: { close: function () {} } } };
  })();</script>`;
  await page.setContent(ui.html.replace(/<head[^>]*>/i, m => m + bridge), { waitUntil: 'load' });
  await page.waitForSelector(readySelector);
  return { page, errors };
}

test('the board moves, edits, archives, searches and switches boards', { skip: !pw && 'playwright is not installed', timeout: 120000 }, async () => {
  const rt = createAddonRuntime(SRC);
  rt.call('setupKanbanFlow');
  const boardId = rt.callFromClient('getKanbanFlowData', null).currentBoard.id;
  rt.callFromClient('createBoard', { name: 'Second <i>board</i>', columns: [{ name: 'Ideas' }, { name: 'Shipped' }] });
  rt.callFromClient('addTeamMember', { name: 'Bob', email: 'bob@example.com' });
  rt.callFromClient('createTask', { board: boardId, title: 'Write docs', column: 'To Do', dueDate: '2024-06-15', priority: 'high' });
  rt.callFromClient('createTask', { board: boardId, title: 'Design <b>logo</b>', column: 'In Progress' });
  rt.state.ui.length = 0;
  rt.call('showKanbanBoard');

  const browser = await pw.chromium.launch();
  try {
    const { page, errors } = await openUi(browser, rt, rt.state.ui[0]);
    const cell = (id, header) => {
      const [headers, ...rows] = rt.values('KanbanFlow Tasks');
      return rows.find(r => r[0] === id)[headers.indexOf(header)];
    };
    const settle = () => page.waitForTimeout(400);

    assert.equal(await page.locator('[data-drop-column="To Do"] .task-card').count(), 1);
    assert.equal(await page.locator('.task-title b').count(), 0, 'task titles are escaped');
    assert.match(await page.textContent('[data-task-id="TASK-000001"]'), /Overdue/);

    await page.dragAndDrop('.task-card[data-task-id="TASK-000002"]', '[data-drop-column="Done"]');
    await settle();
    assert.equal(cell('TASK-000002', 'Column'), 'Done');
    assert.ok(cell('TASK-000002', 'Completed Date') instanceof Date);
    assert.equal(await page.textContent('#completedTasks'), '1');

    await page.click('.task-card[data-task-id="TASK-000001"]');
    assert.equal(await page.inputValue('#taskDueDate'), '2024-06-15');
    await page.fill('#taskTitle', 'Write better docs');
    await page.selectOption('#taskAssignee', 'bob@example.com');
    await page.click('#saveTaskButton');
    await settle();
    assert.equal(cell('TASK-000001', 'Title'), 'Write better docs');
    assert.equal(cell('TASK-000001', 'Assignee'), 'bob@example.com');

    await page.click('[data-drop-column="Review"] ~ .add-task-btn');
    assert.equal(await page.inputValue('#taskColumn'), 'Review');
    await page.fill('#taskTitle', 'Review PR');
    await page.click('#saveTaskButton');
    await settle();
    assert.equal(cell('TASK-000003', 'Column'), 'Review');

    await page.fill('#taskSearch', 'logo');
    assert.equal(await page.locator('.task-card').count(), 1);
    assert.match(await page.textContent('#filterSummary'), /Showing 1 of 3 cards/);
    await page.click('text=Clear filters');
    await page.selectOption('#assigneeFilter', 'bob@example.com');
    assert.equal(await page.locator('.task-card').count(), 1);
    await page.click('text=Clear filters');

    await page.click('.task-card[data-task-id="TASK-000003"]');
    await page.click('#archiveTaskButton');
    await settle();
    assert.equal(cell('TASK-000003', 'Status'), 'archived');
    assert.equal(await page.locator('.task-card').count(), 2);

    const second = rt.callFromClient('getKanbanFlowData', null).boards.find(b => b.name.startsWith('Second')).id;
    await page.selectOption('#boardSelector', second);
    await settle();
    assert.equal(await page.textContent('#currentBoardName'), 'Second <i>board</i>');
    assert.equal(await page.locator('.kanban-column').count(), 2);

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('swimlanes, WIP warnings and blocks, a task ID with quotes and the lead and cycle time tab', { skip: !pw && 'playwright is not installed', timeout: 120000 }, async () => {
  const rt = createAddonRuntime(SRC);
  rt.call('setupKanbanFlow');
  const boardId = rt.callFromClient('getKanbanFlowData', null).currentBoard.id;
  rt.callFromClient('addTeamMember', { name: 'Bob Brown', email: 'bob@example.com' });
  for (const [title, column, assignee] of [['R1', 'Review', 'bob@example.com'], ['R2', 'Review', ''], ['R3', 'Review', 'bob@example.com'], ['Todo one', 'To Do', 'bob@example.com'], ['Todo two', 'To Do', '']]) {
    rt.callFromClient('createTask', { board: boardId, title, column, assignee });
  }
  rt.callFromClient('saveSettings', { swimlaneField: 'assignee', wipEnforcement: 'block' });
  // A task whose ID contains a quote and script text, as someone could type into the sheet
  const header = rt.values('KanbanFlow Tasks')[0];
  const evil = header.map(h => ({ ID: "x');window.pwned=1;//", Title: 'Evil id', Board: boardId, Column: 'Backlog', Status: 'active' }[h] ?? ''));
  rt.setValues('KanbanFlow Tasks', [...rt.values('KanbanFlow Tasks'), evil]);
  rt.state.ui.length = 0;
  rt.call('showKanbanBoard');

  const browser = await pw.chromium.launch();
  try {
    const { page, errors } = await openUi(browser, rt, rt.state.ui[0]);
    const settle = () => page.waitForTimeout(400);
    const columnOf = id => {
      const [headers, ...rows] = rt.values('KanbanFlow Tasks');
      return rows.find(r => r[0] === id)[headers.indexOf('Column')];
    };

    // Lanes: Bob, Unassigned (the "tester" lane is empty and not shown); the Review badge counts the whole column
    assert.deepEqual(await page.$$eval('.swimlane-header', els => els.map(el => el.innerText.replace(/\s+/g, ' ').trim())), ['Bob Brown 3 tasks', 'Unassigned 3 tasks']);
    assert.equal(await page.locator('.swimlane').nth(0).locator('.kanban-column').count(), 5);
    assert.match(await page.locator('.swimlane').nth(0).locator('.kanban-column').nth(3).locator('.wip-limit').innerText(), /WIP 3 of 3 - at the limit, further cards are blocked/);
    assert.equal(await page.locator('.swimlane').nth(1).locator('.kanban-column').nth(3).locator('.wip-limit').innerText(), 'WIP 3 of 3 - at the limit, further cards are blocked');
    assert.equal(await page.locator('.column-at-limit').count(), 2);

    // A blocked move leaves the card where it was and keeps a banner on screen
    await page.dragAndDrop('.task-card[data-task-id="TASK-000005"]', '.swimlane >> nth=1 >> [data-drop-column="Review"]');
    await settle();
    assert.equal(columnOf('TASK-000005'), 'To Do');
    assert.match(await page.textContent('#wipBanner'), /WIP limit reached\. Column "Review" already holds 3 of its WIP limit of 3\. The task was not moved\./);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('wipBanner')).display), 'flex');
    await page.click('.wip-banner-close');
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('wipBanner')).display), 'none');

    // Warn mode allows it and warns
    rt.callFromClient('saveSettings', { wipEnforcement: 'warn' });
    await page.click('text=Refresh');
    await settle();
    await page.dragAndDrop('.task-card[data-task-id="TASK-000005"]', '.swimlane >> nth=1 >> [data-drop-column="Review"]');
    await settle();
    assert.equal(columnOf('TASK-000005'), 'Review');
    assert.match(await page.textContent('#wipBanner'), /WIP limit warning\. Column "Review" already holds 3 of its WIP limit of 3\. Adding another one puts it over the limit\./);

    // The odd ID is shown as text and clicking the card opens it without running anything
    await page.click('.task-card:has-text("Evil id")');
    assert.equal(await page.inputValue('#taskTitle'), 'Evil id');
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    await page.click('text=Cancel');

    assert.deepEqual(errors, []);

    // The Lead & Cycle Time tab of the Analytics dialog: no history yet, then a measured figure
    rt.state.ui.length = 0;
    rt.call('showFlowMetrics', boardId);
    const analytics = await openUi(browser, rt, rt.state.ui[0], '.tab');
    assert.equal(await analytics.page.locator('.tab.active').innerText(), 'Lead & Cycle Time', 'the menu item opens the flow tab');
    assert.match(await analytics.page.textContent('#flowContent'), /Not enough recorded history yet[\s\S]*Not enough recorded history yet/);
    rt.callFromClient('moveTask', 'TASK-000004', 'Done', boardId);
    await analytics.page.click('text=Refresh');
    await analytics.page.waitForTimeout(500);
    const text = await analytics.page.textContent('#flowContent');
    assert.match(text, /Lead time[\s\S]*Sample size: 1 task with a complete recorded history/);
    assert.match(text, /Cycle time[\s\S]*first recorded move into "To Do"/);
    assert.deepEqual(analytics.errors, []);
  } finally {
    await browser.close();
  }
});
