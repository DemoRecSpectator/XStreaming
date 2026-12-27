const {BUTTONS} = require('./inputManager');

const allowed = new Set(BUTTONS);

const LIMITS = Object.freeze({
  maxSteps: 20,
  minHoldMs: 50,
  maxHoldMs: 5000,
  minDelayMs: 50,
  maxDelayMs: 5000,
  maxDurationMs: 30000,
  maxConcurrent: 4,
});

function normaliseMacro(control) {
  if (
    !control ||
    control.kind !== 'macro' ||
    typeof control.name !== 'string' ||
    !/^macro:[a-zA-Z0-9_-]{1,48}$/.test(control.name) ||
    !Array.isArray(control.steps) ||
    !control.steps.length ||
    control.steps.length > LIMITS.maxSteps
  ) {
    return null;
  }

  const steps = [];
  let duration = 0;

  for (let i = 0; i < control.steps.length; i++) {
    const step = control.steps[i];

    if (
      !step ||
      !Array.isArray(step.inputs) ||
      !step.inputs.length ||
      step.inputs.some(name => !allowed.has(name))
    ) {
      return null;
    }

    const {holdMs, delayMs} = step;

    if (
      !Number.isInteger(holdMs) ||
      holdMs < LIMITS.minHoldMs ||
      holdMs > LIMITS.maxHoldMs ||
      !Number.isInteger(delayMs) ||
      delayMs < LIMITS.minDelayMs ||
      delayMs > LIMITS.maxDelayMs
    ) {
      return null;
    }

    const inputs = [...new Set(step.inputs)];

    duration += holdMs +
      (i < control.steps.length - 1 ? delayMs : 0);

    steps.push({
      inputs,
      holdMs,
      delayMs,
    });
  }

  if (duration > LIMITS.maxDurationMs) return null;

  const label = typeof control.label === 'string'
    ? control.label.trim().slice(0, 20)
    : '';

  return {
    kind: 'macro',
    name: control.name,
    label: label || 'Macro',
    steps,
  };
}

function createMacroEngine({
  manager,
  clock = global,
  onChange = () => {},
}) {
  const running = new Map();
  const notify = () => onChange([...running.keys()]);

  function cancel(name, report = true) {
    const run = running.get(name);

    if (!run) return false;

    running.delete(name);

    if (run.timer !== undefined) {
      clock.clearTimeout(run.timer);
    }

    manager.releaseOwner(name);

    if (report) notify();

    return true;
  }

  function schedule(run, ms, action) {
    run.timer = clock.setTimeout(() => {
      if (running.get(run.macro.name) !== run) {
        return;
      }

      run.timer = undefined;
      action();
    }, ms);
  }

  function step(run, index) {
    if (running.get(run.macro.name) !== run) return;

    const current = run.macro.steps[index];
    const values = {};

    for (const name of current.inputs) {
      values[name] = 1;
    }

    manager.setButtons(run.macro.name, values);

    schedule(run, current.holdMs, () => {
      manager.releaseOwner(run.macro.name);

      if (index + 1 === run.macro.steps.length) {
        cancel(run.macro.name);
        return;
      }

      schedule(
        run,
        current.delayMs,
        () => step(run, index + 1),
      );
    });
  }

  function start(control) {
    const macro = normaliseMacro(control);

    if (
      !macro ||
      running.has(macro.name) ||
      running.size >= LIMITS.maxConcurrent
    ) {
      return false;
    }

    const run = {
      macro,
      timer: undefined,
    };

    running.set(macro.name, run);
    step(run, 0);
    notify();

    return true;
  }

  function trigger(control) {
    const macro = normaliseMacro(control);

    if (!macro) return false;

    return running.has(macro.name)
      ? cancel(macro.name)
      : start(macro);
  }

  function reset() {
    if (!running.size) return;

    for (const name of [...running.keys()]) {
      cancel(name, false);
    }

    notify();
  }

  function isRunning(name) {
    return running.has(name);
  }

  return {
    start,
    trigger,
    cancel,
    reset,
    isRunning,
  };
}

module.exports = {
  LIMITS,
  normaliseMacro,
  createMacroEngine,
};
