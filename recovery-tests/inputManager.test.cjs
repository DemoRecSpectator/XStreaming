const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createInputManager,
  BUTTONS,
} = require('../src/utils/inputManager');

test('initial controller state is neutral', () => {
  const m = createInputManager();

  assert.equal(Object.keys(m.state).length, 21);
  assert.ok(Object.values(m.state).every(v => v === 0));
});

test('manual and combo hold independently', () => {
  const m = createInputManager();

  m.setButtons('touch:A', {A: 1});
  m.setButtons('combo:1', {A: 1, B: 1});
  m.releaseOwner('combo:1');

  assert.equal(m.state.A, 1);
  assert.equal(m.state.B, 0);

  m.releaseOwner('touch:A');

  assert.equal(m.state.A, 0);
});

test('overlapping combinations release safely', () => {
  const m = createInputManager();

  m.setButtons('c1', {A: 1, B: 1});
  m.setButtons('c2', {B: 1, X: 1});
  m.releaseOwner('c1');

  assert.deepEqual(
    [m.state.A, m.state.B, m.state.X],
    [0, 1, 1],
  );
});

test('physical controller cannot release virtual inputs', () => {
  const m = createInputManager();

  m.setButtons('touch:A', {A: 1});
  m.setPhysical({A: 0, B: 1});

  assert.deepEqual([m.state.A, m.state.B], [1, 1]);

  m.setPhysical({});

  assert.deepEqual([m.state.A, m.state.B], [1, 0]);
});

test('analogue trigger uses highest active contribution', () => {
  const m = createInputManager();

  m.setPhysical({RightTrigger: 0.4});
  m.setButtons('combo', {RightTrigger: 1});

  assert.equal(m.state.RightTrigger, 1);

  m.releaseOwner('combo');

  assert.equal(m.state.RightTrigger, 0.4);
});

test('replacing button group releases removed buttons', () => {
  const m = createInputManager();

  m.setButtons('macro', {A: 1, B: 1});
  m.setButtons('macro', {X: 1});

  assert.deepEqual(
    [m.state.A, m.state.B, m.state.X],
    [0, 0, 1],
  );
});

test('joysticks operate independently', () => {
  const m = createInputManager();

  m.setStick('l', 'left', 0.5, -0.7);
  m.setStick('r', 'right', -0.3, 0.8);
  m.releaseOwner('l');

  assert.deepEqual([
    m.state.LeftThumbXAxis,
    m.state.LeftThumbYAxis,
    m.state.RightThumbXAxis,
    m.state.RightThumbYAxis,
  ], [0, 0, -0.3, 0.8]);
});

test('virtual stick owns both axes until released', () => {
  const m = createInputManager();

  m.setPhysical({
    LeftThumbXAxis: 0.5,
    LeftThumbYAxis: 0.6,
  });

  m.setStick('touch', 'left', 0, -0.2);

  m.setPhysical({
    LeftThumbXAxis: 0.8,
    LeftThumbYAxis: 0.9,
  });

  assert.deepEqual([
    m.state.LeftThumbXAxis,
    m.state.LeftThumbYAxis,
  ], [0, -0.2]);

  m.releaseStick('touch', 'left');

  assert.deepEqual([
    m.state.LeftThumbXAxis,
    m.state.LeftThumbYAxis,
  ], [0.8, 0.9]);
});

test('clearing virtual inputs preserves physical state', () => {
  const m = createInputManager();

  m.setPhysical({A: 1, RightThumbXAxis: 0.2});
  m.setButtons('combo', {B: 1});
  m.setStick('r', 'right', 1, 1);
  m.clearVirtual();

  assert.deepEqual([
    m.state.A,
    m.state.B,
    m.state.RightThumbXAxis,
    m.state.RightThumbYAxis,
  ], [1, 0, 0.2, 0]);
});

test('reset clears all input sources', () => {
  const m = createInputManager();

  m.setPhysical({A: 1});
  m.setButtons('combo', {B: 1});
  m.setStick('l', 'left', 1, 1);
  m.reset();

  assert.ok(Object.values(m.state).every(v => v === 0));
});

test('invalid inputs are ignored or clamped', () => {
  const m = createInputManager();

  m.setButtons('combo', {
    A: 3,
    B: NaN,
    X: -2,
    unknown: 1,
    LeftThumbXAxis: 1,
  });

  m.setStick('x', 'left', 2, Infinity);
  m.setStick('x', '__proto__', 1, 1);

  assert.deepEqual([
    m.state.A,
    m.state.B,
    m.state.X,
    m.state.LeftThumbXAxis,
    m.state.LeftThumbYAxis,
  ], [1, 0, 0, 1, 0]);

  assert.equal(m.state.unknown, undefined);
});

test('existing state object updates in place', () => {
  const state = {};
  const m = createInputManager(state);

  m.setButtons('touch', {A: 1});

  assert.equal(m.state, state);
  assert.equal(state.A, 1);
  assert.equal(BUTTONS.length, 17);
});
