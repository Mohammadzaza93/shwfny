"use strict";

/* شوفني — منطق النموذج التجريبي (بيانات تجريبية + حفظ محلي في المتصفح) */

const TRACKS = {
  solar: "الطاقة الشمسية والإلكترونيات",
  media: "التصميم والمونتاج والمحتوى"
};

const OPP_TYPES = {
  trial: "مهمة تجريبية مدفوعة",
  apprenticeship: "تدريب مهني",
  local: "عمل محلي",
  remote: "عمل عن بُعد"
};

/* بيانات افتتاحية تجريبية — أسماء وجهات افتراضية لعرض الفكرة */
const DEMO_PROFILES = [
  {
    id: "demo-p1", demo: true, name: "سامر حدّاد", track: "solar", city: "حمص",
    title: "فني تركيب منظومات شمسية منزلية",
    skills: ["تركيب ألواح", "صيانة بطاريات", "إنفرترات", "تمديدات"],
    sample: "ركّبت منظومة 3 كيلوواط لمنزل عائلة عائدة، مع حماية للبطاريات أثناء انقطاع الشبكة، وعملت المنظومة دون أعطال لستة أشهر.",
    badges: ["مهارة موثّقة", "اختبار عملي"], rating: 4.9, tasks: 7
  },
  {
    id: "demo-p2", demo: true, name: "ليان العمر", track: "solar", city: "حلب",
    title: "تقنية إلكترونيات وصيانة لوحات",
    skills: ["تشخيص أعطال", "لحام دقيق", "لوحات تحكم", "قياسات"],
    sample: "أصلحت لوحة تحكم إنفرتر تالفة بتبديل مكثفات وترانزستورات، ووثّقت خطوات التشخيص بالصور قبل الإصلاح وبعده.",
    badges: ["مهارة موثّقة"], rating: 4.8, tasks: 5
  },
  {
    id: "demo-p3", demo: true, name: "يوسف النجار", track: "solar", city: "ريف دمشق",
    title: "كهربائي تمديدات وصيانة منزلية",
    skills: ["تمديدات آمنة", "قواطع حماية", "إضاءة LED", "صيانة دورية"],
    sample: "أعدت تمديد شقة متضررة بالكامل مع لوحة قواطع جديدة وتأريض سليم، وسلّمت مخططاً بسيطاً لصاحب المنزل.",
    badges: ["اختبار عملي", "تقييم صاحب عمل"], rating: 4.7, tasks: 9
  },
  {
    id: "demo-p4", demo: true, name: "نور الشامي", track: "media", city: "دمشق",
    title: "مونتيرة فيديو ومحتوى قصير",
    skills: ["مونتاج", "ريلز", "ترجمة مرئية", "تصحيح ألوان"],
    sample: "مونتاج سلسلة 12 فيديو قصيراً لمتجر محلي، ارتفع متوسط المشاهدات من 800 إلى أكثر من 15 ألفاً خلال شهر.",
    badges: ["مهارة موثّقة", "معرض أعمال مراجَع"], rating: 5.0, tasks: 11
  },
  {
    id: "demo-p5", demo: true, name: "كريم الحلبي", track: "media", city: "اللاذقية",
    title: "مصمم هويات ومنشورات",
    skills: ["هوية بصرية", "منشورات سوشيال", "شعارات", "طباعة"],
    sample: "صممت هوية كاملة لمقهى صغير: شعار وقائمة أسعار ومنشورات إطلاق، وسلّمت ملفات جاهزة للطباعة والنشر.",
    badges: ["مهارة موثّقة"], rating: 4.8, tasks: 6
  },
  {
    id: "demo-p6", demo: true, name: "رنا الخطيب", track: "media", city: "إدلب",
    title: "كاتبة محتوى ومديرة صفحات",
    skills: ["كتابة محتوى", "إدارة صفحات", "قصص إنسانية", "تحرير"],
    sample: "أدرت صفحة مبادرة مجتمعية لثلاثة أشهر بخطة محتوى أسبوعية، وتضاعف تفاعل المتابعين مع قصص المستفيدين.",
    badges: ["اختبار عملي", "تقييم صاحب عمل"], rating: 4.9, tasks: 8
  }
];

const DEMO_OPPORTUNITIES = [
  {
    id: "demo-o1", demo: true, type: "trial", track: "media", city: "عن بُعد",
    title: "مهمة مدفوعة: مونتاج فيديو تعريفي 60 ثانية",
    org: "متجر حرفي محلي (تجريبي)", pay: "25$ للمهمة",
    desc: "مونتاج فيديو تعريفي من مواد مصوّرة جاهزة، مع ترجمة مرئية عربية وشعار المتجر. التسليم خلال 3 أيام، ومعيار القبول: نسخة أولى قابلة للنشر."
  },
  {
    id: "demo-o2", demo: true, type: "trial", track: "solar", city: "حمص",
    title: "مهمة مدفوعة: فحص منظومة شمسية منزلية",
    org: "ورشة طاقة بديلة (تجريبي)", pay: "15$ للفحص",
    desc: "فحص ألواح وبطاريات وإنفرتر لمنزل، وتسليم تقرير مصوّر بالأعطال والتوصيات. يرافقك فني من الورشة في أول مهمة."
  },
  {
    id: "demo-o3", demo: true, type: "apprenticeship", track: "solar", city: "حلب",
    title: "تدريب مهني: تركيب منظومات شمسية",
    org: "شركة حلول طاقة (تجريبي)", pay: "بدل تدريب شهري",
    desc: "تدريب عملي لثلاثة أشهر مع فريق تركيب، يشمل السلامة المهنية والقياسات، وفرصة توظيف للمتفوقين."
  },
  {
    id: "demo-o4", demo: true, type: "remote", track: "media", city: "عن بُعد",
    title: "عمل عن بُعد: مصمم منشورات بدوام جزئي",
    org: "وكالة محتوى (تجريبي)", pay: "راتب شهري جزئي",
    desc: "تصميم 16 منشوراً شهرياً لعملاء تجاريين، مع اجتماع أسبوعي قصير وتسليم بملفات منظمة."
  },
  {
    id: "demo-o5", demo: true, type: "local", track: "solar", city: "دمشق",
    title: "عمل محلي: تقني صيانة إلكترونيات",
    org: "مركز صيانة (تجريبي)", pay: "راتب شهري",
    desc: "تشخيص وإصلاح لوحات إلكترونية وأجهزة منزلية، خبرة عملية مطلوبة أكثر من الشهادة."
  },
  {
    id: "demo-o6", demo: true, type: "apprenticeship", track: "media", city: "عن بُعد",
    title: "تدريب مهني: صناعة محتوى لمنظمات مجتمعية",
    org: "مبادرة إعلام مجتمعي (تجريبي)", pay: "بدل تدريب",
    desc: "تدريب عن بُعد على كتابة القصص وتصويرها ومونتاجها، مع مرشد يراجع أعمالك أسبوعياً."
  }
];

