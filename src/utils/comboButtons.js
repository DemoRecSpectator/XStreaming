const {BUTTONS} = require('./inputManager');
const {createButtonPulse} = require('./buttonPulse');

const allowed = new Set(BUTTONS);

function normaliseCombo(control) {
  if (
    !control ||
    control.kind !== 'combo' ||
    typeof control.name !== 'string' ||
    !/^combo:[a-zA-Z0-9_-]{1,48}$/.test(control.name) ||
    !Array.isArray(control.inputs) ||
    control.inputs.some(name => !allowed.has(name))
  ) {
    return null;
  }

  const inputs = [...new Set(control.inputs)];

  if (inputs.length < 2 || inputs.length > BUTTONS.length) {
    return null;
  }

  const label = typeof control.label === 'string'
    ? control.label.trim().slice(0, 20)
    : '';

  return {
    kind: 'combo',
    name: control.name,
    inputs,
    label: label || 'Combo',
  };
}

function createComboEngine({
  manager,
  clock = global,
  now = Date.now,
  minHoldMs = 50,
}) {
  const active = new Map();

  const pulse = createButtonPulse({
    clock,
    now,
    minHoldMs,

    write(name, value) {
      if (value) {
        const group = active.get(name);

        if (group) {
          manager.setButtons(name, group);
        }
      } else {
        manager.releaseOwner(name);
        active.delete(name);
      }
    },
  });

  function press(control) {
    const combo = normaliseCombo(control);

    if (!combo) return false;

    if (!active.has(combo.name)) {
      const group = {};

      for (const name of combo.inputs) {
        group[name] = 1;
      }

      active.set(combo.name, group);
    }

    pulse.press(combo.name);

    return true;
  }

  function release(name) {
    pulse.release(name);
  }

  function reset() {
    pulse.reset();
    active.clear();
  }

  return {press, release, reset};
}

module.exports = {
  normaliseCombo,
  createComboEngine,
};
