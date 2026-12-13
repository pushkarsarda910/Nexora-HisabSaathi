'use strict';

const { normalizeName } = require('./names');

/**
 * HisabSaathi rule-based bookkeeping parser.
 *
 * Design rules:
 *  - Sales, payments received, credit given and expenses are four separate
 *    concepts. A sale never becomes "cash received".
 *  - When the utterance is ambiguous (kal/parso, unnamed customer, unknown
 *    purpose) we return a question instead of silently guessing.
 *  - Works without any API key. English, Hindi/Hinglish and Marathi are
 *    handled by dictionaries and patterns, not by a model.
 */

const NUMBER_WORDS = Object.create(null);
const SCALE_WORDS = Object.create(null);
const FRACTION_WORDS = Object.create(null);

function addNumbers(value, ...words) {
  for (const w of words) NUMBER_WORDS[w] = value;
}
function addScales(value, ...words) {
  for (const w of words) SCALE_WORDS[w] = value;
}
function addFractions(value, ...words) {
  for (const w of words) FRACTION_WORDS[w] = value;
}

// 0-20, English / Hinglish
addNumbers(0, 'zero', 'shunya', 'शून्य');
addNumbers(1, 'ek', 'one', 'एक');
addNumbers(2, 'do', 'two', 'दो', 'दोन');
addNumbers(3, 'teen', 'three', 'तीन', 'तिन');
addNumbers(4, 'char', 'chaar', 'four', 'चार');
addNumbers(5, 'panch', 'paanch', 'paach', 'five', 'पांच', 'पाँच', 'पाच');
addNumbers(6, 'chhe', 'che', 'chhah', 'chah', 'chha', 'saha', 'sahaa', 'six', 'छह', 'छे', 'छः', 'छ:', 'छ', 'सहा', 'साहा');
addNumbers(7, 'saat', 'seven', 'सात');
addNumbers(8, 'aath', 'eight', 'आठ', 'आठ');
addNumbers(9, 'nau', 'nine', 'नौ', 'नऊ');
addNumbers(10, 'das', 'ten', 'दस', 'दहा');
addNumbers(11, 'gyarah', 'eleven', 'ग्यारह', 'अकरा');
addNumbers(12, 'barah', 'twelve', 'बारह', 'बारा');
addNumbers(13, 'terah', 'thirteen', 'तेरह', 'तेरा');
addNumbers(14, 'chaudah', 'fourteen', 'चौदह', 'चौदा');
addNumbers(15, 'pandrah', 'fifteen', 'पंद्रह', 'पंधरा');
addNumbers(16, 'solah', 'sixteen', 'सोलह', 'सोळा');
addNumbers(17, 'satrah', 'seventeen', 'सत्रह', 'सतरा');
addNumbers(18, 'atharah', 'eighteen', 'अठारह', 'अठरा');
addNumbers(19, 'unnis', 'nineteen', 'उन्नीस', 'एकोणीस');
addNumbers(20, 'bees', 'twenty', 'बीस', 'वीस');

// Common Hindi/Hinglish compounds 21-99
addNumbers(21, 'ikkis', 'इक्कीस', 'एकवीस');
addNumbers(22, 'bais', 'बाईस', 'बावीस');
addNumbers(23, 'teis', 'तेईस', 'तेवीस');
addNumbers(24, 'chaubis', 'चौबीस', 'चोवीस');
addNumbers(25, 'pachchis', 'pachchis', 'पच्चीस', 'पंचवीस');
addNumbers(26, 'chhabbis', 'छब्बीस', 'सव्वीस');
addNumbers(27, 'sattais', 'सत्ताईस', 'सत्तावीस');
addNumbers(28, 'atthais', 'अट्ठाईस', 'अठ्ठावीस');
addNumbers(29, 'untis', 'उनतीस', 'एकोणतीस');
addNumbers(30, 'tees', 'thirty', 'तीस', 'तिस');
addNumbers(31, 'iktis', 'इकतीस', 'एकतीस');
addNumbers(32, 'battis', 'बत्तीस');
addNumbers(33, 'taintis', 'तैंतीस', 'तेत्तीस');
addNumbers(34, 'chauntis', 'चौंतीस', 'चौतीस');
addNumbers(35, 'paintis', 'पैंतीस', 'पस्तीस');
addNumbers(36, 'chhattis', 'छत्तीस');
addNumbers(37, 'sainis', 'सैंतीस', 'सदतीस');
addNumbers(38, 'adhtis', 'अड़तीस', 'अडतीस');
addNumbers(39, 'untalis', 'उनतालीस', 'एकोणचाळीस');
addNumbers(40, 'chalis', 'forty', 'चालीस', 'चाळीस');
addNumbers(41, 'iktalis', 'इकतालीस', 'एक्केचाळीस');
addNumbers(42, 'bayalis', 'बयालीस', 'बेचाळीस');
addNumbers(43, 'taintalis', 'तैंतालीस', 'त्रेचाळीस');
addNumbers(44, 'chavalis', 'चवालीस', 'चव्वेचाळीस');
addNumbers(45, 'paintalis', 'पैंतालीस', 'पंचेचाळीस');
addNumbers(46, 'chhiyalis', 'छियालीस', 'सेचाळीस');
addNumbers(47, 'sainatalis', 'सैंतालीस', 'सत्तेचाळीस');
addNumbers(48, 'adhtalis', 'अड़तालीस', 'अठ्ठेचाळीस');
addNumbers(49, 'unchas', 'उनचास', 'एकोणपन्नास');
addNumbers(50, 'pachas', 'pachaas', 'fifty', 'पचास', 'पन्नास');
addNumbers(51, 'ikyavan', 'इक्यावन', 'एक्कावन्न');
addNumbers(52, 'bavan', 'बावन', 'बावन्न');
addNumbers(53, 'tirpan', 'तिरपन', 'त्रेपन्न');
addNumbers(54, 'chauvan', 'चौवन', 'चौपन्न');
addNumbers(55, 'pachpan', 'पचपन', 'पंचावन्न');
addNumbers(56, 'chhappan', 'छप्पन', 'छप्पन्न');
addNumbers(57, 'sattavan', 'सत्तावन', 'सत्तावन्न');
addNumbers(58, 'atthavan', 'अट्ठावन', 'अठ्ठावन्न');
addNumbers(59, 'unsath', 'उनसठ', 'एकोणसाठ');
addNumbers(60, 'saath', 'sath', 'sixty', 'साठ');
addNumbers(61, 'iksath', 'इकसठ', 'एकसष्ट');
addNumbers(62, 'basath', 'बासठ', 'बासष्ट');
addNumbers(63, 'tirsath', 'तिरसठ', 'त्रेसष्ट');
addNumbers(64, 'chausath', 'चौंसठ', 'चौसष्ट');
addNumbers(65, 'painsath', 'पैंसठ', 'पासष्ट');
addNumbers(66, 'chhiyasath', 'छियासठ', 'सहासष्ट');
addNumbers(67, 'sarsath', 'सड़सठ', 'सदसष्ट');
addNumbers(68, 'adsath', 'अड़सठ', 'अडुसष्ट');
addNumbers(69, 'unhattar', 'उनहत्तर', 'एकोणसत्तर');
addNumbers(70, 'sattar', 'seventy', 'सत्तर');
addNumbers(71, 'ikhattar', 'इकहत्तर', 'एकहत्तर');
addNumbers(72, 'bahattar', 'बहत्तर');
addNumbers(73, 'tihattar', 'तिहत्तर', 'त्र्याहत्तर');
addNumbers(74, 'chauhattar', 'चौहत्तर', 'चौऱ्याहत्तर');
addNumbers(75, 'pachhattar', 'पचहत्तर', 'पंच्याहत्तर');
addNumbers(76, 'chhihattar', 'छिहत्तर', 'शहात्तर');
addNumbers(77, 'satahattar', 'सतहत्तर', 'सत्याहत्तर');
addNumbers(78, 'athhattar', 'अठहत्तर', 'अठ्ठ्याहत्तर');
addNumbers(79, 'unasi', 'उनासी', 'एकोणऐंशी');
addNumbers(80, 'assi', 'eighty', 'अस्सी', 'ऐंशी');
addNumbers(81, 'ikyasi', 'इक्यासी', 'एक्याऐंशी');
addNumbers(82, 'bayasi', 'बयासी', 'ब्याऐंशी');
addNumbers(83, 'tirasi', 'तिरासी', 'त्र्याऐंशी');
addNumbers(84, 'chaurasi', 'चौरासी', 'चौऱ्याऐंशी');
addNumbers(85, 'pachasi', 'पचासी', 'पंच्याऐंशी');
addNumbers(86, 'chhiyasi', 'छियासी', 'शहाऐंशी');
addNumbers(87, 'sattasi', 'सत्तासी', 'सत्त्याऐंशी');
addNumbers(88, 'atthasi', 'अट्ठासी', 'अठ्ठ्याऐंशी');
addNumbers(89, 'navasi', 'नवासी', 'एकोणनव्वद');
addNumbers(90, 'nabbe', 'ninety', 'नब्बे', 'नव्वद');
addNumbers(91, 'ikyanve', 'इक्यानवे', 'एक्याण्णव');
addNumbers(92, 'banve', 'बानवे', 'ब्याण्णव');
addNumbers(93, 'tiranve', 'तिरानवे', 'त्र्याण्णव');
addNumbers(94, 'chauranve', 'चौरानवे', 'चौऱ्याण्णव');
addNumbers(95, 'pachanve', 'पचानवे', 'पंच्याण्णव');
addNumbers(96, 'chhiyanve', 'छियानवे', 'शहाण्णव');
addNumbers(97, 'sattanve', 'सत्तानवे', 'सत्त्याण्णव');
addNumbers(98, 'atthanve', 'अट्ठानवे', 'अठ्ठ्याण्णव');
addNumbers(99, 'ninyanve', 'निन्यानवे', 'नव्व्याण्णव');

