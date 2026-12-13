const LANG_INFO = {
  en: { native: 'English', short: 'EN', voice: 'en-IN', locale: 'en-IN' },
  hi: { native: 'हिंदी', short: 'हिं', voice: 'hi-IN', locale: 'hi-IN' },
  mr: { native: 'मराठी', short: 'मरा', voice: 'mr-IN', locale: 'mr-IN' },
};

const MESSAGES = {
  en: {
    loading: 'Loading…',
    chooseLanguage: 'Choose your language',
    languageSub: 'You can change this anytime.',
    languageNote: 'Voice works best in the language you choose.',
    welcomeBack: 'Welcome back',
    createAccount: 'Create your shop account',
    loginSub: "Your shop's hisab, in your voice.",
    signupSub: 'One account per shop. It takes a moment.',
    login: 'Log in',
    signup: 'Sign up',
    username: 'Username',
    password: 'Password',
    noAccount: 'New here?',
    haveAccount: 'Already have an account?',
    authPrivacy: 'Your books are private to your login.',
    errorInvalidCredentials: 'Wrong username or password.',
    errorUsernameTaken: 'That username is taken. Try another.',
    errorWeakPassword: 'Password must be at least 6 characters.',
    errorInvalidUsername: 'Use 3–32 letters, numbers, dot, dash or underscore.',
    errorMissingCredentials: 'Enter username and password.',
    errorRateLimited: 'Too many tries. Wait a few minutes.',
    errorNetwork: 'Could not reach the server. Check your connection.',
    errorGeneric: 'Something went wrong. Please try again.',
    errorServer: 'The server had a hiccup. Nothing was saved, so please try again.',
    errorValidation: 'Some details look off. Check the highlighted rows and try again.',
    errorTooLong: 'That text is too long. Please shorten it and try again.',
    errorTooMany: 'Too many rows at once. Please save them in two smaller batches.',
    engineDemo: 'Demo mode: built-in parser',
    engineDemoFallback: 'AI unavailable — built-in parser',
    engineAI: 'AI extraction · {model}',
    engineAICorrected: 'AI transcript cleanup · {model}',
    builtInAnswers: 'Built-in answers',
    tapAndSpeak: 'Tap and speak',
    orType: 'or type',
    todaysSales: "Today's sales",
    udhaarToCollect: 'Udhaar to collect',
    todaysExpenses: "Today's expenses",
    salesCashNote: 'Sales and cash received are always kept separate.',
    recentActivity: 'Recent activity',
    viewAll: 'View all',
    noEntriesHome: 'No entries yet',
    noEntriesHomeSub: 'Tap the mic and say your first sale or expense.',
    billsSub: (p) => (p.n === 1 ? '1 bill' : `${p.n} bills`),
    customersOwedSub: (p) => (p.n === 1 ? 'from 1 customer' : `from ${p.n} customers`),
    home: 'Home',
    ask: 'Ask',
    customers: 'Customers',
    reports: 'Reports',
    greetMorning: 'Good morning',
    greetAfternoon: 'Namaste',
    greetEvening: 'Good evening',
    askTitle: 'Ask your books',
    askSub: 'Simple answers from the entries you saved.',
    askPlaceholder: 'Ask about sales, udhaar or expenses',
    askSend: 'Send question',
    askMic: 'Ask by voice',
    askEmptyTitle: 'Ask in your own words',
    askEmpty: 'Try “Aaj ki bikri kitni hai?”',
    askExample1: 'Aaj ki bikri?',
    askExample2: 'Kitna udhaar baaki hai?',
    askExample3: 'Is mahine ka kharcha?',
    askThinking: 'Checking your books…',
    askTransactions: 'Entries used',
    askNoData: 'No saved records were used for this answer.',
    customersTitle: 'Customers',
    customersSub: 'Who owes you, and how much.',
    totalOutstanding: 'Total udhaar to collect',
    searchCustomers: 'Search customers',
    noCustomers: 'No customers yet',
    noCustomersSub: 'Say “Ramesh ko 2000 udhaar” to add one.',
    owes: 'owes',
    settled: 'Settled',
    customerLedger: 'Ledger',
    creditGiven: 'Credit given',
    paymentsReceived: 'Payments received',
    recordPayment: 'Record payment',
    paymentAmount: 'Amount (₹)',
    paymentDate: 'Date',
    savePayment: 'Save payment',
    paymentSaved: 'Payment recorded.',
    sendReminder: 'Send reminder',
    copyMessage: 'Copy message',
    messageCopied: 'Message copied.',
    copyFailed: 'Could not copy. Please try again.',
    reminderText: (p) =>
      `Namaste ${p.name} ji, your ${p.amount} udhaar is still pending. Please pay when convenient. Thank you.`,
    noCustomerEntries: 'No entries for this customer yet.',
    outstandingLabel: 'Outstanding',
    lastActivity: 'Last entry {date}',
    reportsTitle: 'Reports',
    reportsSub: "A clear picture of your shop's money.",
    today: 'Today',
    thisWeek: 'This week',
    thisMonth: 'This month',
    totalSales: 'Sales (billed)',
    totalPayments: 'Payments received',
    totalCredit: 'Credit given',
    totalExpenses: 'Expenses',
    netCash: 'Cash movement',
    netCashSub: 'Payments received minus expenses. Sales are not counted as cash.',
    expenseBreakdown: 'Expense breakdown',
    dailyTrend: 'Sales & expenses',
    topOutstanding: 'Udhaar to collect',
    entriesInRange: 'Entries',
    editEntryTitle: 'Edit entry',
    delete: 'Delete',
    confirmDelete: 'Are you sure?',
    save: 'Save',
    note: 'Note',
    undoSeconds: 'Undo ({n}s)',
    entryUpdated: 'Entry updated.',
    entryDeleted: 'Entry deleted.',
    exportTitle: 'Download report',
    downloadSales: 'Sales CSV',
    downloadUdhaar: 'Udhaar CSV',
    downloadAll: 'Everything CSV',
    noExpenses: 'No expenses in this period.',
    noEntriesRange: 'No entries in this period.',
    noTrend: 'Save a few entries to see the trend.',
    closeMyDay: 'Close my day',
    closeDaySub: 'A quick end-of-day summary. You can still edit entries later.',
    closeDayButton: 'Close my day',
    closeDayClosing: 'Closing…',
    closeDayDone: 'Day closed. Your summary is below.',
    closeDayClosedAt: 'Last closed {time}',
    closeDayEntries: '{n} entries today',
    closeDayEmpty: 'No entries today yet. You can close the day anyway.',
    insightsTitle: 'What stands out',
    insightBestDay: 'Best sales day: {date} with {amount}.',
    insightAverageDay: 'Average sales per day: {amount}.',
    insightTopExpense: 'Biggest expense: {category} at {amount} ({percent}%).',
    insightCreditGiven: 'New udhaar given: {amount}.',
    shopProfile: 'Shop profile',
    shopNameLabel: 'Shop name',
    shopPhoneLabel: 'Phone',
    shopAddressLabel: 'Address',
    shopFooterLabel: 'Footer text',
    saveProfile: 'Save profile',
    profileSaved: 'Shop profile saved.',
    billProfilePrompt: 'Add your shop name & details in Settings for bill headers.',
    openSettings: 'Open Settings',
    makeABill: 'Make a bill',
    bookkeepingMode: 'Bookkeeping',
    billTitle: 'Bill',
    billNumber: 'Bill #{no}',
    billDraft: 'Draft',
    billCustomer: 'Customer',
    billItem: 'Item',
    billQty: 'Qty',
    billAmount: 'Amount',
    billTotal: 'Total',
    billPaid: 'Paid',
    billUdhaar: 'Credit (Udhaar)',
    saveBill: 'Save bill',
    billSaved: 'Bill #{no} saved.',
    shareWhatsApp: 'Share on WhatsApp',
    printBill: 'Print / Save PDF',
    copyBill: 'Copy text',
    billCopied: 'Bill text copied.',
    pastBills: 'Past bills',
    openBill: 'Open',
    voidBill: 'Void',
    billVoided: 'VOIDED',
    confirmVoidBill: 'Void this bill? This will reverse its sale and credit entries.',
    billVoidSuccess: 'Bill voided.',
    noPastBills: 'No bills yet.',
    creditLimit: 'Credit limit',
    setCreditLimit: 'Set limit',
    overLimitBadge: 'Over limit',
    creditLimitSaved: 'Credit limit saved.',
    deleteCustomer: 'Delete customer',
    confirmDeleteCustomer: 'Delete this customer and all their entries?',
    customerDeleted: 'Customer deleted.',
    insightNoData: 'Save a few entries to see insights.',
    billsLabel: 'bills',
    settings: 'Settings',
    language: 'Language',
    about: 'About',
    aboutText:
      'HisabSaathi is a voice-first bookkeeping helper for small shops. It records sales, payments, customer udhaar and expenses — never inventory.',
    demoDataOn: 'Demo data is on',
    loadDemoData: 'Load demo data',
    removeDemoData: 'Remove demo data',
    demoBadge: 'Demo',
    demoLoaded: 'Demo data loaded.',
    demoRemoved: 'Demo data removed.',
    logout: 'Log out',
    logoutConfirm: 'Log out of this account?',
    version: 'HisabSaathi v{version} · Bookkeeping only',
    close: 'Close',
    cancel: 'Cancel',
    back: 'Back',
    saveEntries: 'Save entries',
    editEntries: 'Edit',
    editTranscript: 'Edit what I heard',
    checkTranscript: 'Check what I heard',
    checkTranscriptHelp: 'Fix any wrong word or number, then tap Understand.',
    doneEditing: 'Done',
    removeEntry: 'Remove entry',
    retry: 'Try again',
    noName: 'No name',
    newCustomer: 'New customer: {name}',
    uncertain: 'Please check',
    didYouMean: 'Did you mean?',
    understoodTitle: "Here's what I understood",
    understoodSub: 'Check every line. Nothing is saved until you tap Save.',
    processing: 'Understanding your entry…',
    typeTitle: 'Type your entry',
    typeInstead: 'Type instead',
    understand: 'Understand',
    exampleLabel: 'Try an example',
    voiceExample:
      'Today sales were 6000, 5 bills. Gave Ramesh 2000 udhaar, received 1000 from an old customer, electricity 1500.',
    listening: 'Listening…',
    tapToStop: 'Tap to stop',
    silenceHint: 'Stops automatically after 4 seconds of silence.',
    voiceStartHint: 'Speak naturally — sales, udhaar, payments or expenses.',
    startListening: 'Start speaking',
    voiceUnsupported: 'Voice is not supported in this browser.',
    voiceUnsupportedHelp:
      'No problem — type your entry below and the built-in parser will understand it.',
    voiceDenied: 'Microphone permission was blocked.',
    voiceDeniedHelp:
      'Allow the mic in your browser settings, or type your entry below. You can also start the mic again.',
    voiceNoSpeech: "I didn't hear anything. Try again or type it.",
    voiceError: 'Voice stopped unexpectedly.',
    speakCommands: 'Speak a command',
    commandHint: 'Say “save”, “edit” or “cancel”.',
    commandListening: 'Listening… say save, edit or cancel.',
    commandNotUnderstood: 'I did not catch a command. Say save, edit or cancel.',
    readAloud: 'Assistant voice',
    readAloudSub:
      'Spoken replies are processed by an online voice service. Turn this off to keep replies silent.',
    spokenAmount: '{amount} rupees',
    voiceNatural: 'Voice: natural',
    voiceBrowser: 'Voice: browser',
    voiceAutoDetected: 'Listening in {language}',
    voiceAutoHint: 'Listening uses your chosen language. Change it in Settings.',
    dictationLabel: 'Using a dictation tool like Wispr Flow? Tap here and speak.',
    dictationPlaceholder: 'Type or dictate your entry here…',
    speechEngine: 'Speech engine: browser',
    send: 'Send',
    wisprHelpToggle: 'How to use Wispr Flow?',
    wisprHelpSteps:
      '1. Install Wispr Flow from wispr.ai and allow it in your browser.\n2. Choose the language you speak in Wispr Flow.\n3. Tap the box above, press Wispr’s mic shortcut, and speak.\n4. Press Send here — nothing is parsed until you do.\n\nNo Wispr Flow? Use the browser mic button above, or just type. Both work with no install.',
    voiceTryAgain: 'Start mic again',
    errorEmptyText: 'Say or type something first.',
    errorAmount: 'Enter a valid amount for every row.',
    errorCustomer: "Add the customer's name for udhaar.",
    errorSave: 'Could not save. Check the details and try again.',
    reviewHint: 'Answer the highlighted questions before saving.',
    saveSuccess: 'Saved to your books',
    savedSummary: (p) => (p.n === 1 ? '1 entry saved' : `${p.n} entries saved`),
    remainingAfterSave: (p) => `${p.name}: ${p.amount} remaining to collect.`,
    recordAnother: 'Record another',
    backHome: 'Back home',
    questionUnknownKind: 'What was this amount for?',
    questionMissingAmount: 'What was the amount for {item}?',
    questionMissingSaleAmount: 'What was the total sale amount for {bills} bills?',
    questionMissingCreditName: "Whose udhaar is this? Add the customer's name.",
    questionMissingPaymentName: 'Who paid you? You can also skip the name.',
    questionSimilarName: 'Did you mean {name}?',
    questionExpenseCategory: 'What was this expense for?',
    questionAmbiguousDate: 'Which day do you mean?',
    questionAmbiguousAmount:
      'I heard two amounts. Which one is right? Tap it or type the correct amount.',
    questionNothing:
      "I couldn't find a sale, payment, udhaar or expense in that. Try again?",
    kindSale: 'Sales',
    kindPayment: 'Payment received',
    kindCredit: 'Credit given',
    kindExpense: 'Expense',
    kindUnknown: 'Needs review',
    billCount: '{n} bills',
    customer: 'Customer',
    category: 'Category',
    dateLabel: 'Date',
    catElectricity: 'Electricity',
    catRent: 'Rent',
    catSalary: 'Salary',
    catTransport: 'Transport',
    catSupplies: 'Stock',
    catFood: 'Food',
    catPhone: 'Phone',
    catUtilities: 'Gas & water',
    catOther: 'Other',
    newEntry: 'New entry',
    entryType: 'Type',
    amount: 'Amount',
    saving: 'Saving…',
    setValue: 'Set',
    noMatchingCustomers: 'No matching customers',
    languageUpdated: 'Language updated.',
    loggedOut: 'Logged out.',
    entriesCount: (p) => (p.n === 1 ? '1 entry' : `${p.n} entries`),
    customerCountText: (p) =>
      p.n === 1 ? '1 customer with pending udhaar' : `${p.n} customers with pending udhaar`,
  },
  hi: {
    loading: 'लोड हो रहा है…',
    chooseLanguage: 'अपनी भाषा चुनें',
    languageSub: 'आप इसे कभी भी बदल सकते हैं।',
    languageNote: 'आवाज़ आपकी चुनी हुई भाषा में सबसे अच्छी काम करती है।',
    welcomeBack: 'फिर से स्वागत है',
    createAccount: 'अपनी दुकान का खाता बनाएं',
    loginSub: 'आपकी दुकान का हिसाब, आपकी आवाज़ में।',
    signupSub: 'एक दुकान, एक खाता। बस एक मिनट।',
    login: 'लॉग इन',
    signup: 'साइन अप',
    username: 'यूज़रनेम',
    password: 'पासवर्ड',
    noAccount: 'नए हैं?',
    haveAccount: 'पहले से खाता है?',
    authPrivacy: 'आपकी बही सिर्फ आपके लॉगिन के लिए निजी है।',
    errorInvalidCredentials: 'यूज़रनेम या पासवर्ड गलत है।',
    errorUsernameTaken: 'यह यूज़रनेम पहले से है। दूसरा चुनें।',
    errorWeakPassword: 'पासवर्ड कम से कम 6 अक्षरों का हो।',
    errorInvalidUsername: '3–32 अक्षर, संख्या, डॉट, डैश या अंडरस्कोर इस्तेमाल करें।',
    errorMissingCredentials: 'यूज़रनेम और पासवर्ड भरें।',
    errorRateLimited: 'बहुत बार कोशिश हुई। कुछ मिनट रुकें।',
    errorNetwork: 'सर्वर से संपर्क नहीं हुआ। कनेक्शन देखें।',
    errorGeneric: 'कुछ गड़बड़ हुई। फिर कोशिश करें।',
    errorServer: 'सर्वर में थोड़ी दिक्कत आई। कुछ सेव नहीं हुआ, फिर कोशिश करें।',
    errorValidation: 'कुछ जानकारी ठीक नहीं लग रही। चिह्नित पंक्तियाँ देखकर फिर कोशिश करें।',
    errorTooLong: 'यह टेक्स्ट बहुत लंबा है। छोटा करके फिर कोशिश करें।',
    errorTooMany: 'एक बार में बहुत सारी पंक्तियाँ हैं। दो छोटे हिस्सों में सेव करें।',
    engineDemo: 'डेमो मोड: अंतर्निहित पार्सर',
    engineDemoFallback: 'AI उपलब्ध नहीं — अंतर्निहित पार्सर',
    engineAI: 'AI एक्सट्रैक्शन · {model}',
    engineAICorrected: 'AI ट्रांसक्रिप्ट सुधार · {model}',
    builtInAnswers: 'अंतर्निहित जवाब',
    tapAndSpeak: 'टैप करें और बोलें',
    orType: 'या टाइप करें',
    todaysSales: 'आज की बिक्री',
    udhaarToCollect: 'वसूलने वाला उधार',
    todaysExpenses: 'आज का खर्च',
    salesCashNote: 'बिक्री और मिला हुआ पैसा हमेशा अलग रहते हैं।',
    recentActivity: 'हाल की एंट्री',
    viewAll: 'सब देखें',
    noEntriesHome: 'अभी कोई एंट्री नहीं',
    noEntriesHomeSub: 'माइक दबाकर अपनी पहली बिक्री या खर्च बोलें।',
    billsSub: (p) => `${p.n} बिल`,
    customersOwedSub: (p) => `${p.n} ग्राहकों से`,
    home: 'होम',
    ask: 'पूछें',
    customers: 'ग्राहक',
    reports: 'रिपोर्ट',
    greetMorning: 'सुप्रभात',
    greetAfternoon: 'नमस्ते',
    greetEvening: 'शुभ संध्या',
    askTitle: 'अपनी बही से पूछें',
    askSub: 'आपकी सेव की गई एंट्री से सीधे जवाब।',
    askPlaceholder: 'बिक्री, उधार या खर्च के बारे में पूछें',
    askSend: 'सवाल भेजें',
    askMic: 'आवाज़ से पूछें',
    askEmptyTitle: 'अपने शब्दों में पूछें',
    askEmpty: 'जैसे “आज की बिक्री कितनी है?”',
    askExample1: 'आज की बिक्री?',
    askExample2: 'कितना उधार बाकी है?',
    askExample3: 'इस महीने का खर्च?',
    askThinking: 'आपकी बही देख रहे हैं…',
    askTransactions: 'इस्तेमाल की गई एंट्री',
    askNoData: 'इस जवाब के लिए कोई सेव की गई एंट्री नहीं मिली।',
    customersTitle: 'ग्राहक',
    customersSub: 'किसका कितना उधार बाकी है।',
    totalOutstanding: 'कुल वसूलने वाला उधार',
    searchCustomers: 'ग्राहक खोजें',
    noCustomers: 'अभी कोई ग्राहक नहीं',
    noCustomersSub: '“रमेश को 2000 उधार” बोलकर ग्राहक जोड़ें।',
    owes: 'बाकी',
    settled: 'चुकता',
    customerLedger: 'खाता',
    creditGiven: 'दिया उधार',
    paymentsReceived: 'मिला पैसा',
    recordPayment: 'पैसा मिला',
    paymentAmount: 'रकम (₹)',
    paymentDate: 'तारीख',
    savePayment: 'पैसा सेव करें',
    paymentSaved: 'पैसा दर्ज हो गया।',
    sendReminder: 'रिमाइंडर भेजें',
    copyMessage: 'संदेश कॉपी करें',
    messageCopied: 'संदेश कॉपी हो गया।',
    copyFailed: 'कॉपी नहीं हो सका। फिर कोशिश करें।',
    reminderText: (p) =>
      `नमस्ते ${p.name} जी, आपका ${p.amount} उधार बाकी है। जब सुविधा हो तब दे दीजिए। धन्यवाद।`,
    noCustomerEntries: 'इस ग्राहक की अभी कोई एंट्री नहीं।',
    outstandingLabel: 'बाकी उधार',
    lastActivity: 'आखिरी एंट्री {date}',
    reportsTitle: 'रिपोर्ट',
    reportsSub: 'आपकी दुकान के पैसों की साफ तस्वीर।',
    today: 'आज',
    thisWeek: 'इस हफ्ते',
    thisMonth: 'इस महीने',
    totalSales: 'बिक्री (बिल)',
    totalPayments: 'मिला पैसा',
    totalCredit: 'दिया उधार',
    totalExpenses: 'खर्च',
    netCash: 'नकदी की चाल',
    netCashSub: 'मिला पैसा घटा खर्च। बिक्री को नकद नहीं गिना जाता।',
    expenseBreakdown: 'खर्च का ब्यौरा',
    dailyTrend: 'बिक्री और खर्च',
    topOutstanding: 'वसूलने वाला उधार',
    entriesInRange: 'एंट्री',
    editEntryTitle: 'एंट्री बदलें',
    delete: 'हटाएं',
    confirmDelete: 'क्या आप निश्चित हैं?',
    save: 'सेव करें',
    note: 'नोट',
    undoSeconds: 'वापस करें ({n} सेकंड)',
    entryUpdated: 'एंट्री अपडेट हो गई।',
    entryDeleted: 'एंट्री हटा दी गई।',
    exportTitle: 'रिपोर्ट डाउनलोड करें',
    downloadSales: 'बिक्री CSV',
    downloadUdhaar: 'उधार CSV',
    downloadAll: 'सब कुछ CSV',
    noExpenses: 'इस अवधि में कोई खर्च नहीं।',
    noEntriesRange: 'इस अवधि में कोई एंट्री नहीं।',
    noTrend: 'ट्रेंड देखने के लिए कुछ एंट्री सेव करें।',
    closeMyDay: 'दिन बंद करें',
    closeDaySub: 'दिन के आखिर का छोटा सार। एंट्री बाद में भी बदल सकते हैं।',
    closeDayButton: 'दिन बंद करें',
    closeDayClosing: 'बंद हो रहा है…',
    closeDayDone: 'दिन बंद हो गया। नीचे सार देखें।',
    closeDayClosedAt: 'पिछली बार {time} पर बंद किया',
    closeDayEntries: 'आज {n} एंट्री',
    closeDayEmpty: 'आज अभी कोई एंट्री नहीं। फिर भी दिन बंद कर सकते हैं।',
    insightsTitle: 'क्या खास है',
    insightBestDay: 'सबसे अच्छी बिक्री का दिन: {date}, {amount}।',
    insightAverageDay: 'रोज की औसत बिक्री: {amount}।',
    insightTopExpense: 'सबसे बड़ा खर्च: {category}, {amount} ({percent}%)।',
    insightCreditGiven: 'इस अवधि में नया उधार: {amount}।',
    shopProfile: 'दुकान की जानकारी',
    shopNameLabel: 'दुकान का नाम',
    shopPhoneLabel: 'फ़ोन',
    shopAddressLabel: 'पता',
    shopFooterLabel: 'नीचे का संदेश (फुटर)',
    saveProfile: 'प्रोफ़ाइल सहेजें',
    profileSaved: 'दुकान की जानकारी सहेजी गई।',
    billProfilePrompt: 'बिल पर दुकान का नाम दिखाने के लिए सेटिंग्स में जानकारी जोड़ें।',
    openSettings: 'सेटिंग्स खोलें',
    makeABill: 'बिल बनाएं',
    bookkeepingMode: 'हिसाब-किताब',
    billTitle: 'बिल',
    billNumber: 'बिल #{no}',
    billDraft: 'ड्राफ़्ट',
    billCustomer: 'ग्राहक',
    billItem: 'सामान',
    billQty: 'मात्रा',
    billAmount: 'राशि',
    billTotal: 'कुल',
    billPaid: 'जमा / नकद',
    billUdhaar: 'उधार',
    saveBill: 'बिल सहेजें',
    billSaved: 'बिल #{no} सहेजा गया।',
    shareWhatsApp: 'WhatsApp पर भेजें',
    printBill: 'प्रिंट / PDF सहेजें',
    copyBill: 'टेक्स्ट कॉपी करें',
    billCopied: 'बिल कॉपी हो गया।',
    pastBills: 'पिछले बिल',
    openBill: 'खोलें',
    voidBill: 'रद्द करें',
    billVoided: 'रद्द (VOID)',
    confirmVoidBill: 'यह बिल रद्द करें? इससे बिक्री और उधार की एंट्री वापस हो जाएगी।',
    billVoidSuccess: 'बिल रद्द हो गया।',
    noPastBills: 'अभी कोई बिल नहीं है।',
    creditLimit: 'उधार सीमा',
    setCreditLimit: 'सीमा सेट करें',
    overLimitBadge: 'सीमा से अधिक',
    creditLimitSaved: 'उधार सीमा सहेजी गई।',
    deleteCustomer: 'ग्राहक हटाएं',
    confirmDeleteCustomer: 'क्या इस ग्राहक और उनकी सभी एंट्री हटाएं?',
    customerDeleted: 'ग्राहक हटाया गया।',
    insightNoData: 'सार देखने के लिए कुछ एंट्री सेव करें।',
    billsLabel: 'बिल',
    settings: 'सेटिंग्स',
    language: 'भाषा',
    about: 'जानकारी',
    aboutText:
      'हिसाबसाथी छोटी दुकानों के लिए आवाज़ से चलने वाला हिसाब सहायक है। यह बिक्री, मिला पैसा, ग्राहक उधार और खर्च लिखता है — स्टॉक नहीं।',
    demoDataOn: 'डेमो डेटा चालू है',
    loadDemoData: 'डेमो डेटा लोड करें',
    removeDemoData: 'डेमो डेटा हटाएं',
    demoBadge: 'डेमो',
    demoLoaded: 'डेमो डेटा लोड हो गया।',
    demoRemoved: 'डेमो डेटा हटा दिया गया।',
    logout: 'लॉग आउट',
    logoutConfirm: 'इस खाते से लॉग आउट करें?',
    version: 'हिसाबसाथी v{version} · सिर्फ हिसाब',
    close: 'बंद करें',
    cancel: 'रद्द करें',
    back: 'वापस',
    saveEntries: 'एंट्री सेव करें',
    editEntries: 'बदलें',
    editTranscript: 'मैंने क्या सुना वह बदलें',
    checkTranscript: 'मैंने क्या सुना जांचें',
    checkTranscriptHelp: 'गलत शब्द या रकम ठीक करें, फिर समझें दबाएं।',
    doneEditing: 'हो गया',
    removeEntry: 'एंट्री हटाएं',
    retry: 'फिर कोशिश करें',
    noName: 'नाम नहीं',
    newCustomer: 'नया ग्राहक: {name}',
    uncertain: 'कृपया जांचें',
    didYouMean: 'क्या आपका मतलब था?',
    understoodTitle: 'मैंने यह समझा',
    understoodSub: 'हर लाइन जांचें। सेव दबाने तक कुछ नहीं जाता।',
    processing: 'आपकी बात समझ रहे हैं…',
    typeTitle: 'अपनी एंट्री टाइप करें',
    typeInstead: 'टाइप करें',
    understand: 'समझें',
    exampleLabel: 'उदाहरण देखें',
    voiceExample:
      'आज कुल बिक्री 6000 हुई, 5 बिल। रमेश को 2000 उधार, एक पुराने ग्राहक से 1000 मिले, बिजली 1500।',
    listening: 'सुन रहे हैं…',
    tapToStop: 'रोकने के लिए टैप करें',
    silenceHint: '4 सेकंड चुप्पी के बाद अपने आप रुकेगा।',
    voiceStartHint: 'स्वाभाविक बोलें — बिक्री, उधार, मिला पैसा या खर्च।',
    startListening: 'बोलना शुरू करें',
    voiceUnsupported: 'इस ब्राउज़र में आवाज़ समर्थित नहीं है।',
    voiceUnsupportedHelp:
      'कोई बात नहीं — नीचे अपनी एंट्री टाइप करें, अंतर्निहित पार्सर समझ लेगा।',
    voiceDenied: 'माइक्रोफोन की अनुमति बंद है।',
    voiceDeniedHelp:
      'ब्राउज़र सेटिंग्स में माइक चालू करें, या नीचे टाइप करें। दोबारा माइक भी दबा सकते हैं।',
    voiceNoSpeech: 'कुछ सुनाई नहीं दिया। फिर बोलें या टाइप करें।',
    voiceError: 'आवाज़ अचानक रुक गई।',
    speakCommands: 'बोलकर कमांड दें',
    commandHint: '“सेव”, “बदलें” या “रद्द” कहें।',
    commandListening: 'सुन रहा हूँ… सेव, बदलें या रद्द कहें।',
    commandNotUnderstood: 'कमांड समझ नहीं आई। सेव, बदलें या रद्द कहें।',
    readAloud: 'सहायक की आवाज़',
    readAloudSub:
      'बोलकर दिए जाने वाले जवाब ऑनलाइन आवाज़ सेवा से बनते हैं। जवाब चुप रखने के लिए इसे बंद करें।',
    spokenAmount: '{amount} रुपये',
    voiceNatural: 'आवाज़: प्राकृतिक',
    voiceBrowser: 'आवाज़: ब्राउज़र',
    voiceAutoDetected: '{language} में सुन रहे हैं',
    voiceAutoHint: 'सुनने के लिए आपकी चुनी हुई भाषा इस्तेमाल होगी। इसे सेटिंग्स में बदलें।',
    dictationLabel: 'Wispr Flow जैसे डिक्टेशन टूल इस्तेमाल कर रहे हैं? यहां टैप करें और बोलें।',
    dictationPlaceholder: 'अपनी एंट्री यहां टाइप या बोल कर भरें…',
    speechEngine: 'स्पीच इंजन: ब्राउज़र',
    send: 'भेजें',
    wisprHelpToggle: 'Wispr Flow का उपयोग कैसे करें?',
    wisprHelpSteps:
      '1. wispr.ai से Wispr Flow इंस्टॉल करें और ब्राउज़र में अनुमति दें।\n2. Wispr Flow में वह भाषा चुनें जो आप बोलते हैं।\n3. ऊपर वाला बॉक्स टैप करें, Wispr का माइक शॉर्टकट दबाएं और बोलें।\n4. यहां Send दबाएं — उससे पहले कुछ भी पढ़ा नहीं जाएगा।\n\nWispr Flow नहीं है? ऊपर दिए ब्राउज़र माइक का इस्तेमाल करें, या खुद टाइप करें। दोनों किसी इंस्टॉलेशन के बिना काम करते हैं।',
    voiceTryAgain: 'माइक फिर चालू करें',
    errorEmptyText: 'पहले कुछ बोलें या लिखें।',
    errorAmount: 'हर लाइन में सही रकम भरें।',
    errorCustomer: 'उधार के लिए ग्राहक का नाम भरें।',
    errorSave: 'सेव नहीं हो सका। जानकारी जांचकर फिर कोशिश करें।',
    reviewHint: 'सेव करने से पहले हाइलाइट किए सवालों का जवाब दें।',
    saveSuccess: 'आपकी बही में सेव हो गया',
    savedSummary: (p) => `${p.n} एंट्री सेव हुईं`,
    remainingAfterSave: (p) => `${p.name}: ${p.amount} वसूलना बाकी है।`,
    recordAnother: 'एक और लिखें',
    backHome: 'होम पर जाएं',
    questionUnknownKind: 'यह रकम किस चीज़ की थी?',
    questionMissingAmount: '{item} की रकम कितनी थी?',
    questionMissingSaleAmount: '{bills} बिलों की कुल बिक्री कितनी थी?',
    questionMissingCreditName: 'यह उधार किसका है? ग्राहक का नाम भरें।',
    questionMissingPaymentName: 'पैसा किसने दिया? नाम छोड़ भी सकते हैं।',
    questionSimilarName: 'क्या आपका मतलब {name} है?',
    questionExpenseCategory: 'यह खर्च किस चीज़ का था?',
    questionAmbiguousDate: 'आपका मतलब किस दिन से है?',
    questionAmbiguousAmount: 'दो रकम सुनाई दीं। कौन सी सही है? उसे चुनें या सही रकम लिखें।',
    questionNothing:
      'इसमें बिक्री, मिला पैसा, उधार या खर्च नहीं मिला। फिर कोशिश करें?',
    kindSale: 'बिक्री',
    kindPayment: 'मिला पैसा',
    kindCredit: 'दिया उधार',
    kindExpense: 'खर्च',
    kindUnknown: 'जांच चाहिए',
    billCount: '{n} बिल',
    customer: 'ग्राहक',
    category: 'श्रेणी',
    dateLabel: 'तारीख',
    catElectricity: 'बिजली',
    catRent: 'किराया',
    catSalary: 'पगार',
    catTransport: 'ट्रांसपोर्ट',
    catSupplies: 'माल',
    catFood: 'खाना',
    catPhone: 'फोन',
    catUtilities: 'गैस-पानी',
    catOther: 'अन्य',
    newEntry: 'नई एंट्री',
    entryType: 'प्रकार',
    amount: 'रकम',
    saving: 'सेव हो रहा है…',
    setValue: 'लगाएं',
    noMatchingCustomers: 'ऐसा कोई ग्राहक नहीं',
    languageUpdated: 'भाषा बदल गई।',
    loggedOut: 'लॉग आउट हो गया।',
    entriesCount: (p) => `${p.n} एंट्री`,
    customerCountText: (p) => `${p.n} ग्राहकों का उधार बाकी है`,
  },
  mr: {
    loading: 'लोड होत आहे…',
    chooseLanguage: 'तुमची भाषा निवडा',
    languageSub: 'तुम्ही हे कधीही बदलू शकता.',
    languageNote: 'आवाज तुम्ही निवडलेल्या भाषेत सर्वात चांगला काम करतो.',
    welcomeBack: 'पुन्हा स्वागत आहे',
    createAccount: 'तुमच्या दुकानाचे खाते तयार करा',
    loginSub: 'तुमच्या दुकानाचा हिशोब, तुमच्या आवाजात.',
    signupSub: 'एक दुकान, एक खाते. फक्त एक मिनिट.',
    login: 'लॉग इन',
    signup: 'साइन अप',
    username: 'वापरकर्तानाव',
    password: 'पासवर्ड',
    noAccount: 'नवीन आहात?',
    haveAccount: 'आधीच खाते आहे?',
    authPrivacy: 'तुमची वही फक्त तुमच्या लॉगिनसाठी खाजगी आहे.',
    errorInvalidCredentials: 'वापरकर्तानाव किंवा पासवर्ड चुकीचा आहे.',
    errorUsernameTaken: 'हे वापरकर्तानाव आधीच आहे. दुसरे निवडा.',
    errorWeakPassword: 'पासवर्ड कमीत कमी 6 अक्षरांचा असावा.',
    errorInvalidUsername: '3–32 अक्षरे, अंक, डॉट, डॅश किंवा अंडरस्कोर वापरा.',
    errorMissingCredentials: 'वापरकर्तानाव आणि पासवर्ड भरा.',
    errorRateLimited: 'खूप वेळा प्रयत्न झाले. काही मिनिटे थांबा.',
    errorNetwork: 'सर्व्हरशी संपर्क झाला नाही. कनेक्शन तपासा.',
    errorGeneric: 'काहीतरी चूक झाली. पुन्हा प्रयत्न करा.',
    errorServer: 'सर्व्हरमध्ये थोडी अडचण आली. काहीही सेव्ह झाले नाही, पुन्हा प्रयत्न करा.',
    errorValidation: 'काही माहिती बरोबर वाटत नाही. चिन्हांकित ओळी तपासून पुन्हा प्रयत्न करा.',
    errorTooLong: 'हा मजकूर खूप लांब आहे. थोडा छोटा करून पुन्हा प्रयत्न करा.',
    errorTooMany: 'एकावेळी खूप ओळी आहेत. दोन लहान भागांत सेव्ह करा.',
    engineDemo: 'डेमो मोड: अंगभूत पार्सर',
    engineDemoFallback: 'AI उपलब्ध नाही — अंगभूत पार्सर',
    engineAI: 'AI एक्स्ट्रॅक्शन · {model}',
    engineAICorrected: 'AI ट्रांस्क्रिप्ट सुधार · {model}',
    builtInAnswers: 'अंगभूत उत्तरे',
    tapAndSpeak: 'टॅप करा आणि बोला',
    orType: 'किंवा टाइप करा',
    todaysSales: 'आजची विक्री',
    udhaarToCollect: 'वसूल करायचे उधार',
    todaysExpenses: 'आजचा खर्च',
    salesCashNote: 'विक्री आणि मिळालेले पैसे नेहमी वेगळे ठेवले जातात.',
    recentActivity: 'अलीकडील नोंदी',
    viewAll: 'सर्व पहा',
    noEntriesHome: 'अजून कोणतीही नोंद नाही',
    noEntriesHomeSub: 'माइक दाबून तुमची पहिली विक्री किंवा खर्च सांगा.',
    billsSub: (p) => `${p.n} बिले`,
    customersOwedSub: (p) => `${p.n} ग्राहकांकडून`,
    home: 'होम',
    ask: 'विचारा',
    customers: 'ग्राहक',
    reports: 'अहवाल',
    greetMorning: 'शुभ सकाळ',
    greetAfternoon: 'नमस्ते',
    greetEvening: 'शुभ संध्याकाळ',
    askTitle: 'तुमच्या वहीला विचारा',
    askSub: 'तुम्ही जतन केलेल्या नोंदींमधून सोपी उत्तरे.',
    askPlaceholder: 'विक्री, उधार किंवा खर्चाबद्दल विचारा',
    askSend: 'प्रश्न पाठवा',
    askMic: 'आवाजाने विचारा',
    askEmptyTitle: 'तुमच्या शब्दांत विचारा',
    askEmpty: 'उदा. “आजची विक्री किती आहे?”',
    askExample1: 'आजची विक्री?',
    askExample2: 'किती उधार बाकी आहे?',
    askExample3: 'या महिन्याचा खर्च?',
    askThinking: 'तुमची वही पाहत आहे…',
    askTransactions: 'वापरलेल्या नोंदी',
    askNoData: 'या उत्तरासाठी कोणत्याही जतन केलेल्या नोंदी नाहीत.',
    customersTitle: 'ग्राहक',
    customersSub: 'कोणाचे किती उधार बाकी आहे.',
    totalOutstanding: 'एकूण वसूल करायचे उधार',
    searchCustomers: 'ग्राहक शोधा',
    noCustomers: 'अजून ग्राहक नाही',
    noCustomersSub: '“रमेशला 2000 उधार” म्हणून ग्राहक जोडा.',
    owes: 'बाकी',
    settled: 'चुकता',
    customerLedger: 'खाते',
    creditGiven: 'दिलेले उधार',
    paymentsReceived: 'मिळालेले पैसे',
    recordPayment: 'पैसे मिळाले',
    paymentAmount: 'रक्कम (₹)',
    paymentDate: 'तारीख',
    savePayment: 'पैसे जतन करा',
    paymentSaved: 'पैसे नोंदवले.',
    sendReminder: 'आठवण पाठवा',
    copyMessage: 'संदेश कॉपी करा',
    messageCopied: 'संदेश कॉपी झाला.',
    copyFailed: 'कॉपी करता आली नाही. पुन्हा प्रयत्न करा.',
    reminderText: (p) =>
      `नमस्कार ${p.name} जी, तुमचा ${p.amount} उधार बाकी आहे. सोयीनुसार द्या. धन्यवाद.`,
    noCustomerEntries: 'या ग्राहकाची अजून नोंद नाही.',
    outstandingLabel: 'बाकी उधार',
    lastActivity: 'शेवटची नोंद {date}',
    reportsTitle: 'अहवाल',
    reportsSub: 'तुमच्या दुकानाच्या पैशांचे स्पष्ट चित्र.',
    today: 'आज',
    thisWeek: 'या आठवड्यात',
    thisMonth: 'या महिन्यात',
    totalSales: 'विक्री (बिले)',
    totalPayments: 'मिळालेले पैसे',
    totalCredit: 'दिलेले उधार',
    totalExpenses: 'खर्च',
    netCash: 'रोखीची हालचाल',
    netCashSub: 'मिळालेले पैसे वजा खर्च. विक्री रोख मानली जात नाही.',
    expenseBreakdown: 'खर्चाचा तपशील',
    dailyTrend: 'विक्री आणि खर्च',
    topOutstanding: 'वसूल करायचे उधार',
    entriesInRange: 'नोंदी',
    editEntryTitle: 'नोंद सुधारा',
    delete: 'हटवा',
    confirmDelete: 'तुम्हाला खात्री आहे का?',
    save: 'जतन करा',
    note: 'टिप',
    undoSeconds: 'पूर्ववत करा ({n} सेकंद)',
    entryUpdated: 'नोंद अपडेट झाली.',
    entryDeleted: 'नोंद हटवली.',
    exportTitle: 'अहवाल डाउनलोड करा',
    downloadSales: 'विक्री CSV',
    downloadUdhaar: 'उधार CSV',
    downloadAll: 'सर्व काही CSV',
    noExpenses: 'या कालावधीत खर्च नाही.',
    noEntriesRange: 'या कालावधीत नोंद नाही.',
    noTrend: 'ट्रेंड पाहण्यासाठी काही नोंदी जतन करा.',
    closeMyDay: 'दिवस बंद करा',
    closeDaySub: 'दिवसअखेरचा छोटा सारांश. नोंदी नंतरही बदलू शकता.',
    closeDayButton: 'दिवस बंद करा',
    closeDayClosing: 'बंद होत आहे…',
    closeDayDone: 'दिवस बंद झाला. खाली सारांश पहा.',
    closeDayClosedAt: 'शेवटचे {time} ला बंद केले',
    closeDayEntries: 'आज {n} नोंदी',
    closeDayEmpty: 'आज अजून नोंद नाही. तरीही दिवस बंद करू शकता.',
    insightsTitle: 'काय ठळक आहे',
    insightBestDay: 'सर्वोत्तम विक्रीचा दिवस: {date}, {amount}.',
    insightAverageDay: 'रोजची सरासरी विक्री: {amount}.',
    insightTopExpense: 'सर्वात मोठा खर्च: {category}, {amount} ({percent}%).',
    insightCreditGiven: 'या कालावधीत नवीन उधार: {amount}.',
    shopProfile: 'दुकानाची माहिती',
    shopNameLabel: 'दुकानाचे नाव',
    shopPhoneLabel: 'फोन',
    shopAddressLabel: 'पत्ता',
    shopFooterLabel: 'तळटीप (फुटर)',
    saveProfile: 'प्रोफाइल जतन करा',
    profileSaved: 'दुकानाची माहिती जतन झाली.',
    billProfilePrompt: 'बिलावर दुकानाचे नाव दिसण्यासाठी सेटिंग्जमध्ये माहिती भरा.',
    openSettings: 'सेटिंग्ज उघडा',
    makeABill: 'बिल बनवा',
    bookkeepingMode: 'हिशोब',
    billTitle: 'बिल',
    billNumber: 'बिल #{no}',
    billDraft: 'मसुदा',
    billCustomer: 'ग्राहक',
    billItem: 'वस्तू',
    billQty: 'प्रमाण',
    billAmount: 'रक्कम',
    billTotal: 'एकूण',
    billPaid: 'रोख / जमा',
    billUdhaar: 'उधार',
    saveBill: 'बिल जतन करा',
    billSaved: 'बिल #{no} जतन झाले.',
    shareWhatsApp: 'WhatsApp वर पाठवा',
    printBill: 'प्रिंट / PDF जतन करा',
    copyBill: 'मजकूर कॉपी करा',
    billCopied: 'बिलाचा मजकूर कॉपी झाला.',
    pastBills: 'मागील बिले',
    openBill: 'उघडा',
    voidBill: 'रद्द करा',
    billVoided: 'रद्द (VOID)',
    confirmVoidBill: 'हे बिल रद्द करायचे का? यामुळे विक्री आणि उधार नोंद परत घेतली जाईल.',
    billVoidSuccess: 'बिल रद्द झाले.',
    noPastBills: 'अद्याप कोणतेही बिल नाही.',
    creditLimit: 'उधार मर्यादा',
    setCreditLimit: 'मर्यादा सेट करा',
    overLimitBadge: 'मर्यादेपेक्षा जास्त',
    creditLimitSaved: 'उधार मर्यादा जतन झाली.',
    deleteCustomer: 'ग्राहक हटवा',
    confirmDeleteCustomer: 'हा ग्राहक आणि त्यांच्या सर्व नोंदी हटवायच्या का?',
    customerDeleted: 'ग्राहक हटवला.',
    insightNoData: 'सारांश पाहण्यासाठी काही नोंदी जतन करा.',
    billsLabel: 'बिले',
    settings: 'सेटिंग्ज',
    language: 'भाषा',
    about: 'माहिती',
    aboutText:
      'हिशोबसाथी छोट्या दुकानांसाठी आवाजाने चालणारा हिशोब सहाय्यक आहे. तो विक्री, मिळालेले पैसे, ग्राहक उधार आणि खर्च नोंदवतो — साठा नाही.',
    demoDataOn: 'डेमो डेटा सुरू आहे',
    loadDemoData: 'डेमो डेटा लोड करा',
    removeDemoData: 'डेमो डेटा हटवा',
    demoBadge: 'डेमो',
    demoLoaded: 'डेमो डेटा लोड झाला.',
    demoRemoved: 'डेमो डेटा हटवला.',
    logout: 'लॉग आउट',
    logoutConfirm: 'या खात्यातून लॉग आउट करायचे?',
    version: 'हिशोबसाथी v{version} · फक्त हिशोब',
    close: 'बंद करा',
    cancel: 'रद्द करा',
    back: 'मागे',
    saveEntries: 'नोंदी जतन करा',
    editEntries: 'बदला',
    editTranscript: 'मी ऐकले ते बदला',
    checkTranscript: 'मी ऐकले ते तपासा',
    checkTranscriptHelp: 'चुकीचा शब्द किंवा रक्कम सुधारा, मग समजून घ्या दाबा.',
    doneEditing: 'झाले',
    removeEntry: 'नोंद काढा',
    retry: 'पुन्हा प्रयत्न करा',
    noName: 'नाव नाही',
    newCustomer: 'नवीन ग्राहक: {name}',
    uncertain: 'कृपया तपासा',
    didYouMean: 'तुमचा अर्थ होता का?',
    understoodTitle: 'मला हे समजले',
    understoodSub: 'प्रत्येक ओळ तपासा. जतन करा दाबेपर्यंत काहीही जतन होत नाही.',
    processing: 'तुमची नोंद समजून घेत आहोत…',
    typeTitle: 'तुमची नोंद टाइप करा',
    typeInstead: 'टाइप करा',
    understand: 'समजून घ्या',
    exampleLabel: 'उदाहरण पहा',
    voiceExample:
      'आज एकूण विक्री 6000 झाली, 5 बिले. रमेशला 2000 उधार, एका जुन्या ग्राहकाकडून 1000 मिळाले, वीज 1500.',
    listening: 'ऐकत आहोत…',
    tapToStop: 'थांबवण्यासाठी टॅप करा',
    silenceHint: '4 सेकंद शांतता नंतर आपोआप थांबेल.',
    voiceStartHint: 'सहज बोला — विक्री, उधार, मिळालेले पैसे किंवा खर्च.',
    startListening: 'बोलायला सुरुवात करा',
    voiceUnsupported: 'या ब्राउझरमध्ये आवाज समर्थित नाही.',
    voiceUnsupportedHelp:
      'काही हरकत नाही — खाली तुमची नोंद टाइप करा, अंगभूत पार्सर समजून घेईल.',
    voiceDenied: 'मायक्रोफोनची परवानगी बंद आहे.',
    voiceDeniedHelp:
      'ब्राउझर सेटिंग्जमध्ये माइक सुरू करा, किंवा खाली टाइप करा. पुन्हा माइकही दाबू शकता.',
    voiceNoSpeech: 'काही ऐकू आले नाही. पुन्हा बोला किंवा टाइप करा.',
    voiceError: 'आवाज अचानक थांबला.',
    speakCommands: 'बोलून आदेश द्या',
    commandHint: '“सेव्ह”, “बदला” किंवा “रद्द” म्हणा.',
    commandListening: 'ऐकत आहे… सेव्ह, बदला किंवा रद्द म्हणा.',
    commandNotUnderstood: 'आदेश समजला नाही. सेव्ह, बदला किंवा रद्द म्हणा.',
    readAloud: 'सहाय्यकाचा आवाज',
    readAloudSub:
      'बोलून दिली जाणारी उत्तरे ऑनलाइन आवाज सेवेद्वारे तयार होतात. उत्तरे शांत ठेवण्यासाठी हे बंद करा.',
    spokenAmount: '{amount} रुपये',
    voiceNatural: 'आवाज: नैसर्गिक',
    voiceBrowser: 'आवाज: ब्राउझर',
    voiceAutoDetected: '{language} मध्ये ऐकत आहोत',
    voiceAutoHint: 'ऐकण्यासाठी तुमची निवडलेली भाषा वापरली जाईल. ती सेटिंग्जमध्ये बदला.',
    dictationLabel: 'Wispr Flow सारखे डिक्टेशन टूल वापरत आहात? इथे टॅप करून बोला.',
    dictationPlaceholder: 'तुमची नोंद इथे टाइप किंवा बोला…',
    speechEngine: 'स्पीच इंजन: ब्राउज़र',
    send: 'पाठवा',
    wisprHelpToggle: 'Wispr Flow कसा वापरायचा?',
    wisprHelpSteps:
      '1. wispr.ai वरून Wispr Flow इंस्टॉल करा आणि ब्राउझरमध्ये परवानगी द्या.\n2. Wispr Flow मध्ये तुम्ही बोलत असलेली भाषा निवडा.\n3. वरील बॉक्स टॅप करा, Wispr चा माइक शॉर्टकट दाबा आणि बोला.\n4. इथे Send दाबा — त्यापूर्वी काहीही वाचले जात नाही.\n\nWispr Flow नाही? वरती दिलेला ब्राउझर माइक वापरा, किंवा स्वतः टाइप करा. दोन्ही कोणत्याही इंस्टॉलेशनशिवाय काम करतात.',
    voiceTryAgain: 'माइक पुन्हा सुरू करा',
    errorEmptyText: 'आधी काही बोला किंवा लिहा.',
    errorAmount: 'प्रत्येक ओळीत योग्य रक्कम भरा.',
    errorCustomer: 'उधारासाठी ग्राहकाचे नाव भरा.',
    errorSave: 'जतन होऊ शकले नाही. माहिती तपासून पुन्हा प्रयत्न करा.',
    reviewHint: 'जतन करण्यापूर्वी हायलाइट केलेल्या प्रश्नांची उत्तरे द्या.',
    saveSuccess: 'तुमच्या वहीत जतन झाले',
    savedSummary: (p) => `${p.n} नोंदी जतन झाल्या`,
    remainingAfterSave: (p) => `${p.name}: ${p.amount} वसूल करायचे बाकी आहे.`,
    recordAnother: 'अजून एक नोंदवा',
    backHome: 'होमवर जा',
    questionUnknownKind: 'ही रक्कम कशासाठी होती?',
    questionMissingAmount: '{item} ची रक्कम किती होती?',
    questionMissingSaleAmount: '{bills} बिलांची एकूण विक्री किती होती?',
    questionMissingCreditName: 'हे उधार कोणाचे आहे? ग्राहकाचे नाव भरा.',
    questionMissingPaymentName: 'पैसे कोणी दिले? नाव वगळूही शकता.',
    questionSimilarName: 'तुमचा अर्थ {name} आहे का?',
    questionExpenseCategory: 'हा खर्च कशासाठी होता?',
    questionAmbiguousDate: 'तुमचा अर्थ कोणत्या दिवसापासून आहे?',
    questionAmbiguousAmount: 'दोन रक्कम ऐकल्या. कोणती बरोबर आहे? ती निवडा किंवा योग्य रक्कम लिहा.',
    questionNothing:
      'यात विक्री, मिळालेले पैसे, उधार किंवा खर्च सापडला नाही. पुन्हा प्रयत्न करायचा?',
    kindSale: 'विक्री',
    kindPayment: 'मिळालेले पैसे',
    kindCredit: 'दिलेले उधार',
    kindExpense: 'खर्च',
    kindUnknown: 'तपासणी हवी',
    billCount: '{n} बिले',
    customer: 'ग्राहक',
    category: 'श्रेणी',
    dateLabel: 'तारीख',
    catElectricity: 'वीज',
    catRent: 'भाडे',
    catSalary: 'पगार',
    catTransport: 'प्रवास',
    catSupplies: 'साठा',
    catFood: 'जेवण',
    catPhone: 'फोन',
    catUtilities: 'गॅस-पाणी',
    catOther: 'इतर',
    newEntry: 'नवीन नोंद',
    entryType: 'प्रकार',
    amount: 'रक्कम',
    saving: 'जतन होत आहे…',
    setValue: 'लावा',
    noMatchingCustomers: 'असा ग्राहक नाही',
    languageUpdated: 'भाषा बदलली.',
    loggedOut: 'लॉग आउट झाले.',
    entriesCount: (p) => `${p.n} नोंदी`,
    customerCountText: (p) => `${p.n} ग्राहकांचे उधार बाकी आहे`,
  },
};

