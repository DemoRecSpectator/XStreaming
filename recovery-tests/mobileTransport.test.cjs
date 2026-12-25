const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

for(const name of [
  'index-BYf5eIF2.js',
  'index-legacy-pVIc8gtX.js'
]){
  const file=path.join(
    __dirname,'../ios/XStreaming/Resources/stream/assets',name
  );

  const source=fs.readFileSync(file,'utf8');
  const start=source.indexOf('watchMobileTransport(pc){');
  const end=source.indexOf('async createOffer(){',start);

  assert.ok(start>=0&&end>start);

  const create=new Function(
    'window',
    'return ({'+source.slice(start,end)+'}).watchMobileTransport'
  );

  function setup(){
    let listener,restarts=0,failures=0;
    const messages=[],events=[];

    const pc={
      connectionState:'new',
      addEventListener(_,fn){listener=fn;},
      restartIce(){restarts++;}
    };

    const player={
      _webrtcClient:pc,
      getEventBus:()=>({
        emit:(_,data)=>events.push(data.state)
      }),
      _connectFailHandler:()=>failures++
    };

    create({
      ReactNativeWebView:{
        postMessage:data=>messages.push(JSON.parse(data).message)
      }
    }).call(player,pc);

    return {
      pc,player,messages,events,
      restarts:()=>restarts,
      failures:()=>failures,
      change:state=>{
        pc.connectionState=state;
        listener();
      }
    };
  }

  test(name+' temporary drop reports recovery once',()=>{
    const s=setup();

    s.change('connected');
    s.change('disconnected');
    s.change('disconnected');
    s.change('connecting');
    s.change('connected');
    s.change('connected');

    assert.deepEqual(s.messages,['disconnected','recovered']);
    assert.deepEqual(s.events,['connected','connected']);
    assert.equal(s.restarts(),0);
    assert.equal(s.failures(),0);
  });

  test(name+' existing ICE fallback runs once per failure episode',()=>{
    const s=setup();

    s.change('connected');
    s.change('failed');
    s.change('connecting');
    s.change('failed');

    assert.equal(s.restarts(),1);
    assert.equal(s.failures(),1);

    s.change('connected');
    s.change('failed');

    assert.equal(s.restarts(),2);
    assert.equal(s.failures(),2);
  });

  test(name+' unavailable ICE restart does not crash',()=>{
    const s=setup();

    s.pc.restartIce=()=>{
      throw Error('unsupported');
    };

    assert.doesNotThrow(()=>s.change('failed'));
    assert.equal(s.failures(),1);
  });

  test(name+' closing and replaced peers are ignored',()=>{
    const s=setup();

    s.player._isResetting=true;
    s.change('failed');

    s.player._isResetting=false;
    s.player._webrtcClient={};
    s.change('connected');

    assert.deepEqual(s.messages,[]);
    assert.deepEqual(s.events,[]);
  });

  test(name+' repeated monitoring timers and stale warnings guarded',()=>{
    if(name.includes('legacy')){
      assert.ok(source.includes('if(S.current===e.state)return;'));
      assert.ok(source.includes('!C.current&&(C.current=setInterval'));
      assert.ok(source.includes('if(S.current==="closed"&&!w.current)'));
    }else{
      assert.ok(source.includes('if(jt.current===Rt.state)return;'));
      assert.ok(source.includes('!Lt.current&&(Lt.current=setInterval'));
      assert.ok(source.includes('if(jt.current==="closed"&&!gt.current)'));
    }
  });
}
