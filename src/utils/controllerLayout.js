function boundedNumber(value, fallback, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function getControlOpacity(button) {
  return boundedNumber(button.opacity, 1, 0.1, 1);
}

function getStickScale(button) {
  return boundedNumber(button.scale, 1, 0.5, 1.8);
}

function getStickRadius(button) {
  return 50 * getStickScale(button);
}

function getEffectiveOpacity(button, globalOpacity = 0.6) {
  return getControlOpacity(button) *
    boundedNumber(globalOpacity, 0.6, 0, 1);
}

module.exports = {
  getControlOpacity,
  getStickScale,
  getStickRadius,
  getEffectiveOpacity,
};
