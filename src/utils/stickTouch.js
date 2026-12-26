function getTouchPoints(event = {}) {
  const points = Array.isArray(event.changedTouches)
    ? event.changedTouches : [event];

  return points.filter(t => t &&
    Number.isFinite(t.identifier) &&
    (event.target == null ||
      t.target == null ||
      t.target === event.target));
}

function createStickTouch({onStart, onMove, onStop}) {
  let owner = null;

  const valid = t =>
    Number.isFinite(t.pageX) &&
    Number.isFinite(t.pageY);

  function start(points) {
    if (owner !== null) return;

    const touch = points.find(valid);
    if (!touch) return;

    owner = {
      id: touch.identifier,
      x: touch.pageX,
      y: touch.pageY,
    };

    onStart();
  }

  function move(points) {
    if (!owner) return;

    const touch = points.find(t =>
      t.identifier === owner.id && valid(t));

    if (touch) {
      onMove(
        touch.pageX - owner.x,
        touch.pageY - owner.y,
      );
    }
  }

  function cancel(render = true) {
    if (!owner) return;

    owner = null;
    onStop(render);
  }

  function end(points) {
    if (owner && points.some(t =>
      t.identifier === owner.id)) {
      cancel();
    }
  }

  return {start, move, end, cancel};
}

module.exports = {getTouchPoints, createStickTouch};
