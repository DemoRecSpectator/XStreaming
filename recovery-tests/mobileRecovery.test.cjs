const test=require('node:test');
const assert=require('node:assert/strict');

const {
  createBackgroundRecovery,
  resumeScript
}=require('../src/utils/backgroundRecovery');

function setup(send,initial='active'){
  let now=0,notify,removed=false,calls=0;
  const scripts=[];

  const r=createBackgroundRecovery({
    appState:{
      currentState:initial,
      addEventListener(){return {remove(){}}}
    },
    send:()=>{
      calls++;
      return send(calls);
    },
    inject:s=>scripts.push(s),
    neutral(){},
    report(){},
    subscribeNetwork:fn=>{
      notify=fn;
      return ()=>{removed=true;};
    },
    clock:{
      setInterval(){return 1;},
      clearInterval(){},
      setTimeout(){return 1;},
      clearTimeout(){}
    },
    now:()=>now
  });

  return {
    r,scripts,
    at:t=>{now=t;},
    network:v=>notify({isConnected:v}),
    calls:()=>calls,
    removed:()=>removed
  };
}

const settle=async()=>{
  await Promise.resolve();
  await Promise.resolve();
};

test('failed requests back off 5, 10, 20 then 30 seconds',async()=>{
  const s=setup(async()=>{
    throw Error('offline');
  });

  await settle();

  for(const [before,due] of [
    [4999,5000],
    [14999,15000],
    [34999,35000],
    [64999,65000]
  ]){
    s.at(before);
    assert.equal(await s.r.tick(),false);

    const calls=s.calls();
    s.at(due);

    await s.r.tick();
    assert.equal(s.calls(),calls+1);
  }

  s.r.stop();
});

test('successful retry restores normal interval',async()=>{
  const s=setup(async n=>{
    if(n===1)throw Error('offline');
  });

  await settle();

  s.at(5000);
  assert.equal(await s.r.tick(),true);

  s.at(34999);
  assert.equal(await s.r.tick(),false);

  s.at(35000);
  assert.equal(await s.r.tick(),true);

  s.r.stop();
});

test('offline suppresses retries and restoration triggers one retry',async()=>{
  const s=setup(async()=>{});
  await settle();

  s.network(false);
  s.at(60000);

  assert.equal(await s.r.tick(true),false);

  s.network(null);
  assert.equal(s.calls(),1);

  s.network(true);
  s.network(true);
  await settle();

  assert.equal(s.calls(),2);
  assert.equal(
    s.scripts.filter(x=>x===resumeScript).length,1
  );

  s.r.stop();
});

test('pending requests cannot overlap after reconnection',async()=>{
  let finish;

  const s=setup(n=>n===1?
    new Promise(resolve=>{finish=resolve;}):
    Promise.resolve()
  );

  s.network(false);
  s.network(true);
  s.network(true);

  assert.equal(s.calls(),1);

  finish();
  await settle();

  assert.equal(s.calls(),2);
  s.r.stop();
});

test('background connectivity return does not restart media',async()=>{
  const s=setup(async()=>{},'background');
  await settle();

  s.network(false);
  s.network(true);
  await settle();

  assert.equal(s.calls(),2);
  assert.equal(s.scripts.includes(resumeScript),false);

  s.r.stop();
});

test('stop removes network listener and pending retry',async()=>{
  let finish;

  const s=setup(()=>new Promise(resolve=>{
    finish=resolve;
  }));

  s.network(false);
  s.network(true);
  s.r.stop();

  finish();
  await settle();

  s.network(false);
  s.network(true);

  assert.equal(s.removed(),true);
  assert.equal(s.calls(),1);
});
