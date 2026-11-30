const STATUS = Object.freeze({
  'unsaved': { label: 'unsaved', icon: '○' },
  'saved-local': { label: 'savedLocal', icon: '◷' },
  'syncing': { label: 'syncing', icon: '↻' },
  'idle-synced': { label: 'synced', icon: '✓' },
  'offline': { label: 'offline', icon: '⇄' },
  'failed-retrying': { label: 'retrying', icon: '!' },
  'auth-required': { label: 'authRequired', icon: '⚿' },
  'conflict': { label: 'conflict', icon: '◆' },
});

export function getStatus({ state, syncState, conflict, unsaved } = {}, strings) {
  let key;
  if (conflict === true) key = 'conflict';
  else if (unsaved === true || syncState === 'unsaved') key = 'unsaved';
  else if (['auth-required', 'offline', 'failed-retrying', 'syncing'].includes(state)) key = state;
  else if (syncState === 'saved-local' || state === 'pending') key = 'saved-local';
  else if (syncState === 'synced' || state === 'idle-synced') key = 'idle-synced';
  else key = 'saved-local';
  const descriptor = STATUS[key];
  const text = strings[descriptor.label];
  return { key, icon: descriptor.icon, text, announcement: text };
}
