const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const {createMacroDraft, saveMacro} =
  require('../src/utils/macroLayout');

const source = fs.readFileSync(
  require.resolve('../src/pages/CustomGamepad.jsx'), 'utf8'
).replace(/\r\n/g, '\n');

const modal = fs.readFileSync(
  require.resolve('../src/components/MacroEditorModal.tsx'), 'utf8'
);

const bounds = {width: 800, height: 400};

function extract(marker, args) {
  const from = source.indexOf(marker);
  const to = source.indexOf('\n  };', from);
  assert.ok(from >= 0 && to > from);
  return new Function(...args, source.slice(from + marker.length, to));
}

const open = extract(
  '  const openMacroEditor = (control = null) => {',
  [
    'control', 'setShowAddControls', 'setEditingMacro',
    'setMacroDraft', 'createMacroDraft', 'buttons', 'getBounds',
  ]
);

test('new macro opens from add control', () => {
  let draft, editing, visible = true;
  open(null, v => visible = v, v => editing = v,
    v => draft = v, createMacroDraft, [], () => bounds);

  assert.equal(visible, false);
  assert.equal(editing, null);
  assert.equal(draft.kind, 'macro');
  assert.equal(draft.steps.length, 1);
});

test('editing clones steps and input arrays', () => {
  const control = {
    ...createMacroDraft([], bounds),
    steps: [{inputs: ['A'], holdMs: 100, delayMs: 50}],
  };

  let draft;
  open(control, () => {}, () => {}, v => draft = v,
    createMacroDraft, [control], () => bounds);

  draft.steps[0].inputs.push('B');
  draft.steps[0].holdMs = 200;

  assert.deepEqual(control.steps, [
    {inputs: ['A'], holdMs: 100, delayMs: 50},
  ]);
});

test('save updates history and selects macro', () => {
  const run = extract('  const commitMacro = () => {', [
    'macroDraft', 'saveMacro', 'buttons', 'getBounds',
    'editingMacro', 'setButtons', 'selectControl',
    'setReloader', 'closeMacroEditor', 'Alert',
  ]);

  const draft = {
    ...createMacroDraft([], bounds),
    steps: [{inputs: ['A', 'B'], holdMs: 150, delayMs: 50}],
  };

  let saved, selected, closed = false;

  run(draft, saveMacro, [], () => bounds, null,
    v => saved = v, v => selected = v, () => {},
    () => closed = true,
    {alert: () => assert.fail('Unexpected error')});

  assert.equal(saved.length, 1);
  assert.equal(selected.name, draft.name);
  assert.equal(closed, true);
});

test('macro preview supports execution and cancellation', () => {
  assert.match(source, /onMacroTrigger=\{previewMacroTrigger\}/);
  assert.match(source, /runningMacros=\{previewRunningMacros\}/);
  assert.match(source, /previewOwnership\.current\.triggerMacro\(control\)/);
  assert.match(source,
    /state !== 'active' && previewModeRef\.current[\s\S]*?previewOwnership\.current\.reset\(\)/);
});

test('macro editor management actions are wired', () => {
  for (const marker of [
    '<MacroEditorModal',
    '<MacroButtonFace',
    'openMacroEditor(selectedControl)',
    'duplicateMacro(selectedControl)',
    'removeMacro(selectedControl)',
  ]) {
    assert.ok(source.includes(marker));
  }
});

test('macro sequence tools and save validation are wired', () => {
  for (const marker of [
    'addMacroStep(steps)',
    'removeMacroStep(steps,index)',
    'moveMacroStep(steps,index,direction)',
    'updateMacroStep(steps,index,patch)',
    'normaliseMacro(draft)',
    'disabled={!valid}',
  ]) {
    assert.ok(modal.includes(marker));
  }
});
