const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getControlOpacity,
  getStickScale,
  getStickRadius,
  getEffectiveOpacity,
} = require('../src/utils/controllerLayout');

test('legacy profiles retain default control opacity', () => {
  assert.equal(getControlOpacity({}), 1);
});

test('legacy profiles retain default joystick size', () => {
  assert.equal(getStickRadius({}), 50);
});

test('individual opacity combines with global opacity', () => {
  assert.equal(getEffectiveOpacity({opacity: 0.5}, 0.6), 0.3);
});

test('opacity remains within supported limits', () => {
  assert.equal(getControlOpacity({opacity: -1}), 0.1);
  assert.equal(getControlOpacity({opacity: 2}), 1);
});

test('joystick radius follows the selected scale', () => {
  assert.equal(getStickRadius({scale: 0.5}), 25);
  assert.equal(getStickRadius({scale: 1.8}), 90);
});

test('joystick scale remains within supported limits', () => {
  assert.equal(getStickScale({scale: 0}), 0.5);
  assert.equal(getStickScale({scale: 4}), 1.8);
});

test('invalid settings safely fall back to defaults', () => {
  for (const value of [null, undefined, NaN, Infinity, 'large']) {
    assert.equal(getStickScale({scale: value}), 1);
    assert.equal(getControlOpacity({opacity: value}), 1);
  }
});

test('global opacity can hide the entire controller', () => {
  assert.equal(getEffectiveOpacity({opacity: 1}, 0), 0);
});

test('reading settings does not modify saved profiles', () => {
  const button = Object.freeze({name: 'LeftStick'});
  getStickRadius(button);
  getControlOpacity(button);
  assert.deepEqual(button, {name: 'LeftStick'});
});

const {
  getControlSize,
  constrainControl,
} = require('../src/utils/controllerLayout');

const bounds = {width: 800, height: 400};

test('standard buttons use their scaled dimensions', () => {
  assert.deepEqual(
    getControlSize({name: 'A', scale: 2}),
    {width: 80, height: 80}
  );
});

test('D-pad uses its full scaled dimensions', () => {
  assert.deepEqual(
    getControlSize({name: 'Dpad', scale: 2}),
    {width: 200, height: 200}
  );
});

test('joystick bounds account for adjustable size', () => {
  assert.deepEqual(
    getControlSize({name: 'LeftStick', scale: 1.8}),
    {width: 180, height: 180}
  );
});

test('negative coordinates are prevented', () => {
  const result = constrainControl(
    {name: 'A', x: -50, y: -20}, bounds
  );
  assert.equal(result.x, 0);
  assert.equal(result.y, 0);
});

test('controls cannot extend beyond the right or bottom edge', () => {
  const result = constrainControl(
    {name: 'A', scale: 2, x: 790, y: 390}, bounds
  );
  assert.equal(result.x, 720);
  assert.equal(result.y, 320);
});

test('grid snapping rounds to the nearest ten points', () => {
  const result = constrainControl(
    {name: 'A', x: 127, y: 143}, bounds, true
  );
  assert.equal(result.x, 130);
  assert.equal(result.y, 140);
});

test('free positioning remains available', () => {
  const result = constrainControl(
    {name: 'A', x: 127, y: 143}, bounds, false
  );
  assert.equal(result.x, 127);
  assert.equal(result.y, 143);
});

test('screen boundaries take priority over grid snapping', () => {
  const result = constrainControl(
    {name: 'A', x: 800, y: 400},
    {width: 803, height: 403}, true
  );
  assert.equal(result.x, 763);
  assert.equal(result.y, 363);
});

test('oversized controls do not produce negative positions', () => {
  const result = constrainControl(
    {name: 'Dpad', scale: 4, x: 100, y: 100},
    {width: 200, height: 200}
  );
  assert.equal(result.x, 0);
  assert.equal(result.y, 0);
});

test('position adjustments preserve other control settings', () => {
  const button = Object.freeze({
    name: 'A', x: -10, y: 20,
    opacity: 0.5, scale: 2, show: true
  });
  const result = constrainControl(button, bounds);
  assert.deepEqual(result, {...button, x: 0});
  assert.equal(button.x, -10);
});