// Attached Marathi/Hindi hundreds: पाचशे = 500, दोनशे = 200
addNumbers(100, 'ek she', 'ekashe', 'एकशे', 'एकसौ');
addNumbers(200, 'don she', 'donashe', 'दोनशे', 'दोसौ', 'दोनसौ');
addNumbers(300, 'teen she', 'teenshe', 'तीनशे', 'तीनसौ');
addNumbers(400, 'char she', 'charshe', 'चारशे', 'चारसौ');
addNumbers(500, 'paachshe', 'pachshe', 'paanch sau', 'पाचशे', 'पांचसौ', 'पाँचसौ');
addNumbers(600, 'sahashe', 'sahāshe', 'सहाशे', 'छहसौ', 'छहशे');
addNumbers(700, 'saatshe', 'सातशे', 'सातसौ');
addNumbers(800, 'aathshes', 'aathshe', 'आठशे', 'आठसौ');
addNumbers(900, 'navashe', 'नऊशे', 'नौसौ');

// Scales
addScales(100, 'sau', 'so', 'hundred', 'सौ', 'शंभर', 'शे');
addScales(1000, 'hazaar', 'hajar', 'hazar', 'hajaar', 'thousand', 'k', 'हज़ार', 'हजार', 'हजार');
addScales(100000, 'lakh', 'lac', 'lakhs', 'लाख', 'लक्ष');
addScales(10000000, 'crore', 'crores', 'करोड़', 'करोड', 'कोटी');
addScales(1000000, 'million', 'मिलियन');

// Fractions used in Indian speech: dedh hazaar, dhai sau, paune do sau...
addFractions(1.5, 'dedh', 'dedha', 'dhedh', 'did', 'dead', 'ded', 'डेढ़', 'डेढ', 'दीड', 'दीड');
addFractions(2.5, 'dhai', 'adhai', 'adich', 'ढाई', 'ढाइ', 'अडीच');
addFractions(1.25, 'sawa', 'sava', 'सवा');
addFractions(-0.25, 'paune', 'pavne', 'पौने', 'पावणे');
addFractions(-0.5, 'sadhe', 'sade', 'saadhe', 'saade', 'साढ़े', 'साढे', 'साडे');
addFractions(0.5, 'adha', 'ardha', 'aadha', 'आधा', 'अर्धा', 'अर्धे');

// Speech-recognition spellings and Latin transliterations that are easy to
// miss. These are additive aliases; the canonical dictionary above still
// documents the main spoken forms.
addNumbers(2, 'don');
addNumbers(3, 'tin');
addNumbers(4, 'chaar');
addNumbers(5, 'पाँच');
addNumbers(6, 'chah', 'chha', 'chhah', 'saha', 'sahaa', 'chhe', 'छः', 'छ:', 'छ', 'साहा');
addNumbers(8, 'ath');
addNumbers(9, 'nav');
addNumbers(11, 'gyara');
addNumbers(12, 'bara');
addNumbers(13, 'tera');
addNumbers(14, 'chauda');
addNumbers(15, 'pandra');
addNumbers(16, 'sola');
addNumbers(17, 'satra');
addNumbers(18, 'athara');
addNumbers(19, 'unis');
addNumbers(20, 'bis');
addNumbers(25, 'pachis', 'pachees');
addNumbers(26, 'chhabis');
addNumbers(27, 'sattais', 'सत्ताइस');
addNumbers(28, 'atthais', 'अठाईस', 'अट्ठाइस');
addNumbers(29, 'unntis', 'उन्तीस');
addNumbers(30, 'tis');
addNumbers(60, 'saath', 'sath');
addNumbers(66, 'chhiyasath', 'छियासष्ट');
addNumbers(79, 'unasee', 'उन्नासी');
addNumbers(89, 'navasee');
addNumbers(90, 'navvad', 'नव्वद');
addNumbers(99, 'ninyanve', 'ninyaanve', 'नव्व्याण्णव');


const DATE_WORDS = new Set([
  'aaj', 'aj', 'today', 'aajcha', 'aajchi', 'aajche',
  'आज', 'आजचा', 'आजची', 'आजचे',
  'kal', 'कल', 'काल', 'कालच', 'कालचा', 'कालची',
  'yesterday', 'tomorrow',
  'parso', 'parson', 'परसों', 'परसो', 'परवा', 'parva', 'parvaa',
  'udya', 'udyaa', 'उद्या', 'उद्याचा', 'उद्याची',
  'tarikh', 'tareekh', 'taareekh', 'तारीख', 'तारखेला', 'तारखेस',
]);

