const {
  normaliseMacro,
  LIMITS,
} = require('./macroEngine');

const {
  constrainControl,
} = require('./controllerLayout');

const defaultStep = () => ({
  inputs: [],
  holdMs: 100,
  delayMs: 100,
});

const colorOf = color =>
  typeof color === 'string' &&
  /^#[0-9a-fA-F]{6}$/.test(color)
    ? color
    : '#7C3AED';

function createMacroDraft(layout, bounds, template) {
  const names = new Set(layout.map(b => b.name));

  let i = 1;

  while (names.has('macro:' + i)) {
    i++;
  }

  const existing = normaliseMacro(template);

  return constrainControl({
    kind: 'macro',
    name: 'macro:' + i,

    label: existing
      ? existing.label.slice(0, 15) + ' copy'
      : 'Macro ' + i,

    steps: existing
      ? existing.steps
      : [defaultStep()],

    color: colorOf(template?.color),
    scale: existing ? template.scale : 1,
    opacity: existing ? template.opacity : 1,
    show: true,

    x: existing
      ? template.x + 20
      : bounds.width / 2 - 20,

    y: existing
      ? template.y + 20
      : bounds.height / 2 - 20,
  }, bounds);
}

function saveMacro(
  layout,
  draft,
  bounds,
  editingName = null,
) {
  const macro = normaliseMacro(draft);

  if (!macro) {
    throw Error('Check all steps, timing and the 30-second limit.');
  }

  const existing = layout.find(
    b => b.name === macro.name,
  );

  if (editingName !== null) {
    if (
      !existing ||
      existing.kind !== 'macro' ||
      editingName !== macro.name
    ) {
      throw Error('Macro no longer exists.');
    }
  } else if (existing) {
    throw Error('Macro identifier already exists.');
  }

  const next = constrainControl({
    ...(existing || draft),
    ...macro,
    color: colorOf(draft.color),
  }, bounds);

  return existing
    ? layout.map(b => b.name === macro.name ? next : b)
    : [...layout, next];
}

function deleteMacro(layout, name) {
  return layout.filter(b =>
    !(b.kind === 'macro' && b.name === name),
  );
}

function addMacroStep(steps) {
  return steps.length < LIMITS.maxSteps
    ? [...steps, defaultStep()]
    : steps;
}

function removeMacroStep(steps, index) {
  return (
    steps.length > 1 &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < steps.length
  )
    ? steps.filter((_, i) => i !== index)
    : steps;
}

function moveMacroStep(steps, index, direction) {
  const target = index + direction;

  if (
    !Number.isInteger(index) ||
    (direction !== -1 && direction !== 1) ||
    index < 0 ||
    index >= steps.length ||
    target < 0 ||
    target >= steps.length
  ) {
    return steps;
  }

  const next = [...steps];

  [next[index], next[target]] = [
    next[target],
    next[index],
  ];

  return next;
}

function updateMacroStep(steps, index, patch) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= steps.length
  ) {
    return steps;
  }

  return steps.map((step, i) =>
    i === index
      ? {
          ...step,
          ...patch,
          ...(Array.isArray(patch.inputs)
            ? {inputs: [...patch.inputs]}
            : {}),
        }
      : step,
  );
}

function macroDuration(steps) {
  let total = 0;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];

    if (
      !Number.isInteger(step.holdMs) ||
      step.holdMs < 0 ||
      !Number.isInteger(step.delayMs) ||
      step.delayMs < 0
    ) {
      return null;
    }

    total += step.holdMs +
      (i < steps.length - 1 ? step.delayMs : 0);
  }

  return total;
}

module.exports = {
  createMacroDraft,
  saveMacro,
  deleteMacro,
  addMacroStep,
  removeMacroStep,
  moveMacroStep,
  updateMacroStep,
  macroDuration,
};
