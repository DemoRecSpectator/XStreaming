function createButtonPulse({
  write,
  now = Date.now,
  clock = global,
  minHoldMs = 50,
}) {
  const entries = new Map();

  function press(name) {
    const previous = entries.get(name);

    if (previous && previous.held) return;

    if (previous && previous.timer !== undefined) {
      clock.clearTimeout(previous.timer);
    }

    entries.set(name, {
      held: true,
      at: now(),
      timer: undefined,
    });

    write(name, 1);
  }

  function release(name) {
    const entry = entries.get(name);

    if (!entry || !entry.held) return;

    entry.held = false;

    function finish() {
      if (entries.get(name) !== entry || entry.held) {
        return;
      }

      entries.delete(name);
      write(name, 0);
    }

    const remaining = Math.max(
      0,
      minHoldMs - Math.max(0, now() - entry.at),
    );

    if (!remaining) {
      finish();
    } else {
      entry.timer = clock.setTimeout(finish, remaining);
    }
  }

  function reset() {
    for (const [name, entry] of entries) {
      entries.delete(name);

      if (entry.timer !== undefined) {
        clock.clearTimeout(entry.timer);
      }

      write(name, 0);
    }
  }

  return {press, release, reset};
}

module.exports = {createButtonPulse};
