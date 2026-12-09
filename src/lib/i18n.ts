export type Lang = "en" | "ar";

const en = {
  appName: "Catch Check",
  home: "Home",
  fish: "Fish",
  camera: "Check",
  trips: "Trips",
  settings: "Settings",

  chooseLanguage: "Choose your language",
  consentTitle: "Save your trips?",
  consentBody:
    "We keep your trips on this phone. We also count anonymous answers, never your name, number, location or photos.",
  agree: "Yes, save",
  notNow: "Not now",

  today: "Today",
  kept: "kept",
  of: "/",
  checkAFish: "Check a fish",
  recent: "Recent checks",
  noChecks: "Your checks will show here.",

  searchFish: "Search fish",
  minSize: "Min size",
  perDay: "Per day",
  noLimit: "None",
  protectedLabel: "Protected",
  bannedFrom2027: "Banned from 2027",

  takePhoto: "Take a photo",
  typeLength: "Type the length",
  tapZero: "Tap 0 on the ruler",
  tapMark: (cm: number) => `Tap ${cm} cm on the ruler`,
  tapNose: "Tap the nose",
  tapTail: "Tap the tail tip",
  undo: "Undo",
  next: "Next",
  whichFish: "Which fish?",
  length: "Length",
  cm: "cm",
  check: "Check",

  KEEP: "KEEP",
  RELEASE: "RELEASE",
  PROTECTED: "PROTECTED",
  LIMIT: "LIMIT REACHED",
  CLOSED: "CLOSED SEASON",
  reasonMin: (cm: number) => `Minimum ${cm} cm`,
  reasonLimit: (n: number) => `Limit ${n} a day`,
  reasonProtected: "Do not keep",
  reasonLeft: (n: number) => (n === 0 ? "Last one allowed today" : `${n} more allowed today`),
  reasonOk: "Legal size",
  keepIt: "Keep it",
  releaseIt: "Release it",
  wouldYou: "Would you have kept it?",
  yes: "Yes",
  no: "No",
  thanks: "Thank you",
  done: "Done",

  tripsTitle: "Trips",
  noTrips: "Fish you keep will show here.",
  fishKept: (n: number) => (n === 1 ? "1 fish" : `${n} fish`),
  copyReport: "Copy catch report",
  copied: "Copied",
  reportNote: "Draft for your EAD catch report. Not an official EAD form.",
  reportTitle: "Recreational fishing trip",
  reportTotal: "Total kept",

  language: "Language",
  demoMode: "Demo mode",
  demoHint: "Sample trips. Never counted.",
  saveTrips: "Save trips and share anonymous answers",
  rulesPrivacy: "Rules & Privacy",
  clearData: "Clear my data",
  confirmClear: "Delete all trips and checks on this phone?",
};

type Dict = typeof en;

const ar: Dict = {
  appName: "فحص الصيد",
  home: "الرئيسية",
  fish: "الأسماك",
  camera: "افحص",
  trips: "الرحلات",
  settings: "الإعدادات",

  chooseLanguage: "اختر لغتك",
  consentTitle: "حفظ رحلاتك؟",
  consentBody:
    "نحفظ رحلاتك على هذا الهاتف فقط. ونعدّ الإجابات دون اسمك أو رقمك أو موقعك أو صورك.",
  agree: "نعم، احفظ",
  notNow: "ليس الآن",

  today: "اليوم",
  kept: "محتفظ بها",
  of: "من",
  checkAFish: "افحص سمكة",
  recent: "آخر الفحوص",
  noChecks: "ستظهر فحوصك هنا.",

  searchFish: "ابحث عن سمكة",
  minSize: "الحد الأدنى",
  perDay: "يومياً",
  noLimit: "لا يوجد",
  protectedLabel: "محمية",
  bannedFrom2027: "ممنوعة من 2027",

  takePhoto: "التقط صورة",
  typeLength: "اكتب الطول",
  tapZero: "المس الصفر على المسطرة",
  tapMark: (cm: number) => `المس ${cm} سم على المسطرة`,
  tapNose: "المس رأس السمكة",
  tapTail: "المس طرف الذيل",
  undo: "تراجع",
  next: "التالي",
  whichFish: "ما نوع السمكة؟",
  length: "الطول",
  cm: "سم",
  check: "افحص",

  KEEP: "احتفظ بها",
  RELEASE: "أطلقها",
  PROTECTED: "محمية",
  LIMIT: "بلغت الحد",
  CLOSED: "موسم مغلق",
  reasonMin: (cm: number) => `الحد الأدنى ${cm} سم`,
  reasonLimit: (n: number) => `الحد ${n} يومياً`,
  reasonProtected: "لا تحتفظ بها",
  reasonLeft: (n: number) => (n === 0 ? "هذه آخر سمكة مسموحة اليوم" : `يسمح لك بـ ${n} أخرى اليوم`),
  reasonOk: "حجم قانوني",
  keepIt: "سأحتفظ بها",
  releaseIt: "سأطلقها",
  wouldYou: "هل كنت ستحتفظ بها؟",
  yes: "نعم",
  no: "لا",
  thanks: "شكراً لك",
  done: "تم",

  tripsTitle: "الرحلات",
  noTrips: "ستظهر هنا الأسماك التي تحتفظ بها.",
  fishKept: (n: number) => (n === 1 ? "سمكة واحدة" : `${n} سمكة`),
  copyReport: "انسخ تقرير الصيد",
  copied: "تم النسخ",
  reportNote: "مسودة لتقرير الصيد إلى هيئة البيئة. ليست نموذجاً رسمياً.",
  reportTitle: "رحلة صيد ترفيهي",
  reportTotal: "المجموع",

  language: "اللغة",
  demoMode: "وضع العرض",
  demoHint: "رحلات تجريبية لا تُحتسب.",
  saveTrips: "حفظ الرحلات ومشاركة إجابات مجهولة",
  rulesPrivacy: "القوانين والخصوصية",
  clearData: "حذف بياناتي",
  confirmClear: "حذف كل الرحلات والفحوص من هذا الهاتف؟",
};

export const DICT: Record<Lang, Dict> = { en, ar };
export type { Dict };

export function formatDate(iso: string, lang: Lang) {
  const d = new Date(iso + "T12:00:00+04:00");
  return d.toLocaleDateString(lang === "ar" ? "ar-AE" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
}
