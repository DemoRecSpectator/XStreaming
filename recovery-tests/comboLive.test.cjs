const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const {
  createInputManager,
} = require('../src/utils/inputManager');

const {
  createComboEngine,
} = require('../src/utils/comboButtons');

const stream = fs.readFileSync(
  require.resolve('../src/pages/Stream.jsx'),
  'utf8',
).replace(/\r\n/g, '\n');

const renderer = fs.readFileSync(
  require.resolve('../src/components/CustomVirtualGamepad.tsx'),
  'utf8',
).replace(/\r\n/g, '\n');

function extract(marker, args) {
  const start = stream.indexOf(marker);
  const end = stream.indexOf('\n  };', start);

  assert.ok(start >= 0 && end > start);

  return new Function(
    ...args,
    stream.slice(start + marker.length, end),
  );
}

const rawPress = extract(
  '  const handleComboPress = control => {',
  ['control', 'closingRef', 'AppState', 'comboEngine', 'inputAvailable'],
);

const press = (control, closingRef, AppState, comboEngine) =>
  rawPress(
    control,
    closingRef,
    AppState,
    comboEngine,
    () => !closingRef.current && AppState.currentState === 'active',
  );

const release = extract(
  '  const handleComboRelease = name => {',
  ['name', 'comboEngine'],
);

const combo = {
  kind: 'combo',
  name: 'combo:1',
  inputs: ['A', 'B'],
};

function fixture() {
  const manager = createInputManager();

  const engine = {
    current: createComboEngine({
      manager,
      minHoldMs: 0,
    }),
  };

  return {manager, engine};
}

test('live press and release reach the manager', () => {
  const f = fixture();

  assert.equal(
    press(
      combo,
      {current: false},
      {currentState: 'active'},
      f.engine,
    ),
    true,
  );

  assert.equal(f.manager.state.A, 1);

  release(combo.name, f.engine);

  assert.equal(f.manager.state.A, 0);
});

test('background press is blocked', () => {
  const f = fixture();

  assert.equal(
    press(
      combo,
      {current: false},
      {currentState: 'background'},
      f.engine,
    ),
    false,
  );

  assert.equal(f.manager.state.A, 0);
});

test('closing stream blocks combo presses', () => {
  const f = fixture();

  assert.equal(
    press(
      combo,
      {current: true},
      {currentState: 'active'},
      f.engine,
    ),
    false,
  );

  assert.equal(f.manager.state.A, 0);
});

test('custom layouts render only validated combos', () => {
  assert.match(renderer, /button\.kind === 'combo'/);
  assert.match(renderer, /normaliseCombo\(button\)/);
  assert.match(renderer, /onComboPress\?\.\(combo\)/);
  assert.match(renderer, /onComboRelease\?\.\(combo\.name\)/);
});

test('stream cleanup cancels combos before clearing manager', () => {
  assert.match(
    stream,
    /comboEngine\.current\.reset\(\);\s*inputManager\.current\.reset\(\)/,
  );

  assert.match(
    stream,
    /comboEngine\.current\.reset\(\);\s*inputManager\.current\.clearVirtual\(\)/,
  );
});
