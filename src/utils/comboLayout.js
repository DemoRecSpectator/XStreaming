const {normaliseCombo} = require('./comboButtons');
const {createMacroEngine} = require('./macroEngine');
const {constrainControl} = require('./controllerLayout');

const {
  BUTTONS,
  createInputManager,
} = require('./inputManager');

const COMBO_COLORS = Object.freeze([
  '#2563EB',
  '#DC2626',
  '#16A34A',
  '#7C3AED',
  '#EA580C',
  '#64748B',
]);

const cleanColor = color =>
  typeof color === 'string' &&
  /^#[0-9a-fA-F]{6}$/.test(color)
    ? color
    : COMBO_COLORS[0];

function createComboDraft(layout, bounds, template) {
  let index = 1;

  const names = new Set(layout.map(b => b.name));

  while (names.has('combo:' + index)) {
    index++;
  }

  const existing = normaliseCombo(template);

  const draft = {
    kind: 'combo',
    name: 'combo:' + index,
    label: existing
      ? existing.label.slice(0, 15) + ' copy'
      : 'Combo ' + index,

    inputs: existing ? [...existing.inputs] : [],
    color: cleanColor(template?.color),
    scale: existing ? template.scale : 1,
    opacity: existing ? template.opacity : 1,
    show: true,

    x: existing
      ? template.x + 20
      : bounds.width / 2 - 20,

    y: existing
      ? template.y + 20
      : bounds.height / 2 - 20,
  };

  return constrainControl(draft, bounds);
}

function saveCombo(
  layout,
  draft,
  bounds,
  editingName = null,
) {
  const combo = normaliseCombo(draft);

  if (!combo) {
    throw Error('Select at least two valid controller inputs.');
  }

  const existing = layout.find(
    b => b.name === combo.name,
  );

  if (editingName !== null) {
    if (
      !existing ||
      existing.kind !== 'combo' ||
      editingName !== combo.name
    ) {
      throw Error('Combination no longer exists.');
    }
  } else if (existing) {
    throw Error('Combination identifier already exists.');
  }

  const next = constrainControl({
    ...(existing || draft),
    ...combo,
    color: cleanColor(draft.color),
  }, bounds);

  return existing
    ? layout.map(b => b.name === combo.name ? next : b)
    : [...layout, next];
}

function deleteCombo(layout, name) {
  return layout.filter(b =>
    !(b.kind === 'combo' && b.name === name),
  );
}

function createPreviewOwnership({
  onMacroHeld = () => {},
  onMacroState = () => {},
  clock = global,
} = {}) {
  const manager = createInputManager();

  const held = () => BUTTONS.filter(
    name => manager.state[name] > 0,
  );

  const macros = createMacroEngine({
    clock,

    manager: {
      setButtons(owner, values) {
        manager.setButtons(owner, values);
        onMacroHeld(held());
      },

      releaseOwner(owner) {
        manager.releaseOwner(owner);
        onMacroHeld(held());
      },
    },

    onChange: onMacroState,
  });

  return {
    press(name) {
      manager.setButtons('touch:' + name, {
        [name]: 1,
      });

      return held();
    },

    release(name) {
      manager.releaseOwner('touch:' + name);
      return held();
    },

    pressCombo(control) {
      const combo = normaliseCombo(control);

      if (combo) {
        const values = {};

        for (const name of combo.inputs) {
          values[name] = 1;
        }

        manager.setButtons(combo.name, values);
      }

      return held();
    },

    releaseCombo(name) {
      if (
        typeof name === 'string' &&
        name.startsWith('combo:')
      ) {
        manager.releaseOwner(name);
      }

      return held();
    },

    triggerMacro(control) {
      return macros.trigger(control);
    },

    reset() {
      macros.reset();
      manager.reset();
      return held();
    },
  };
}

module.exports = {
  COMBO_COLORS,
  createComboDraft,
  saveCombo,
  deleteCombo,
  createPreviewOwnership,
};
