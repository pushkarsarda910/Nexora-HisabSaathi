const SAVE_COMMANDS = new Set([
  'save',
  'saves',
  'saved',
  'store',
  'jatan',
  'haan',
  'ha',
  'सेव',
  'सेव्ह',
  'जतन',
  'सुरक्षित',
  'बचा',
  'हाँ',
  'हा',
]);
const SAVE_PHRASES = ['ho gaya', 'jatan kara', 'हो गया', 'जतन करा'];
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
  'nahi',
  'nahin',
  'na',
  'कैंसिल',
  'रद्द',
  'छोड़ो',
  'छोड़',
  'बंद',
  'थांबा',
  'नहीं',
  'नाही',
]);

const TRANSACTION_WORDS = new Set([
  'bikri', 'sale', 'sales', 'sold', 'sell', 'becha', 'bechi', 'विक्री', 'बिक्री',
  'udhaar', 'udhar', 'credit', 'baaki', 'baki', 'उधार', 'बाकी',
  'mile', 'mila', 'mili', 'paid', 'pay', 'received', 'receive', 'payment', 'jama', 'दिए', 'मिले', 'मिला', 'जमा',
  'kharch', 'kharcha', 'expense', 'expenses', 'spent', 'bill', 'bills', 'bijli', 'rent', 'kiraya', 'salary', 'खर्च', 'बिल', 'बिजली',
  'rupees', 'rupee', 'rupaye', 'rupaya', 'rs', 'रुपये', 'रुपए',
  'sau', 'hazaar', 'hajar', 'lakh', 'crore', 'dedh', 'dhai', 'paanch', 'ek', 'do', 'teen', 'char', 'das', 'bees', 'pachas',
  'सौ', 'हजार', 'हज़ार', 'लाख',
]);

export function commandFromText(text) {
  const normalized = String(text || '')
    .toLocaleLowerCase()
    .replace(/[.,!?;:।]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = normalized.split(' ').filter(Boolean);
  if (tokens.some((word) => CANCEL_COMMANDS.has(word))) return 'cancel';
  if (
    tokens.some((word) => SAVE_COMMANDS.has(word)) ||
    SAVE_PHRASES.some((phrase) => normalized.includes(phrase))
  ) {
    return 'save';
  }
  if (tokens.some((word) => EDIT_COMMANDS.has(word))) return 'edit';
  return null;
}

export function isRelevantSpeech(text) {
  const raw = String(text || '').trim();
  if (!raw) return false;
  if (/\d|₹/.test(raw)) return true;
  if (commandFromText(raw) !== null) return true;
  const tokens = raw
    .toLocaleLowerCase()
    .replace(/[.,!?;:।]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return tokens.some((word) => TRANSACTION_WORDS.has(word));
}
