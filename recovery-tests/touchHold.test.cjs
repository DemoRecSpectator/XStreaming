const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getTouchIds,
  createTouchHold,
} = require('../src/utils/touchHold');

function control(log, name) {
  return createTouchHold(
    () => log.push(name + '+'),
    () => log.push(name + '-'),
  );
}

test('independent controls can remain held together', () => {
  const log = [];
  const a = control(log, 'A');
  const b = control(log, 'B');

  a.start([1]);
  b.start([2]);
  a.end([1]);
  b.end([2]);

  assert.deepEqual(log, ['A+', 'B+', 'A-', 'B-']);
});

test('two fingers release button only on last finger', () => {
  const log = [];
  const a = control(log, 'A');

  a.start([1, 2]);
  a.end([1]);

  assert.deepEqual(log, ['A+']);

  a.end([2]);

  assert.deepEqual(log, ['A+', 'A-']);
});

test('duplicate events do not toggle held controls', () => {
  const log = [];
  const a = control(log, 'A');

  a.start([1]);
  a.start([1]);
  a.end([2]);
  a.end([1]);
  a.end([1]);

  assert.deepEqual(log, ['A+', 'A-']);
});

test('cancellation is safe and new touches work', () => {
  const log = [];
  const a = control(log, 'A');

  a.start([1]);
  a.cancel();
  a.cancel();
  a.end([1]);
  a.start([2]);
  a.end([2]);

  assert.deepEqual(log, ['A+', 'A-', 'A+', 'A-']);
});

test('touch identifiers belong to the correct target', () => {
  assert.deepEqual(
    getTouchIds({
      target: 10,
      changedTouches: [
        {target: 10, identifier: 0},
        {target: 11, identifier: 1},
        {target: 10, identifier: 2},
      ],
    }),
    [0, 2],
  );
});

test('single touch fallback and invalid identifiers', () => {
  assert.deepEqual(getTouchIds({identifier: 3}), [3]);

  assert.deepEqual(
    getTouchIds({
      changedTouches: [{}, {identifier: NaN}],
    }),
    [],
  );
});