const BILL_WORDS = new Set(['bill', 'bills', 'बिल', 'बिले', 'बिलं', 'बिलाची']);
const APPROX_WORDS = new Set([
  'lagbhag', 'lagbag', 'approx', 'approximately', 'around', 'kareeb', 'karib',
  'about', 'almost', 'सुमारे', 'जवळपास', 'अंदाजे', 'लगभग', 'करीब', 'आसपास',
]);
const NON_AMOUNT_NOUNS = new Set([
  'customer', 'customers', 'grahak', 'ग्राहक', 'गिऱ्हाईक', 'party', 'client',
  'purane', 'purana', 'purani', 'old', 'naya', 'nayi', 'new', 'ek',
  'din', 'day', 'days', 'दिवस', 'दिन',
  'mahina', 'mahine', 'month', 'months', 'महीना', 'महिना', 'महिने',
  'hafta', 'hafte', 'week', 'weeks', 'सप्ताह', 'आठवडा', 'आठवडे',
  'saal', 'year', 'years', 'साल', 'वर्ष',
  'baar', 'times', 'time', 'वेळ', 'बार',
  'baje', 'o', 'clock', 'वाजता', 'वाजले',
  'log', 'aadmi', 'person', 'people', 'लोक', 'माणसे', 'व्यक्ती',
  'dukan', 'shop', 'दुकान',
]);

const CREDIT_WORDS = new Set([
  'udhaar', 'udhar', 'udhari', 'udhaari', 'udhaare', 'oodhar', 'oodhaar', 'udari',
  'credit', 'taken', 'took', 'liya', 'liye', 'ghetla', 'ghetle',
  'उधार', 'उधारी', 'उधारीवर', 'उधारीने', 'उधारीचे', 'कर्ज', 'karz', 'karza',
  'घेतले', 'घेतला', 'लिया', 'लिये',
]);
const PAYMENT_WORDS = new Set([
  'received', 'receive', 'recieved', 'gives', 'give', 'gave', 'paid',
  'mila', 'mile', 'mili', 'milo', 'milale', 'aaya', 'aayi',
  'aaye', 'aya', 'ayi', 'jama', 'jamaa', 'vasool', 'vasuli', 'payment',
  'मिळाले', 'मिळाला', 'मिळाली', 'मिळून', 'जमा', 'वसूल', 'वसुली',
  'मिला', 'मिले', 'मिली', 'आया', 'आई',
  'आए', 'आये', 'आले', 'आली', 'आला',
]);
const SALE_WORDS = new Set([
  'sale', 'sales', 'bikri', 'bikree', 'bikari', 'vikri', 'vikree', 'becha',
  'bech', 'bechi', 'vikle', 'vikli', 'vikla', 'bikle', 'bikli',
  'earning', 'earnings', 'income', 'aay', 'आय',
  'kamai', 'komai',
  'बिक्री', 'विक्री', 'बिक्रि', 'बिकरी', 'सेल', 'सेल्स',
  'बेचा', 'बेच', 'विकले', 'विकली', 'विकला', 'विकून',
]);
const EXPENSE_WORDS = new Set([
  'kharcha', 'kharch', 'kharach', 'expense', 'expenses', 'expenditure', 'expenditures',
  'खर्च', 'खर्चा', 'लागत', 'lagat',
  'भरला', 'भरले', 'भरली', 'भरून', 'भरा', 'भरी', 'bharla', 'bharle', 'bharli',
  'bharala', 'bharle', 'bharli', 'bharun',
]);
const GIVEN_WORDS = new Set([
  'diya', 'diye', 'dile', 'dila', 'dili', 'dilya', 'dila', 'given', 'gave',
  'दिया', 'दिए', 'दिले', 'दिला', 'दिली', 'दिल्या', 'द्यायचे',
]);
const TO_MARKERS = new Set(['ko', 'la', 'ला', 'को', 'ला', 'to']);
const FROM_MARKERS = new Set([
  'se', 'from', 'kadun', 'कडून', 'कडे', 'पासून', 'से', 'ने', 'ne', 'ni', 'नी',
]);
const GENERIC_NAMES = new Set([
  'customer', 'customers', 'grahak', 'ग्राहक', 'गिऱ्हाईक', 'client', 'party',
  'man', 'woman', 'who', 'kisi', 'koi', 'ye', 'he', 'she', 'this', 'that',
  'for', 'के', 'लिए', 'करण्यासाठी',
  'आए', 'आया', 'आले', 'मिळाले', 'मिले', 'दिले', 'दिया', 'गए', 'गई',
  'someone', 'kisi', 'koi', 'कोई', 'person', 'aadmi', 'व्यक्ती', 'माणूस',
  'purane', 'purana', 'purani', 'old', 'naya', 'nayi', 'new', 'regular',
  'ek', 'one', 'a', 'an', 'the', 'dukan', 'shop', 'दुकान',
]);
const NAME_STOPWORDS = new Set([
  ...GENERIC_NAMES,
  ...TO_MARKERS,
  ...FROM_MARKERS,
  ...GIVEN_WORDS,
  ...PAYMENT_WORDS,
  ...CREDIT_WORDS,
  ...SALE_WORDS,
  ...EXPENSE_WORDS,
  ...DATE_WORDS,
  ...BILL_WORDS,
  'payment', 'paisa', 'paise', 'rupaye', 'rupees', 'rs', 'total', 'aaj',
  'ka', 'ki', 'ke', 'का', 'की', 'के', 'चा', 'ची', 'चे', 'ने', 'ला',
  'hui', 'hua', 'hue', 'tha', 'thi', 'the', 'aur', 'and', 'ani', 'आणि',
]);

const CATEGORY_KEYWORDS = [
  ['electricity', ['bijli', 'bijali', 'current', 'electricity', 'light', 'बिजली', 'बिजली', 'वीज', 'विज', 'वीजबिल', 'लाइट']],
  ['rent', ['rent', 'bhada', 'kiraya', 'किराया', 'भाडे', 'भाडं', 'भाडा']],
  ['salary', ['salary', 'pagar', 'vetan', 'wages', 'mazdoori', 'मजदूरी', 'मजुरी', 'पगार', 'वेतन', 'तनख्वाह']],
  ['transport', ['petrol', 'diesel', 'transport', 'tempo', 'rickshaw', 'auto', 'bus', 'train', 'पेट्रोल', 'डीजल', 'ट्रांसपोर्ट', 'रिक्षा', 'टेम्पो', 'प्रवास']],
  ['supplies', ['stock', 'maal', 'saman', 'goods', 'wholesale', 'kharid', 'kharidi', 'खरीद', 'खरेदी', 'माल', 'स्टॉक', 'सामान']],
  ['food', ['chai', 'tea', 'khana', 'food', 'lunch', 'nashta', 'नाश्ता', 'चाय', 'चहा', 'खाना', 'जेवण', 'भोजन']],
  ['phone', ['mobile', 'recharge', 'phone', 'internet', 'wifi', 'मोबाइल', 'रिचार्ज', 'फोन', 'इंटरनेट', 'मोबाईल']],
  ['utilities', ['gas', 'cylinder', 'pani', 'water', 'गैस', 'गॅस', 'सिलेंडर', 'पानी', 'पाणी']],
  ['other', ['repair', 'mistri', 'medicine', 'dawai', 'fees', 'tax', 'gst', 'मरम्मत', 'दवा', 'औषध', 'फीस', 'टैक्स', 'जीएसटी', 'इतर']],
];

const CATEGORY_KEYS = CATEGORY_KEYWORDS.map(([key]) => key);

