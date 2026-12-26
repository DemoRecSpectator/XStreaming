const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createInputManager,
} = require('../src/utils/inputManager');

const {
  LIMITS,
  normaliseMacro,
  createMacroEngine,
} = require('../src/utils/macroEngine');

const step = (
  inputs,
  holdMs = 100,
  delayMs = 50,
) => ({
  inputs,
  holdMs,
  delayMs,
});

const macro = (id, steps) => ({
  kind: 'macro',
  name: 'macro:' + id,
  steps,
});

function fixture() {
  let time = 0;
  let id = 0;

  const timers = new Map();

  const clock = {
    setTimeout(fn, ms) {
      timers.set(++id, {
        fn,
        at: time + ms,
      });

      return id;
    },

    clearTimeout(key) {
      timers.delete(key);
    },
  };

  function advance(ms) {
    const target = time + ms;

    while (true) {
      const next = [...timers]
        .filter(([, timer]) => timer.at <= target)
        .sort((a, b) => a[1].at - b[1].at)[0];

      if (!next) break;

      time = next[1].at;
      timers.delete(next[0]);
      next[1].fn();
    }

    time = target;
  }

  const manager = createInputManager();

  const engine = createMacroEngine({
    manager,
    clock,
  });

  return {
    manager,
    engine,
    advance,
    timers,
    state: manager.state,
  };
}

test('validation removes duplicates and copies steps', () => {
  const m = macro('a', [step(['A', 'A', 'B'])]);
  const n = normaliseMacro(m);

  assert.deepEqual(n.steps[0].inputs, ['A', 'B']);
  assert.notEqual(n.steps[0].inputs, m.steps[0].inputs);
});

test('invalid inputs timing and identifiers rejected', () => {
  for (const m of [
    macro('a', []),
    macro('a', [step(['A'], 49)]),
    macro('a', [step(['A'], 100, 0)]),
    macro('a', [step(['bad'])]),
    macro('../a', [step(['A'])]),
    macro('a', [step(['A'], 100.5)]),
  ]) {
    assert.equal(normaliseMacro(m), null);
  }
});

test('sequence duration and step count bounded', () => {
  assert.equal(
    normaliseMacro(macro('a',
      Array.from({length: 21}, () => step(['A'])),
    )),
    null,
  );

  assert.equal(
    normaliseMacro(macro('a',
      Array.from(
        {length: 5},
        () => step(['A'], 5000, 5000),
      ),
    )),
    null,
  );
});

test('sequence holds group then releases before next step', () => {
  const f = fixture();

  f.engine.start(macro('a', [
    step(['A', 'B']),
    step(['X']),
  ]));

  assert.deepEqual(
    [f.state.A, f.state.B, f.state.X],
    [1, 1, 0],
  );

  f.advance(100);

  assert.deepEqual(
    [f.state.A, f.state.B, f.state.X],
    [0, 0, 0],
  );

  f.advance(50);
  assert.equal(f.state.X, 1);

  f.advance(100);
  assert.equal(f.state.X, 0);

  assert.equal(f.engine.isRunning('macro:a'), false);
  assert.equal(f.timers.size, 0);
});

test('repeated inputs have distinct neutral gap', () => {
  const f = fixture();

  f.engine.start(macro('a', [
    step(['A']),
    step(['A']),
  ]));

  f.advance(100);
  assert.equal(f.state.A, 0);

  f.advance(49);
  assert.equal(f.state.A, 0);

  f.advance(1);
  assert.equal(f.state.A, 1);
});

test('manual and combo owners survive macro completion', () => {
  const f = fixture();

  f.manager.setButtons('touch:A', {A: 1});
  f.manager.setButtons('combo:1', {B: 1});

  f.engine.start(
    macro('a', [step(['A', 'B', 'X'])]),
  );

  f.advance(100);

  assert.deepEqual(
    [f.state.A, f.state.B, f.state.X],
    [1, 1, 0],
  );
});

test('tapping again cancels the sequence', () => {
  const f = fixture();

  const m = macro('a', [
    step(['A']),
    step(['B']),
  ]);

  f.engine.trigger(m);
  f.engine.trigger(m);

  f.advance(1000);

  assert.equal(f.state.A, 0);
  assert.equal(f.state.B, 0);
  assert.equal(f.timers.size, 0);
});

test('cancel during gap prevents next step', () => {
  const f = fixture();

  f.engine.start(macro('a', [
    step(['A']),
    step(['B']),
  ]));

  f.advance(100);
  f.engine.cancel('macro:a');

  f.advance(1000);

  assert.equal(f.state.B, 0);
});

test('overlapping macro owners remain independent', () => {
  const f = fixture();

  f.engine.start(
    macro('a', [step(['A', 'B'], 100)]),
  );

  f.engine.start(
    macro('b', [step(['B', 'X'], 200)]),
  );

  f.advance(100);

  assert.deepEqual(
    [f.state.A, f.state.B, f.state.X],
    [0, 1, 1],
  );

  f.advance(100);

  assert.equal(f.state.B, 0);
});

test('stale callback cannot alter restarted macro', () => {
  const f = fixture();
  const m = macro('a', [step(['A'])]);

  f.engine.start(m);

  const stale = [...f.timers.values()][0].fn;

  f.engine.cancel(m.name);
  f.engine.start(m);

  stale();

  assert.equal(f.state.A, 1);

  f.advance(100);

  assert.equal(f.state.A, 0);
});

test('reset cancels all scheduled work and preserves other owners', () => {
  const f = fixture();

  f.manager.setButtons('touch:A', {A: 1});

  f.engine.start(
    macro('a', [step(['A', 'B'])]),
  );

  f.engine.start(
    macro('b', [step(['X'])]),
  );

  f.engine.reset();
  f.advance(5000);

  assert.deepEqual(
    [f.state.A, f.state.B, f.state.X],
    [1, 0, 0],
  );

  assert.equal(f.timers.size, 0);
});

test('concurrency limit and duplicate start protected', () => {
  const f = fixture();

  for (let i = 0; i < LIMITS.maxConcurrent; i++) {
    assert.equal(
      f.engine.start(macro(i, [step(['A'])])),
      true,
    );
  }

  assert.equal(
    f.engine.start(macro('0', [step(['B'])])),
    false,
  );

  assert.equal(
    f.engine.start(macro('extra', [step(['B'])])),
    false,
  );

  assert.equal(f.state.B, 0);
});