const DEMO_MENTORS = [
  {
    id: "demo-m1", demo: true, name: "المهندس فادي الشامي", track: "solar",
    title: "مهندس طاقة شمسية — خبرة 20 عاماً",
    bio: "يراجع نماذج التركيب والصيانة ويساعدك على تحويل خبرتك العملية إلى ملف يثق به أصحاب الورش."
  },
  {
    id: "demo-m2", demo: true, name: "سارة منصور", track: "media",
    title: "مخرجة محتوى رقمي في الخارج",
    bio: "تراجع معارض المونتاج والتصميم وتساعدك على تجهيز نفسك لعمل عن بُعد مع عملاء خارج سوريا."
  },
  {
    id: "demo-m3", demo: true, name: "عمر فاروق", track: "media",
    title: "مصمم هويات بصرية",
    bio: "يقدّم ملاحظات عملية على الشعارات والهويات وكيفية عرض أعمالك باحتراف."
  }
];

/* الحفظ المحلي */
const LS_KEYS = {
  profiles: "shwfny_profiles",
  opportunities: "shwfny_opportunities",
  applications: "shwfny_applications",
  mentorRequests: "shwfny_mentor_requests",
  activity: "shwfny_activity",
  favorites: "shwfny_favorites"
};

const SCHEMA_VERSION = "1";
try { localStorage.setItem("shwfny_schema_version", SCHEMA_VERSION); } catch (e) { /* تجاهل */ }

let idCounter = 0;
function makeId(prefix) {
  idCounter += 1;
  return prefix + Date.now().toString(36) + "-" + idCounter + "-" +
    Math.random().toString(36).slice(2, 8);
}

function cleanString(value, max) {
  return String(value == null ? "" : value).trim().slice(0, max || 500);
}

function cleanStringArray(value, maxItems, maxLen) {
  if (!Array.isArray(value)) return [];
  const out = [];
  value.forEach(function (item) {
    const s = cleanString(item, maxLen || 60);
    if (s && out.indexOf(s) === -1 && out.length < (maxItems || 12)) out.push(s);
  });
  return out;
}

/* تطبيع البيانات المحلية: عنصر تالف أو من نسخة قديمة لا يجب أن يكسر الصفحة */
function normalizeProfiles(items) {
  const seen = {};
  return items.filter(function (p) { return p && typeof p === "object"; })
    .map(function (p) {
      let id = cleanString(p.id, 80);
      if (!id || seen[id]) id = makeId("user-p");
      seen[id] = true;
      const rating = Number(p.rating);
      return {
        id: id, demo: false,
        name: cleanString(p.name, 60),
        track: TRACKS[p.track] ? p.track : "solar",
        city: cleanString(p.city, 40),
        title: cleanString(p.title, 80),
        skills: cleanStringArray(p.skills, 8, 30),
        sample: cleanString(p.sample, 300),
        link: /^https?:\/\/[^\s]+$/i.test(cleanString(p.link, 300)) ? cleanString(p.link, 300) : "",
        /* ملف محلي لا يمنح نفسه شارة تحقق */
        badges: ["بانتظار التحقق"],
        rating: isFinite(rating) && rating > 0 ? Math.min(rating, 5) : null,
        tasks: Math.max(0, parseInt(p.tasks, 10) || 0)
      };
    })
    .filter(function (p) { return p.name && p.title; });
}

function normalizeOpportunities(items) {
  const seen = {};
  return items.filter(function (o) { return o && typeof o === "object"; })
    .map(function (o) {
      let id = cleanString(o.id, 80);
      if (!id || seen[id]) id = makeId("user-o");
      seen[id] = true;
      return {
        id: id, demo: false,
        title: cleanString(o.title, 90),
        type: OPP_TYPES[o.type] ? o.type : "trial",
        track: TRACKS[o.track] ? o.track : "solar",
        city: cleanString(o.city, 40),
        pay: cleanString(o.pay, 60),
        org: cleanString(o.org, 70),
        desc: cleanString(o.desc, 500)
      };
    })
    .filter(function (o) { return o.title && o.org; });
}

function normalizeApplications(items) {
  return items.filter(function (a) { return a && typeof a === "object"; })
    .map(function (a) {
      return {
        id: cleanString(a.id, 80) || makeId("user-a"),
        status: ["sent", "review", "interview", "accepted", "rejected"].indexOf(a.status) !== -1 ? a.status : "sent",
        opportunityId: cleanString(a.opportunityId, 80),
        opportunityTitle: cleanString(a.opportunityTitle, 90),
        name: cleanString(a.name, 60),
        contact: cleanString(a.contact, 80),
        message: cleanString(a.message, 600),
        at: isNaN(Date.parse(a.at)) ? new Date().toISOString() : a.at
      };
    })
    .filter(function (a) { return a.opportunityId && a.name && a.contact; });
}

function normalizeMentorRequests(items) {
  return items.filter(function (r) { return r && typeof r === "object"; })
    .map(function (r) {
      return {
        mentorId: cleanString(r.mentorId, 80),
        mentorName: cleanString(r.mentorName, 80),
        name: cleanString(r.name, 60),
        goal: cleanString(r.goal, 400),
        at: isNaN(Date.parse(r.at)) ? new Date().toISOString() : r.at
      };
    })
    .filter(function (r) { return r.mentorId && r.name; });
}

function normalizeActivity(items) {
  return items.filter(function (a) { return a && typeof a === "object" && cleanString(a.text, 200); })
    .map(function (a) {
      return {
        text: cleanString(a.text, 200),
        at: isNaN(Date.parse(a.at)) ? new Date().toISOString() : a.at
      };
    })
    .slice(0, 30);
}

function load(key, normalize) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return normalize(Array.isArray(parsed) ? parsed : []);
  } catch (e) {
    return [];
  }
}

/* يعيد true عند النجاح حتى لا تظهر رسالة نجاح وهمية عند امتلاء التخزين */
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

const state = {
  profiles: load(LS_KEYS.profiles, normalizeProfiles),
  opportunities: load(LS_KEYS.opportunities, normalizeOpportunities),
  applications: load(LS_KEYS.applications, normalizeApplications),
  mentorRequests: load(LS_KEYS.mentorRequests, normalizeMentorRequests),
  activity: load(LS_KEYS.activity, normalizeActivity),
  favorites: load(LS_KEYS.favorites, function (items) {
    return cleanStringArray(items, 300, 100);
  })
};

function isFavorite(kind, id) {
  return state.favorites.indexOf(kind + ":" + id) !== -1;
}

function toggleFavorite(kind, id) {
  const key = kind + ":" + id;
  const idx = state.favorites.indexOf(key);
  if (idx === -1) state.favorites.unshift(key);
  else state.favorites.splice(idx, 1);
  if (!save(LS_KEYS.favorites, state.favorites)) {
    if (idx === -1) state.favorites.shift();
    else state.favorites.splice(idx, 0, key);
    toast(SAVE_ERROR, true);
    return false;
  }
  return true;
}

function shareItem(title, text, hash) {
  const url = (typeof location !== "undefined" && location.origin && location.origin !== "null")
    ? location.origin + location.pathname + hash : hash;
  const payload = { title: title, text: text, url: url };
  if (typeof navigator !== "undefined" && navigator.share) {
    navigator.share(payload).catch(function () { /* ألغى المستخدم المشاركة */ });
  } else if (typeof navigator !== "undefined" && navigator.clipboard) {
    navigator.clipboard.writeText(text + "\n" + url).then(function () {
      toast("نُسخ رابط المشاركة. الصقه أينما تريد.");
    }, function () {
      toast("تعذّر النسخ التلقائي. انسخ الرابط من شريط العنوان بعد فتح البطاقة.", true);
    });
  } else {
    toast("رابط المشاركة: " + url);
  }
}

