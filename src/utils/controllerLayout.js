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

function getControlSize(button) {
  if (button.name === 'LeftStick' || button.name === 'RightStick') {
    const size = getStickRadius(button) * 2;
    return {width: size, height: size};
  }

  const scale = boundedNumber(button.scale, 1, 1, 4);
  const base = button.name === 'Dpad' ? 100 : 40;

  return {
    width: base * scale,
    height: base * scale,
  };
}

function constrainControl(button, bounds, snap = false) {
  const size = getControlSize(button);
  const maxX = Math.max(0, bounds.width - size.width);
  const maxY = Math.max(0, bounds.height - size.height);

  const position = (value, max) => {
    const safe = Number.isFinite(value) ? value : 0;
    const rounded = snap
      ? Math.round(safe / 10) * 10
      : Math.round(safe);
    return Math.min(max, Math.max(0, rounded));
  };

  return {
    ...button,
    x: position(button.x, maxX),
    y: position(button.y, maxY),
  };
}

module.exports = {
  getControlSize,
  constrainControl,
  getControlOpacity,
  getStickScale,
  getStickRadius,
  getEffectiveOpacity,
};
