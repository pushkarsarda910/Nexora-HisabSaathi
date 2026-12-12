const SAVE_COMMANDS = new Set([
  'save',
  'saves',
  'saved',
  'store',
  'jatan',
  'सेव',
  'सेव्ह',
  'जतन',
  'सुरक्षित',
  'बचा',
]);
const EDIT_COMMANDS = new Set([
  'edit',
  'change',
  'correct',
  'badal',
  'badlo',
  'badle',
  'सुधार',
  'सुधारो',
  'बदल',
  'बदलो',
  'बदला',
  'बदले',
  'संपादित',
]);
const CANCEL_COMMANDS = new Set([
  'cancel',
  'quit',
  'radd',
  'chhodo',
  'chhod',
  'कैंसिल',
  'रद्द',
  'छोड़ो',
  'छोड़',
  'बंद',
  'थांबा',
]);

export function commandFromText(text) {
  const tokens = String(text || '')
    .toLocaleLowerCase()
    .replace(/[.,!?;:।]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.some((word) => CANCEL_COMMANDS.has(word))) return 'cancel';
  if (tokens.some((word) => SAVE_COMMANDS.has(word))) return 'save';
  if (tokens.some((word) => EDIT_COMMANDS.has(word))) return 'edit';
  return null;
}
