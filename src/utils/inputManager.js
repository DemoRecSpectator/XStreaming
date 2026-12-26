const BUTTONS = Object.freeze([
  'A', 'B', 'X', 'Y',
  'LeftShoulder', 'RightShoulder',
  'LeftTrigger', 'RightTrigger',
  'View', 'Menu',
  'LeftThumb', 'RightThumb',
  'DPadUp', 'DPadDown', 'DPadLeft', 'DPadRight',
  'Nexus',
]);

const AXES = {
  left: ['LeftThumbXAxis', 'LeftThumbYAxis'],
  right: ['RightThumbXAxis', 'RightThumbYAxis'],
};

const bounded = (value, min, max) =>
  Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : 0;

const validOwner = owner =>
  typeof owner === 'string' && owner.length > 0;

function createInputManager(state = {}) {
  const buttons = new Map();

  const sticks = {
    left: new Map(),
    right: new Map(),
  };

  let physical = {};

  function syncButtons() {
    for (const name of BUTTONS) {
      let value = bounded(physical[name], 0, 1);

      for (const group of buttons.values()) {
        value = Math.max(value, group[name] || 0);
      }

      state[name] = value;
    }
  }

  function syncStick(side) {
    const [x, y] = AXES[side];

    let value = [
      bounded(physical[x], -1, 1),
      bounded(physical[y], -1, 1),
    ];

    for (const pair of sticks[side].values()) {
      value = pair;
    }

    state[x] = value[0];
    state[y] = value[1];
  }

  function setButtons(owner, values) {
    if (!validOwner(owner)) return;

    const group = Object.create(null);

    for (const name of BUTTONS) {
      const value = bounded(values?.[name], 0, 1);

      if (value) {
        group[name] = value;
      }
    }

    if (Object.keys(group).length) {
      buttons.set(owner, group);
    } else {
      buttons.delete(owner);
    }

    syncButtons();
  }

  function setStick(owner, side, x, y) {
    if (
      !validOwner(owner) ||
      !Object.prototype.hasOwnProperty.call(sticks, side)
    ) return;

    sticks[side].set(owner, [
      bounded(x, -1, 1),
      bounded(y, -1, 1),
    ]);

    syncStick(side);
  }

  function releaseStick(owner, side) {
    if (
      Object.prototype.hasOwnProperty.call(sticks, side) &&
      sticks[side].delete(owner)
    ) {
      syncStick(side);
    }
  }

  function releaseOwner(owner) {
    if (buttons.delete(owner)) {
      syncButtons();
    }

    releaseStick(owner, 'left');
    releaseStick(owner, 'right');
  }

  function setPhysical(values) {
    physical = {...values};

    syncButtons();
    syncStick('left');
    syncStick('right');
  }

  function clearVirtual() {
    buttons.clear();
    sticks.left.clear();
    sticks.right.clear();

    syncButtons();
    syncStick('left');
    syncStick('right');
  }

  function reset() {
    physical = {};
    clearVirtual();
  }

  reset();

  return {
    setButtons,
    setStick,
    releaseStick,
    releaseOwner,
    setPhysical,
    clearVirtual,
    reset,
    state,
  };
}

module.exports = {createInputManager, BUTTONS};
