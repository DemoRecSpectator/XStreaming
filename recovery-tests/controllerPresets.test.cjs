const test=require('node:test');
const assert=require('node:assert/strict');
const {presets,makePreset}=require('../src/utils/controllerPresets');
const {getControlSize}=require('../src/utils/controllerLayout');
const bounds={width:844,height:390};
for(const p of presets) test(p.id+' retains 16 unique controls within bounds',()=>{
 const a=makePreset(p.id,bounds); assert.equal(a.length,16); assert.equal(new Set(a.map(b=>b.name)).size,16);
 for(const b of a){const s=getControlSize(b); assert.ok(b.x>=0&&b.y>=0&&b.x+s.width<=bounds.width&&b.y+s.height<=bounds.height);}
});
test('minimal hides but retains controls',()=>assert.ok(makePreset('minimal',bounds).some(b=>!b.show)));
test('fresh independent layouts',()=>{const a=makePreset('classic',bounds); a[0].x=-1; assert.notEqual(makePreset('classic',bounds)[0].x,-1);});
test('invalid preset rejected',()=>assert.throws(()=>makePreset('bad',bounds)));
test('invalid canvas rejected',()=>assert.throws(()=>makePreset('classic',{width:0,height:390})));
test('shooter enlarges right stick',()=>assert.ok(makePreset('shooter',bounds).find(b=>b.name==='RightStick').scale>1));
