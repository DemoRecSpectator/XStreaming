function getTouchIds(event = {}) {
  const touches = Array.isArray(event.changedTouches)
    ? event.changedTouches : [event];

  return touches.filter(t => t && (
    event.target == null ||
    t.target == null ||
    t.target === event.target
  )).map(t => t.identifier).filter(Number.isFinite);
}

function createTouchHold(onPress, onRelease) {
  const held = new Set();

  function start(ids) {
    const wasHeld = held.size > 0;

    for (const id of ids) held.add(id);

    if (!wasHeld && held.size) onPress();
  }

  function end(ids) {
    const wasHeld = held.size > 0;

    for (const id of ids) held.delete(id);

    if (wasHeld && !held.size) onRelease();
  }

  function cancel() {
    if (!held.size) return;

    held.clear();
    onRelease();
  }

  return {start, end, cancel};
}

module.exports = {getTouchIds, createTouchHold};
