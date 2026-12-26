const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createInputManager,
} = require('../src/utils/inputManager');

const {
  normaliseCombo,
  createComboEngine,
} = require('../src/utils/comboButtons');

const combo = (name, inputs, label) => ({
  kind: 'combo',
  name: 'combo:' + name,
  inputs,
  label,
});

function fixture() {
  const manager = createInputManager();

  const engine = createComboEngine({
    manager,
    minHoldMs: 0,
  });

  return {
    manager,
    engine,
    state: manager.state,
  };
}

test('normalisation removes duplicate input names', () => {
  assert.deepEqual(
    normaliseCombo(combo('a', [
      'LeftTrigger',
      'RightTrigger',
      'LeftTrigger',
    ], ' Aim ')),
    combo('a', [
      'LeftTrigger',
      'RightTrigger',
    ], 'Aim'),
  );
});

test('unsupported or incomplete mappings are rejected', () => {
  for (const inputs of [
    [],
    ['A'],
    ['A', 'A'],
    ['A', 'LeftThumbXAxis'],
    ['A', 'unknown'],
  ]) {
    assert.equal(
      normaliseCombo(combo('a', inputs)),
      null,
    );
  }
});

test('ordinary controls and unsafe identifiers rejected', () => {
  assert.equal(
    normaliseCombo({
      name: 'A',
      inputs: ['A', 'B'],
    }),
    null,
  );

  assert.equal(
    normaliseCombo(combo('../x', ['A', 'B'])),
    null,
  );
});

test('custom labels are optional and bounded', () => {
  assert.equal(
    normaliseCombo(combo('a', ['A', 'B'])).label,
    'Combo',
  );

  assert.equal(
    normaliseCombo(
      combo('a', ['A', 'B'], 'X'.repeat(40)),
    ).label.length,
    20,
  );
});

test('one combo holds multiple controls together', () => {
  const f = fixture();

  f.engine.press(
    combo('a', ['A', 'B', 'RightTrigger']),
  );

  assert.deepEqual([
    f.state.A,
    f.state.B,
    f.state.RightTrigger,
  ], [1, 1, 1]);

  f.engine.release('combo:a');

  assert.deepEqual([
    f.state.A,
    f.state.B,
    f.state.RightTrigger,
  ], [0, 0, 0]);
});

test('manual input survives combo release', () => {
  const f = fixture();

  f.manager.setButtons('touch:A', {A: 1});
  f.engine.press(combo('a', ['A', 'B']));
  f.engine.release('combo:a');

  assert.deepEqual(
    [f.state.A, f.state.B],
    [1, 0],
  );
});

test('overlapping combos remain independent', () => {
  const f = fixture();

  f.engine.press(combo('a', ['A', 'B']));
  f.engine.press(combo('b', ['B', 'X']));
  f.engine.release('combo:a');

  assert.deepEqual(
    [f.state.A, f.state.B, f.state.X],
    [0, 1, 1],
  );
});

test('physical trigger survives combo release', () => {
  const f = fixture();

  f.manager.setPhysical({
    RightTrigger: 0.3,
  });

  f.engine.press(
    combo('a', ['RightTrigger', 'B']),
  );

  f.engine.release('combo:a');

  assert.equal(f.state.RightTrigger, 0.3);
});

test('reset releases combos but preserves other owners', () => {
  const f = fixture();

  f.manager.setButtons('touch:A', {A: 1});
  f.engine.press(combo('a', ['A', 'B']));
  f.engine.press(combo('b', ['X', 'Y']));

  f.engine.reset();

  assert.deepEqual([
    f.state.A,
    f.state.B,
    f.state.X,
    f.state.Y,
  ], [1, 0, 0, 0]);
});

test('invalid combo cannot change controller state', () => {
  const f = fixture();

  assert.equal(
    f.engine.press(combo('a', ['A', 'unknown'])),
    false,
  );

  f.engine.release('combo:a');

  assert.ok(
    Object.values(f.state).every(v => v === 0),
  );
});

test('short taps survive and stale releases are rejected', () => {
  const manager = createInputManager();

  let time = 0;
  let next;

  const clock = {
    setTimeout(fn) {
      next = fn;
      return 1;
    },
    clearTimeout() {},
  };

  const engine = createComboEngine({
    manager,
    clock,
    now: () => time,
  });

  const c = combo('a', ['A', 'B']);

  engine.press(c);
  engine.release(c.name);

  assert.equal(manager.state.A, 1);

  const stale = next;

  time = 10;
  engine.press(c);

  stale();

  assert.equal(manager.state.A, 1);

  time = 100;
  engine.release(c.name);

  assert.equal(manager.state.A, 0);
});
