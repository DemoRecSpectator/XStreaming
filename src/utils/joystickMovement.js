function radialMovement(dx, dy, radius) {
  if (![dx, dy, radius].every(Number.isFinite) || radius <= 0) return {x: 0, y: 0, force: 0};
  const length = Math.hypot(dx, dy);
  if (!length || !Number.isFinite(length)) return {x: 0, y: 0, force: 0};
  const force = Math.min(1, length / radius);
  return {x: dx / length * force, y: dy / length * force, force};
}
module.exports = {radialMovement};
