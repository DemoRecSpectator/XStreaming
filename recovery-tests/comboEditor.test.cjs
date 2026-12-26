const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const {
  createComboDraft,
  saveCombo,
} = require('../src/utils/comboLayout');

const source = fs.readFileSync(
  require.resolve('../src/pages/CustomGamepad.jsx'),
  'utf8',
).replace(/\r\n/g, '\n');

const bounds = {
  width: 800,
  height: 400,
};

function extract(marker, args) {
  const from = source.indexOf(marker);
  const to = source.indexOf('\n  };', from);

  assert.ok(from >= 0 && to > from);

  return new Function(
    ...args,
    source.slice(from + marker.length, to),
  );
}

test('add menu creates fresh combination draft', () => {
  const run = extract(
    '  const openComboEditor = (control = null) => {',
    [
      'control',
      'setShowAddControls',
      'setEditingCombo',
      'setComboDraft',
      'createComboDraft',
      'buttons',
      'getBounds',
    ],
  );

  let draft;
  let editing = true;
  let visible = true;

  run(
    null,
    v => visible = v,
    v => editing = v,
    v => draft = v,
    createComboDraft,
    [],
    () => bounds,
  );

  assert.equal(visible, false);
  assert.equal(editing, null);
  assert.equal(draft.kind, 'combo');
  assert.deepEqual(draft.inputs, []);
});

test('editing draft does not mutate saved inputs', () => {
  const run = extract(
    '  const openComboEditor = (control = null) => {',
    [
      'control',
      'setShowAddControls',
      'setEditingCombo',
      'setComboDraft',
      'createComboDraft',
      'buttons',
      'getBounds',
    ],
  );

  const control = {
    ...createComboDraft([], bounds),
    inputs: ['A', 'B'],
  };

  let draft;
  let editing;

  run(
    control,
    () => {},
    v => editing = v,
    v => draft = v,
    createComboDraft,
    [control],
    () => bounds,
  );

  draft.inputs.push('X');

  assert.deepEqual(control.inputs, ['A', 'B']);
  assert.equal(editing, control.name);
});

test('save updates history and selects new control', () => {
  const run = extract(
    '  const commitCombo = () => {',
    [
      'comboDraft',
      'saveCombo',
      'buttons',
      'getBounds',
      'editingCombo',
      'setButtons',
      'selectControl',
      'setReloader',
      'closeComboEditor',
      'Alert',
    ],
  );

  const draft = {
    ...createComboDraft([], bounds),
    inputs: ['A', 'B'],
  };

  let saved;
  let selected;
  let closed = false;

  run(
    draft,
    saveCombo,
    [],
    () => bounds,
    null,
    v => saved = v,
    v => selected = v,
    () => {},
    () => closed = true,
    {alert: () => assert.fail('Unexpected alert')},
  );

  assert.equal(saved.length, 1);
  assert.equal(selected.name, draft.name);
  assert.ok(closed);
});

test('interactive preview connects combination ownership', () => {
  assert.match(source, /onComboPress=\{previewComboPress\}/);
  assert.match(source, /onComboRelease=\{previewComboRelease\}/);

  assert.match(
    source,
    /previewOwnership\.current\.pressCombo\(control\)/,
  );

  assert.match(
    source,
    /previewOwnership\.current\.releaseCombo\(name\)/,
  );
});

test('combo editor includes draggable face and management controls', () => {
  assert.match(source, /<ComboEditorModal/);
  assert.match(source, /<ComboButtonFace control=\{button\}/);
  assert.match(source, /openComboEditor\(selectedControl\)/);
  assert.match(source, /duplicateCombo\(selectedControl\)/);
  assert.match(source, /removeCombo\(selectedControl\)/);
});
