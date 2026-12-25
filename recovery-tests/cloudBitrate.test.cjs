const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(
  __dirname, '../ios/XStreaming/Resources/stream/assets'
);

for (const name of [
  'index-BYf5eIF2.js',
  'index-legacy-pVIc8gtX.js'
]) {
  const s = fs.readFileSync(path.join(dir,name),'utf8');
  const legacy = name.includes('legacy');

  const marker = legacy ?
    '("cloud"===a||"xcloud"===a)?' :
    '(At==="cloud"||At==="xcloud")?';

  const start = s.indexOf(marker);
  const end = s.indexOf(legacy ?
    ',"custom"===r.audio_bitrate_mode' :
    ',St.audio_bitrate_mode', start);

  assert.ok(start >= 0 && end > start);

  const select = new Function(
    ...(legacy ? ['a','r','x'] : ['At','St','xt']),
    s.slice(start,end)
  );

  function caps(type, settings) {
    const values = [];

    select(type, settings, {
      setVideoBitrate: v => values.push(v)
    });

    return values;
  }

  const custom = {
    xcloud_bitrate_mode:'custom',
    xcloud_bitrate:4,
    xhome_bitrate_mode:'custom',
    xhome_bitrate:20
  };

  test(name+' cloud route uses cloud limit',()=>{
    assert.deepEqual(caps('cloud',custom),[4]);
    assert.deepEqual(caps('xcloud',custom),[4]);
  });

  test(name+' cloud and home limits remain independent',()=>{
    assert.deepEqual(caps('home',custom),[20]);
    assert.deepEqual(caps('cloud',{
      ...custom,xcloud_bitrate_mode:'auto'
    }),[]);
  });

  const m = s.indexOf('_setBitrate(sdp, media, kbps){');
  const n = s.indexOf('setVideoFormat(',m);

  assert.ok(m >= 0 && n > m);

  const limit = new Function(
    'return ({'+s.slice(m,n)+'})._setBitrate'
  )();

  test(name+' bandwidth appears before media attributes',()=>{
    const input = 'v=0\r\nm=video 9 RTP/AVP 96\r\nc=IN IP4 0.0.0.0\r\na=mid:0\r\nm=audio 9 RTP/AVP 111\r\na=mid:1\r\n';

    assert.equal(
      limit(input,'video',4096),
      input.replace('a=mid:0','b=AS:4096\r\na=mid:0')
    );
  });

  test(name+' replaces existing bandwidth in final media',()=>{
    const input = 'm=audio 9 RTP/AVP 111\r\na=mid:0\r\nm=video 9 RTP/AVP 96\r\na=mid:1\r\nb=AS:20000\r\n';

    const result = limit(input,'video',3072);

    assert.equal(result,
      'm=audio 9 RTP/AVP 111\r\na=mid:0\r\nm=video 9 RTP/AVP 96\r\nb=AS:3072\r\na=mid:1\r\n'
    );

    assert.equal(limit(result,'video',3072),result);
  });

  test(name+' preserves unrelated bandwidth and auto mode',()=>{
    const input = 'm=video 9 RTP/AVP 96\nb=TIAS:5000000\na=mid:1\n';

    assert.equal(limit(input,'audio',128),input);
    assert.equal(limit(input,'video',0),input);

    assert.equal(
      limit(input,'video',3000),
      input.replace('a=mid:1','b=AS:3000\na=mid:1')
    );
  });
}
