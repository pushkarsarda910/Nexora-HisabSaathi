'use strict';

const LOCALES = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

const strings = {
  en: {
    today: 'today',
    yesterday: 'yesterday',
    parso: 'the day before yesterday',
    thisWeek: 'this week',
    lastWeek: 'last week',
    thisMonth: 'this month',
    lastMonth: 'last month',
    thisYear: 'this year',
    date: 'that day',
    sales: (period, amount, bills) =>
      `${period} sales: ${amount}${bills ? ` · ${bills} bills` : ''}.`,
    expenses: (period, amount) => `${period} expenses: ${amount}.`,
    payments: (period, amount) => `${period} payments received: ${amount}.`,
    credit: (period, amount) => `${period} credit given: ${amount}.`,
    bills: (period, count, amount) =>
      `${period}: ${count} bills${amount ? `, sales ${amount}` : ''}.`,
    outstanding: (amount, customers) =>
      customers > 0
        ? `${amount} is pending from ${customers} customer${customers === 1 ? '' : 's'}.`
        : 'No udhaar is pending. Everyone is settled.',
    customerOwes: (name, amount) => `${name} has ${amount} pending to pay you.`,
    customerRemaining: (name, amount) => `${name}: ${amount} remaining to collect.`,
    outstandingList: (list, count) =>
      `Udhaar pending: ${list}.${count > 5 ? ' And more.' : ''}`,
    customerSettled: (name) => `${name}'s account is settled.`,
    customerPaid: (name, amount) => `${name} has paid ${amount} so far.`,
    customerCredit: (name, amount) => `You gave ${name} ${amount} as credit.`,
    customerExtra: (name, amount) => `${name} has paid ${amount} more than the credit given.`,
    summary: (sales, payments, expenses, outstanding) =>
      `Today — sales ${sales}, payments received ${payments}, expenses ${expenses}. Total udhaar to collect: ${outstanding}.`,
    summaryRange: (period, sales, payments, expenses, outstanding) =>
      `${period} — sales ${sales}, payments received ${payments}, expenses ${expenses}. Total udhaar to collect: ${outstanding}.`,
    customerCount: (count) =>
      count > 0
        ? `${count} customer${count === 1 ? '' : 's'} have pending udhaar.`
        : 'No customer has pending udhaar.',
    noEntries: 'I could not find any entries for that period yet.',
    fallback:
      'I can answer questions about sales, expenses, payments and udhaar from your saved books. Try “Aaj ki bikri kitni hai?” or “Ramesh ka udhaar kitna hai?”',
    range: (from, to) => (from === to ? from : `${from} to ${to}`),
  },
  hi: {
    today: 'आज',
    yesterday: 'कल',
    parso: 'परसों',
    thisWeek: 'इस हफ्ते',
    lastWeek: 'पिछले हफ्ते',
    thisMonth: 'इस महीने',
    lastMonth: 'पिछले महीने',
    thisYear: 'इस साल',
    date: 'उस दिन',
    sales: (period, amount, bills) =>
      `${period} की बिक्री: ${amount}${bills ? ` · ${bills} बिल` : ''}।`,
    expenses: (period, amount) => `${period} का खर्च: ${amount}।`,
    payments: (period, amount) => `${period} में मिला पैसा: ${amount}।`,
    credit: (period, amount) => `${period} दिया गया उधार: ${amount}।`,
    bills: (period, count, amount) =>
      `${period}: ${count} बिल${amount ? `, बिक्री ${amount}` : ''}।`,
    outstanding: (amount, customers) =>
      customers > 0
        ? `${customers} ग्राहकों से ${amount} वसूलना बाकी है।`
        : 'कोई उधार बाकी नहीं है। सब हिसाब चुकता है।',
    customerOwes: (name, amount) => `${name} से ${amount} लेना बाकी है।`,
    customerRemaining: (name, amount) => `${name}: ${amount} वसूलना बाकी है।`,
    outstandingList: (list, count) =>
      `उधार बाकी: ${list}।${count > 5 ? ' और भी हैं।' : ''}`,
    customerSettled: (name) => `${name} का हिसाब चुकता है।`,
    customerPaid: (name, amount) => `${name} अब तक ${amount} दे चुका है।`,
    customerCredit: (name, amount) => `${name} को ${amount} का उधार दिया गया है।`,
    customerExtra: (name, amount) => `${name} ने उधार से ${amount} ज्यादा दे दिया है।`,
    summary: (sales, payments, expenses, outstanding) =>
      `आज — बिक्री ${sales}, मिला पैसा ${payments}, खर्च ${expenses}। कुल वसूलने वाला उधार: ${outstanding}।`,
    summaryRange: (period, sales, payments, expenses, outstanding) =>
      `${period} — बिक्री ${sales}, मिला पैसा ${payments}, खर्च ${expenses}। कुल वसूलने वाला उधार: ${outstanding}।`,
    customerCount: (count) =>
      count > 0 ? `${count} ग्राहकों का उधार बाकी है।` : 'किसी ग्राहक का उधार बाकी नहीं है।',
    noEntries: 'इस अवधि के लिए अभी कोई एंट्री नहीं मिली।',
    fallback:
      'मैं आपकी सेव की हुई बही से बिक्री, खर्च, मिले पैसे और उधार के सवालों के जवाब दे सकता हूं। पूछें “आज की बिक्री कितनी है?” या “रमेश का उधार कितना है?”',
    range: (from, to) => (from === to ? from : `${from} से ${to}`),
  },
  mr: {
    today: 'आज',
    yesterday: 'काल',
    parso: 'परवा',
    thisWeek: 'या आठवड्यात',
    lastWeek: 'मागील आठवड्यात',
    thisMonth: 'या महिन्यात',
    lastMonth: 'मागील महिन्यात',
    thisYear: 'या वर्षी',
    date: 'त्या दिवशी',
    sales: (period, amount, bills) =>
      `${period}ची विक्री: ${amount}${bills ? ` · ${bills} बिले` : ''}.`,
    expenses: (period, amount) => `${period}चा खर्च: ${amount}.`,
    payments: (period, amount) => `${period} मिळालेले पैसे: ${amount}.`,
    credit: (period, amount) => `${period} दिलेले उधार: ${amount}.`,
    bills: (period, count, amount) =>
      `${period}: ${count} बिले${amount ? `, विक्री ${amount}` : ''}.`,
    outstanding: (amount, customers) =>
      customers > 0
        ? `${customers} ग्राहकांकडून ${amount} वसूल करायचे आहेत.`
        : 'कोणतेही उधार बाकी नाही. सगळ्यांचा हिशोब चुकता आहे.',
    customerOwes: (name, amount) => `${name} कडून ${amount} येणे आहे.`,
    customerRemaining: (name, amount) => `${name}: ${amount} वसूल करायचे बाकी आहे.`,
    outstandingList: (list, count) =>
      `उधार बाकी: ${list}.${count > 5 ? ' आणखी आहेत.' : ''}`,
    customerSettled: (name) => `${name} यांचा हिशोब चुकता आहे.`,
    customerPaid: (name, amount) => `${name} यांनी आतापर्यंत ${amount} दिले आहेत.`,
    customerCredit: (name, amount) => `${name} यांना ${amount} उधार दिले आहे.`,
    customerExtra: (name, amount) => `${name} यांनी उधारापेक्षा ${amount} जास्त दिले आहे.`,
    summary: (sales, payments, expenses, outstanding) =>
      `आज — विक्री ${sales}, मिळालेले पैसे ${payments}, खर्च ${expenses}. एकूण वसूल करायचे उधार: ${outstanding}.`,
    summaryRange: (period, sales, payments, expenses, outstanding) =>
      `${period} — विक्री ${sales}, मिळालेले पैसे ${payments}, खर्च ${expenses}. एकूण वसूल करायचे उधार: ${outstanding}.`,
    customerCount: (count) =>
      count > 0 ? `${count} ग्राहकांचे उधार बाकी आहे.` : 'कोणत्याही ग्राहकाचे उधार बाकी नाही.',
    noEntries: 'या कालावधीसाठी अजून कोणतीही नोंद नाही.',
    fallback:
      'मी तुमच्या जमा केलेल्या वहीतून विक्री, खर्च, मिळालेले पैसे आणि उधारीबद्दल उत्तर देऊ शकतो. विचारा “आजची विक्री किती आहे?” किंवा “रमेशचे उधार किती आहे?”',
    range: (from, to) => (from === to ? from : `${from} ते ${to}`),
  },
};

function langOf(lang) {
  return strings[lang] ? lang : 'en';
}

function formatMoney(amount) {
  const n = Number(amount) || 0;
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n)}`;
}

function formatDate(dateIso, lang) {
  try {
    const [y, m, d] = dateIso.split('-').map(Number);
    return new Intl.DateTimeFormat(LOCALES[langOf(lang)], {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, d)));
  } catch {
    return dateIso;
  }
}

module.exports = { strings, langOf, formatMoney, formatDate, LOCALES };
