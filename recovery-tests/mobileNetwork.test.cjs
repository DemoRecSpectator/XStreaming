const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(
  __dirname, '../ios/XStreaming/Resources/stream/assets'
);

for(const name of [
  'index-BYf5eIF2.js',
  'index-legacy-pVIc8gtX.js'
]){
  const s=fs.readFileSync(path.join(dir,name),'utf8');
  const start=s.indexOf('getMobileNetworkState(report){');
  const end=s.indexOf('getStreamState(){',start);

  assert.ok(start>=0&&end>start);

  const collect=new Function(
    'return ({'+s.slice(start,end)+'}).getMobileNetworkState'
  )();

  const video=(
    timestamp,bytesReceived,
    packetsReceived=100,packetsLost=0
  )=>({
    id:'v',
    type:'inbound-rtp',
    kind:'video',
    timestamp,
    bytesReceived,
    packetsReceived,
    packetsLost,
    jitter:.012
  });

  test(name+' measures data consumption and bitrate',()=>{
    const p={};
    const a={
      id:'a',
      type:'inbound-rtp',
      kind:'audio',
      timestamp:1000,
      bytesReceived:1000
    };

    const first=collect.call(p,[video(1000,500000),a]);

    assert.equal(first.mediaBytes,501000);
    assert.equal(first.videoMbps,null);

    const second=collect.call(p,[
      video(2000,1000000),
      {...a,timestamp:2000,bytesReceived:2000}
    ]);

    assert.equal(second.mediaBytes,1002000);
    assert.equal(second.videoMbps,4);
  });

  test(name+' measures recent rather than lifetime packet loss',()=>{
    const p={};

    collect.call(p,[video(1000,1000,1000,100)]);

    const m=collect.call(p,[
      video(2000,2000,1090,110)
    ]);

    assert.equal(m.lossPct,10);
    assert.equal(m.jitterMs,12);
  });

  test(name+' duplicate reports do not double count',()=>{
    const p={};

    collect.call(p,[video(2000,2000)]);

    assert.equal(
      collect.call(p,[video(2000,2000)]).mediaBytes,
      2000
    );

    assert.equal(
      collect.call(p,[video(1000,1000)]).mediaBytes,
      2000
    );
  });

  test(name+' counter resets preserve accumulated data',()=>{
    const p={};

    collect.call(p,[video(1000,1000)]);

    assert.equal(
      collect.call(p,[video(2000,100)]).mediaBytes,
      1100
    );

    assert.equal(
      collect.call(p,[{...video(3000,200),id:'v2'}]).mediaBytes,
      1300
    );
  });

  test(name+' selects active network connection RTT',()=>{
    const m=collect.call({},[
      {
        type:'transport',
        selectedCandidatePairId:'active'
      },
      {
        id:'old',
        type:'candidate-pair',
        state:'succeeded',
        currentRoundTripTime:.7
      },
      {
        id:'active',
        type:'candidate-pair',
        state:'succeeded',
        currentRoundTripTime:.04
      }
    ]);

    assert.equal(m.rttMs,40);
  });

  test(name+' missing measurements remain unknown',()=>{
    const m=collect.call({},[]);

    assert.equal(m.rttMs,null);
    assert.equal(m.jitterMs,null);
    assert.equal(m.lossPct,null);
    assert.equal(m.videoMbps,null);
  });
}