// Any word that can start a new money clause. A category word such as "bijli"
// is as much a boundary as "udhaar" or "kharcha".
const SIGNAL_WORDS = new Set([
  ...CREDIT_WORDS,
  ...PAYMENT_WORDS,
  ...SALE_WORDS,
  ...EXPENSE_WORDS,
  ...GIVEN_WORDS,
  ...CATEGORY_KEYWORDS.flatMap(([, words]) => words),
]);

const MONTH_NAMES = {
  jan: 1, january: 1, janvari: 1, जनवरी: 1,
  feb: 2, february: 2, फरवरी: 2, फेब्रुवारी: 2,
  mar: 3, march: 3, मार्च: 3,
  apr: 4, april: 4, अप्रैल: 4, एप्रिल: 4,
  may: 5, मई: 5, मे: 5,
  jun: 6, june: 6, जून: 6,
  jul: 7, july: 7, जुलाई: 7, जुलै: 7,
  aug: 8, august: 8, अगस्त: 8, ऑगस्ट: 8,
  sep: 9, sept: 9, september: 9, सितंबर: 9, सप्टेंबर: 9,
  oct: 10, october: 10, अक्टूबर: 10, ऑक्टोबर: 10,
  nov: 11, november: 11, नवंबर: 11, नोव्हेंबर: 11,
  dec: 12, december: 12, दिसंबर: 12, डिसेंबर: 12,
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function addDays(dateIso, days) {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function previousWeekday(baseIso, weekday) {
  const [y, m, d] = String(baseIso).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  let diff = (dt.getUTCDay() - weekday + 7) % 7;
  if (diff === 0) diff = 7;
  return addDays(baseIso, -diff);
}

function makeDate(year, month, day) {
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt.toISOString().slice(0, 10);
}

const FILLER_WORDS = new Set([
  'actually', 'basically', 'sorry', 'okay', 'ok', 'hmm', 'well', 'matlab', 'yaar',
]);

const ASR_DIGITS = {
  zero: 0, oh: 0, o: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9,
};

function normalizeText(text) {
  let s = String(text || '').toLowerCase();
  s = String(s)
    .split(/\s+/)
    .filter((word) => !FILLER_WORDS.has(word.replace(/[.,!?;:]+$/g, '')))
    .join(' ');
  s = s.replace(/[०-९]/g, (ch) => String('०१२३४५६७८९'.indexOf(ch)));
  // "six double zero" / "one double nine" are common speech-engine outputs.
  s = s.replace(
    /\b(double|triple)\s+(zero|oh|one|two|three|four|five|six|seven|eight|nine|\d)\b/gi,
    (_, kind, digit) => {
      const value = ASR_DIGITS[digit] ?? digit;
      return String(value).repeat(kind.toLowerCase() === 'triple' ? 3 : 2);
    }
  );
  // Frequent mishearings of bookkeeping words. Speech engines regularly turn
  // "sale" into "sell/seil", "kharcha" into "karcha", and "udhaar" into
  // "udar/oodhar". Fixing them here keeps one dictionary in the rest of the
  // parser instead of scattering alternates through every matcher.
  s = s.replace(/\b(?:sail|sale|cell|seal|ce|see)\b(?=\s+(?:\d|[a-z]))/gi, 'sale');
  s = s.replace(/\b(?:sell|sells|seil|seels)\b/gi, 'sale');
  s = s.replace(/\b(?:bikari|bikree|bikre|vikari|vikree|vikri)\b/gi, 'bikri');
  s = s.replace(/\b(?:kharach|kharachh|kharacha|karcha|kharca|kharacha)\b/gi, 'kharcha');
  s = s.replace(/\b(?:udhari|udharik|udari|udhaari|udar|oodhar|oodhaar)\b/gi, 'udhaar');
  s = s.replace(/\b(?:bhara|bharala|bharle|bharli|bharun)\b/gi, 'bhara');
  s = s.replace(/\b(?:paymen|paymet|paymant|payement)\b/gi, 'payment');
  s = s.replace(/\b(?:receive|recieve|receeved)\b/gi, 'received');
  s = s.replace(/(\d),(?=\d)/g, '');
  s = s.replace(/(\d+(?:\.\d+)?)\s*k\b/gi, (_, n) => String(Number(n) * 1000));
  s = s.replace(/(\d+(?:\.\d+)?)\s*l\b/gi, (_, n) => String(Number(n) * 100000));
  s = s.replace(/(\d+(?:\.\d+)?)\s*cr\b/gi, (_, n) => String(Number(n) * 10000000));
  s = s.replace(/[₹]/g, ' ');
  s = s.replace(/\b(?:rupees?|rupaye|rupaya|rs\.?)\b/gi, ' ');
  s = s.replace(/\b(?:रुपये|रुपए|रुपया)\b/g, ' ');
  s = s.replace(/&/g, ' and ');
  s = s.replace(/[“”"']/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function tokenize(text) {
  return String(text || '').match(/[\p{L}\p{M}]+|\d+(?:\.\d+)?/gu) || [];
}

function wordKind(word) {
  if (word in FRACTION_WORDS) return { type: 'fraction', value: FRACTION_WORDS[word] };
  if (word in SCALE_WORDS) return { type: 'scale', value: SCALE_WORDS[word] };
  if (word in NUMBER_WORDS) return { type: 'number', value: NUMBER_WORDS[word] };
  if (/^\d+(?:\.\d+)?$/.test(word)) return { type: 'number', value: Number(word) };
  return null;
}

function parseNumberPhrase(tokens, start) {
  let i = start;
  let total = 0;
  let current = 0;
  let consumed = false;

  const first = wordKind(tokens[i]);
  if (first && first.type === 'fraction') {
    const frac = first.value;
    let j = i + 1;
    let base = 1;
    const maybeNumber = wordKind(tokens[j]);
    if (maybeNumber && maybeNumber.type === 'number' && maybeNumber.value < 100) {
      base = maybeNumber.value;
      j += 1;
    }
    const scale = wordKind(tokens[j]);
    if (!scale || scale.type !== 'scale') return null;
    let value;
    if (frac === -0.25) value = (base - 0.25) * scale.value;
    else if (frac === -0.5) value = (base + 0.5) * scale.value;
    else if (frac === 0.5) value = base * 0.5 * scale.value;
    else value = base * frac * scale.value;
    return {
      value: Math.round(value * 100) / 100,
      end: j + 1,
      raw: tokens.slice(i, j + 1).join(' '),
    };
  }

  while (i < tokens.length) {
    let part = wordKind(tokens[i]);
    let zeroRunEnd = i;
    // A spoken "six double zero" becomes "six 00": treat one run of trailing
    // zeroes as a single power of ten, not as several separate amounts.
    if (/^0+$/.test(tokens[i])) {
      let zeroes = tokens[i].length;
      while (/^0+$/.test(tokens[zeroRunEnd + 1] || '')) {
        zeroRunEnd += 1;
        zeroes += tokens[zeroRunEnd].length;
      }
      part = { type: 'scale', value: 10 ** zeroes };
    }
    if (!part) break;
    consumed = true;
    if (part.type === 'fraction') break;
    if (part.type === 'number') {
      if (part.value >= 100) {
        // "6000 4000" is two spoken amounts, not one 10,000 total. An attached
        // spoken hundred ("सहा हजार पाचशे" = 6500) is the exception: it adds to
        // the higher scale already read, or waits for a following scale
        // ("पाचशे हजार" = 500,000).
        const spoken = !/^\d/.test(tokens[i]);
        const attachedHundred =
          spoken && part.value < 1000 && part.value % 100 === 0;
        if (attachedHundred) {
          if (total > 0) total += part.value;
          else current += part.value;
        } else {
          if (total > 0 || current > 0) break;
          total += part.value;
          current = 0;
        }
      } else {
        current += part.value;
      }
    } else if (part.type === 'scale') {
      if (part.value === 100) {
        current = (current || 1) * 100;
      } else {
        total += (current || 1) * part.value;
        current = 0;
      }
    }
    i = zeroRunEnd > i ? zeroRunEnd + 1 : i + 1;
  }

  if (!consumed) return null;
  const value = total + current;
  if (!Number.isFinite(value) || value <= 0) return null;
  return {
    value: Math.round(value * 100) / 100,
    end: i,
    raw: tokens.slice(start, i).join(' '),
  };
}

function scanNumbers(clause) {
  const tokens = tokenize(clause);
  const found = [];
  let i = 0;
  while (i < tokens.length) {
    const parsed = parseNumberPhrase(tokens, i);
    if (!parsed) {
      i += 1;
      continue;
    }
    const next = tokens[parsed.end] || '';
    let role = 'amount';
    if (BILL_WORDS.has(next)) role = 'bill';
    else if (NON_AMOUNT_NOUNS.has(next)) role = 'ignore';
    else if (
      // "एक पुराने ग्राहक से 1000 मिले" — the word "एक" belongs to the
      // description, not the amount. Prefer the explicit number that follows.
      !/^\d/.test(parsed.raw) &&
      parsed.value < 100 &&
      tokens.slice(parsed.end).some((token) => /^\d+(?:\.\d+)?$/.test(token))
    ) {
      role = 'ignore';
    }
    found.push({
      value: parsed.value,
      raw: parsed.raw,
      role,
      start: i,
      end: parsed.end,
      next,
    });
    i = Math.max(parsed.end, i + 1);
  }
  return { tokens, numbers: found };
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractDate(text, localDate, lang) {
  const base = isValidDate(localDate) ? localDate : todayIso();
  let cleaned = String(text || '');
  let date = null;
  let hint = null;
  let found = false;

  const explicit = cleaned.match(
    /\b(\d{1,2})\s*[\/\-]\s*(\d{1,2})(?:\s*[\/\-]\s*(\d{2,4}))?\b/
  ) || cleaned.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b/);
  if (explicit) {
    let day = Number(explicit[1]);
    let month = Number(explicit[2]);
    let year = explicit[3] ? Number(explicit[3]) : Number(base.slice(0, 4));
    if (year < 100) year += 2000;
    if (month > 12 && day <= 12) {
      const tmp = day;
      day = month;
      month = tmp;
    }
    const built = makeDate(year, month, day);
    if (built) {
      date = built;
      found = true;
      cleaned = cleaned.replace(explicit[0], ' ');
    }
  }

  const dayOnly = cleaned.match(
    /\b(\d{1,2})\s*(?:tarikh|tareekh|taareekh|तारीख|तारखेला|तारखेस)\b/
  );
  if (!found && dayOnly) {
    const day = Number(dayOnly[1]);
    const [y, m] = base.split('-').map(Number);
    const built = makeDate(y, m, day);
    if (built) {
      date = built;
      hint = 'dayOnly';
      found = true;
      cleaned = cleaned.replace(dayOnly[0], ' ');
    }
  }

  if (!found) {
    const lower = cleaned.toLowerCase();
    if (lower.includes('day before yesterday')) {
      date = addDays(base, -2);
      found = true;
      cleaned = cleaned.replace(/day before yesterday/gi, ' ');
    } else if (lower.includes('day after tomorrow')) {
      date = addDays(base, 2);
      found = true;
      cleaned = cleaned.replace(/day after tomorrow/gi, ' ');
    } else if (
      lower.includes('pichle somvar') ||
      lower.includes('पिछले सोमवार') ||
      lower.includes('पिचले सोमवार')
    ) {
      date = previousWeekday(base, 1);
      hint = 'lastMonday';
      found = true;
      cleaned = cleaned.replace(
        /pichle somvar|पिछले सोमवार|पिचले सोमवार/giu,
        ' '
      );
    }
  }

  const tokens = tokenize(cleaned);
  if (!found) {
    for (const token of tokens) {
      if (token === 'aaj' || token === 'aj' || token === 'today' ||
          token === 'aajcha' || token === 'aajchi' || token === 'aajche' ||
          token === 'आज' || token === 'आजचा' || token === 'आजची' || token === 'आजचे') {
        date = base;
        found = true;
        break;
      }
      if (token === 'yesterday') {
        date = addDays(base, -1);
        found = true;
        break;
      }
      if (token === 'tomorrow' || token === 'udya' || token === 'udyaa' ||
          token === 'उद्या' || token === 'उद्याचा' || token === 'उद्याची') {
        date = addDays(base, 1);
        found = true;
        break;
      }
      if (token === 'काल' || token === 'कालच' || token === 'कालचा' || token === 'कालची') {
        date = addDays(base, -1);
        found = true;
        break;
      }
      if (token === 'kal' || token === 'कल') {
        if (lang === 'mr' && token === 'kal') {
          date = addDays(base, -1);
        } else {
          date = addDays(base, -1);
          hint = 'kal';
        }
        found = true;
        break;
      }
      if (token === 'parso' || token === 'parson' || token === 'परसों' || token === 'परसो') {
        date = addDays(base, -2);
        hint = 'parso';
        found = true;
        break;
      }
      if (token === 'parva' || token === 'parvaa' || token === 'परवा') {
        date = addDays(base, -2);
        hint = 'parva';
        found = true;
        break;
      }
    }
  }

  if (found) {
    const dateWords = new Set([
      'aaj', 'aj', 'today', 'aajcha', 'aajchi', 'aajche',
      'आज', 'आजचा', 'आजची', 'आजचे',
      'kal', 'कल', 'काल', 'कालच', 'कालचा', 'कालची', 'yesterday', 'tomorrow',
      'parso', 'parson', 'परसों', 'परसो', 'परवा', 'parva', 'parvaa',
      'udya', 'udyaa', 'उद्या', 'उद्याचा', 'उद्याची',
      'tarikh', 'tareekh', 'taareekh', 'तारीख', 'तारखेला', 'तारखेस',
    ]);
    const kept = tokenize(cleaned).filter((t) => !dateWords.has(t));
    cleaned = kept.join(' ');
  }

  return {
    found,
    date: date || base,
    hint,
    uncertain: Boolean(hint),
    cleaned: cleaned.replace(/\s+/g, ' ').trim(),
  };
}

function hasAny(tokens, set) {
  return tokens.some((t) => set.has(t));
}

function detectCategory(tokens) {
  for (const [category, words] of CATEGORY_KEYWORDS) {
    if (words.some((w) => tokens.includes(w))) return category;
  }
  return null;
}

function cleanName(rawTokens) {
  const kept = [];
  for (const token of rawTokens) {
    let t = token;
    if (t.endsWith('कडून') && t.length > 4) t = t.slice(0, -4);
    else if (t.endsWith('ला') && t.length > 3) t = t.slice(0, -2);
    else if (t.endsWith('kadun') && t.length > 7) t = t.slice(0, -5);
    else if (t.endsWith('ने') && t.length > 3) t = t.slice(0, -2);
    if (!t) continue;
    if (FROM_MARKERS.has(t) || TO_MARKERS.has(t)) continue;
    if (NAME_STOPWORDS.has(t)) continue;
    if (wordKind(t)) continue;
    if (/^\d+$/.test(t)) continue;
    kept.push(t);
  }
  if (!kept.length) return null;
  const joined = kept.slice(-3).join(' ');
  if (joined.length < 2) return null;
  if (GENERIC_NAMES.has(joined)) return null;
  return joined.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

function extractParty(tokens, kind) {
  const lower = tokens;

  // "Ramesh ko", "रमेशला", "Ramesh se", "रमेशकडून"
  for (let i = 0; i < lower.length; i += 1) {
    const token = lower[i];
    if (token.endsWith('कडून') && token.length > 4) {
      return cleanName([token]);
    }
    if (token.endsWith('ला') && token.length > 3 && !TO_MARKERS.has(token)) {
      return cleanName([token]);
    }
    if (token.endsWith('kadun') && token.length > 7) {
      return cleanName([token]);
    }
    if (TO_MARKERS.has(token) || FROM_MARKERS.has(token)) {
      const before = lower.slice(Math.max(0, i - 3), i);
      const name = cleanName(before);
      if (name) return name;
    }
  }

  // "Ramesh 2000 udhaar" / "udhaar Ramesh"
  const marker = kind === 'payment'
    ? [
        'received', 'mila', 'mile', 'mili', 'jama', 'paid', 'payment',
        'gives', 'give', 'gave', 'आए', 'आया', 'आले', 'मिळाले',
      ]
    : ['udhaar', 'udhar', 'credit', 'given', 'gave', 'दिया', 'दिले', 'उधार', 'उधारी'];
  for (let i = 0; i < lower.length; i += 1) {
    if (marker.includes(lower[i])) {
      const before = cleanName(lower.slice(Math.max(0, i - 3), i));
      if (before) return before;
      const after = cleanName(lower.slice(i + 1, i + 4));
      if (after) return after;
    }
  }
  return null;
}

function classify(tokens, category) {
  const credit = hasAny(tokens, CREDIT_WORDS);
  const payment = hasAny(tokens, PAYMENT_WORDS);
  const sale = hasAny(tokens, SALE_WORDS);
  const expense = hasAny(tokens, EXPENSE_WORDS) || Boolean(category);
  const fromLike =
    hasAny(tokens, FROM_MARKERS) || tokens.some((t) => /ने$|ni$|से$|kadun$/u.test(t));
  const toLike =
    hasAny(tokens, TO_MARKERS) || tokens.some((t) => /ला$|को$|la$|ko$/u.test(t));
  const given = hasAny(tokens, GIVEN_WORDS);

  // "Ramesh ne/gave", "Ramesh paid me" is money coming in;
  // "Ramesh ko/la diya", "I gave Ramesh" goes out.
  if (fromLike && given) return 'payment';
  if (toLike && given) return 'credit';
  if (given && !fromLike && !toLike) return 'credit';
  if (credit) return 'credit';
  if (fromLike && payment) return 'payment';
  // A sale keyword always means a sale. Category words in the same sentence
  // ("chai sale 6000", "bakery sale 6000") must never turn it into an expense.
  if (sale) return 'sale';
  // "paid 1500 for electricity" is shop spending, not cash received.
  if (
    category &&
    (tokens.includes('paid') ||
      tokens.includes('for') ||
      hasAny(tokens, new Set(['भरला', 'भरले', 'भरली', 'भरून'])))
  ) {
    return 'expense';
  }
  if (payment) return 'payment';
  if (expense) return 'expense';
  return null;
}

/**
 * Speech often arrives without punctuation: "bikri 6000 ramesh ko 2000 udhaar
 * bijli 1500". Split it into independent money clauses so one kind never
 * swallows the others.
 */
function splitTransactionClauses(text) {
  const tokens = Array.from(
    String(text).matchAll(/\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu),
    (m) => ({ word: m[0], index: m.index })
  );
  if (tokens.length < 2) return [String(text).trim()];

  // "six thousand" and "paanch sau" are amounts too, not just digits.
  const isAmountToken = (word) => {
    if (/^\d/.test(word)) return true;
    const kind = wordKind(word);
    return Boolean(
      kind && (kind.type === 'scale' || (kind.type === 'number' && kind.value >= 100))
    );
  };
  const hasLaterNumber = (from) =>
    tokens.slice(from + 1).some((t) => isAmountToken(t.word));

  const parts = [];
  let start = 0;
  let seenNumber = false;
  let kindSeen = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (isAmountToken(token.word)) {
      // "sale 5000 4000 given to Ramesh" — the second amount starts a new
      // clause when a relationship word follows it, even without a comma.
      if (seenNumber && kindSeen && token.index > start) {
        const nextWords = [tokens[i + 1]?.word, tokens[i + 2]?.word];
        if (nextWords.some((word) => word && SIGNAL_WORDS.has(word))) {
          parts.push(text.slice(start, token.index).trim());
          start = token.index;
          seenNumber = false;
          kindSeen = false;
        }
      }
      seenNumber = true;
    }

    if (SIGNAL_WORDS.has(token.word)) {
      if (!seenNumber) {
        // This signal introduces the current clause, e.g. "bikri 6000".
        kindSeen = true;
        continue;
      }
      if (!kindSeen) {
        // "1500 credit 2000" — the signal belongs to the number after it.
        // "2000 udhaar" — it is a trailing label and stays with this amount.
        const nextToken = tokens[i + 1]?.word || '';
        if (isAmountToken(nextToken)) {
          if (token.index > start) {
            parts.push(text.slice(start, token.index).trim());
            start = token.index;
            seenNumber = false;
            kindSeen = false;
          }
          continue;
        }
        kindSeen = true;
        continue;
      }
      if (hasLaterNumber(i)) {
        parts.push(text.slice(start, token.index).trim());
        start = token.index;
        seenNumber = false;
        kindSeen = false;
      }
      continue;
    }

    if (TO_MARKERS.has(token.word) && seenNumber && hasLaterNumber(i)) {
      const previous = tokens[i - 1];
      const cutAt =
        previous && !GENERIC_NAMES.has(previous.word) && !wordKind(previous.word)
          ? previous.index
          : token.index;
      if (cutAt > start) {
        parts.push(text.slice(start, cutAt).trim());
        start = cutAt;
        seenNumber = false;
        kindSeen = false;
      }
    }
  }

  parts.push(text.slice(start).trim());
  return parts.filter(Boolean);
}

function splitClauses(text) {
  const basic = String(text || '')
    .split(/(?:,(?!\d{3}\b)|[;!?\n])+|\.(?=\s|$)|\s+(?:and|aur|ani|आणि|और|तसेच)\s+/u)
    .map((c) => c.trim())
    .filter(Boolean);
  const result = [];
  for (const clause of basic) result.push(...splitTransactionClauses(clause));
  return result;
}

function normalizeRupees(value) {
  return Math.round(Number(value) * 100) / 100;
}

function parseEntries(text, { localDate, lang } = {}) {
  const base = isValidDate(localDate) ? localDate : todayIso();
  const language = ['en', 'hi', 'mr'].includes(lang) ? lang : 'en';
  const normalized = normalizeText(text);
  if (!normalized) {
    return { entries: [], billCount: 0, clauses: [] };
  }

  const clauses = splitClauses(normalized);
  const entries = [];
  let pendingBills = 0;
  let activeDate = base;
  let activeHint = null;
  let previousSignature = null;

  for (const originalClause of clauses) {
    const dateInfo = extractDate(originalClause, base, language);
    if (dateInfo.found) {
      activeDate = dateInfo.date;
      activeHint = dateInfo.hint;
    }
    const date = dateInfo.found ? dateInfo.date : activeDate;
    const dateHint = dateInfo.found ? dateInfo.hint : activeHint;
    const cleaned = dateInfo.cleaned;
    if (!cleaned) continue;

    const { tokens, numbers } = scanNumbers(cleaned);
    const billNumbers = numbers.filter((n) => n.role === 'bill');
    const amountNumbers = numbers.filter((n) => n.role === 'amount');
    const category = detectCategory(tokens);
    const kind = classify(tokens, category);
    const approx = hasAny(tokens, APPROX_WORDS);

    if (billNumbers.length) {
      const count = billNumbers.reduce((sum, n) => sum + n.value, 0);
      if (kind === 'sale') {
      } else if (!kind) {
        pendingBills += count;
      } else {
        pendingBills += count;
      }
    }

    // A clause like "5 bills" only carries a bill count. It should attach to
    // the sale entry instead of creating a phantom unknown transaction.
    if (!kind && !amountNumbers.length) {
      continue;
    }

    const amountCandidates = [...new Set(amountNumbers.map((n) => n.value))];
    const amount = amountCandidates.length ? amountCandidates[0] : null;
    const amountUncertain =
      approx || amountCandidates.length > 1 || (amount === null && amountNumbers.length === 0 && kind !== null);

    let entryKind = kind || 'unknown';
    let partyName = null;
    if (entryKind === 'credit' || entryKind === 'payment' || entryKind === 'unknown') {
      partyName = extractParty(tokens, entryKind);
    }

    // Voice engines sometimes repeat the last chunk ("bikri 6000 bikri 6000").
    // Collapse an immediately repeated, identical clause instead of saving the
    // same transaction twice. Distinct clauses that merely share an amount
    // ("bikri 1000 aur kharcha 1000") stay separate.
    const signature = [
      cleaned.toLowerCase(),
      entryKind,
      amount === null ? '' : normalizeRupees(amount),
      partyName || '',
      category || '',
    ].join('|');
    if (signature === previousSignature) {
      previousSignature = signature;
      continue;
    }
    previousSignature = signature;

    const entry = {
      tempId: `e${entries.length + 1}`,
      kind: entryKind,
      amount: amount === null ? null : normalizeRupees(amount),
      billCount: kind === 'sale' && billNumbers.length
        ? billNumbers.reduce((sum, n) => sum + n.value, 0)
        : null,
      partyName,
      category: entryKind === 'expense' ? (category || 'other') : null,
      date,
      dateHint: dateHint || null,
      dateUncertain: Boolean(dateHint),
      amountUncertain: Boolean(amountUncertain),
      amountCandidates:
        !approx && amountCandidates.length > 1 ? amountCandidates.slice(0, 4) : null,
      nameUncertain: false,
      source: originalClause,
      note: null,
    };

    // A bill count inside a non-sale clause (e.g. "6000 bikri, 5 bills")
    // belongs to the sale, not to an expense.
    if (kind === 'sale' && billNumbers.length) {
      entry.billCount = billNumbers.reduce((sum, n) => sum + n.value, 0);
    }

    entries.push(entry);
  }

  if (pendingBills > 0) {
    const sale = entries.find((e) => e.kind === 'sale');
    if (sale) {
      sale.billCount = (sale.billCount || 0) + pendingBills;
    } else {
      entries.push({
        tempId: `e${entries.length + 1}`,
        kind: 'sale',
        amount: null,
        billCount: pendingBills,
        partyName: null,
        category: null,
        date: activeDate,
        dateHint: activeHint || null,
        dateUncertain: Boolean(activeHint),
        amountUncertain: false,
        nameUncertain: false,
        source: `${pendingBills} bills`,
        note: null,
      });
    }
  }

  return {
    entries,
    billCount: entries.reduce((sum, e) => sum + (e.billCount || 0), 0),
    clauses,
  };
}

function levenshtein(a, b) {
  const s = String(a || '');
  const t = String(b || '');
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  const prev = new Array(t.length + 1);
  const curr = new Array(t.length + 1);
  for (let j = 0; j <= t.length; j += 1) prev[j] = j;
  for (let i = 1; i <= s.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j += 1) prev[j] = curr[j];
  }
  return prev[t.length];
}

function nameSimilarity(a, b) {
  const x = String(a || '').toLowerCase().replace(/\s+/g, '');
  const y = String(b || '').toLowerCase().replace(/\s+/g, '');
  if (!x || !y) return 0;
  if (x === y) return 1;
  const max = Math.max(x.length, y.length);
  let score = 1 - levenshtein(x, y) / max;
  if (x.length >= 4 && y.length >= 4 && (x.startsWith(y) || y.startsWith(x))) {
    score = Math.max(score, 0.82);
  }
  return score;
}

function dateOptionsForHint(hint, localDate, dayValue) {
  const base = isValidDate(localDate) ? localDate : todayIso();
  if (hint === 'kal') return [addDays(base, -1), addDays(base, 1)];
  if (hint === 'parso' || hint === 'parva') return [addDays(base, -2), addDays(base, 2)];
  if (hint === 'lastMonday') {
    const monday = previousWeekday(base, 1);
    return [monday, addDays(monday, -7)];
  }
  if (hint === 'dayOnly') {
    const [y, m] = base.split('-').map(Number);
    const day = Number(dayValue) || Number(base.slice(8, 10));
    const thisMonth = makeDate(y, m, day);
    const prevMonthDate = new Date(Date.UTC(y, m - 2, 1));
    const prevMonth = makeDate(
      prevMonthDate.getUTCFullYear(),
      prevMonthDate.getUTCMonth() + 1,
      day
    );
    return [thisMonth, prevMonth].filter(Boolean);
  }
  return [];
}

function buildQuestions(entries, { localDate, customers = [], rawText = '' }) {
  const questions = [];
  let qid = 0;
  const nextId = () => `q${++qid}`;
  const customerNames = customers.map((c) => c.name).filter(Boolean);

  const groups = new Map();

  for (const entry of entries) {
    if (entry.kind === 'unknown') {
      entry.kindUncertain = true;
      questions.push({
        id: nextId(),
        key: 'unknown_kind',
        blocking: true,
        entryTempIds: [entry.tempId],
        params: {},
        options: [
          { value: 'sale' },
          { value: 'payment' },
          { value: 'credit' },
          { value: 'expense' },
        ],
      });
    }

    if (entry.amount === null || !Number.isFinite(entry.amount) || entry.amount <= 0) {
      questions.push({
        id: nextId(),
        key: 'missing_amount',
        blocking: true,
        entryTempIds: [entry.tempId],
        params: {
          item: entry.kind === 'expense' && entry.category ? entry.category : entry.kind,
          bills: entry.billCount || null,
        },
        options: [],
      });
    } else if (Array.isArray(entry.amountCandidates) && entry.amountCandidates.length > 1) {
      // Two amounts in one clause and no clean separator ("sale 6000 4000").
      // Ask which one is right instead of quietly saving the first.
      questions.push({
        id: nextId(),
        key: 'ambiguous_amount',
        blocking: true,
        entryTempIds: [entry.tempId],
        params: { candidates: entry.amountCandidates },
        options: entry.amountCandidates.map((value) => ({ value: String(value) })),
      });
    }

    if (entry.kind === 'credit' && !entry.partyName) {
      questions.push({
        id: nextId(),
        key: 'missing_customer_name',
        blocking: true,
        entryTempIds: [entry.tempId],
        params: { role: 'credit' },
        options: customerNames.slice(0, 6).map((name) => ({ value: name })),
      });
    }

    if (entry.kind === 'payment' && !entry.partyName) {
      questions.push({
        id: nextId(),
        key: 'missing_customer_name',
        blocking: false,
        entryTempIds: [entry.tempId],
        params: { role: 'payment' },
        options: [
          ...customerNames.slice(0, 6).map((name) => ({ value: name })),
          { value: '__none__', labelKey: 'noName' },
        ],
      });
    }

    if (entry.partyName && (entry.kind === 'credit' || entry.kind === 'payment' || entry.kind === 'unknown')) {
      const norm = normalizeName(entry.partyName);
      const exact = customers.find((c) => normalizeName(c.name) === norm);
      if (exact) {
        entry.partyName = exact.name;
        entry.customerId = exact.id;
      } else if (norm.length >= 3) {
        const matches = customerNames
          .map((name) => ({
            name,
            score: Math.max(
              nameSimilarity(entry.partyName, name),
              nameSimilarity(normalizeName(entry.partyName), normalizeName(name))
            ),
          }))
          .filter((m) => m.score >= 0.66)
          .sort((a, b) => b.score - a.score)
          .slice(0, 3);
        if (matches.length) {
          entry.nameUncertain = true;
          questions.push({
            id: nextId(),
            key: 'similar_name',
            blocking: true,
            entryTempIds: [entry.tempId],
            params: { name: entry.partyName },
            options: [
              ...matches.map((m) => ({ value: m.name })),
              { value: '__new__', labelKey: 'newCustomer', labelParams: { name: entry.partyName } },
            ],
          });
        }
      }
    }

    if (entry.kind === 'expense' && entry.category === 'other') {
      questions.push({
        id: nextId(),
        key: 'expense_category',
        blocking: false,
        entryTempIds: [entry.tempId],
        params: {},
        options: CATEGORY_KEYS.filter((c) => c !== 'other').map((c) => ({ value: c })),
      });
    }

    if (entry.dateHint) {
      const key = `${entry.dateHint}:${entry.dateHint === 'dayOnly' ? entry.date.slice(8, 10) : ''}`;
      if (!groups.has(key)) {
        groups.set(key, {
          id: nextId(),
          key: 'ambiguous_date',
          blocking: true,
          entryTempIds: [],
          params: { hint: entry.dateHint },
          options: dateOptionsForHint(entry.dateHint, localDate, entry.date.slice(8, 10)).map(
            (value) => ({ value })
          ),
        });
      }
      groups.get(key).entryTempIds.push(entry.tempId);
    }
  }

  for (const question of groups.values()) {
    if (question.options.length > 1) questions.push(question);
    else {
      for (const id of question.entryTempIds) {
        const entry = entries.find((e) => e.tempId === id);
        if (entry) {
          entry.dateHint = null;
          entry.dateUncertain = false;
        }
      }
    }
  }

  if (!entries.length && rawText.trim()) {
    questions.push({
      id: nextId(),
      key: 'nothing_understood',
      blocking: true,
      entryTempIds: [],
      params: {},
      options: [],
    });
  }

  return questions;
}

function totalsFor(entries) {
  const totals = { sales: 0, payments: 0, credit: 0, expenses: 0, bills: 0 };
  for (const entry of entries) {
    if (!Number.isFinite(entry.amount) || entry.amount <= 0) continue;
    if (entry.kind === 'sale') {
      totals.sales += entry.amount;
      totals.bills += entry.billCount || 0;
    } else if (entry.kind === 'payment') totals.payments += entry.amount;
    else if (entry.kind === 'credit') totals.credit += entry.amount;
    else if (entry.kind === 'expense') totals.expenses += entry.amount;
  }
  for (const key of Object.keys(totals)) {
    totals[key] = Math.round(totals[key] * 100) / 100;
  }
  return totals;
}

function finalizeDraft(entries, options) {
  const questions = buildQuestions(entries, options);
  return {
    entries,
    questions,
    totals: totalsFor(entries),
  };
}

function parseSingleText(text, options = {}) {
  const localDate = isValidDate(options.localDate) ? options.localDate : todayIso();
  const lang = ['en', 'hi', 'mr'].includes(options.lang) ? options.lang : 'en';
  const parsed = parseEntries(text, { localDate, lang });
  return finalizeDraft(parsed.entries, {
    localDate,
    customers: options.customers || [],
    rawText: String(text || ''),
  });
}

function alternativeTexts(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        return item.text || item.transcript || item.value || '';
      }
      return String(item ?? '');
    })
    .map((text) => String(text).trim())
    .filter(Boolean);
}

