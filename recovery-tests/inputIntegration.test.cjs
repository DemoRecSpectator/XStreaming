const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const {
  createInputManager,
} = require('../src/utils/inputManager');

const {
  createButtonPulse,
} = require('../src/utils/buttonPulse');

const {
  createGamepadBridge,
} = require('../src/utils/gamepadBridge');

const source = fs.readFileSync(
  require.resolve('../src/pages/Stream.jsx'),
  'utf8',
).replace(/\r\n/g, '\n');

function fixture() {
  const manager = createInputManager();

  const pulse = createButtonPulse({
    write: (name, value) =>
      manager.setButtons('touch:' + name, {[name]: value}),
    minHoldMs: 0,
  });

  const packets = [];
  const bridge = createGamepadBridge();

  const view = {
    postMessage: message =>
      packets.push(JSON.parse(message).value),
  };

  const send = () => bridge.send(view, manager.state);

  return {manager, pulse, packets, send};
}

test('touch physical and combo values share one packet', () => {
  const f = fixture();

  f.pulse.press('A');
  f.manager.setPhysical({B: 1, RightTrigger: 0.4});
  f.manager.setButtons('combo:1', {
    X: 1,
    RightTrigger: 1,
  });

  f.send();

  const p = f.packets[0];

  assert.deepEqual(
    [p.A, p.B, p.X, p.RightTrigger],
    [1, 1, 1, 1],
  );
});

test('touch release preserves combo and physical owners', () => {
  const f = fixture();

  f.pulse.press('A');
  f.manager.setButtons('combo:1', {A: 1});
  f.manager.setPhysical({B: 1});
  f.pulse.release('A');

  f.send();

  assert.equal(f.packets[0].A, 1);
  assert.equal(f.packets[0].B, 1);
});

test('joystick release preserves other inputs', () => {
  const f = fixture();

  f.pulse.press('RightTrigger');
  f.manager.setStick('stick:left', 'left', 0.4, -0.8);
  f.manager.setStick('stick:right', 'right', 0.6, 0.3);
  f.manager.releaseStick('stick:left', 'left');

  f.send();

  const p = f.packets[0];

  assert.deepEqual([
    p.LeftThumbXAxis,
    p.LeftThumbYAxis,
    p.RightThumbXAxis,
    p.RightThumbYAxis,
    p.RightTrigger,
  ], [0, 0, 0.6, 0.3, 1]);
});

test('reset sends neutral state after held input', () => {
  const f = fixture();

  f.pulse.press('A');
  f.manager.setPhysical({B: 1});
  f.send();

  f.pulse.reset();
  f.manager.reset();
  f.send();

  assert.ok(Object.values(f.packets[1]).every(v => v === 0));
});

test('live screen uses input ownership for all sources', () => {
  assert.match(source, /inputManager\.current\.setPhysical\(/);

  assert.match(
    source,
    /inputManager\.current\.setButtons\('touch:' \+ name/,
  );

  assert.match(
    source,
    /inputManager\.current\.setStick\(/,
  );

  assert.match(
    source,
    /inputManager\.current\.setButtons\(\s*'menu:nexus'/,
  );

  assert.doesNotMatch(
    source,
    /gpState(?:\.[\w]+|\[[^\]]+\])\s*=/,
  );
});

test('one polling timer serves controller modes', () => {
  assert.equal(
    (source.match(/setInterval\(\(\) => \{/g) || []).length,
    1,
  );

  assert.match(
    source,
    /settings\.gamepad_kernal !== 'Native' && !showVirtualGamepad/,
  );

  assert.match(source, /clearInterval\(timer\.current\)/);
});
