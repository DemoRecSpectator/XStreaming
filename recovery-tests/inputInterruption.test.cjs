const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync(
  require.resolve('../src/pages/Stream.jsx'),'utf8'
).replace(/\r\n/g,'\n');

const match = source.match(
  /const inputAvailable = \(\) =>\s*([^;]+);/
);

assert.ok(match);

const available = new Function(
  'closingRef',
  'AppState',
  'macroNetworkAvailable',
  'macroTransportAvailable',
  'return ' + match[1]
);

function check({
  closing=false,
  active='active',
  network=true,
  transport=true,
}={}) {
  return available(
    {current:closing},
    {currentState:active},
    {current:network},
    {current:transport}
  );
}

test('normal connected input remains enabled',()=>{
  assert.equal(check(),true);
});

test('confirmed network or transport loss blocks input',()=>{
  assert.equal(check({network:false}),false);
  assert.equal(check({transport:false}),false);
});

test('background and closed sessions block input',()=>{
  assert.equal(check({active:'background'}),false);
  assert.equal(check({closing:true}),false);
});

test('input resumes after connectivity returns',()=>{
  assert.equal(check({network:false}),false);
  assert.equal(check({transport:false}),false);
  assert.equal(check(),true);
});

test('interruption clears input before sending neutral state',()=>{
  const marker='  const interruptInputs = () => {';
  const from=source.indexOf(marker);
  const end=source.indexOf('\n  };',from);
  assert.ok(from>=0 && end>from);

  const run=new Function(
    'clearInputs','gamepadBridge','postData2Webview','gpState',
    source.slice(from+marker.length,end)
  );

  const state={A:1,B:1,LeftThumbXAxis:1};
  const calls=[];

  run(
    ()=>{
      for(const key of Object.keys(state)) state[key]=0;
      calls.push('clear');
    },
    {current:{reset:()=>calls.push('bridge-reset')}},
    (type,value)=>{
      assert.equal(type,'gamepad');
      assert.ok(Object.values(value).every(v=>v===0));
      calls.push('send');
    },
    state
  );

  assert.deepEqual(calls,['clear','bridge-reset','send']);
});

test('all input entry points and closure protection are wired',()=>{
  assert.equal(
    (source.match(/!inputAvailable\(\)/g)||[]).length,5
  );

  assert.match(
    source,
    /if \(type === 'streamingClosed'\)[\s\S]*?closingRef\.current = true;[\s\S]*?interruptInputs\(\);/
  );

  assert.match(
    source,
    /if \(!macroNetworkAvailable\.current\)\s*\{\s*interruptInputs\(\);/
  );

  assert.match(
    source,
    /macroTransportAvailable\.current = false;\s*interruptInputs\(\);/
  );
});