function dict(lang) {
  return MESSAGES[lang] || MESSAGES.en;
}

function t(lang, key, params = {}) {
  const messages = dict(lang);
  let value = messages[key];
  if (value === undefined) value = MESSAGES.en[key];
  if (value === undefined) return key;
  if (typeof value === 'function') return String(value(params));
  return String(value).replace(/\{(\w+)\}/g, (_, name) => (params[name] ?? ''));
}

function kindLabel(lang, kind) {
  const map = {
    sale: 'kindSale',
    payment: 'kindPayment',
    credit: 'kindCredit',
    expense: 'kindExpense',
    unknown: 'kindUnknown',
  };
  return t(lang, map[kind] || 'kindUnknown');
}

function categoryLabel(lang, category) {
  const map = {
    electricity: 'catElectricity',
    rent: 'catRent',
    salary: 'catSalary',
    transport: 'catTransport',
    supplies: 'catSupplies',
    food: 'catFood',
    phone: 'catPhone',
    utilities: 'catUtilities',
    other: 'catOther',
  };
  return t(lang, map[category] || 'catOther');
}

/* ------------------------------------------------------------------ */
/* spoken words                                                       */
/* ------------------------------------------------------------------ */

// 1–100. Index 0 is 1, index 99 is 100 (सौ).
const HINDI_WORDS = [
  'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस',
  'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस',
  'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस',
  'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस',
  'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
  'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ',
  'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर',
  'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी', 'अस्सी',
  'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी', 'नब्बे',
  'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे', 'सौ',
];

