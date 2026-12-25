const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '../src/pages/Stream.jsx'), 'utf8'
);

const start = source.indexOf("    if (type === 'performance') {");
const end = source.indexOf("    if (type === 'connectionstate') {", start);

assert.ok(start >= 0 && end > start);

const handle = new Function(
  'type', 'message', 'latestPerformance',
  'showPerformance', 'settings', 'setPerformance',
  source.slice(start, end)
);

function scenario(visible, kernel) {
  const latest = {current: {}};
  const renders = [];

  return {
    latest, renders,
    sample(message) {
      handle('performance', message, latest, visible,
        {gamepad_kernal: kernel},
        value => renders.push(value));
    },
  };
}

test('hidden overlay caches without React state updates', () => {
  const s = scenario(false, 'Native');
  for (let i = 0; i < 100; i++) s.sample({fps: i});
  assert.equal(s.latest.current.fps, 99);
  assert.equal(s.renders.length, 0);
});

test('visible native overlay updates normally', () => {
  const s = scenario(true, 'Native');
  s.sample({fps: 60});
  assert.deepEqual(s.renders, [{fps: 60}]);
});

test('web overlay avoids unused native state updates', () => {
  const s = scenario(true, 'Web');
  s.sample({fps: 60});
  assert.equal(s.renders.length, 0);
});

test('missing statistics retain previous values', () => {
  const s = scenario(false, 'Native');
  s.sample({br: '15', decode: '4'});
  const next = Object.freeze({
    br: '--', decode: '--', fps: 60
  });
  s.sample(next);
  assert.deepEqual(s.latest.current, {
    br: '15', decode: '4', fps: 60
  });
  assert.equal(next.br, '--');
});
