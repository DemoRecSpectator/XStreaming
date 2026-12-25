const createPreviewInput = () => ({held: [], left: {x: 0, y: 0}, right: {x: 0, y: 0}});
const axis = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
function updatePreviewInput(state, type, id, data) {
  if (type === 'press' && typeof id === 'string' && id) return state.held.includes(id) ? state : {...state, held: [...state.held, id]};
  if (type === 'release') return state.held.includes(id) ? {...state, held: state.held.filter(n => n !== id)} : state;
  if (type === 'stick' && (id === 'left' || id === 'right')) {
    const x = data?.type === 'stop' ? 0 : axis(data?.dist?.x);
    const y = data?.type === 'stop' ? 0 : axis(data?.dist?.y);
    return state[id].x === x && state[id].y === y ? state : {...state, [id]: {x,y}};
  }
  return state;
}
module.exports = {createPreviewInput, updatePreviewInput};