function avatarHue(name) {
  let sum = 0;
  const s = String(name || "");
  for (let i = 0; i < s.length; i++) sum += s.charCodeAt(i);
  return sum % 4;
}

/* تطبيع عربي للبحث والمقارنة: همزات وتاء مربوطة وياء وتشكيل وأرقام عربية */
function normalizeArabic(value) {
  return String(value == null ? "" : value)
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
    .toLowerCase()
    .trim();
}

const SEARCH_SYNONYMS = [
  ["مونتاج", "video editing montage"],
  ["تصميم", "design"],
  ["هويه بصريه", "branding logo"],
  ["محتوي", "content"],
  ["طاقه شمسيه", "solar"],
  ["بطاريات", "batteries battery"],
  ["انفرتر", "inverter"],
  ["الكترونيات", "electronics"],
  ["تمديدات", "wiring electrical"]
];

function matchesSearch(haystack, query) {
  const hay = normalizeArabic(haystack);
  const q = normalizeArabic(query);
  if (!q) return true;
  if (hay.indexOf(q) !== -1) return true;
  return SEARCH_SYNONYMS.some(function (pair) {
    const enTokens = pair[1].split(" ");
    const queryIsEnglish = enTokens.some(function (t) { return q.indexOf(t) !== -1; });
    const hayHasEnglish = enTokens.some(function (t) { return hay.indexOf(t) !== -1; });
    return (queryIsEnglish && hay.indexOf(pair[0]) !== -1) ||
           (q.indexOf(pair[0]) !== -1 && hayHasEnglish);
  });
}

function arabicCountLabel(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return few;
  return many;
}

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function scrollToEl(el) {
  if (el) el.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
}

function allProfiles() { return state.profiles.concat(DEMO_PROFILES); }
function allOpportunities() { return state.opportunities.concat(DEMO_OPPORTUNITIES); }

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function initials(name) {
  const parts = String(name || "؟").trim().split(/\s+/);
  return (parts[0] ? parts[0][0] : "؟") + (parts[1] ? parts[1][0] : "");
}

let toastTimer = null;
function toast(message, isError) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.className = "toast" + (isError ? " error" : "");
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.hidden = true; }, 4500);
}

function logActivity(text) {
  state.activity.unshift({ text: text, at: new Date().toISOString() });
  state.activity = state.activity.slice(0, 30);
  save(LS_KEYS.activity, state.activity);
}

/* عرض المواهب */
function profileCard(p) {
  const badges = (p.badges || []).map(function (b) {
    return '<span class="badge">✓ ' + escapeHtml(b) + "</span>";
  }).join("");
  const tags = (p.skills || []).map(function (s) {
    return '<span class="tag">' + escapeHtml(s) + "</span>";
  }).join("");
  const rating = p.rating
    ? '<span class="rating">★ ' + escapeHtml(Number(p.rating).toFixed(1)) + "</span> · " + escapeHtml(p.tasks || 0) + " مهمة منجزة"
    : '<span class="meta">ملف جديد — بانتظار أول مهمة</span>';
  const fav = isFavorite("p", p.id);
  return '<article class="card track-' + escapeHtml(p.track) + '" data-card-id="talent-' + escapeHtml(p.id) + '">' +
    '<div class="card-head">' +
      '<span class="avatar avatar-h' + avatarHue(p.name) + '" aria-hidden="true">' + escapeHtml(initials(p.name)) + "</span>" +
      "<div><h3>" + escapeHtml(p.name) + "</h3>" +
      '<p class="subtitle">' + escapeHtml(p.title) + " · " + escapeHtml(p.city) + "</p></div>" +
    "</div>" +
    '<div class="badges">' + badges +
      (p.demo ? '<span class="demo-badge">تجريبي</span>' : '<span class="badge badge-soft">ملفك</span>') +
    "</div>" +
    '<div class="sample"><strong>نموذج عمل</strong>' + escapeHtml(p.sample) +
      (p.link ? '<a class="sample-link" href="' + escapeHtml(p.link) + '" target="_blank" rel="noopener noreferrer">عرض نموذج العمل ↗</a>' : "") +
    "</div>" +
    '<div class="tags">' + tags + "</div>" +
    '<div class="card-foot"><span class="meta">' + escapeHtml(TRACKS[p.track] || "") + "</span><span>" + rating + "</span></div>" +
    '<div class="card-actions">' +
      '<button class="btn btn-ghost btn-small' + (fav ? " is-fav" : "") + '" type="button" data-fav-profile="' + escapeHtml(p.id) + '" aria-pressed="' + fav + '">' + (fav ? "♥ محفوظ" : "♡ احفظ") + "</button>" +
      '<button class="btn btn-ghost btn-small" type="button" data-detail-profile="' + escapeHtml(p.id) + '">التفاصيل</button>' +
      '<button class="btn btn-ghost btn-small" type="button" data-share-profile="' + escapeHtml(p.id) + '">مشاركة</button>' +
      (p.demo ? "" : '<button class="btn btn-ghost btn-small btn-danger" type="button" data-delete-profile="' + escapeHtml(p.id) + '">حذف ملفي</button>') +
    "</div>" +
  "</article>";
}

const PAGE_SIZE = 9;
let talentVisible = PAGE_SIZE;
let oppVisible = PAGE_SIZE;

function renderTalents() {
  const query = document.getElementById("talent-search").value;
  const track = document.getElementById("talent-track").value;
  const city = document.getElementById("talent-city").value;
  const favOnly = document.getElementById("talent-fav-only").checked;
  const filtered = allProfiles().filter(function (p) {
    if (favOnly && !isFavorite("p", p.id)) return false;
    if (track && p.track !== track) return false;
    if (city && p.city !== city) return false;
    const haystack = [p.name, p.title, p.city, (p.skills || []).join(" "),
      (p.badges || []).join(" "), TRACKS[p.track] || "", p.sample].join(" ");
    return matchesSearch(haystack, query);
  });
  const sort = document.getElementById("talent-sort").value;
  if (sort === "rating") filtered.sort(function (a, b) { return (b.rating || 0) - (a.rating || 0); });
  if (sort === "tasks") filtered.sort(function (a, b) { return (b.tasks || 0) - (a.tasks || 0); });
  document.getElementById("talent-grid").innerHTML =
    filtered.slice(0, talentVisible).map(profileCard).join("");
  document.getElementById("talent-more").hidden = filtered.length <= talentVisible;
  document.getElementById("talent-empty").hidden = filtered.length > 0;
  document.getElementById("talent-count").textContent =
    "عرض " + filtered.length + " من " + allProfiles().length + " " +
    arabicCountLabel(allProfiles().length, "ملف مهارة", "ملفي مهارة", "ملفات مهارة", "ملف مهارة");
}

function renderCityOptions() {
  const select = document.getElementById("talent-city");
  const current = select.value;
  const cities = [];
  allProfiles().forEach(function (p) {
    if (p.city && cities.indexOf(p.city) === -1) cities.push(p.city);
  });
  select.innerHTML = '<option value="">كل المدن</option>' + cities.map(function (c) {
    return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + "</option>";
  }).join("");
  select.value = cities.indexOf(current) !== -1 ? current : "";
}