// 1–100. Index 0 is 1, index 99 is 100 (शंभर).
const MARATHI_WORDS = [
  'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ', 'दहा',
  'अकरा', 'बारा', 'तेरा', 'चौदा', 'पंधरा', 'सोळा', 'सतरा', 'अठरा', 'एकोणीस', 'वीस',
  'एकवीस', 'बावीस', 'तेवीस', 'चोवीस', 'पंचवीस', 'सव्वीस', 'सत्तावीस', 'अठ्ठावीस', 'एकोणतीस', 'तीस',
  'एकतीस', 'बत्तीस', 'तेत्तीस', 'चौतीस', 'पस्तीस', 'छत्तीस', 'सदतीस', 'अडतीस', 'एकोणचाळीस', 'चाळीस',
  'एक्केचाळीस', 'बेचाळीस', 'त्रेचाळीस', 'चव्वेचाळीस', 'पंचेचाळीस', 'सेचाळीस', 'सत्तेचाळीस', 'अठ्ठेचाळीस', 'एकोणपन्नास', 'पन्नास',
  'एक्कावन्न', 'बावन्न', 'त्रेपन्न', 'चौपन्न', 'पंचावन्न', 'छप्पन्न', 'सत्तावन्न', 'अठ्ठावन्न', 'एकोणसाठ', 'साठ',
  'एकसष्ट', 'बासष्ट', 'त्रेसष्ट', 'चौसष्ट', 'पासष्ट', 'सहासष्ट', 'सदसष्ट', 'अडुसष्ट', 'एकोणसत्तर', 'सत्तर',
  'एकहत्तर', 'बहत्तर', 'त्र्याहत्तर', 'चौऱ्याहत्तर', 'पंच्याहत्तर', 'शहात्तर', 'सत्याहत्तर', 'अठ्ठ्याहत्तर', 'एकोणऐंशी', 'ऐंशी',
  'एक्याऐंशी', 'ब्याऐंशी', 'त्र्याऐंशी', 'चौऱ्याऐंशी', 'पंच्याऐंशी', 'शहाऐंशी', 'सत्त्याऐंशी', 'अठ्ठ्याऐंशी', 'एकोणनव्वद', 'नव्वद',
  'एक्याण्णव', 'ब्याण्णव', 'त्र्याण्णव', 'चौऱ्याण्णव', 'पंच्याण्णव', 'शहाण्णव', 'सत्त्याण्णव', 'अठ्ठ्याण्णव', 'नव्व्याण्णव', 'शंभर',
];

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const MARATHI_HUNDREDS = ['', 'शंभर', 'दोनशे', 'तीनशे', 'चारशे', 'पाचशे', 'सहाशे', 'सातशे', 'आठशे', 'नऊशे'];

