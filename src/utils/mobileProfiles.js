const profiles = Object.freeze({
  weak: Object.freeze({
    resolution: 720,
    xcloud_bitrate_mode: 'custom',
    xcloud_bitrate: 2
  }),
  saver: Object.freeze({
    resolution: 720,
    xcloud_bitrate_mode: 'custom',
    xcloud_bitrate: 3
  }),
  balanced: Object.freeze({
    resolution: 720,
    xcloud_bitrate_mode: 'custom',
    xcloud_bitrate: 5
  }),
  strong: Object.freeze({
    resolution: 1080,
    xcloud_bitrate_mode: 'custom',
    xcloud_bitrate: 8
  }),
  auto: Object.freeze({
    resolution: 720,
    xcloud_bitrate_mode: 'auto'
  }),
});

const mobileProfileOptions = [
  {value: 'manual', text: 'Keep current settings'},
  {value: 'weak', text: 'Weak signal - 720p / 2 Mbps'},
  {value: 'saver', text: 'Data saver - 720p / 3 Mbps'},
  {value: 'balanced', text: 'Mobile balanced - 720p / 5 Mbps'},
  {value: 'strong', text: 'Strong 5G - 1080p / 8 Mbps'},
  {value: 'auto', text: 'Automatic - 720p / negotiated bitrate'},
];

function getMobileProfile(settings) {
  for (const [id, profile] of Object.entries(profiles)) {
    if (Number(settings.resolution) !== profile.resolution ||
        settings.xcloud_bitrate_mode !== profile.xcloud_bitrate_mode) {
      continue;
    }

    if (profile.xcloud_bitrate_mode === 'auto' ||
        Number(settings.xcloud_bitrate) === profile.xcloud_bitrate) {
      return id;
    }
  }

  return 'manual';
}

function applyMobileProfile(settings, id) {
  if (id === 'manual') return {...settings};

  if (!Object.prototype.hasOwnProperty.call(profiles, id)) {
    throw new Error('Unknown mobile profile');
  }

  return {...settings, ...profiles[id]};
}

module.exports = {
  mobileProfileOptions,
  getMobileProfile,
  applyMobileProfile
};