/* عرض الفرص */
function opportunityCard(o) {
  const fav = isFavorite("o", o.id);
  return '<article class="card track-' + escapeHtml(o.track) + '" data-card-id="opp-' + escapeHtml(o.id) + '">' +
    '<div class="badges"><span class="badge">' + escapeHtml(OPP_TYPES[o.type] || o.type) + "</span>" +
      (o.demo ? '<span class="demo-badge">تجريبي</span>' : '<span class="badge badge-soft">فرصتك</span>') +
    "</div>" +
    "<h3>" + escapeHtml(o.title) + "</h3>" +
    '<p class="subtitle">' + escapeHtml(o.org) + " · " + escapeHtml(o.city) + " · " + escapeHtml(TRACKS[o.track] || "") + "</p>" +
    "<p>" + escapeHtml(o.desc) + "</p>" +
    '<div class="card-foot"><span class="pay">' + escapeHtml(o.pay) + "</span>" +
      '<button class="btn btn-primary btn-small" type="button" data-apply="' + escapeHtml(o.id) + '">قدّم الآن</button></div>' +
    '<div class="card-actions">' +
      '<button class="btn btn-ghost btn-small' + (fav ? " is-fav" : "") + '" type="button" data-fav-opp="' + escapeHtml(o.id) + '" aria-pressed="' + fav + '">' + (fav ? "♥ محفوظة" : "♡ احفظ") + "</button>" +
      '<button class="btn btn-ghost btn-small" type="button" data-detail-opp="' + escapeHtml(o.id) + '">التفاصيل</button>' +
      '<button class="btn btn-ghost btn-small" type="button" data-share-opp="' + escapeHtml(o.id) + '">مشاركة</button>' +
      (o.demo ? "" : '<button class="btn btn-ghost btn-small btn-danger" type="button" data-delete-opp="' + escapeHtml(o.id) + '">حذف فرصتي</button>') +
    "</div>" +
  "</article>";
}

function renderOppCityOptions() {
  const select = document.getElementById("opp-city-filter");
  const current = select.value;
  const cities = [];
  allOpportunities().forEach(function (o) {
    if (o.city && cities.indexOf(o.city) === -1) cities.push(o.city);
  });
  select.innerHTML = '<option value="">كل الأماكن</option>' + cities.map(function (c) {
    return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + "</option>";
  }).join("");
  select.value = cities.indexOf(current) !== -1 ? current : "";
}

function renderOpportunities() {
  renderOppCityOptions();
  const type = document.getElementById("opp-type").value;
  const track = document.getElementById("opp-track").value;
  const city = document.getElementById("opp-city-filter").value;
  const query = document.getElementById("opp-search").value;
  const favOnly = document.getElementById("opp-fav-only").checked;
  const filtered = allOpportunities().filter(function (o) {
    if (favOnly && !isFavorite("o", o.id)) return false;
    if (type && o.type !== type) return false;
    if (track && o.track !== track) return false;
    if (city && o.city !== city) return false;
    const haystack = [o.title, o.org, o.city, o.desc, o.pay,
      OPP_TYPES[o.type] || "", TRACKS[o.track] || ""].join(" ");
    return matchesSearch(haystack, query);
  });
  if (document.getElementById("opp-sort").value === "pay") {
    const payValue = function (o) {
      const nums = normalizeArabic(o.pay).match(/[0-9]+(?:[.,][0-9]+)?/g) || [];
      return Math.max.apply(null, nums.map(function (n) { return parseFloat(n.replace(",", ".")); }).concat([0]));
    };
    filtered.sort(function (a, b) { return payValue(b) - payValue(a); });
  }
  document.getElementById("opp-grid").innerHTML =
    filtered.slice(0, oppVisible).map(opportunityCard).join("");
  document.getElementById("opp-more").hidden = filtered.length <= oppVisible;
  document.getElementById("opp-empty").hidden = filtered.length > 0;
  document.getElementById("opp-count").textContent =
    "عرض " + filtered.length + " من " + allOpportunities().length + " " +
    arabicCountLabel(allOpportunities().length, "فرصة", "فرصتين", "فرص", "فرصة");

  const applySelect = document.getElementById("apply-opportunity");
  const current = applySelect.value;
  applySelect.innerHTML = allOpportunities().map(function (o) {
    return '<option value="' + escapeHtml(o.id) + '">' + escapeHtml(o.title) + "</option>";
  }).join("");
  if (current) applySelect.value = current;
}

/* عرض المرشدين */
function renderMentors() {
  document.getElementById("mentor-grid").innerHTML = DEMO_MENTORS.map(function (m) {
    return '<article class="card">' +
      '<div class="card-head">' +
        '<span class="avatar mentor" aria-hidden="true">' + escapeHtml(initials(m.name)) + "</span>" +
        "<div><h3>" + escapeHtml(m.name) + "</h3>" +
        '<p class="subtitle">' + escapeHtml(m.title) + "</p></div>" +
      "</div>" +
      '<div class="badges"><span class="badge badge-soft">' + escapeHtml(TRACKS[m.track] || "") + '</span>' +
      '<span class="demo-badge">تجريبي</span></div>' +
      "<p>" + escapeHtml(m.bio) + "</p>" +
      '<div class="card-foot"><span class="meta">مراجعة معرض أعمال</span>' +
      '<button class="btn btn-ghost btn-small" type="button" data-mentor="' + escapeHtml(m.id) + '">اطلب مراجعة</button></div>' +
    "</article>";
  }).join("");

  const mentorSelect = document.getElementById("mentor-select");
  const currentMentor = mentorSelect.value;
  mentorSelect.innerHTML = DEMO_MENTORS.map(function (m) {
    return '<option value="' + escapeHtml(m.id) + '">' + escapeHtml(m.name) + " — " + escapeHtml(m.title) + "</option>";
  }).join("");
  if (currentMentor) mentorSelect.value = currentMentor;
}

/* لوحة طلباتي */
function renderDashboard() {
  const stats = [
    { num: state.profiles.length, label: "ملف مهارة أنشأته" },
    { num: state.opportunities.length, label: "فرصة نشرتها" },
    { num: state.applications.length, label: "طلب تقديم أرسلته" },
    { num: state.mentorRequests.length, label: "طلب إرشاد أرسلته" },
    { num: state.favorites.length, label: "عنصر محفوظ ♥" }
  ];
  document.getElementById("dashboard-stats").innerHTML = stats.map(function (s) {
    return '<div class="stat"><div class="num">' + s.num + '</div><div class="label">' + escapeHtml(s.label) + "</div></div>";
  }).join("");

  const list = document.getElementById("activity-list");
  list.innerHTML = state.activity.map(function (a) {
    const when = new Date(a.at).toLocaleString("ar-SY", { dateStyle: "medium", timeStyle: "short" });
    return "<li>" + escapeHtml(a.text) + '<span class="when">' + escapeHtml(when) + "</span></li>";
  }).join("");
  document.getElementById("activity-empty").hidden = state.activity.length > 0;
  renderTracker();
}

const APP_STATUSES = {
  sent: "أُرسل", review: "قيد المراجعة", interview: "مقابلة",
  accepted: "مقبول", rejected: "مرفوض"
};