const SPOKEN_MAX = 9999999;

function englishBelowHundred(n) {
  if (n < 20) return EN_ONES[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return ones ? `${EN_TENS[tens]}-${EN_ONES[ones]}` : EN_TENS[tens];
}

function englishAmount(n) {
  if (n === 0) return 'zero';
  if (n === 1500) return 'one and a half thousand';
  if (n === 2500) return 'two and a half thousand';
  if (n === 150000) return 'one and a half lakh';
  if (n === 250000) return 'two and a half lakh';
  const parts = [];
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  if (lakh) parts.push(`${englishBelowHundred(lakh)} lakh`);
  if (thousand) parts.push(`${englishBelowHundred(thousand)} thousand`);
  if (hundred) parts.push(`${EN_ONES[hundred]} hundred`);
  if (rest) parts.push(englishBelowHundred(rest));
  return parts.join(' ');
}

function hindiAmount(n) {
  if (n === 0) return 'शून्य';
  if (n === 150) return 'डेढ़ सौ';
  if (n === 250) return 'ढाई सौ';
  if (n === 1500) return 'डेढ़ हज़ार';
  if (n === 2500) return 'ढाई हज़ार';
  if (n === 150000) return 'डेढ़ लाख';
  if (n === 250000) return 'ढाई लाख';
  const parts = [];
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  if (lakh) parts.push(`${HINDI_WORDS[lakh - 1]} लाख`);
  if (thousand) parts.push(`${HINDI_WORDS[thousand - 1]} हज़ार`);
  if (hundred) parts.push(`${HINDI_WORDS[hundred - 1]} सौ`);
  if (rest) parts.push(HINDI_WORDS[rest - 1]);
  return parts.join(' ');
}

function marathiAmount(n) {
  if (n === 0) return 'शून्य';
  if (n === 150) return 'दीडशे';
  if (n === 250) return 'अडीचशे';
  if (n === 1500) return 'दीड हजार';
  if (n === 2500) return 'अडीच हजार';
  if (n === 150000) return 'दीड लाख';
  if (n === 250000) return 'अडीच लाख';
  if (n === 100) return 'शंभर';
  const parts = [];
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  if (lakh) parts.push(`${MARATHI_WORDS[lakh - 1]} लाख`);
  if (thousand) parts.push(`${MARATHI_WORDS[thousand - 1]} हजार`);
  if (hundred) parts.push(hundred === 1 && rest ? 'एकशे' : MARATHI_HUNDREDS[hundred]);
  if (rest) parts.push(MARATHI_WORDS[rest - 1]);
  return parts.join(' ');
}

/** 0 – 99,99,999 in everyday words for the chosen language. */
function amountInWords(lang, amount) {
  const raw = Math.round(Number(amount) || 0);
  const n = Math.min(SPOKEN_MAX, Math.max(0, raw));
  if (lang === 'hi') return hindiAmount(n);
  if (lang === 'mr') return marathiAmount(n);
  return englishAmount(n);
}

const SPOKEN = {
  en: {
    sale: (p) => `${p.amount} sale`,
    credit: (p) => (p.name ? `${p.name} ko ${p.amount} udhaar` : `${p.amount} udhaar`),
    payment: (p) => (p.name ? `${p.name} se ${p.amount} mile` : `${p.amount} mile`),
    expense: (p) => `${p.category} ${p.amount}`,
    unknown: (p) => p.amount,
    saveAsk: 'Save?',
    saved: 'Done.',
    remaining: (p) => `${p.name} has ${p.amount} udhaar left.`,
    questions: {
      unknown_kind: 'What was this amount for?',
      missing_amount: 'What was the amount?',
      missingSaleAmount: 'How much was the sale?',
      missingCreditName: 'Whose udhaar is this?',
      missingPaymentName: 'Who gave the money?',
      similarName: (name) => (name ? `Did you mean ${name}?` : 'Is this the right name?'),
      expense_category: 'What was this expense for?',
      ambiguous_date: 'Which day did you mean?',
      ambiguous_amount: 'Which amount is correct?',
      nothing_understood: "I didn't catch that. Please say it again.",
    },
  },
  hi: {
    sale: (p) => `${p.amount} की बिक्री`,
    credit: (p) => (p.name ? `${p.name} को ${p.amount} उधार` : `${p.amount} उधार`),
    payment: (p) => (p.name ? `${p.name} से ${p.amount} मिले` : `${p.amount} मिले`),
    expense: (p) => `${p.category} ${p.amount}`,
    unknown: (p) => p.amount,
    saveAsk: 'सेव करूँ?',
    saved: 'हो गया।',
    remaining: (p) => `${p.name} का ${p.amount} उधार बाकी है।`,
    questions: {
      unknown_kind: 'यह रकम किस चीज़ की थी?',
      missing_amount: 'रकम कितनी थी?',
      missingSaleAmount: 'बिक्री कितने की हुई?',
      missingCreditName: 'किसको उधार दिया?',
      missingPaymentName: 'किसने पैसे दिए?',
      similarName: (name) => (name ? `${name} सही नाम है?` : 'नाम सही है?'),
      expense_category: 'खर्च किस चीज़ का था?',
      ambiguous_date: 'कौन सा दिन?',
      ambiguous_amount: 'कौन सी रकम सही है?',
      nothing_understood: 'कुछ समझ नहीं आया। फिर बोलिए।',
    },
  },
  mr: {
    sale: (p) => `${p.amount}ची विक्री`,
    credit: (p) => (p.name ? `${p.name}ला ${p.amount} उधार` : `${p.amount} उधार`),
    payment: (p) => (p.name ? `${p.name}कडून ${p.amount} मिळाले` : `${p.amount} मिळाले`),
    expense: (p) => `${p.category} ${p.amount}`,
    unknown: (p) => p.amount,
    saveAsk: 'जतन करू?',
    saved: 'झालं.',
    remaining: (p) => `${p.name}चं ${p.amount} उधार बाकी आहे.`,
    questions: {
      unknown_kind: 'ही रक्कम कशासाठी होती?',
      missing_amount: 'रक्कम किती होती?',
      missingSaleAmount: 'विक्री किती झाली?',
      missingCreditName: 'कोणाला उधार दिला?',
      missingPaymentName: 'कोणी पैसे दिले?',
      similarName: (name) => (name ? `${name} हे नाव बरोबर आहे का?` : 'नाव बरोबर आहे का?'),
      expense_category: 'खर्च कशासाठी होता?',
      ambiguous_date: 'कोणता दिवस?',
      ambiguous_amount: 'कोणती रक्कम बरोबर?',
      nothing_understood: 'काही समजलं नाही. पुन्हा बोला.',
    },
  },
};

function spokenEntry(lang, entry) {
  const table = SPOKEN[lang] || SPOKEN.en;
  const amount = amountInWords(lang, entry.amount);
  const name = String(entry.partyName || '').trim();
  if (entry.kind === 'sale') return table.sale({ amount });
  if (entry.kind === 'credit') return table.credit({ amount, name });
  if (entry.kind === 'payment') return table.payment({ amount, name });
  if (entry.kind === 'expense') {
    return table.expense({ amount, category: categoryLabel(lang, entry.category) });
  }
  return table.unknown({ amount });
}

/** One or two short sentences, then "Save?" — never the raw screen text. */
function spokenDraft(lang, entries) {
  const table = SPOKEN[lang] || SPOKEN.en;
  const parts = (entries || []).map((entry) => spokenEntry(lang, entry)).filter(Boolean);
  if (!parts.length) return '';
  return `${parts.join(', ')}. ${table.saveAsk}`;
}

function spokenSaved(lang, saved, balances = []) {
  const table = SPOKEN[lang] || SPOKEN.en;
  const lines = [table.saved];
  const seen = new Set();
  for (const entry of saved || []) {
    if (!entry || !entry.customerId || seen.has(entry.customerId)) continue;
    seen.add(entry.customerId);
    const balance = (balances || []).find((row) => row && row.id === entry.customerId);
    if (balance && Number(balance.outstanding) > 0) {
      lines.push(
        table.remaining({
          name: balance.name,
          amount: amountInWords(lang, balance.outstanding),
        })
      );
    }
  }
  return lines.join(' ');
}

function spokenQuestion(lang, question) {
  const table = (SPOKEN[lang] || SPOKEN.en).questions;
  const key = question && question.key;
  const params = (question && question.params) || {};
  if (key === 'missing_amount') {
    return params.bills ? table.missingSaleAmount : table.missing_amount;
  }
  if (key === 'missing_customer_name') {
    return params.role === 'payment' ? table.missingPaymentName : table.missingCreditName;
  }
  if (key === 'similar_name') return table.similarName(params.name || '');
  return table[key] || '';
}

/** One short sentence for an Ask answer, numbers spoken as words. */
function spokenAnswer(lang, text) {
  const devanagari = '०१२३४५६७८९';
  const cleaned = String(text || '')
    .replace(/₹/g, '')
    .replace(/[०-९]/g, (digit) => String(devanagari.indexOf(digit)))
    .trim();
  if (!cleaned) return '';
  const first = cleaned.match(/^[^.!?।]*[.!?।]?/);
  let sentence = (first ? first[0] : cleaned).trim();
  if (!sentence) return '';
  sentence = sentence.replace(/\d[\d,]*(?:\.\d+)?/g, (match) =>
    amountInWords(lang, Number(match.replace(/,/g, '')))
  );
  return sentence.slice(0, 160);
}

function formatMoney(amount) {
  const n = Number(amount) || 0;
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n)}`;
}

function formatNumber(amount) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(amount) || 0);
}

/** Polite one-message reminder. Plain text only, never escapes or adds records. */
function reminderMessage(lang, name, amount) {
  const cleanName = String(name || '')
    .replace(/\s+/g, ' ')
    .trim();
  return t(lang, 'reminderText', {
    name: cleanName || t(lang, 'customer'),
    amount: formatMoney(amount),
  });
}

function toDate(iso) {
  if (!iso) return null;
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

function formatDate(lang, iso, options = {}) {
  const date = toDate(iso);
  if (!date) return iso || '';
  return new Intl.DateTimeFormat((LANG_INFO[lang] || LANG_INFO.en).locale, {
    day: 'numeric',
    month: options.long ? 'long' : 'short',
    year: options.year === false ? undefined : 'numeric',
    weekday: options.weekday ? 'short' : undefined,
    timeZone: 'UTC',
  }).format(date);
}

function formatDateLong(lang, iso) {
  return formatDate(lang, iso, { long: true, weekday: true });
}

function formatMonthDay(lang, iso) {
  const date = toDate(iso);
  if (!date) return iso || '';
  return new Intl.DateTimeFormat((LANG_INFO[lang] || LANG_INFO.en).locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

function localIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function greetingKey() {
  const hour = new Date().getHours();
  if (hour < 12) return 'greetMorning';
  if (hour < 17) return 'greetAfternoon';
  return 'greetEvening';
}

export {
  LANG_INFO,
  MESSAGES,
  t,
  kindLabel,
  categoryLabel,
  amountInWords,
  spokenEntry,
  spokenDraft,
  spokenSaved,
  spokenQuestion,
  spokenAnswer,
  reminderMessage,
  formatMoney,
  formatNumber,
  formatDate,
  formatDateLong,
  formatMonthDay,
  localIsoDate,
  greetingKey,
};
