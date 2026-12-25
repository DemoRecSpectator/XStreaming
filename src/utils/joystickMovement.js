const bounded = (value, fallback, min, max) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
const getSensitivity = (control = {}) => bounded(control.sensitivity, 1, 0.25, 2);
const getDeadzone = (control = {}) => bounded(control.deadzone, 0, 0, 0.3);
function radialMovement(dx, dy, radius, tuning = {}) {
  if (![dx, dy, radius].every(Number.isFinite) || radius <= 0) return {x: 0, y: 0, force: 0};
  const length = Math.hypot(dx, dy);
  if (!length || !Number.isFinite(length)) return {x: 0, y: 0, force: 0};
  const deadzone = getDeadzone(tuning);
  const raw = Math.min(1, length / radius);
  const adjusted = Math.max(0, (raw - deadzone) / (1 - deadzone));
  // Power curve preserves full travel even at low sensitivity.
  const force = Math.pow(adjusted, 1 / getSensitivity(tuning));
  return {x: dx / length * force, y: dy / length * force, force};
}
module.exports = {radialMovement, getSensitivity, getDeadzone};
