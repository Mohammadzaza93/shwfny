import { TRACKS, OPP_TYPES } from "../data.js";

export const LS_KEYS = {
  profiles: "shwfny_profiles",
  opportunities: "shwfny_opportunities",
  applications: "shwfny_applications",
  mentorRequests: "shwfny_mentor_requests",
  activity: "shwfny_activity",
  favorites: "shwfny_favorites",
  drafts: "shwfny_drafts",
  theme: "shwfny_theme",
};

export const APP_STATUSES = {
  sent: "أُرسل",
  review: "قيد المراجعة",
  interview: "مقابلة",
  accepted: "مقبول",
  rejected: "مرفوض",
};

let idCounter = 0;
export function makeId(prefix) {
  idCounter += 1;
  return (
    prefix +
    Date.now().toString(36) +
    "-" +
    idCounter +
    "-" +
    Math.random().toString(36).slice(2, 8)
  );
}

export function cleanString(value, max = 500) {
  return String(value == null ? "" : value).trim().slice(0, max);
}

export function cleanStringArray(value, maxItems = 12, maxLen = 60) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    const s = cleanString(item, maxLen);
    if (s && !out.includes(s) && out.length < maxItems) out.push(s);
  }
  return out;
}

const isObject = (v) => v && typeof v === "object";
const validDate = (v) => (Number.isNaN(Date.parse(v)) ? new Date().toISOString() : v);
export const isSafeLink = (v) => /^https?:\/\/[^\s]+$/i.test(cleanString(v, 300));

/* تطبيع البيانات المحلية: عنصر تالف أو من نسخة قديمة لا يجب أن يكسر التطبيق */
export function normalizeProfiles(items) {
  const seen = new Set();
  return (Array.isArray(items) ? items : [])
    .filter(isObject)
    .map((p) => {
      let id = cleanString(p.id, 80);
      if (!id || seen.has(id)) id = makeId("user-p");
      seen.add(id);
      const rating = Number(p.rating);
      return {
        id,
        demo: false,
        name: cleanString(p.name, 60),
        track: TRACKS[p.track] ? p.track : "solar",
        city: cleanString(p.city, 40),
        title: cleanString(p.title, 80),
        skills: cleanStringArray(p.skills, 8, 30),
        sample: cleanString(p.sample, 300),
        link: isSafeLink(p.link) ? cleanString(p.link, 300) : "",
        badges: ["بانتظار التحقق"],
        rating: Number.isFinite(rating) && rating > 0 ? Math.min(rating, 5) : null,
        tasks: Math.max(0, parseInt(p.tasks, 10) || 0),
      };
    })
    .filter((p) => p.name && p.title);
}

export function normalizeOpportunities(items) {
  const seen = new Set();
  return (Array.isArray(items) ? items : [])
    .filter(isObject)
    .map((o) => {
      let id = cleanString(o.id, 80);
      if (!id || seen.has(id)) id = makeId("user-o");
      seen.add(id);
      return {
        id,
        demo: false,
        title: cleanString(o.title, 90),
        type: OPP_TYPES[o.type] ? o.type : "trial",
        track: TRACKS[o.track] ? o.track : "solar",
        city: cleanString(o.city, 40),
        pay: cleanString(o.pay, 60),
        org: cleanString(o.org, 70),
        desc: cleanString(o.desc, 500),
      };
    })
    .filter((o) => o.title && o.org);
}

export function normalizeApplications(items) {
  return (Array.isArray(items) ? items : [])
    .filter(isObject)
    .map((a) => ({
      id: cleanString(a.id, 80) || makeId("user-a"),
      status: APP_STATUSES[a.status] ? a.status : "sent",
      opportunityId: cleanString(a.opportunityId, 80),
      opportunityTitle: cleanString(a.opportunityTitle, 90),
      name: cleanString(a.name, 60),
      contact: cleanString(a.contact, 80),
      message: cleanString(a.message, 600),
      at: validDate(a.at),
    }))
    .filter((a) => a.opportunityId && a.name && a.contact);
}

export function normalizeMentorRequests(items) {
  return (Array.isArray(items) ? items : [])
    .filter(isObject)
    .map((r) => ({
      mentorId: cleanString(r.mentorId, 80),
      mentorName: cleanString(r.mentorName, 80),
      name: cleanString(r.name, 60),
      goal: cleanString(r.goal, 400),
      at: validDate(r.at),
    }))
    .filter((r) => r.mentorId && r.name);
}

export function normalizeActivity(items) {
  return (Array.isArray(items) ? items : [])
    .filter((a) => isObject(a) && cleanString(a.text, 200))
    .map((a) => ({ text: cleanString(a.text, 200), at: validDate(a.at) }))
    .slice(0, 30);
}

export function normalizeFavorites(items) {
  return cleanStringArray(items, 300, 100);
}

export function loadLocal(key, normalize) {
  try {
    const raw = localStorage.getItem(key);
    return normalize(raw ? JSON.parse(raw) : []);
  } catch {
    return normalize([]);
  }
}

export function saveLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* تطبيع عربي للبحث والمقارنة */
export function normalizeArabic(value) {
  return String(value == null ? "" : value)
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .toLowerCase()
    .trim();
}

const SEARCH_SYNONYMS = [
  ["مونت", "video editing montage"],
  ["تصميم", "design"],
  ["هويه بصريه", "branding logo"],
  ["محتوي", "content"],
  ["طاقه شمسيه", "solar"],
  ["بطاريات", "batteries battery"],
  ["انفرتر", "inverter"],
  ["الكترونيات", "electronics"],
  ["تمديدات", "wiring electrical"],
];

export function matchesSearch(haystack, query) {
  const hay = normalizeArabic(haystack);
  const q = normalizeArabic(query);
  if (!q) return true;
  if (hay.includes(q)) return true;
  return SEARCH_SYNONYMS.some(([ar, en]) => {
    const tokens = en.split(" ");
    const queryIsEnglish = tokens.some((t) => q.includes(t));
    const hayHasEnglish = tokens.some((t) => hay.includes(t));
    return (queryIsEnglish && hay.includes(ar)) || (q.includes(ar) && hayHasEnglish);
  });
}

export function isValidContact(value) {
  const v = normalizeArabic(value);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return true;
  const digits = v.replace(/[^0-9]/g, "");
  return digits.length >= 7 && digits.length <= 15 && /^[+0-9][0-9\s-]*$/.test(v);
}

export function isValidPay(value) {
  const v = normalizeArabic(value);
  if (/مجاني|بدون اجر|بلا اجر|تطوع/.test(v)) return false;
  const numbers = v.match(/[0-9]+(?:[.,][0-9]+)?/g);
  return Boolean(numbers?.some((n) => parseFloat(n.replace(",", ".")) > 0));
}

export function payValue(pay) {
  const nums = normalizeArabic(pay).match(/[0-9]+(?:[.,][0-9]+)?/g) || [];
  return Math.max(0, ...nums.map((n) => parseFloat(n.replace(",", "."))));
}

export function cleanCity(value) {
  return String(value || "").replace(/[.,،؛:]+$/g, "").replace(/\s+/g, " ").trim();
}

export function arabicCountLabel(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return few;
  return many;
}

export function initials(name) {
  const parts = String(name || "؟").trim().split(/\s+/);
  return (parts[0]?.[0] || "؟") + (parts[1]?.[0] || "");
}

export function avatarHue(name) {
  let sum = 0;
  for (const ch of String(name || "")) sum += ch.charCodeAt(0);
  return sum % 4;
}
