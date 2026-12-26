const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createButtonPulse,
} = require('../src/utils/buttonPulse');

function fixture() {
  let time = 0;
  let id = 0;

  const timers = new Map();
  const log = [];
  const state = {};

  const clock = {
    setTimeout(fn, delay) {
      timers.set(++id, {
        fn,
        at: time + delay,
      });

      return id;
    },

    clearTimeout(id) {
      timers.delete(id);
    },
  };

  const pulse = createButtonPulse({
    now: () => time,
    clock,
    write(name, value) {
      state[name] = value;
      log.push([name, value, time]);
    },
  });

  function advance(ms) {
    time += ms;

    for (const [id, timer] of timers) {
      if (timer.at <= time) {
        timers.delete(id);
        timer.fn();
      }
    }
  }

  return {pulse, state, log, advance, timers};
}

test('press takes effect immediately', () => {
  const f = fixture();

  f.pulse.press('A');

  assert.equal(f.state.A, 1);
});

test('short tap survives minimum duration', () => {
  const f = fixture();

  f.pulse.press('A');
  f.advance(10);
  f.pulse.release('A');
  f.advance(39);

  assert.equal(f.state.A, 1);

  f.advance(1);

  assert.equal(f.state.A, 0);
});

test('long hold releases immediately', () => {
  const f = fixture();

  f.pulse.press('A');
  f.advance(100);
  f.pulse.release('A');

  assert.equal(f.state.A, 0);
  assert.equal(f.timers.size, 0);
});

test('stale timer cannot cancel new press', () => {
  const f = fixture();

  f.pulse.press('A');
  f.pulse.release('A');

  const stale = [...f.timers.values()][0].fn;

  f.advance(10);
  f.pulse.press('A');

  stale();

  f.advance(100);

  assert.equal(f.state.A, 1);

  f.pulse.release('A');

  assert.equal(f.state.A, 0);
});

test('held buttons remain independent', () => {
  const f = fixture();

  f.pulse.press('A');
  f.pulse.press('B');

  f.advance(60);
  f.pulse.release('A');

  assert.deepEqual(f.state, {A: 0, B: 1});
});

test('reset clears pending and held buttons', () => {
  const f = fixture();

  f.pulse.press('A');
  f.pulse.press('B');
  f.pulse.release('A');

  const stale = [...f.timers.values()][0].fn;

  f.pulse.reset();
  f.pulse.press('A');

  stale();

  assert.deepEqual(f.state, {A: 1, B: 0});
  assert.equal(f.timers.size, 0);
});

test('duplicate events do not change timing', () => {
  const f = fixture();

  f.pulse.press('A');
  f.advance(40);
  f.pulse.press('A');
  f.pulse.release('A');
  f.pulse.release('A');

  f.advance(10);

  assert.deepEqual(
    f.log,
    [['A', 1, 0], ['A', 0, 50]],
  );
});