// Prefer alternatives with more complete, valid transactions and fewer open
// questions. Ties keep the first (speech engines already order by confidence).
function scoreAlternative(draft) {
  let score = 0;
  for (const entry of draft.entries || []) {
    const validKind = ['sale', 'payment', 'credit', 'expense'].includes(entry.kind);
    const validAmount = Number.isFinite(entry.amount) && entry.amount > 0;
    if (validKind && validAmount) score += 100;
    else if (validAmount) score += 10;
    else score -= 25;
    if (validKind && entry.partyName) score += 3;
    if (entry.billCount) score += 2;
  }
  const questions = draft.questions || [];
  score -= questions.filter((q) => q.blocking).length * 40;
  score -= questions.filter((q) => !q.blocking).length * 10;
  return score;
}

function selectBestAlternative(alternatives, options = {}) {
  const texts = alternativeTexts(alternatives);
  let best = null;
  for (let index = 0; index < texts.length; index += 1) {
    const draft = parseSingleText(texts[index], options);
    const score = scoreAlternative(draft);
    if (!best || score > best.score) {
      best = { text: texts[index], draft, index, score };
    }
  }
  return best;
}

function parseText(text, options = {}) {
  const primary = Array.isArray(text) ? '' : String(text || '');
  const supplied = alternativeTexts(
    Array.isArray(text) ? text : options.alternatives || options.maxAlternatives
  );
  const candidates = supplied.length ? supplied.slice() : [];
  if (primary.trim() && !candidates.includes(primary)) candidates.unshift(primary);

  if (candidates.length > 1) {
    const chosen = selectBestAlternative(candidates, options);
    if (chosen) {
      return {
        ...chosen.draft,
        text: chosen.text,
        alternatives: candidates.length,
        alternativeIndex: chosen.index,
      };
    }
  }
  return parseSingleText(primary || candidates[0] || '', options);
}

module.exports = {
  CATEGORY_KEYS,
  normalizeText,
  tokenize,
  parseText,
  parseEntries,
  finalizeDraft,
  totalsFor,
  isValidDate,
  addDays,
  todayIso,
  nameSimilarity,
  dateOptionsForHint,
  normalizeRupees,
  selectBestAlternative,
};
