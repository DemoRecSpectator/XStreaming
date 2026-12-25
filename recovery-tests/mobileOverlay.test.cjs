const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {formatMobileNetwork} =
  require('../src/utils/mobileOverlay');

const good = {
  rttMs:42,
  jitterMs:8,
  lossPct:0,
  videoMbps:4.12,
  mediaBytes:125e6
};

test('good network displays measurements',()=>{
  const lines = formatMobileNetwork(good);

  assert.match(lines[0],/Good.*42ms.*8ms.*0.0%/);
  assert.match(lines[1],/4.12 Mbps.*125.0 MB/);
});

test('variable and poor network thresholds',()=>{
  for(const patch of [
    {rttMs:80},{jitterMs:20},{lossPct:1}
  ]) {
    assert.match(
      formatMobileNetwork({...good,...patch})[0],
      /Variable/
    );
  }

  for(const patch of [
    {rttMs:150},{jitterMs:40},{lossPct:5}
  ]) {
    assert.match(
      formatMobileNetwork({...good,...patch})[0],
      /Poor/
    );
  }
});

test('unknown measurements are not reported as healthy',()=>{
  assert.match(
    formatMobileNetwork({rttMs:null})[0],
    /Measuring.*--/
  );

  assert.match(
    formatMobileNetwork({rttMs:null,lossPct:5})[0],
    /Poor/
  );

  assert.deepEqual(formatMobileNetwork(null),[]);
});

test('data units and zero values display correctly',()=>{
  assert.match(
    formatMobileNetwork({...good,mediaBytes:1.23e9})[1],
    /1.23 GB/
  );

  assert.match(
    formatMobileNetwork({
      ...good,videoMbps:0,mediaBytes:0
    })[1],
    /0.00 Mbps.*0.0 MB/
  );
});

for(const name of [
  'index-BYf5eIF2.js',
  'index-legacy-pVIc8gtX.js'
]){
  test(name+' Web and native summaries agree',()=>{
    const file=path.join(
      __dirname,
      '../ios/XStreaming/Resources/stream/assets',
      name
    );

    const s=fs.readFileSync(file,'utf8');

    const start=s.indexOf(
      'function formatMobileNetwork(mobile)'
    );

    const end=s.indexOf('function Home(){',start);

    assert.ok(start>=0&&end>start);

    const format=new Function(
      s.slice(start,end)+'return formatMobileNetwork;'
    )();

    for(const sample of [
      good,null,{},
      {...good,lossPct:10,mediaBytes:2e9}
    ]) {
      assert.deepEqual(
        format(sample),
        formatMobileNetwork(sample)
      );
    }

    assert.equal(
      (s.match(/\.\.\.formatMobileNetwork\([ah]\.mobile\)/g)||[]).length,
      2
    );
  });
}
