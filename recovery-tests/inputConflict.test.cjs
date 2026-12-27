const test = require('node:test');
const assert = require('node:assert/strict');
const {createInputManager} = require('../src/utils/inputManager');
const {createComboEngine} = require('../src/utils/comboButtons');
const {createMacroEngine} = require('../src/utils/macroEngine');
const {createButtonPulse} = require('../src/utils/buttonPulse');
const {createGamepadBridge} = require('../src/utils/gamepadBridge');

const combo = {
  kind:'combo', name:'combo:1', inputs:['A','B'],
};

const macro = {
  kind:'macro', name:'macro:1',
  steps:[
    {inputs:['A','X'],holdMs:100,delayMs:50},
    {inputs:['Y'],holdMs:100,delayMs:50},
  ],
};

function fixture() {
  let time=0, id=0;
  const timers = new Map();

  const clock = {
    setTimeout(fn,delay) {
      timers.set(++id,{fn,at:time+delay});
      return id;
    },
    clearTimeout(key) {
      timers.delete(key);
    },
  };

  function advance(ms) {
    const end=time+ms;
    while(true) {
      const next=[...timers]
        .filter(([,t])=>t.at<=end)
        .sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next) break;
      timers.delete(next[0]);
      time=next[1].at;
      next[1].fn();
    }
    time=end;
  }

  const manager=createInputManager();
  const pulse=createButtonPulse({
    clock,now:()=>time,
    write:(name,value)=>
      manager.setButtons('touch:'+name,{[name]:value}),
  });

  const combos=createComboEngine({manager,clock,now:()=>time});
  const macros=createMacroEngine({manager,clock});
  const bridge=createGamepadBridge({now:()=>time});
  const packets=[];
  const view={
    postMessage:data=>packets.push(JSON.parse(data).value),
  };

  const send=()=>bridge.send(view,manager.state);

  const reset=()=>{
    pulse.reset();
    macros.reset();
    combos.reset();
    manager.reset();
    bridge.reset();
    send();
  };

  return {
    manager,pulse,combos,macros,timers,
    advance,packets,send,reset,
  };
}

test('four independent sources can hold A simultaneously',()=>{
  const f=fixture(),s=f.manager.state;
  f.pulse.press('A');
  f.manager.setPhysical({A:1});
  f.combos.press(combo);
  f.macros.start(macro);

  f.pulse.release('A');
  f.advance(50);
  f.manager.setPhysical({});
  f.combos.release(combo.name);

  assert.equal(s.A,1);
  assert.equal(s.B,0);
  assert.equal(s.X,1);

  f.advance(50);
  assert.equal(s.A,0);
  assert.equal(s.X,0);
});

test('macro cancellation preserves manually held trigger',()=>{
  const f=fixture();

  f.pulse.press('RightTrigger');
  f.macros.start({
    ...macro,
    steps:[
      {inputs:['RightTrigger','A'],holdMs:100,delayMs:50},
    ],
  });

  f.macros.cancel(macro.name);

  assert.equal(f.manager.state.RightTrigger,1);
  assert.equal(f.manager.state.A,0);
});

test('both sticks and independent button sources reach bridge',()=>{
  const f=fixture();

  f.pulse.press('RightTrigger');
  f.combos.press(combo);
  f.macros.start(macro);
  f.manager.setPhysical({RightShoulder:1});
  f.manager.setStick('stick:left','left',0.5,-1);
  f.manager.setStick('stick:right','right',-0.5,1);
  f.send();

  const p=f.packets[0];

  assert.deepEqual([
    p.A,p.B,p.X,p.RightTrigger,p.RightShoulder,
    p.LeftThumbYAxis,p.RightThumbYAxis,
  ],[1,1,1,1,1,-1,1]);
});

test('full reset cancels timers and sends neutral packet',()=>{
  const f=fixture();

  f.pulse.press('A');
  f.pulse.release('A');
  f.combos.press(combo);
  f.combos.release(combo.name);
  f.macros.start(macro);
  f.manager.setPhysical({B:1});
  f.manager.setStick('stick:left','left',1,1);
  f.send();

  f.reset();
  assert.equal(f.timers.size,0);

  f.advance(1000);

  assert.ok(Object.values(f.manager.state).every(v=>v===0));
  assert.ok(Object.values(f.packets.at(-1)).every(v=>v===0));
});

test('reset during macro gap prevents next step',()=>{
  const f=fixture();
  f.macros.start(macro);
  f.advance(100);
  f.reset();
  f.advance(1000);

  assert.equal(f.manager.state.Y,0);
  assert.equal(f.macros.isRunning(macro.name),false);
});

test('stale timer cannot release newly pressed input',()=>{
  const f=fixture();

  f.pulse.press('A');
  f.pulse.release('A');
  const stale=[...f.timers.values()][0].fn;

  f.reset();
  f.pulse.press('A');
  stale();

  assert.equal(f.manager.state.A,1);
});
