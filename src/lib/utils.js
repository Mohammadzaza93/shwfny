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
  recent: "shwfny_recent",
  fontSize: "shwfny_font_size",
  savedSearches: "shwfny_saved_searches",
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
  ["نجار", "carpentry woodwork"],
  ["دهان", "painting painter"],
  ["بلاط", "tiling tiles"],
  ["سباك", "plumbing plumber"],
  ["برمجه", "programming coding developer"],
  ["شبكات", "networking networks"],
  ["دعم فني", "technical support it support"],
  ["خياط", "sewing tailor"],
  ["حلاق", "barber haircut"],
  ["حلويات", "sweets desserts baking"],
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

export function normalizeRecent(items) {
  const seen = new Set();
  return (Array.isArray(items) ? items : [])
    .filter((r) => isObject(r) && (r.kind === "profile" || r.kind === "opportunity"))
    .map((r) => ({
      kind: r.kind,
      id: cleanString(r.id, 80),
      title: cleanString(r.title, 90),
      at: validDate(r.at),
    }))
    .filter((r) => {
      const key = `${r.kind}:${r.id}`;
      if (!r.id || !r.title || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}

/* اكتمال ملف المهارة: ما الذي ينقصه ليقنع صاحب عمل؟ */
export function profileCompleteness(profile) {
  const checks = [
    { ok: Boolean(profile?.name && profile?.title && profile?.city), label: "الاسم والعنوان والمدينة" },
    { ok: (profile?.skills || []).length >= 3, label: "3 مهارات على الأقل" },
    { ok: cleanString(profile?.sample, 300).length >= 40, label: "نموذج عمل مفصّل (40 حرفاً+)" },
    { ok: isSafeLink(profile?.link), label: "رابط نموذج عمل" },
    { ok: (profile?.badges || []).some((b) => b !== "بانتظار التحقق"), label: "شارة تحقق" },
  ];
  const done = checks.filter((c) => c.ok).length;
  return {
    score: Math.round((done / checks.length) * 100),
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}

/* درجة تطابق ملف مهارة مع فرصة: مسار + مكان + مهارات مذكورة في الفرصة */
export function matchScore(profile, opportunity) {
  if (!profile || !opportunity) return null;
  let score = 0;
  const reasons = [];
  if (profile.track === opportunity.track) {
    score += 40;
    reasons.push("نفس المسار");
  }
  if (opportunity.city === "عن بُعد" || normalizeArabic(profile.city) === normalizeArabic(opportunity.city)) {
    score += 20;
    reasons.push(opportunity.city === "عن بُعد" ? "عمل عن بُعد" : "نفس المدينة");
  }
  const haystack = normalizeArabic(
    [opportunity.title, opportunity.desc, opportunity.org].join(" ")
  );
  const skills = profile.skills || [];
  const matched = skills.filter((skill) => {
    const normalized = normalizeArabic(skill);
    const firstWord = normalized.split(" ")[0];
    return haystack.includes(normalized) || (firstWord.length > 3 && haystack.includes(firstWord));
  });
  if (skills.length) {
    score += Math.round((Math.min(matched.length, 4) / Math.min(skills.length, 4)) * 40);
  }
  if (matched.length) reasons.push(`مهارات مطابقة: ${matched.join("، ")}`);
  return { score: Math.min(score, 100), reasons, matchedSkills: matched };
}

export function normalizeSavedSearches(items) {
  return (Array.isArray(items) ? items : [])
    .filter((x) => isObject(x) && (x.kind === "talents" || x.kind === "opportunities"))
    .map((x) => ({
      id: cleanString(x.id, 80) || makeId("search"),
      kind: x.kind,
      label: cleanString(x.label, 80),
      filter: isObject(x.filter) ? x.filter : {},
      at: validDate(x.at),
    }))
    .filter((x) => x.label)
    .slice(0, 12);
}

/* مهارات مطلوبة في الفرص ولا يملكها الملف بعد، مرتبة بالأكثر طلباً */
export function skillGaps(profile, opportunities) {
  if (!profile) return [];
  const mine = new Set((profile.skills || []).map(normalizeArabic));
  const counts = new Map();
  for (const opp of opportunities || []) {
    if (opp.track !== profile.track) continue;
    const haystack = normalizeArabic([opp.title, opp.desc].join(" "));
    for (const [arabic, english] of SEARCH_SYNONYMS) {
      const mentioned = haystack.includes(arabic) ||
        english.split(" ").some((t) => haystack.includes(t));
      const owned = [...mine].some((skill) => skill.includes(arabic) || arabic.includes(skill));
      if (mentioned && !owned) counts.set(arabic, (counts.get(arabic) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([skill, demand]) => ({ skill, demand }))
    .sort((a, b) => b.demand - a.demand);
}

export function applicationDraft(profile, opportunity) {
  if (!profile || !opportunity) return "";
  const skills = (profile.skills || []).join("، ");
  return [
    `مرحباً، أنا ${profile.name}، ${profile.title} من ${profile.city}.`,
    `أقدّم إلى «${opportunity.title}» لدى ${opportunity.org}.`,
    skills ? `مهاراتي ذات الصلة: ${skills}.` : "",
    profile.sample ? `نموذج عمل: ${profile.sample}` : "",
    profile.link ? `رابط نموذج العمل: ${profile.link}` : "",
    "أستطيع البدء بمهمة صغيرة مدفوعة محددة الناتج، وأرحّب بمعيار قبول واضح قبل البدء.",
  ].filter(Boolean).join("\n");
}

export function trackerCsv(applications) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["الفرصة", "الاسم", "التواصل", "الحالة", "التاريخ", "الرسالة"]];
  for (const a of applications || []) {
    rows.push([
      a.opportunityTitle || "", a.name || "", a.contact || "",
      APP_STATUSES[a.status] || a.status || "", a.at || "", a.message || "",
    ]);
  }
  return "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}


/* العملة الرسمية للموقع: الليرة السورية الجديدة (SYP) */
export const CURRENCY = "SYP";
export function formatSyp(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "";
  return `${Math.round(n).toLocaleString("en-US")} ل.س`;
}

/* --- Badges & Milestones System ---

   badges awarded per profile:
   - "first-profile": عند إنشاء الملف الأول
   - "first-opportunity": عند نشر أول فرصة
   - "helper": عند مساعدة غيرك (مشاركة/مقارنة)
   - "dedicated": ملف مكتمل كل الحقول
   - "networker": 3 ملفات في المقارنة
   - "early-adopter": قبل تاريخ معين
   - "top-contributor": الأعلى تقييماً/أنشطة
*/

// تعريف الشارات ونقاط التطابق
export const BADGE_CRITERIA = {
  // milestones based on counts
  firstProfile: { id: "first-profile", label: "أول ملف مهارة", condition: (p) => p.id === p.profileOrder[0] }, // will be checked dynamically
  firstOpportunity: { id: "first-opportunity", label: "أول فرصة منشورة", condition: (p) => false }, // per-user check
  helper: { id: "helper", label: "معاون", condition: () => true },
  dedicated: { id: "dedicated", label: "ملف مفصل", condition: (profile) => {
    const checks = [
      Boolean(profile.name && profile.title && profile.city),
      (profile.skills || []).length >= 3,
      cleanString(profile.sample, 300).length >= 40,
      isSafeLink(profile.link),
    ];
    return checks.filter(Boolean).length >= 3;
  }},
  networker: { id: "networker", label: "متواصل", condition: (profile, allProfiles) => {
    const compared = allProfiles.filter(p => compareIds.includes(p.id));
    return compared.length >= 3;
  }},
  // activity-based
  fiveApplications: { id: "five-apps", label: "5 طلبات تقديم", condition: (applications) => applications.length >= 5 },
  tenApplications: { id: "ten-apps", label: "10 طلبات تقديم", condition: (applications) => applications.length >= 10 },
  mentorRequest: { id: "mentor-req", label: "طلب إرشاد", condition: (mentorRequests) => mentorRequests.length >= 1 },
  profileViewed: { id: "viewed", label: "تم عرض الملف", condition: () => true }, // placeholder
};

// الحالة الحالية للتطبيقات
export const APP_STATUSES = {
  sent: "أُرسل",
  review: "قيد المراجعة",
  interview: "مقابلة",
  accepted: "مقبول",
  rejected: "مرفوض",
};

// التحقق من استحقاق شارة ما
export function checkBadgeEligibility(profile, applications, mentorRequests, compareIds, allProfiles) {
  const earned = [];

  for (const [badgeId, criteria] of Object.entries(BADGE_CRITERIA)) {
    try {
      const meets = criteria.condition(profile, applications, mentorRequests, compareIds, allProfiles);
      if (meets) earned.push(criteria.id);
    } catch { /*skip*/ }
  }
  return earned;
}

// منح شارة جديدة
export async function awardBadge(userId, badgeId) {
  const { data, error } = await supabase
    .from("badges") // table needs to exist or we use favorites-like approach
    .upsert({ user_id: userId, badge_id: badgeId, earned_at: new Date().toISOString() })
    .select();
  if (error) console.error("Badge award error:", error);
  return data;
}

// قائمة الشارات المكتسبة للمستخدم
export async function getUserBadges(userId) {
  const { data, error } = await supabase
    .from("badges")
    .select("*")
    .eq("user_id", userId);
  if (error) console.error("Get badges error:", error);
  return data || [];
}

// --- Status Tracking System ---

// حالات الطلب مع العناوين والأيقونات
export const STATUS_TRACK = {
  sent: { label: "أُرسل", icon: "📤", color: "var(--primary)" },
  review: { label: "قيد المراجعة", icon: "⏳", color: "var(--muted)" },
  interview: { label: "مقابلة", icon: "📝", color: "var(--accent)" },
  accepted: { label: "مقبول", icon: "✅", color: "var(--primary)" },
  rejected: { label: "مرفوض", icon: "❌", color: "var(--danger)" },
};

// تحديث حالة الطلب
export async function updateApplicationStatus(applicationId, newStatus) {
  const { data, error } = await supabase
    .from("applications")
    .update({ status: newStatus })
    .eq("id", applicationId)
    .select();
  if (error) throw error;
  return data[0];
}

// لون الحالة لعرضها
export function statusColor(status) {
  const colors = {
    sent: "var(--primary)",
    review: "var(--muted)",
    interview: "var(--accent)",
    accepted: "var(--primary)",
    rejected: "var(--danger)",
  };
  return colors[status] || var(--muted);
}

// أيقونة الحالة
export function statusIcon(status) {
  const icons = {
    sent: "📤",
    review: "⏳",
    interview: "📝",
    accepted: "✅",
    rejected: "❌",
  };
  return icons[status] || "•";
}

import { supabase } from "./supabase.js";

/* جلب كل ملفات المهارة من قاعدة البيانات */
export async function loadProfilesFromDB() {
  const { data, error } = await supabase
    .from("talent_profiles")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

/* حفظ ملف مهارة جديد في قاعدة البيانات */
export async function saveProfileToDB(profile) {
  const { data, error } = await supabase
    .from("talent_profiles")
    .insert([profile])
    .select();
  if (error) throw error;
  return data[0];
}

/* تحديث ملف مهارة موجود */
export async function updateProfileInDB(id, updates) {
  const { data, error } = await supabase
    .from("talent_profiles")
    .update(updates)
    .eq("id", id)
    .select();
  if (error) throw error;
  return data[0];
}

/* حذف ملف مهارة */
export async function deleteProfileFromDB(id) {
  const { error } = await supabase
    .from("talent_profiles")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

/* جلب الفرص من قاعدة البيانات مع تصفية اختيارية */
export async function loadOpportunitiesFromDB(filters = {}) {
  let query = supabase.from("opportunities").select("*").eq("status", "open");

  if (filters.track) query = query.eq("track", filters.track);
  if (filters.city) query = query.eq("city", filters.city);
  if (filters.minPay !== undefined)
    query = query.gte("pay_amount_syp", filters.minPay);

  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

/* حفظ طلب تقديم جديد */
export async function saveApplicationToDB(application) {
  const { data, error } = await supabase
    .from("applications")
    .insert([application])
    .select();
  if (error) throw error;
  return data[0];
}

/* تحديث حالة طلب (sent, review, interview, accepted, rejected) */
export async function updateApplicationStatus(
  applicationId,
  newStatus
) {
  const { data, error } = await supabase
    .from("applications")
    .update({ status: newStatus })
    .eq("id", applicationId)
    .select();
  if (error) throw error;
  return data[0];
}

/* toggling favorite (mohfaza) */
export async function toggleFavoriteInDB(userId, kind, targetId) {
  const { data, error } = await supabase
    .from("favorites")
    .upsert({ user_id: userId, kind, target_id: targetId })
    .select();
  if (error) throw error;
  return data;
}

/* جلب المفضلة لمستخدم معين */
export async function loadFavoritesFromDB(userId) {
  const { data, error } = await supabase
    .from("favorites")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;
  return data || [];
}

/* تسجيل دخول المستخدم (بريد/كلمة مرور) */
export async function signInWithPassword(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data.user;
}

/* تسجيل خروج المستخدم */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/* الحصول على حالة الجلسة الحالية */
export async function getCurrentSession() {
  const { data: { session} } = await supabase.auth.getSession();
  return session;
}
