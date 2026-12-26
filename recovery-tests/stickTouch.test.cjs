const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getTouchPoints,
  createStickTouch,
} = require('../src/utils/stickTouch');

const point = (identifier, pageX = 0, pageY = 0) => ({
  identifier,
  pageX,
  pageY,
});

function fixture() {
  const log = [];

  const stick = createStickTouch({
    onStart: () => log.push('start'),
    onMove: (x, y) => log.push([x, y]),
    onStop: render => log.push(['stop', render]),
  });

  return {log, stick};
}

test('first touch defines movement origin', () => {
  const {log, stick} = fixture();

  stick.start([point(0, 20, 30)]);
  stick.move([point(0, 25, 21)]);

  assert.deepEqual(log, ['start', [5, -9]]);
});

test('other fingers cannot replace or move owner', () => {
  const {log, stick} = fixture();

  stick.start([point(1)]);
  stick.start([point(2)]);
  stick.move([point(2, 8, 9), point(1, 3, 4)]);

  assert.deepEqual(log, ['start', [3, 4]]);
});

test('unrelated release does not stop joystick', () => {
  const {log, stick} = fixture();

  stick.start([point(1)]);
  stick.end([point(2)]);
  stick.move([point(1, 2, 3)]);

  assert.deepEqual(log, ['start', [2, 3]]);
});

test('owner release stops only once', () => {
  const {log, stick} = fixture();

  stick.start([point(1)]);
  stick.end([point(1)]);
  stick.cancel();
  stick.move([point(1, 8, 8)]);

  assert.deepEqual(log, ['start', ['stop', true]]);
});

test('two joysticks own different fingers', () => {
  const a = fixture();
  const b = fixture();

  a.stick.start([point(1)]);
  b.stick.start([point(2)]);

  const points = [
    point(1, 5, 6),
    point(2, 7, 8),
  ];

  a.stick.move(points);
  b.stick.move(points);
  a.stick.end([point(1)]);

  assert.deepEqual(
    a.log,
    ['start', [5, 6], ['stop', true]],
  );

  assert.deepEqual(b.log, ['start', [7, 8]]);
});

test('cancellation permits a new movement origin', () => {
  const {log, stick} = fixture();

  stick.start([point(1)]);
  stick.cancel(false);
  stick.start([point(2, 4, 5)]);
  stick.move([point(2, 6, 9)]);

  assert.deepEqual(
    log,
    ['start', ['stop', false], 'start', [2, 4]],
  );
});

test('invalid coordinates cannot acquire joystick', () => {
  const {log, stick} = fixture();

  stick.start([point(1, NaN, 0)]);
  stick.move([point(1, 1, 1)]);

  assert.deepEqual(log, []);
});

test('native target filtering and single touch fallback', () => {
  assert.deepEqual(
    getTouchPoints({
      target: 10,
      changedTouches: [
        {...point(1), target: 10},
        {...point(2), target: 11},
        {},
      ],
    }),
    [{...point(1), target: 10}],
  );

  assert.deepEqual(
    getTouchPoints(point(0)),
    [point(0)],
  );
});
