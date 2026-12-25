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