function renderTracker() {
  const list = document.getElementById("applications-list");
  list.innerHTML = state.applications.map(function (a) {
    const options = Object.keys(APP_STATUSES).map(function (key) {
      return '<option value="' + key + '"' + (a.status === key ? " selected" : "") + ">" +
        APP_STATUSES[key] + "</option>";
    }).join("");
    return '<div class="tracker-item status-' + escapeHtml(a.status) + '">' +
      "<div><strong>" + escapeHtml(a.opportunityTitle || "فرصة") + "</strong>" +
      '<span class="meta">قدّمت باسم ' + escapeHtml(a.name) + " · " +
      escapeHtml(new Date(a.at).toLocaleDateString("ar-SY")) + "</span></div>" +
      '<label class="tracker-status">الحالة <select data-app-status="' + escapeHtml(a.id) +
      '" aria-label="حالة التقديم إلى ' + escapeHtml(a.opportunityTitle || "الفرصة") + '">' +
      options + "</select></label></div>";
  }).join("");
  document.getElementById("applications-empty").hidden = state.applications.length > 0;

  document.getElementById("mentor-requests-list").innerHTML =
    state.mentorRequests.map(function (r) {
      return '<div class="tracker-item"><div><strong>طلب إرشاد: ' +
        escapeHtml(r.mentorName || "مرشد") + '</strong><span class="meta">' +
        escapeHtml(r.goal) + "</span></div></div>";
    }).join("");
}

function refreshAll() {
  renderCityOptions();
  renderTalents();
  renderOpportunities();
  renderMentors();
  renderDashboard();
}

/* التحقق من النماذج */
function markInvalid(field, message) {
  field.setAttribute("aria-invalid", "true");
  field.focus();
  toast(message, true);
  return false;
}

function requireFields(form) {
  const fields = form.querySelectorAll("[required]");
  for (let i = 0; i < fields.length; i++) {
    if (!fields[i].value.trim()) {
      return markInvalid(fields[i], "يرجى تعبئة كل الحقول المطلوبة.");
    }
    fields[i].removeAttribute("aria-invalid");
  }
  return true;
}

document.querySelectorAll("form").forEach(function (form) {
  form.addEventListener("input", function (e) {
    if (e.target.removeAttribute) e.target.removeAttribute("aria-invalid");
  });
});

function isValidContact(value) {
  const v = normalizeArabic(value);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return true;
  const digits = v.replace(/[^0-9]/g, "");
  return digits.length >= 7 && digits.length <= 15 && /^[+0-9][0-9\s-]*$/.test(v);
}

/* الأجر يجب أن يكون مبلغاً رقمياً موجباً واضحاً، لا «مجاني» أو «0» */
function isValidPay(value) {
  const v = normalizeArabic(value);
  if (/مجاني|بدون اجر|بلا اجر|تطوع/.test(v)) return false;
  const numbers = v.match(/[0-9]+(?:[.,][0-9]+)?/g);
  if (!numbers) return false;
  return numbers.some(function (n) { return parseFloat(n.replace(",", ".")) > 0; });
}

function cleanCity(value) {
  return value.replace(/[.,،؛:]+$/g, "").replace(/\s+/g, " ").trim();
}

const SAVE_ERROR = "تعذّر الحفظ في هذا المتصفح (قد يكون التخزين ممتلئاً أو محظوراً). لم يُحفظ شيء.";

function value(id) { return document.getElementById(id).value.trim(); }

document.getElementById("talent-filters").addEventListener("input", function () {
  talentVisible = PAGE_SIZE; renderTalents();
});
document.getElementById("talent-more").addEventListener("click", function () {
  talentVisible += PAGE_SIZE; renderTalents();
});
document.getElementById("talent-filters").addEventListener("submit", function (e) { e.preventDefault(); });
document.getElementById("opportunity-filters").addEventListener("input", function () {
  oppVisible = PAGE_SIZE; renderOpportunities();
});
document.getElementById("opp-more").addEventListener("click", function () {
  oppVisible += PAGE_SIZE; renderOpportunities();
});
document.getElementById("opportunity-filters").addEventListener("submit", function (e) { e.preventDefault(); });

document.getElementById("talent-grid").addEventListener("click", function (e) {
  const detailBtn = e.target.closest("[data-detail-profile]");
  if (detailBtn) { openProfileDetail(detailBtn.getAttribute("data-detail-profile")); return; }
  const favBtn = e.target.closest("[data-fav-profile]");
  if (favBtn) {
    if (toggleFavorite("p", favBtn.getAttribute("data-fav-profile"))) {
      renderTalents(); renderDashboard();
    }
    return;
  }
  const shareBtn = e.target.closest("[data-share-profile]");
  if (shareBtn) {
    const p = allProfiles().find(function (x) { return x.id === shareBtn.getAttribute("data-share-profile"); });
    if (p) shareItem("شوفني | " + p.name,
      p.name + " — " + p.title + " (" + p.city + ") على «شوفني»: مهارته تُرى بالعمل.",
      "#talent-" + p.id);
    return;
  }
  const delBtn = e.target.closest("[data-delete-profile]");
  if (delBtn) {
    const id = delBtn.getAttribute("data-delete-profile");
    const p = state.profiles.find(function (x) { return x.id === id; });
    if (!p || !window.confirm("سيُحذف ملفك «" + p.name + "» من هذا الجهاز نهائياً. متأكد؟")) return;
    state.profiles = state.profiles.filter(function (x) { return x.id !== id; });
    state.favorites = state.favorites.filter(function (f) { return f !== "p:" + id; });
    if (!save(LS_KEYS.profiles, state.profiles)) { toast(SAVE_ERROR, true); return; }
    save(LS_KEYS.favorites, state.favorites);
    logActivity("حذفت ملف مهارة: " + p.name);
    refreshAll();
    toast("حُذف ملفك من هذا الجهاز.");
  }
});

document.getElementById("opp-grid").addEventListener("click", function (e) {
  const detailBtn = e.target.closest("[data-detail-opp]");
  if (detailBtn) { openOpportunityDetail(detailBtn.getAttribute("data-detail-opp")); return; }
  const favBtn = e.target.closest("[data-fav-opp]");
  if (favBtn) {
    if (toggleFavorite("o", favBtn.getAttribute("data-fav-opp"))) {
      renderOpportunities(); renderDashboard();
    }
    return;
  }
  const shareBtn = e.target.closest("[data-share-opp]");
  if (shareBtn) {
    const o = allOpportunities().find(function (x) { return x.id === shareBtn.getAttribute("data-share-opp"); });
    if (o) shareItem("شوفني | " + o.title,
      o.title + " — " + o.org + " (" + o.city + ")، الأجر: " + o.pay + ". فرصة على «شوفني».",
      "#opp-" + o.id);
    return;
  }
  const delBtn = e.target.closest("[data-delete-opp]");
  if (delBtn) {
    const id = delBtn.getAttribute("data-delete-opp");
    const o = state.opportunities.find(function (x) { return x.id === id; });
    if (!o || !window.confirm("ستُحذف فرصتك «" + o.title + "» من هذا الجهاز نهائياً. متأكد؟")) return;
    state.opportunities = state.opportunities.filter(function (x) { return x.id !== id; });
    state.favorites = state.favorites.filter(function (f) { return f !== "o:" + id; });
    if (!save(LS_KEYS.opportunities, state.opportunities)) { toast(SAVE_ERROR, true); return; }
    save(LS_KEYS.favorites, state.favorites);
    logActivity("حذفت فرصة: " + o.title);
    refreshAll();
    toast("حُذفت فرصتك من هذا الجهاز.");
    return;
  }
  const btn = e.target.closest("[data-apply]");
  if (!btn) return;
  document.getElementById("apply-opportunity").value = btn.getAttribute("data-apply");
  scrollToEl(document.getElementById("apply-panel"));
  document.getElementById("apply-name").focus({ preventScroll: true });
});

