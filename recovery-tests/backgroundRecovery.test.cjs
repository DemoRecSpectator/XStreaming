const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {createBackgroundRecovery,resumeScript,cancelScript}=require('../src/utils/backgroundRecovery');

function harness(){
  let now=0, sends=0, neutral=0, listener, stopped=false, callbacks=[], scripts=[];
  const appState={currentState:'active',addEventListener(_,fn){listener=fn;return {remove(){stopped=true;}};}};
  const clock={setInterval(fn){return fn;},clearInterval(){},setTimeout(fn){callbacks.push(fn);return fn;},clearTimeout(fn){callbacks=callbacks.filter(x=>x!==fn);}};
  const r=createBackgroundRecovery({appState,send:async()=>{sends++;},inject:s=>scripts.push(s),neutral:()=>neutral++,report:()=>{},clock,now:()=>now});
  return {r,scripts,change(next){appState.currentState=next;listener(next);},advance(ms){now+=ms;},flush(){callbacks.splice(0).forEach(fn=>fn());},sends:()=>sends,neutral:()=>neutral,stopped:()=>stopped};
}

test('deduplicates keepalive and sends after interval',async()=>{
  const x=harness();await Promise.resolve();assert.equal(x.sends(),1);assert.equal(await x.r.tick(),false);x.advance(30000);assert.equal(await x.r.tick(),true);assert.equal(x.sends(),2);x.r.stop();
});

test('foreground recovers, switching away cancels retry',async()=>{
  const x=harness();await Promise.resolve();x.change('inactive');x.change('background');await Promise.resolve();x.change('active');
  assert.equal(x.neutral(),2);assert.ok(x.scripts.includes(resumeScript));x.change('background');const n=x.scripts.length;x.flush();assert.equal(x.scripts.length,n);x.r.stop();
});

test('stop cancels lifecycle and future keepalive',async()=>{
  const x=harness();await Promise.resolve();x.change('background');x.change('active');x.r.stop();const n=x.scripts.length;x.flush();x.change('background');assert.equal(x.scripts.length,n);assert.equal(await x.r.tick(true),false);assert.ok(x.stopped());
});

function video(){
  let plays=0, callbacks=[];
  const stream={getVideoTracks:()=>[{readyState:'live',muted:false}]};
  const media={tagName:'VIDEO',srcObject:stream,paused:false,currentTime:1,play(){plays++;return Promise.resolve();}};
  const document={hidden:false,querySelectorAll:()=>[media]};
  const context={document,setTimeout:fn=>callbacks.push(fn)};
  vm.runInNewContext(resumeScript,context);
  return {media,stream,context,check:()=>callbacks.shift()(),plays:()=>plays};
}

test('frozen video rebinds same stream',()=>{const x=video();x.check();assert.equal(x.plays(),1);assert.equal(x.media.srcObject,x.stream);});
test('healthy playback untouched',()=>{const x=video();x.media.currentTime++;x.check();assert.equal(x.plays(),0);});
test('stale foreground recovery cancelled',()=>{const x=video();vm.runInNewContext(cancelScript,x.context);x.check();assert.equal(x.plays(),0);});
test('muted remote track not rebound',()=>{const x=video();x.stream.getVideoTracks=()=>[{readyState:'live',muted:true}];x.check();assert.equal(x.plays(),0);});

test('pending request cannot overlap; rejection permits retry',async()=>{
  let reject,calls=0;
  const r=createBackgroundRecovery({appState:{currentState:'active',addEventListener(){return {remove(){}};}},send:()=>{calls++;return new Promise((_,fail)=>{reject=fail;});},inject:()=>{},neutral:()=>{},report:()=>{}});
  assert.equal(await r.tick(true),false);assert.equal(calls,1);reject(Error('offline'));await Promise.resolve();
  const second=r.tick(true);assert.equal(calls,2);reject(Error('offline'));assert.equal(await second,false);r.stop();
});

test('hidden document blocks delayed rebind',()=>{const x=video();x.context.document.hidden=true;x.check();assert.equal(x.plays(),0);});
