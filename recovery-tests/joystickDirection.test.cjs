const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {radialMovement} = require('../src/utils/joystickMovement');
const {createInputManager} = require('../src/utils/inputManager');

const source = fs.readFileSync(
  path.join(__dirname, '../src/pages/Stream.jsx'), 'utf8'
).replace(/\r\n/g, '\n');

const marker = '  const handleStickMove = (id, data) => {';
const from = source.indexOf(marker);
const to = source.indexOf('\n  };', from);

assert.ok(from >= 0 && to > from);

const run = new Function(
  'id', 'data', 'inputManager', 'isRightstickMoving',
  'closingRef', 'AppState', 'inputAvailable',
  source.slice(from + marker.length, to)
);

const managers = new WeakMap();

function handle(id, data, state, moving) {
  if (!managers.has(state)) {
    managers.set(state, createInputManager(state));
  }

  run(
    id,
    data,
    {current: managers.get(state)},
    moving,
    {current: false},
    {currentState: 'active'},
    () => true,
  );
}

for (const [id, name] of [['left', 'Left'], ['right', 'Right']]) {
  for (const [direction, dy] of [['up', -50], ['down', 50]]) {
    test(id + ' stick ' + direction, () => {
      const state = {};

      handle(id, {
        type: 'move',
        dist: radialMovement(0, dy, 50)
      }, state, {current: false});

      assert.equal(state[name + 'ThumbYAxis'], dy / 50);
    });
  }
}

test('horizontal directions remain unchanged', () => {
  for (const [id, name] of [['left', 'Left'], ['right', 'Right']]) {
    for (const x of [-50, 50]) {
      const state = {};

      handle(id, {
        type: 'move',
        dist: radialMovement(x, 0, 50)
      }, state, {current: false});

      assert.equal(state[name + 'ThumbXAxis'], x / 50);
    }
  }
});

test('both sticks return to neutral on stop', () => {
  const state = {};
  const moving = {current: true};

  for (const [id, name] of [['left', 'Left'], ['right', 'Right']]) {
    handle(id, {
      type: 'stop',
      dist: {x: 1, y: -1}
    }, state, moving);

    assert.equal(state[name + 'ThumbXAxis'], 0);
    assert.equal(state[name + 'ThumbYAxis'], 0);
  }

  assert.equal(moving.current, false);
});

test('diagonal movement retains correct axis signs', () => {
  const state = {};

  handle('left', {
    type: 'move',
    dist: radialMovement(50, -50, 50)
  }, state, {current: false});

  assert.ok(state.LeftThumbXAxis > 0);
  assert.ok(state.LeftThumbYAxis < 0);
});
