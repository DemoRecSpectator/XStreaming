const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createMacroDraft,
  saveMacro,
  deleteMacro,
  addMacroStep,
  removeMacroStep,
  moveMacroStep,
  updateMacroStep,
  macroDuration,
} = require('../src/utils/macroLayout');

const {
  createHistory,
  commitHistory,
  undoHistory,
} = require('../src/utils/controllerHistory');

const {
  changeProfile,
} = require('../src/utils/controllerProfiles');

const {
  createPreviewOwnership,
} = require('../src/utils/comboLayout');

const bounds = {
  width: 800,
  height: 400,
};

const base = [
  {name: 'A', x: 0, y: 0, show: true},
];

const step = (
  inputs = ['A'],
  holdMs = 100,
  delayMs = 50,
) => ({
  inputs,
  holdMs,
  delayMs,
});

const valid = (layout = base) => ({
  ...createMacroDraft(layout, bounds),
  steps: [
    step(['A']),
    step(['B']),
  ],
});

test('macro draft ID unique and starts centred', () => {
  const d = valid();
  const l = saveMacro(base, d, bounds);

  assert.deepEqual([d.x, d.y], [380, 180]);

  assert.equal(
    createMacroDraft(l, bounds).name,
    'macro:2',
  );
});

test('invalid and duplicate macro save rejected', () => {
  assert.throws(() =>
    saveMacro(
      base,
      createMacroDraft(base, bounds),
      bounds,
    ),
  );

  const d = valid();

  assert.throws(() =>
    saveMacro(
      saveMacro(base, d, bounds),
      d,
      bounds,
    ),
  );
});

test('editing preserves layout and appearance', () => {
  const d = {
    ...valid(),
    x: 40,
    y: 50,
    scale: 2,
    opacity: 0.4,
    show: false,
  };

  const l = saveMacro(base, d, bounds);

  const ed = saveMacro(
    l,
    {
      ...d,
      x: 999,
      label: 'New',
      steps: [step(['X'])],
    },
    bounds,
    d.name,
  );

  assert.deepEqual([
    ed[1].x,
    ed[1].y,
    ed[1].scale,
    ed[1].opacity,
    ed[1].show,
    ed[1].label,
  ], [40, 50, 2, 0.4, false, 'New']);

  assert.deepEqual(ed[1].steps[0].inputs, ['X']);
});

test('duplicate macro deeply clones steps', () => {
  const l = saveMacro(base, valid(), bounds);

  const d = createMacroDraft(l, bounds, l[1]);

  d.steps[0].inputs.push('X');

  assert.deepEqual(l[1].steps[0].inputs, ['A']);
  assert.notEqual(d.name, l[1].name);
});

test('macro deletion preserves other control types', () => {
  const l = saveMacro([
    ...base,
    {name: 'combo:1', kind: 'combo'},
  ], valid(), bounds);

  assert.deepEqual(deleteMacro(l, 'A'), l);
  assert.deepEqual(deleteMacro(l, 'combo:1'), l);

  assert.equal(deleteMacro(l, 'macro:1').length, 2);
});

test('step insertion and removal respect limits', () => {
  const a = [step()];

  assert.equal(removeMacroStep(a, 0), a);
  assert.equal(addMacroStep(a).length, 2);

  assert.equal(
    removeMacroStep(addMacroStep(a), 1).length,
    1,
  );

  const full = Array.from(
    {length: 20},
    () => step(),
  );

  assert.equal(addMacroStep(full), full);
});

test('reordering is immutable and checks boundaries', () => {
  const a = [
    step(['A']),
    step(['B']),
  ];

  const b = moveMacroStep(a, 1, -1);

  assert.deepEqual(
    b.map(x => x.inputs[0]),
    ['B', 'A'],
  );

  assert.equal(a[0].inputs[0], 'A');
  assert.equal(moveMacroStep(a, 0, -1), a);
});

test('editing a step clones its input array', () => {
  const a = [step()];
  const inputs = ['B'];

  const b = updateMacroStep(a, 0, {
    inputs,
    holdMs: 250,
  });

  inputs.push('X');

  assert.deepEqual(b[0].inputs, ['B']);
  assert.equal(a[0].holdMs, 100);
  assert.equal(b[0].holdMs, 250);
});

test('duration excludes final gap and rejects invalid timing', () => {
  assert.equal(
    macroDuration([
      step(['A']),
      step(['B'], 200, 500),
    ]),
    350,
  );

  assert.equal(
    macroDuration([step(['A'], null)]),
    null,
  );
});

test('macro supports profile copy and undo', () => {
  const l = saveMacro(base, valid(), bounds);

  const h = commitHistory(
    createHistory(base),
    l,
  );

  assert.deepEqual(undoHistory(h).present, base);

  const p = changeProfile(
    {old: l},
    'old',
    'copy',
    false,
  );

  p.copy[1].steps[0].inputs.push('X');

  assert.deepEqual(
    p.old[1].steps[0].inputs,
    ['A'],
  );
});

function preview() {
  let id = 0;

  const timers = new Map();
  const events = [];
  const states = [];

  const clock = {
    setTimeout(fn) {
      timers.set(++id, fn);
      return id;
    },

    clearTimeout(i) {
      timers.delete(i);
    },
  };

  const p = createPreviewOwnership({
    clock,
    onMacroHeld: v => events.push(v),
    onMacroState: v => states.push(v),
  });

  return {p, events, states, timers};
}

test('macro preview preserves manual holds and reports running state', () => {
  const f = preview();

  f.p.press('A');

  f.p.triggerMacro({
    ...valid(),
    steps: [step(['A', 'B'])],
  });

  assert.deepEqual(
    f.events.at(-1),
    ['A', 'B'],
  );

  const [id, fn] = [...f.timers][0];

  f.timers.delete(id);
  fn();

  assert.deepEqual(f.events.at(-1), ['A']);
  assert.deepEqual(f.states, [['macro:1'], []]);
});

test('preview reset cancels macros and clears all inputs', () => {
  const f = preview();

  f.p.press('A');
  f.p.triggerMacro(valid());

  const stale = [...f.timers.values()][0];

  assert.deepEqual(f.p.reset(), []);

  stale();

  assert.equal(f.timers.size, 0);
  assert.deepEqual(f.states.at(-1), []);
});