document.getElementById("mentor-grid").addEventListener("click", function (e) {
  const btn = e.target.closest("[data-mentor]");
  if (!btn) return;
  document.getElementById("mentor-select").value = btn.getAttribute("data-mentor");
  scrollToEl(document.getElementById("mentor-form"));
  document.getElementById("mentor-name").focus({ preventScroll: true });
});

document.getElementById("profile-form").addEventListener("submit", function (e) {
  e.preventDefault();
  if (!requireFields(e.target)) return;
  const skills = cleanStringArray(
    value("profile-skills").split(/[،,]/), 20, 30);
  if (!skills.length) {
    markInvalid(document.getElementById("profile-skills"), "اذكر مهارة واحدة على الأقل.");
    return;
  }
  if (skills.length > 8) {
    markInvalid(document.getElementById("profile-skills"), "اذكر 8 مهارات كحد أقصى، واختر الأقوى.");
    return;
  }
  const profile = {
    id: makeId("user-p"), demo: false,
    name: value("profile-name"),
    track: document.getElementById("profile-track").value,
    city: cleanCity(value("profile-city")),
    title: value("profile-title"),
    skills: skills,
    sample: value("profile-sample"),
    link: value("profile-link"),
    badges: ["بانتظار التحقق"], rating: null, tasks: 0
  };
  if (profile.link && !/^https?:\/\/[^\s]+$/i.test(profile.link)) {
    markInvalid(document.getElementById("profile-link"),
      "رابط نموذج العمل يجب أن يبدأ بـ http:// أو https:// أو اتركه فارغاً.");
    return;
  }
  const duplicateProfile = state.profiles.some(function (p) {
    return normalizeArabic(p.name) === normalizeArabic(profile.name) &&
           normalizeArabic(p.title) === normalizeArabic(profile.title) &&
           normalizeArabic(p.city) === normalizeArabic(profile.city);
  });
  if (duplicateProfile) {
    toast("يوجد ملف بنفس الاسم والعنوان والمدينة على هذا الجهاز. لم يُنشأ ملف مكرر.", true);
    return;
  }
  state.profiles.unshift(profile);
  if (!save(LS_KEYS.profiles, state.profiles)) {
    state.profiles.shift();
    toast(SAVE_ERROR, true);
    return;
  }
  logActivity("أنشأت ملف مهارة: " + profile.name + " (" + profile.title + ")");
  clearDraft("profile-form");
  e.target.reset();
  refreshAll();
  toast("تم نشر ملفك! ظهر الآن في قسم المواهب.");
  scrollToEl(document.getElementById("talents"));
});

document.getElementById("opportunity-form").addEventListener("submit", function (e) {
  e.preventDefault();
  if (!requireFields(e.target)) return;
  if (!isValidPay(value("opp-pay"))) {
    markInvalid(document.getElementById("opp-pay"),
      "اذكر أجراً رقمياً موجباً واضحاً، مثل: 25$ للمهمة. المهام التجريبية مدفوعة دائماً.");
    return;
  }
  const opp = {
    id: makeId("user-o"), demo: false,
    title: value("opp-title"),
    type: document.getElementById("opp-form-type").value,
    track: document.getElementById("opp-form-track").value,
    city: cleanCity(value("opp-city")),
    pay: value("opp-pay"),
    org: value("opp-org"),
    desc: value("opp-desc")
  };
  const duplicateOpp = state.opportunities.some(function (o) {
    return normalizeArabic(o.title) === normalizeArabic(opp.title) &&
           normalizeArabic(o.org) === normalizeArabic(opp.org) &&
           normalizeArabic(o.city) === normalizeArabic(opp.city);
  });
  if (duplicateOpp) {
    toast("توجد فرصة بنفس العنوان والجهة والمكان على هذا الجهاز. لم تُنشر نسخة مكررة.", true);
    return;
  }
  state.opportunities.unshift(opp);
  if (!save(LS_KEYS.opportunities, state.opportunities)) {
    state.opportunities.shift();
    toast(SAVE_ERROR, true);
    return;
  }
  logActivity("نشرت فرصة: " + opp.title);
  clearDraft("opportunity-form");
  e.target.reset();
  refreshAll();
  toast("تم نشر الفرصة! ظهرت الآن في قسم الفرص.");
  scrollToEl(document.getElementById("opportunities"));
});

document.getElementById("apply-form").addEventListener("submit", function (e) {
  e.preventDefault();
  if (!requireFields(e.target)) return;
  if (!isValidContact(value("apply-contact"))) {
    markInvalid(document.getElementById("apply-contact"),
      "أدخل رقم واتساب صحيحاً أو بريداً إلكترونياً صحيحاً.");
    return;
  }
  const oppId = document.getElementById("apply-opportunity").value;
  const opp = allOpportunities().find(function (o) { return o.id === oppId; });
  const duplicateApplication = state.applications.some(function (a) {
    return a.opportunityId === oppId &&
      normalizeArabic(a.contact).replace(/[^0-9a-z@.]/g, "") ===
      normalizeArabic(value("apply-contact")).replace(/[^0-9a-z@.]/g, "");
  });
  if (duplicateApplication) {
    toast("سبق أن قدّمت إلى هذه الفرصة بنفس وسيلة التواصل على هذا الجهاز.", true);
    return;
  }
  state.applications.unshift({
    id: makeId("user-a"), status: "sent",
    opportunityId: oppId,
    opportunityTitle: opp ? opp.title : "",
    name: value("apply-name"),
    contact: value("apply-contact"),
    message: value("apply-message"),
    at: new Date().toISOString()
  });
  if (!save(LS_KEYS.applications, state.applications)) {
    state.applications.shift();
    toast(SAVE_ERROR, true);
    return;
  }
  logActivity("قدّمت إلى فرصة: " + (opp ? opp.title : ""));
  e.target.reset();
  renderOpportunities();
  renderDashboard();
  toast("تم إرسال طلبك التجريبي بنجاح. بالتوفيق!");
});

