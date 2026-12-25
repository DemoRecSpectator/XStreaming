const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
const dir = 'ios/XStreaming/Resources/stream/assets/';
for (const name of ['index-BYf5eIF2.js','index-legacy-pVIc8gtX.js']) {
  const source = read(dir+name);
  const method = source.slice(source.indexOf('async createOffer(){'),source.indexOf('sdpNegotiationChat(){'));
  const offer = new Function('return ({'+method+'}).createOffer')();
  const raw = {type:'offer',sdp:'useinbandfec=1'};
  function player(overrides={}) {
    return {_webrtcClient:{createOffer:async()=>raw, setLocalDescription:async()=>{}, signalingState:'stable',...overrides},
      _config:{},getEventBus:()=>({emit(){}})};
  }
  test(name+' awaits local SDP',async()=>{
    let complete=false;
    const p=player({setLocalDescription:async()=>{await Promise.resolve(); complete=true;}});
    const result=await offer.call(p);assert.ok(complete);assert.match(result.sdp,/stereo/);
  });
  test(name+' rejects failed offer',async()=>{
    await assert.rejects(offer.call(player({createOffer:async()=>{throw Error('offer rejected')}})),/offer rejected/);
  });
  test(name+' falls back to raw SDP if modified SDP fails',async()=>{
    const seen=[]; const p=player({setLocalDescription:async s=>{seen.push(s.sdp);if(s.sdp!==raw.sdp)throw Error('invalid SDP')}});
    assert.deepEqual(await offer.call(p),raw);assert.equal(seen.length,2);
  });
  test(name+' handles unavailable optional codec API',async()=>{
    const p=player();p._codecPreference='video/H264';p._setCodec=()=>{throw Error('unavailable')};
    assert.deepEqual(await offer.call(p),raw);
  });
  test(name+' forwards offer errors to native UI',()=>assert.ok(source.includes('type:"connectionOfferError"')));
}
const source=read('src/xCloud/index.js');
const method=source.slice(source.indexOf('  async sendSDPOffer('),source.indexOf('  checkIceResponse()'));
const ctx=()=>({host:'https://example.invalid',type:'home',sessionId:'test',gsToken:'fake',isStoped:false});
function api(axios,clock=Date,delay=fn=>fn()){
  return new Function('axios','Date','setTimeout','return ({'+method+'}).sendSDPOffer')(axios,clock,delay);
}
test('SDP POST error propagates',async()=>await assert.rejects(api({post:async()=>{throw Error('post failed')}}).call(ctx(),{sdp:'offer'}),/post failed/));
test('SDP GET error propagates',async()=>await assert.rejects(api({post:async()=>{},get:async()=>{throw Error('get failed')}}).call(ctx(),{sdp:'offer'}),/get failed/));
test('SDP polls until response without overlapping',async()=>{
  let count=0; const result=await api({post:async()=>{},get:async()=>({data:++count===2?{exchangeResponse:'answer'}:{}})}).call(ctx(),{sdp:'offer'});
  assert.equal(count,2);assert.equal(result.exchangeResponse,'answer');
});
test('SDP cancellation rejects',async()=>{
  const c=ctx();await assert.rejects(api({post:async()=>{},get:async()=>{c.isStoped=true;return {data:{}}}}).call(c,{sdp:'offer'}),/cancelled/);
});
test('SDP polling times out',async()=>{
  let time=0; await assert.rejects(api({post:async()=>{},get:async()=>{time+=15000;return {data:{}}}},{now:()=>time}).call(ctx(),{sdp:'offer'}),/timed out/);
});
