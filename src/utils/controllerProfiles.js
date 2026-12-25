const owns = (profiles, name) => Object.prototype.hasOwnProperty.call(profiles, name);
function validateName(profiles, input, except) {
  const name = input.trim();
  if (!name) return 'Name cannot be empty';
  if (['__proto__', 'constructor', 'prototype', 'default'].includes(name.toLowerCase())) return 'Reserved name';
  if (Object.keys(profiles).some(key => key !== except && key.toLowerCase() === name.toLowerCase())) return 'Name already exists';
  return '';
}
function changeProfile(profiles, source, input, rename) {
  if (!owns(profiles, source)) throw Error('Profile no longer exists');
  const error = validateName(profiles, input, rename ? source : undefined);
  if (error) throw Error(error);
  const name = input.trim();
  const next = {...profiles, [name]: JSON.parse(JSON.stringify(profiles[source]))};
  if (rename && source !== name) delete next[source];
  return next;
}
module.exports = {owns, validateName, changeProfile};