document.getElementById("mentor-form").addEventListener("submit", function (e) {
  e.preventDefault();
  if (!requireFields(e.target)) return;
  const mentorId = document.getElementById("mentor-select").value;
  const mentor = DEMO_MENTORS.find(function (m) { return m.id === mentorId; });
  const duplicateRequest = state.mentorRequests.some(function (r) {
    return r.mentorId === mentorId &&
      normalizeArabic(r.name) === normalizeArabic(value("mentor-name")) &&
      normalizeArabic(r.goal) === normalizeArabic(value("mentor-goal"));
  });
  if (duplicateRequest) {
    toast("سبق أن أرسلت نفس طلب الإرشاد إلى هذا المرشد على هذا الجهاز.", true);
    return;
  }
  state.mentorRequests.unshift({
    mentorId: mentorId,
    mentorName: mentor ? mentor.name : "",
    name: value("mentor-name"),
    goal: value("mentor-goal"),
    at: new Date().toISOString()
  });
  if (!save(LS_KEYS.mentorRequests, state.mentorRequests)) {
    state.mentorRequests.shift();
    toast(SAVE_ERROR, true);
    return;
  }
  logActivity("طلبت مراجعة معرض أعمال من: " + (mentor ? mentor.name : ""));
  e.target.reset();
  renderMentors();
  renderDashboard();
  toast("تم إرسال طلب الإرشاد التجريبي بنجاح.");
});

document.getElementById("clear-data").addEventListener("click", function () {
  const total = state.profiles.length + state.opportunities.length +
    state.applications.length + state.mentorRequests.length + state.activity.length +
    state.favorites.length;
  if (!total) {
    toast("لا توجد بيانات تجريبية محفوظة على هذا الجهاز.");
    return;
  }
  if (!window.confirm("سيُمسح كل ما أنشأته على هذا الجهاز نهائياً ولا يمكن التراجع. متأكد؟")) return;
  Object.keys(LS_KEYS).forEach(function (k) {
    try { localStorage.removeItem(LS_KEYS[k]); } catch (e) { /* تجاهل */ }
  });
  state.profiles = []; state.opportunities = []; state.applications = [];
  state.mentorRequests = []; state.activity = []; state.favorites = [];
  refreshAll();
  toast("تم مسح بياناتك التجريبية من هذا المتصفح.");
});

/* ===== v3: تفاصيل، متابعة، بيانات، مسودات، PWA ===== */
function openDialog(html) {
  const dialog = document.getElementById("detail-dialog");
  document.getElementById("detail-content").innerHTML = html;
  if (typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}
function closeDialog() {
  const dialog = document.getElementById("detail-dialog");
  if (typeof dialog.close === "function" && dialog.open) dialog.close();
  else dialog.removeAttribute("open");
}
document.getElementById("detail-close").addEventListener("click", closeDialog);
document.getElementById("detail-dialog").addEventListener("click", function (e) {
  if (e.target === e.currentTarget) closeDialog();
});

function openProfileDetail(id) {
  const p = allProfiles().find(function (x) { return x.id === id; });
  if (!p) return;
  const fav = isFavorite("p", p.id);
  openDialog(
    '<p class="eyebrow">' + escapeHtml(TRACKS[p.track] || "") + (p.demo ? " · ملف تجريبي" : " · ملفك") + "</p>" +
    '<h2 id="detail-title">' + escapeHtml(p.name) + "</h2>" +
    '<p class="subtitle">' + escapeHtml(p.title) + " · " + escapeHtml(p.city) + "</p>" +
    '<div class="badges">' + (p.badges || []).map(function (b) {
      return '<span class="badge">✓ ' + escapeHtml(b) + "</span>";
    }).join("") + "</div>" +
    '<div class="sample"><strong>نموذج عمل</strong>' + escapeHtml(p.sample) +
      (p.link ? '<a class="sample-link" href="' + escapeHtml(p.link) + '" target="_blank" rel="noopener noreferrer">عرض نموذج العمل ↗</a>' : "") +
    "</div>" +
    '<div class="tags">' + (p.skills || []).map(function (s) {
      return '<span class="tag">' + escapeHtml(s) + "</span>";
    }).join("") + "</div>" +
    '<p class="meta">' + (p.rating
      ? "التقييم ★ " + Number(p.rating).toFixed(1) + " · " + (p.tasks || 0) + " مهمة منجزة"
      : "ملف جديد بانتظار أول مهمة مدفوعة") + "</p>" +
    '<div class="card-actions">' +
      '<button class="btn btn-primary btn-small" type="button" data-dialog-fav-profile="' + escapeHtml(p.id) + '">' + (fav ? "♥ محفوظ" : "♡ احفظ الملف") + "</button>" +
      '<button class="btn btn-ghost btn-small" type="button" data-dialog-share-profile="' + escapeHtml(p.id) + '">مشاركة</button>' +
    "</div>"
  );
}

function openOpportunityDetail(id) {
  const o = allOpportunities().find(function (x) { return x.id === id; });
  if (!o) return;
  const fav = isFavorite("o", o.id);
  openDialog(
    '<p class="eyebrow">' + escapeHtml(OPP_TYPES[o.type] || "") + (o.demo ? " · فرصة تجريبية" : " · فرصتك") + "</p>" +
    '<h2 id="detail-title">' + escapeHtml(o.title) + "</h2>" +
    '<p class="subtitle">' + escapeHtml(o.org) + " · " + escapeHtml(o.city) + " · " + escapeHtml(TRACKS[o.track] || "") + "</p>" +
    '<p class="pay detail-pay">' + escapeHtml(o.pay) + "</p>" +
    "<p>" + escapeHtml(o.desc) + "</p>" +
    '<p class="form-hint">تذكير بالسياسة عند الإطلاق: مهمة محددة الناتج، أجر واضح قبل البدء، ومعيار قبول متفق عليه.</p>' +
    '<div class="card-actions">' +
      '<button class="btn btn-primary btn-small" type="button" data-dialog-apply="' + escapeHtml(o.id) + '">قدّم الآن</button>' +
      '<button class="btn btn-ghost btn-small" type="button" data-dialog-fav-opp="' + escapeHtml(o.id) + '">' + (fav ? "♥ محفوظة" : "♡ احفظ الفرصة") + "</button>" +
      '<button class="btn btn-ghost btn-small" type="button" data-dialog-share-opp="' + escapeHtml(o.id) + '">مشاركة</button>' +
    "</div>"
  );
}

document.getElementById("detail-content").addEventListener("click", function (e) {
  const favP = e.target.closest("[data-dialog-fav-profile]");
  if (favP) {
    const id = favP.getAttribute("data-dialog-fav-profile");
    if (toggleFavorite("p", id)) { renderTalents(); renderDashboard(); openProfileDetail(id); }
    return;
  }
  const favO = e.target.closest("[data-dialog-fav-opp]");
  if (favO) {
    const id = favO.getAttribute("data-dialog-fav-opp");
    if (toggleFavorite("o", id)) { renderOpportunities(); renderDashboard(); openOpportunityDetail(id); }
    return;
  }
  const shareP = e.target.closest("[data-dialog-share-profile]");
  if (shareP) {
    const p = allProfiles().find(function (x) { return x.id === shareP.getAttribute("data-dialog-share-profile"); });
    if (p) shareItem("شوفني | " + p.name, p.name + " — " + p.title + " (" + p.city + ") على «شوفني».", "#talent-" + p.id);
    return;
  }
  const shareO = e.target.closest("[data-dialog-share-opp]");
  if (shareO) {
    const o = allOpportunities().find(function (x) { return x.id === shareO.getAttribute("data-dialog-share-opp"); });
    if (o) shareItem("شوفني | " + o.title, o.title + " — " + o.org + "، الأجر: " + o.pay, "#opp-" + o.id);
    return;
  }
  const apply = e.target.closest("[data-dialog-apply]");
  if (apply) {
    closeDialog();
    document.getElementById("apply-opportunity").value = apply.getAttribute("data-dialog-apply");
    scrollToEl(document.getElementById("apply-panel"));
    document.getElementById("apply-name").focus({ preventScroll: true });
  }
});

/* متابعة حالة التقديم */
document.getElementById("applications-list").addEventListener("change", function (e) {
  const select = e.target.closest("[data-app-status]");
  if (!select) return;
  const app = state.applications.find(function (a) {
    return a.id === select.getAttribute("data-app-status");
  });
  if (!app) return;
  const previous = app.status;
  app.status = select.value;
  if (!save(LS_KEYS.applications, state.applications)) {
    app.status = previous;
    toast(SAVE_ERROR, true);
    renderTracker();
    return;
  }
  logActivity("حدّثت حالة تقديمك إلى «" + (app.opportunityTitle || "فرصة") + "»: " + APP_STATUSES[app.status]);
  renderDashboard();
  toast("حُدّثت حالة التقديم: " + APP_STATUSES[app.status]);
});

/* تصدير واستيراد وطباعة */
document.getElementById("export-data").addEventListener("click", function () {
  const payload = {
    app: "shwfny", version: 3, exportedAt: new Date().toISOString(),
    profiles: state.profiles, opportunities: state.opportunities,
    applications: state.applications, mentorRequests: state.mentorRequests,
    favorites: state.favorites, activity: state.activity
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "shwfny-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  toast("نُزّلت نسختك الاحتياطية. احفظها في مكان آمن.");
});

document.getElementById("import-data").addEventListener("click", function () {
  document.getElementById("import-file").click();
});
document.getElementById("import-file").addEventListener("change", function (e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!file) return;
  if (file.size > 1024 * 1024) {
    toast("الملف كبير جداً. نسخة شوفني الاحتياطية يجب أن تكون أصغر من 1MB.", true);
    return;
  }
  file.text().then(function (text) {
    let data;
    try { data = JSON.parse(text); } catch (err) {
      toast("الملف ليس JSON صالحاً.", true);
      return;
    }
    if (!data || data.app !== "shwfny") {
      toast("هذا الملف ليس نسخة احتياطية من شوفني.", true);
      return;
    }
    if (!window.confirm("سيستبدل الاستيراد بياناتك الحالية على هذا الجهاز. متأكد؟")) return;
    state.profiles = normalizeProfiles(Array.isArray(data.profiles) ? data.profiles : []);
    state.opportunities = normalizeOpportunities(Array.isArray(data.opportunities) ? data.opportunities : []);
    state.applications = normalizeApplications(Array.isArray(data.applications) ? data.applications : []);
    state.mentorRequests = normalizeMentorRequests(Array.isArray(data.mentorRequests) ? data.mentorRequests : []);
    state.favorites = cleanStringArray(data.favorites, 300, 100);
    state.activity = normalizeActivity(Array.isArray(data.activity) ? data.activity : []);
    const ok = save(LS_KEYS.profiles, state.profiles) &&
      save(LS_KEYS.opportunities, state.opportunities) &&
      save(LS_KEYS.applications, state.applications) &&
      save(LS_KEYS.mentorRequests, state.mentorRequests) &&
      save(LS_KEYS.favorites, state.favorites) &&
      save(LS_KEYS.activity, state.activity);
    if (!ok) { toast(SAVE_ERROR, true); return; }
    logActivity("استوردت نسخة احتياطية من بياناتك");
    refreshAll();
    toast("استُوردت بياناتك بنجاح.");
  }).catch(function () {
    toast("تعذّرت قراءة الملف.", true);
  });
});

document.getElementById("print-summary").addEventListener("click", function () {
  if (typeof window.print === "function") window.print();
});

/* مسودات النماذج: لا يضيع ما كتبته إن أغلقت الصفحة */
const DRAFT_KEY = "shwfny_drafts";
const DRAFT_FORMS = {
  "profile-form": ["profile-name", "profile-track", "profile-city", "profile-title",
    "profile-skills", "profile-sample", "profile-link"],
  "opportunity-form": ["opp-title", "opp-form-type", "opp-form-track", "opp-city",
    "opp-pay", "opp-org", "opp-desc"]
};
function readDrafts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) { return {}; }
}
function clearDraft(formId) {
  const drafts = readDrafts();
  delete drafts[formId];
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); } catch (e) { /* تجاهل */ }
}
Object.keys(DRAFT_FORMS).forEach(function (formId) {
  const fields = DRAFT_FORMS[formId];
  const draft = readDrafts()[formId];
  if (draft) {
    fields.forEach(function (id) {
      if (typeof draft[id] === "string" && draft[id]) {
        document.getElementById(id).value = draft[id].slice(0, 600);
      }
    });
  }
  document.getElementById(formId).addEventListener("input", function () {
    const drafts = readDrafts();
    drafts[formId] = {};
    fields.forEach(function (id) {
      drafts[formId][id] = document.getElementById(id).value;
    });
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); } catch (e) { /* تجاهل */ }
  });
});

