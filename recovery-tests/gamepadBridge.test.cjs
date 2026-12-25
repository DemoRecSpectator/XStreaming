const test = require('node:test');
const assert = require('node:assert/strict');
const {createGamepadBridge} = require('../src/utils/gamepadBridge');

function setup() {
  let time = 0;
  const messages = [];
  const view = {
    postMessage: value => messages.push(JSON.parse(value))
  };
  const bridge = createGamepadBridge({now: () => time});

  return {
    bridge, view, messages,
    at: value => {time = value;}
  };
}

test('idle polling sends ten messages instead of 250', () => {
  const s = setup();

  for (let i = 0; i < 1000; i += 4) {
    s.at(i);
    s.bridge.send(s.view, {A: 0});
  }

  assert.equal(s.messages.length, 10);
});

test('press, release and simultaneous inputs are forwarded', () => {
  const s = setup();
  const state = {A: 0, B: 0};

  s.bridge.send(s.view, state);

  s.at(4);
  state.A = 1;
  state.B = 1;
  s.bridge.send(s.view, state);

  s.at(8);
  state.A = 0;
  s.bridge.send(s.view, state);

  assert.deepEqual(s.messages.map(x => x.value), [
    {A: 0, B: 0},
    {A: 1, B: 1},
    {A: 0, B: 1}
  ]);
});

test('changed axes are forwarded without rate limiting', () => {
  const s = setup();

  for (let i = 0; i < 12; i++) {
    s.at(i * 4);
    s.bridge.send(s.view, {LeftThumbXAxis: i / 12});
  }

  assert.equal(s.messages.length, 12);
});

test('held inputs are periodically resent', () => {
  const s = setup();
  s.bridge.send(s.view, {A: 1});

  s.at(99);
  assert.equal(s.bridge.send(s.view, {A: 1}), false);

  s.at(100);
  assert.equal(s.bridge.send(s.view, {A: 1}), true);
  assert.equal(s.messages[1].value.A, 1);
});

test('reset resends identical state', () => {
  const s = setup();
  s.bridge.send(s.view, {A: 0});
  s.bridge.reset();

  assert.equal(s.bridge.send(s.view, {A: 0}), true);
});

test('new or missing WebView forces resend', () => {
  const s = setup();
  s.bridge.send(s.view, {A: 0});

  const next = {postMessage() {}};

  assert.equal(s.bridge.send(next, {A: 0}), true);
  assert.equal(s.bridge.send(null, {A: 0}), false);
  assert.equal(s.bridge.send(next, {A: 0}), true);
});

test('failed transport is not cached', () => {
  const s = setup();
  let fail = true;

  const view = {
    postMessage() {
      if (fail) throw Error('failed');
    }
  };

  assert.throws(() => s.bridge.send(view, {A: 1}));

  fail = false;
  assert.equal(s.bridge.send(view, {A: 1}), true);
});

test('state key changes and clock rollback force refresh', () => {
  const s = setup();

  s.at(30);
  s.bridge.send(s.view, {A: 0});
  assert.equal(s.bridge.send(s.view, {B: 0}), true);

  s.at(20);
  assert.equal(s.bridge.send(s.view, {B: 0}), true);
});
