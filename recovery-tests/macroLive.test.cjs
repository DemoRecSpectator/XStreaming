const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const {
  createInputManager,
} = require('../src/utils/inputManager');

const {
  createMacroEngine,
} = require('../src/utils/macroEngine');

const source = fs.readFileSync(
  require.resolve('../src/pages/Stream.jsx'),
  'utf8',
).replace(/\r\n/g, '\n');

const renderer = fs.readFileSync(
  require.resolve('../src/components/CustomVirtualGamepad.tsx'),
  'utf8',
).replace(/\r\n/g, '\n');

const marker = '  const handleMacroTrigger = control => {';
const start = source.indexOf(marker);
const end = source.indexOf('\n  };', start);

assert.ok(start >= 0 && end > start);

const run = new Function(
  'control',
  'closingRef',
  'AppState',
  'connectState',
  'CONNECTED',
  'macroNetworkAvailable',
  'macroTransportAvailable',
  'macroEngine',
  source.slice(start + marker.length, end),
);

const macro = {
  kind: 'macro',
  name: 'macro:1',
  steps: [{
    inputs: ['A', 'B'],
    holdMs: 100,
    delayMs: 50,
  }],
};

function fixture() {
  const manager = createInputManager();
  const events = [];
  const timers = new Map();

  let id = 0;

  const engine = createMacroEngine({
    manager,
    onChange: v => events.push(v),

    clock: {
      setTimeout(fn) {
        timers.set(++id, fn);
        return id;
      },

      clearTimeout(i) {
        timers.delete(i);
      },
    },
  });

  return {manager, engine, events, timers};
}

function trigger(f, {
  closing = false,
  active = 'active',
  connected = 'connected',
  network = true,
  transport = true,
} = {}) {
  return run(
    macro,
    {current: closing},
    {currentState: active},
    connected,
    'connected',
    {current: network},
    {current: transport},
    {current: f.engine},
  );
}

test('macro trigger reaches live state and tap cancels', () => {
  const f = fixture();

  assert.equal(trigger(f), true);
  assert.equal(f.manager.state.A, 1);

  assert.equal(trigger(f), true);
  assert.equal(f.manager.state.A, 0);

  assert.deepEqual(f.events, [['macro:1'], []]);
});

test('background closed or disconnected triggers blocked', () => {
  const f = fixture();

  for (const options of [
    {closing: true},
    {active: 'background'},
    {connected: 'disconnected'},
    {network: false},
    {transport: false},
  ]) {
    assert.equal(trigger(f, options), false);
  }

  assert.equal(f.manager.state.A, 0);
});

test('normal completion clears running indicator', () => {
  const f = fixture();

  trigger(f);
  [...f.timers.values()][0]();

  assert.deepEqual(f.events, [['macro:1'], []]);
  assert.equal(f.manager.state.A, 0);
});

test('reset clears running indicators once', () => {
  const f = fixture();

  trigger(f);

  f.engine.start({
    ...macro,
    name: 'macro:2',
  });

  f.engine.reset();

  assert.deepEqual(f.events, [
    ['macro:1'],
    ['macro:1', 'macro:2'],
    [],
  ]);
});

test('renderer validates macros and passes running state', () => {
  assert.match(renderer, /normaliseMacro\(button\)/);
  assert.match(renderer, /onMacroTrigger\?\.\(macro\)/);
  assert.match(renderer, /runningMacros\.includes\(macro\.name\)/);
});

test('stream cancels macros on reset and connection failure', () => {
  assert.match(
    source,
    /macroEngine\.current\.reset\(\);\s*comboEngine\.current\.reset\(\);\s*inputManager\.current\.reset\(\)/,
  );

  assert.match(
    source,
    /macroEngine\.current\.reset\(\);\s*comboEngine\.current\.reset\(\);\s*inputManager\.current\.clearVirtual\(\)/,
  );

  assert.match(
    source,
    /if \(!macroNetworkAvailable\.current\) \{\s*macroEngine\.current\.reset\(\)/,
  );

  assert.match(
    source,
    /macroTransportAvailable\.current = false;\s*macroEngine\.current\.reset\(\)/,
  );
});
