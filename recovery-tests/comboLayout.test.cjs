const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createComboDraft,
  saveCombo,
  deleteCombo,
  createPreviewOwnership,
} = require('../src/utils/comboLayout');

const {
  createHistory,
  commitHistory,
  undoHistory,
  redoHistory,
} = require('../src/utils/controllerHistory');

const {
  changeProfile,
} = require('../src/utils/controllerProfiles');

const bounds = {
  width: 800,
  height: 400,
};

const base = [
  {name: 'A', x: 0, y: 0, show: true},
];

const valid = (layout = base) => ({
  ...createComboDraft(layout, bounds),
  inputs: ['A', 'B'],
});

test('draft receives collision-free identifier', () => {
  const first = valid();

  const layout = saveCombo(base, first, bounds);

  assert.equal(
    createComboDraft(layout, bounds).name,
    'combo:2',
  );
});

test('create preserves existing layout and starts centred', () => {
  const draft = valid();
  const next = saveCombo(base, draft, bounds);

  assert.equal(next[0], base[0]);

  assert.deepEqual(
    [next[1].x, next[1].y],
    [380, 180],
  );

  assert.equal(base.length, 1);
});

test('invalid draft and identifier collisions rejected', () => {
  assert.throws(() =>
    saveCombo(
      base,
      createComboDraft(base, bounds),
      bounds,
    ),
  );

  const draft = valid();

  assert.throws(() =>
    saveCombo(
      saveCombo(base, draft, bounds),
      draft,
      bounds,
    ),
  );
});

test('editing preserves layout properties', () => {
  const draft = {
    ...valid(),
    x: 40,
    y: 50,
    scale: 2,
    opacity: 0.5,
    show: false,
  };

  const layout = saveCombo(base, draft, bounds);

  const edited = saveCombo(
    layout,
    {
      ...draft,
      label: 'New',
      inputs: ['X', 'Y'],
      x: 999,
    },
    bounds,
    draft.name,
  );

  assert.deepEqual([
    edited[1].label,
    edited[1].x,
    edited[1].y,
    edited[1].scale,
    edited[1].opacity,
    edited[1].show,
  ], ['New', 40, 50, 2, 0.5, false]);

  assert.deepEqual(
    edited[1].inputs,
    ['X', 'Y'],
  );
});

test('duplicate has independent name and input array', () => {
  const draft = valid();
  const layout = saveCombo(base, draft, bounds);

  const copy = createComboDraft(
    layout,
    bounds,
    layout[1],
  );

  assert.notEqual(copy.name, draft.name);
  assert.notEqual(copy.inputs, layout[1].inputs);
  assert.deepEqual(copy.inputs, draft.inputs);
});

test('new and duplicate controls remain within bounds', () => {
  const draft = {
    ...valid(),
    scale: 4,
    x: 799,
    y: 399,
  };

  const layout = saveCombo(base, draft, bounds);

  const copy = createComboDraft(
    layout,
    bounds,
    layout[1],
  );

  assert.ok(
    copy.x + 160 <= 800 &&
    copy.y + 160 <= 400,
  );
});

test('deletion only removes custom combinations', () => {
  const draft = valid();
  const layout = saveCombo(base, draft, bounds);

  assert.deepEqual(deleteCombo(layout, 'A'), layout);
  assert.deepEqual(deleteCombo(layout, draft.name), base);
});

test('combination changes work with undo and redo', () => {
  const draft = valid();
  const layout = saveCombo(base, draft, bounds);

  let history = commitHistory(
    createHistory(base),
    layout,
  );

  history = commitHistory(
    history,
    deleteCombo(layout, draft.name),
  );

  history = undoHistory(history);

  assert.deepEqual(history.present, layout);

  history = redoHistory(history);

  assert.deepEqual(history.present, base);
});

test('profile copy preserves combinations independently', () => {
  const layout = saveCombo(base, valid(), bounds);

  const profiles = changeProfile(
    {old: layout},
    'old',
    'copy',
    false,
  );

  profiles.copy[1].inputs.push('X');

  assert.deepEqual(
    profiles.old[1].inputs,
    ['A', 'B'],
  );
});

test('preview preserves manual hold after combo release', () => {
  const p = createPreviewOwnership();

  p.press('A');

  assert.deepEqual(
    p.pressCombo(valid()),
    ['A', 'B'],
  );

  assert.deepEqual(
    p.releaseCombo('combo:1'),
    ['A'],
  );

  assert.deepEqual(p.release('A'), []);
});

test('preview supports overlapping combos and reset', () => {
  const p = createPreviewOwnership();

  p.pressCombo(valid());

  p.pressCombo({
    ...valid(),
    name: 'combo:2',
    inputs: ['B', 'X'],
  });

  assert.deepEqual(
    p.releaseCombo('combo:1'),
    ['B', 'X'],
  );

  assert.deepEqual(p.reset(), []);
});
