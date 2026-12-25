function createGamepadBridge({now = Date.now, refreshMs = 100} = {}) {
  let previous, target, lastAt;

  function reset() {
    previous = undefined;
    target = undefined;
    lastAt = undefined;
  }

  function send(view, state) {
    if (!view) {
      reset();
      return false;
    }

    const time = now();

    if (view === target && previous && time >= lastAt &&
        time - lastAt < refreshMs) {
      const keys = Object.keys(state);

      if (keys.length === Object.keys(previous).length &&
          keys.every(key =>
            Object.prototype.hasOwnProperty.call(previous, key) &&
            Object.is(state[key], previous[key]))) {
        return false;
      }
    }

    view.postMessage(JSON.stringify({
      type: 'gamepad',
      value: state
    }));

    previous = {...state};
    target = view;
    lastAt = time;

    return true;
  }

  return {send, reset};
}

module.exports = {createGamepadBridge};
