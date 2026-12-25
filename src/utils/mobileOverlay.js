function formatMobileNetwork(mobile) {
  if (!mobile) return [];

  const valid = n =>
    typeof n === 'number' && Number.isFinite(n) && n >= 0;

  const {
    rttMs, jitterMs, lossPct, videoMbps, mediaBytes
  } = mobile;

  const known = [rttMs, jitterMs, lossPct].every(valid);

  const poor = (valid(rttMs) && rttMs >= 150) ||
    (valid(jitterMs) && jitterMs >= 40) ||
    (valid(lossPct) && lossPct >= 5);

  const variable = (valid(rttMs) && rttMs >= 80) ||
    (valid(jitterMs) && jitterMs >= 20) ||
    (valid(lossPct) && lossPct >= 1);

  const status = poor ? 'Poor' :
    variable ? 'Variable' :
    known ? 'Good' : 'Measuring';

  const fmt = (n, digits, unit) =>
    valid(n) ? n.toFixed(digits) + unit : '--';

  const data = !valid(mediaBytes) ? '--' :
    mediaBytes >= 1e9 ?
    (mediaBytes / 1e9).toFixed(2) + ' GB' :
    (mediaBytes / 1e6).toFixed(1) + ' MB';

  return [
    'Network: ' + status +
      ' | RTT ' + fmt(rttMs, 0, 'ms') +
      ' | Jitter ' + fmt(jitterMs, 0, 'ms') +
      ' | Loss ' + fmt(lossPct, 1, '%'),

    'Video ' + fmt(videoMbps, 2, ' Mbps') +
      ' | Media received ' + data
  ];
}
module.exports = {formatMobileNetwork};
