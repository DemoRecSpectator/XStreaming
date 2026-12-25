const test = require('node:test');
const assert = require('node:assert/strict');

const {
  mobileProfileOptions,
  getMobileProfile,
  applyMobileProfile
} = require('../src/utils/mobileProfiles');

const original = Object.freeze({
  resolution: 1081,
  xcloud_bitrate_mode: 'custom',
  xcloud_bitrate: 17,
  audio_bitrate: 2,
  codec: '',
  gamepad_kernal: 'Native',
  custom_virtual_gamepad: 'mine',
  xhome_bitrate: 20,
});

for (const [id, resolution, bitrate] of [
  ['weak',720,2],
  ['saver',720,3],
  ['balanced',720,5],
  ['strong',1080,8]
]) {
  test(id+' profile applies only cloud quality fields',()=>{
    const result = applyMobileProfile(original,id);

    assert.deepEqual(result,{
      ...original,
      resolution,
      xcloud_bitrate_mode:'custom',
      xcloud_bitrate:bitrate
    });

    assert.equal(getMobileProfile(result),id);
    assert.equal(original.xcloud_bitrate,17);
  });
}

test('automatic mode preserves previous manual bitrate',()=>{
  const result = applyMobileProfile(original,'auto');

  assert.deepEqual(result,{
    ...original,
    resolution:720,
    xcloud_bitrate_mode:'auto'
  });

  assert.equal(getMobileProfile(result),'auto');
});

test('manual does not change saved settings',()=>{
  assert.deepEqual(
    applyMobileProfile(original,'manual'),
    original
  );
  assert.equal(getMobileProfile(original),'manual');
});

test('manual edits update displayed profile',()=>{
  const settings = applyMobileProfile(original,'balanced');

  assert.equal(getMobileProfile({
    ...settings,xcloud_bitrate:6
  }),'manual');

  assert.equal(getMobileProfile({
    ...settings,xcloud_bitrate:'5'
  }),'balanced');
});

test('unknown profiles are safely rejected',()=>{
  for (const id of ['unknown','__proto__','constructor']) {
    assert.throws(
      ()=>applyMobileProfile(original,id),
      /Unknown mobile profile/
    );
  }
});

test('all displayed options round trip',()=>{
  for (const {value} of mobileProfileOptions) {
    assert.equal(
      getMobileProfile(applyMobileProfile(original,value)),
      value
    );
  }
});
