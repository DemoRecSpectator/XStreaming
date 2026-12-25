const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createHistory,
  commitHistory,
  undoHistory,
  redoHistory,
} = require('../src/utils/controllerHistory');

const original = [{name: 'A', x: 10, y: 20}];

const move = (state, x) =>
  commitHistory(state, buttons =>
    buttons.map(b => ({...b, x}))
  );

test('initial layout has no undo or redo entries', () => {
  const state = createHistory(original);
  assert.equal(state.past.length, 0);
  assert.equal(state.future.length, 0);
});

test('editing records the previous layout', () => {
  const state = move(createHistory(original), 100);
  assert.deepEqual(state.past[0], original);
  assert.equal(state.present[0].x, 100);
});

test('undo restores the previous layout', () => {
  const state = undoHistory(
    move(createHistory(original), 100)
  );
  assert.deepEqual(state.present, original);
});

test('redo restores the undone edit', () => {
  const state = redoHistory(undoHistory(
    move(createHistory(original), 100)
  ));
  assert.equal(state.present[0].x, 100);
});

test('new edits clear redo history', () => {
  let state = move(createHistory(original), 100);
  state = undoHistory(state);
  state = move(state, 200);
  assert.equal(state.future.length, 0);
});

test('unchanged layouts do not create history', () => {
  const state = createHistory(original);
  assert.equal(move(state, 10), state);
});

test('history retains at most fifty edits', () => {
  let state = createHistory(original);
  for (let i = 1; i <= 60; i++) {
    state = move(state, 100 + i);
  }
  assert.equal(state.past.length, 50);
});

test('undo on empty history is safe', () => {
  const state = createHistory(original);
  assert.equal(undoHistory(state), state);
});

test('redo on empty history is safe', () => {
  const state = createHistory(original);
  assert.equal(redoHistory(state), state);
});

test('resetting a layout can be undone', () => {
  let state = move(createHistory(original), 100);
  state = commitHistory(state, original);
  state = undoHistory(state);
  assert.equal(state.present[0].x, 100);
});

test('opacity and visibility changes can be undone', () => {
  let state = createHistory(original);
  state = commitHistory(state, buttons =>
    buttons.map(b => ({...b, opacity: 0.5, show: false}))
  );
  assert.deepEqual(undoHistory(state).present, original);
});

test('editing preserves earlier snapshots', () => {
  const initial = Object.freeze([
    Object.freeze({name: 'A', x: 10, y: 20})
  ]);
  const state = move(createHistory(initial), 200);
  assert.equal(state.past[0][0].x, 10);
  assert.equal(initial[0].x, 10);
});
