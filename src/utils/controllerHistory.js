const LIMIT = 50;

function createHistory(buttons = []) {
  return {past: [], present: buttons, future: []};
}

function commitHistory(state, update) {
  const next = typeof update === 'function'
    ? update(state.present)
    : update;

  if (JSON.stringify(next) === JSON.stringify(state.present)) {
    return state;
  }

  return {
    past: [...state.past, state.present].slice(-LIMIT),
    present: next,
    future: [],
  };
}

function undoHistory(state) {
  if (!state.past.length) return state;

  return {
    past: state.past.slice(0, -1),
    present: state.past[state.past.length - 1],
    future: [state.present, ...state.future],
  };
}

function redoHistory(state) {
  if (!state.future.length) return state;

  return {
    past: [...state.past, state.present].slice(-LIMIT),
    present: state.future[0],
    future: state.future.slice(1),
  };
}

module.exports = {
  createHistory,
  commitHistory,
  undoHistory,
  redoHistory,
};
