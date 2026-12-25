const test = require('node:test');
const assert = require('node:assert/strict');
const {createPreviewInput: init, updatePreviewInput: u} = require('../src/utils/controllerPreview');
test('neutral', () => assert.deepEqual(init(), {held: [], left: {x:0,y:0}, right:{x:0,y:0}}));
test('simultaneous buttons', () => assert.deepEqual(u(u(u(init(),'press','A'),'press','B'),'release','A').held,['B']));
test('duplicate press', () => {const s=u(init(),'press','A'); assert.equal(u(s,'press','A'),s); assert.equal(u(s,'release','B'),s);});
test('independent sticks', () => {const s=u(u(init(),'stick','left',{dist:{x:.5,y:-.2}}),'stick','right',{dist:{x:.3,y:.4}}); assert.deepEqual(s.left,{x:.5,y:-.2}); assert.deepEqual(s.right,{x:.3,y:.4}); assert.deepEqual(u(s,'stick','left',{type:'stop'}).left,{x:0,y:0});});
test('invalid axes', () => assert.deepEqual(u(init(),'stick','left',{dist:{x:5,y:NaN}}).left,{x:1,y:0}));
test('fresh state', () => {const s=init(); Object.freeze(s.held); Object.freeze(s); assert.deepEqual(u(s,'press','A').held,['A']); assert.deepEqual(init(),s);});