/* PWA: عمل دون اتصال وزر تثبيت */
if (typeof navigator !== "undefined" && "serviceWorker" in navigator &&
    typeof location !== "undefined" && /^https?:$/.test(location.protocol)) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () { /* الموقع يعمل بدونه */ });
  });
}
let deferredInstall = null;
if (typeof window.addEventListener === "function") {
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstall = e;
    document.getElementById("install-app").hidden = false;
  });
}
document.getElementById("install-app").addEventListener("click", function () {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  deferredInstall.userChoice.then(function () {
    deferredInstall = null;
    document.getElementById("install-app").hidden = true;
  });
});

/* المظهر الليلي */
function currentTheme() {
  const set = document.documentElement.getAttribute("data-theme");
  if (set === "dark" || set === "light") return set;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const btn = document.getElementById("theme-toggle");
  btn.textContent = theme === "dark" ? "☀" : "☾";
  btn.setAttribute("aria-label", theme === "dark" ? "التبديل إلى المظهر النهاري" : "التبديل إلى المظهر الليلي");
}
applyTheme(currentTheme());
document.getElementById("theme-toggle").addEventListener("click", function () {
  const next = currentTheme() === "dark" ? "light" : "dark";
  applyTheme(next);
  try { localStorage.setItem("shwfny_theme", next); } catch (e) { /* تجاهل */ }
});

/* ظهور تدريجي للأقسام عند التمرير */
if (!prefersReducedMotion && typeof IntersectionObserver !== "undefined" &&
    document.querySelectorAll) {
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  document.querySelectorAll(".reveal").forEach(function (el) { observer.observe(el); });
} else if (document.querySelectorAll) {
  document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in-view"); });
}

refreshAll();

/* رابط مباشر لبطاقة: #talent-<id> أو #opp-<id> */
(function highlightFromHash() {
  if (typeof location === "undefined" || !location.hash) return;
  const id = decodeURIComponent(location.hash.slice(1));
  if (!/^(talent|opp)-/.test(id)) return;
  const card = document.querySelector('[data-card-id="' + id.replace(/"/g, "") + '"]');
  if (!card) return;
  card.classList.add("highlight");
  scrollToEl(card);
  setTimeout(function () { card.classList.remove("highlight"); }, 2600);
})();
