import { useEffect, useMemo, useRef, useState } from "react";
import {
  TRACKS,
  OPP_TYPES,
  DEMO_PROFILES,
  DEMO_OPPORTUNITIES,
  DEMO_MENTORS,
  PROBLEMS,
} from "./data.js";
import {
  APP_STATUSES,
  makeId,
  cleanStringArray,
  normalizeProfiles,
  normalizeOpportunities,
  normalizeApplications,
  normalizeMentorRequests,
  normalizeActivity,
  normalizeFavorites,
  normalizeRecent,
  profileCompleteness,
  matchScore,
  normalizeSavedSearches,
  skillGaps,
  applicationDraft,
  trackerCsv,
  normalizeArabic,
  matchesSearch,
  isValidContact,
  isValidPay,
  payValue,
  cleanCity,
  arabicCountLabel,
  isSafeLink,
} from "./lib/utils.js";
import { TalentCard, OpportunityCard, MentorCard } from "./components/Cards.jsx";
import { supabase } from "./lib/supabase.js";

const PAGE_SIZE = 9;
const SAVE_ERROR =
  "تعذّر الحفظ في هذا المتصفح (قد يكون التخزين ممتلئاً أو محظوراً). لم يُحفظ شيء.";
const CITIES = [
  "دمشق", "ريف دمشق", "حلب", "حمص", "حماة", "اللاذقية", "طرطوس",
  "إدلب", "درعا", "السويداء", "دير الزور", "الرقة", "الحسكة", "القنيطرة",
];

function readDrafts() {
  try {
    const parsed = JSON.parse(localStorage.getItem("shwfny_drafts") || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

const scrollToEl = (el) => {
  if (!el) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
};

export default function App() {
  // State initialization - loaded from Supabase DB on mount
  const [profiles, setProfiles] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [mentorRequests, setMentorRequests] = useState([]);
  const [activity, setActivity] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [recent, setRecent] = useState([]);
  const [savedSearches, setSavedSearches] = useState([]);

  // Load from Supabase DB on component mount
  useEffect(() => {
    ;(async () => {
      const p = await supabase.from("talent_profiles").select("*").order("created_at", { ascending: false });
      setProfiles(p.data || []);
      const o = await supabase.from("opportunities").select("*").eq("status", "open").order("created_at", { ascending: false });
      setOpportunities(o.data || []);
      const a = await supabase.from("applications").select("*").order("created_at", { ascending: false });
      setApplications(a.data || []);
      // favorites need user_id - using demo approach for now
      const f = await supabase.from("favorites").select("*");
      setFavorites(f.data || []);
    })();
  }, []);

  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [matchProfileId, setMatchProfileId] = useState("");
  const [fontLarge, setFontLarge] = useState(() => {
    try { return localStorage.getItem(LS_KEYS.fontSize) === "large"; } catch { return false; }
  });
  const [toast, setToast] = useState(null);
  const [detail, setDetail] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [theme, setTheme] = useState(() => {
    const set = document.documentElement.getAttribute("data-theme");
    if (set === "dark" || set === "light") return set;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  const [talentFilter, setTalentFilter] = useState({
    query: "", track: "", city: "", sort: "new", favOnly: false, minRating: "",
  });
  const [oppFilter, setOppFilter] = useState({
    query: "", type: "", track: "", city: "", sort: "new", favOnly: false,
    minPay: "", remoteOnly: false,
  });
  const [talentVisible, setTalentVisible] = useState(PAGE_SIZE);
  const [oppVisible, setOppVisible] = useState(PAGE_SIZE);

  const drafts = useMemo(() => readDrafts(), []);
  const [profileForm, setProfileForm] = useState({
    name: "", track: "solar", city: "", title: "", skills: "", sample: "", link: "",
    ...(drafts["profile-form"] || {}),
  });
  const [oppForm, setOppForm] = useState({
    title: "", type: "trial", track: "solar", city: "", pay: "", org: "", desc: "",
    ...(drafts["opportunity-form"] || {}),
  });
  const [applyForm, setApplyForm] = useState({ opportunityId: "", name: "", contact: "", message: "" });
  const [mentorForm, setMentorForm] = useState({
    mentorId: DEMO_MENTORS[0]?.id || "", name: "", goal: "",
  });
  const [invalidField, setInvalidField] = useState("");

  /* الحفظ في Supabase DB */
  async function saveToDB(table, record) {
    const { data, error } = await supabase.from(table).insert([record]).select();
    if (error) throw error;
    return data[0];
  }

  /* الحفظ المحلي (للدرافطات فقط) */
  function saveLocal(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function commit(setter, key, next) {
    if (!saveLocal(key, next)) {
      showToast(SAVE_ERROR, true);
      return false;
    }
    setter(next);
    return true;
  }

  function logActivity(text, base = activity) {
    const next = [{ text, at: new Date().toISOString() }, ...base].slice(0, 30);
    if (saveLocal(LS_KEYS.activity, next)) setActivity(next);
    return next;
  }

  const isFavorite = (kind, id) => favorites.includes(`${kind}:${id}`);

  function openDetail(kind, item) {
    setDetail({ kind, item });
    const entry = {
      kind, id: item.id,
      title: kind === "profile" ? item.name : item.title,
      at: new Date().toISOString(),
    };
    const next = normalizeRecent([entry, ...recent]);
    if (saveLocal(LS_KEYS.recent, next)) setRecent(next);
  }

  function toggleCompare(profile) {
    setCompareIds((ids) => {
      if (ids.includes(profile.id)) return ids.filter((id) => id !== profile.id);
      if (ids.length >= 3) {
        showToast("يمكنك مقارنة 3 ملفات كحد أقصى. أزل واحداً أولاً.", true);
        return ids;
      }
      return [...ids, profile.id];
    });
  }

  function toggleFavorite(kind, item) {
    const key = `${kind}:${item.id}`;
    const next = favorites.includes(key)
      ? favorites.filter((f) => f !== key)
      : [key, ...favorites];
    commit(setFavorites, LS_KEYS.favorites, next);
  }

  function shareItem(title, text, hash) {
    const url = `${location.origin}${location.pathname}${hash}`;
    if (navigator.share) {
      navigator.share({ title, text, url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(`${text}\n${url}`).then(
        () => showToast("نُسخ رابط المشاركة. الصقه أينما تريد."),
        () => showToast("تعذّر النسخ التلقائي.", true)
      );
    } else {
      showToast(`رابط المشاركة: ${url}`);
    }
  }

  function saveSearch(kind) {
    const filter = kind === "talents" ? talentFilter : oppFilter;
    const parts = [filter.query, TRACKS[filter.track], filter.city,
      kind === "opportunities" ? OPP_TYPES[filter.type] : ""].filter(Boolean);
    const label = parts.join(" · ") || (kind === "talents" ? "كل المواهب" : "كل الفرص");
    const entry = {
      id: makeId("search"), kind, label, filter: { ...filter },
      at: new Date().toISOString(),
    };
    const next = normalizeSavedSearches([entry, ...savedSearches]);
    if (!commit(setSavedSearches, LS_KEYS.savedSearches, next)) return;
    showToast(`حُفظ البحث: ${label}`);
  }

  function applySavedSearch(search) {
    if (search.kind === "talents") {
      setTalentFilter({
        query: "", track: "", city: "", sort: "new", favOnly: false, minRating: "",
        ...search.filter,
      });
      setTalentVisible(PAGE_SIZE);
      scrollToEl(document.getElementById("talents"));
    } else {
      setOppFilter({
        query: "", type: "", track: "", city: "", sort: "new", favOnly: false,
        minPay: "", remoteOnly: false, ...search.filter,
      });
      setOppVisible(PAGE_SIZE);
      scrollToEl(document.getElementById("opportunities"));
    }
  }

  function renderSavedSearches(kind) {
    const list = savedSearches.filter((x) => x.kind === kind);
    return (
      <div className="saved-searches">
        <button className="btn btn-ghost btn-small" type="button" onClick={() => saveSearch(kind)}>
          ★ احفظ هذا البحث
        </button>
        {list.map((search) => (
          <span className="saved-search-chip" key={search.id}>
            <button type="button" onClick={() => applySavedSearch(search)}>{search.label}</button>
            <button type="button" aria-label={`حذف البحث المحفوظ ${search.label}`}
              onClick={() => {
                const next = savedSearches.filter((x) => x.id !== search.id);
                commit(setSavedSearches, LS_KEYS.savedSearches, next);
              }}
              &times;
            </button>
          </span>
        ))}
      </div>
    );
  }

  const shareProfile = (p) =>
    shareItem(`شوفني | ${p.name}`, `${p.name} — ${p.title} (${p.city}) على «شوفني»: مهارته تُرى بالعمل.`, `#talent-${p.id}`);
  const shareOpportunity = (o) =>
    shareItem(`شوفني | ${o.title}`, `${o.title} — ${o.org} (${o.city})، الأجر: ${o.pay}. فرصة على «شوفني».`, `#opp-${o.id}`);

  /* المظهر */
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(LS_KEYS.theme, theme);
    } catch { /* تجاهل */ }
  }, [theme]);

  /* حجم خط أكبر لسهولة القراءة */
  useEffect(() => {
    document.documentElement.classList.toggle("font-large", fontLarge);
    try {
      localStorage.setItem(LS_KEYS.fontSize, fontLarge ? "large" : "normal");
    } catch { /* تجاهل */ }
  }, [fontLarge]);

  useEffect(() => {
    const dialog = compareRef.current;
    if (!dialog) return;
    if (compareOpen && !dialog.open) dialog.showModal?.();
    if (!compareOpen && dialog.open) dialog.close?.();
  }, [compareOpen]);

  /* اختصار لوحة مفاتيح: / للبحث */
  useEffect(() => {
    const handler = (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
        e.preventDefault();
        scrollToEl(document.getElementById("talents"));
        document.getElementById("talent-search")?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  /* تثبيت PWA */
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  /* ظهور تدريجي */
  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.08 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  /* رابط مباشر لبطاقة */
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!/^(talent|opp)-/.test(id)) return;
    const card = document.querySelector(`[data-card-id="${id.replace(/"/g, "")}"]`);
    if (!card) return;
    card.classList.add("highlight");
    scrollToEl(card);
    const t = setTimeout(() => card.classList.remove("highlight"), 2600);
    return () => clearTimeout(t);
  }, []);

  /* نافذة التفاصيل */
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (detail && !dialog.open) dialog.showModal?.();
    if (!detail && dialog.open) dialog.close?.();
  }, [detail]);

  /* مسودات النماذج */
  useEffect(() => {
    try {
      localStorage.setItem(
        LS_KEYS.drafts,
        JSON.stringify({ "profile-form": profileForm, "opportunity-form": oppForm })
      );
    } catch { /* تجاهل */ }
  }, [profileForm, oppForm]);

  const talentCities = useMemo(
    () => [...new Set(allProfiles.map((p) => p.city).filter(Boolean))],
    [allProfiles]
  );
  const oppCities = useMemo(
    () => [...new Set(allOpportunities.map((o) => o.city).filter(Boolean))],
    [allOpportunities]
  );

  const filteredTalents = useMemo(() => {
    const list = allProfiles.filter((p) => {
      if (talentFilter.favOnly && !isFavorite("p", p.id)) return false;
      if (talentFilter.track && p.track !== talentFilter.track) return false;
      if (talentFilter.city && p.city !== talentFilter.city) return false;
      if (talentFilter.minRating && (p.rating || 0) < Number(talentFilter.minRating)) return false;
      const haystack = [p.name, p.title, p.city, (p.skills || []).join(" "),
        (p.badges || []).join(" "), TRACKS[p.track] || "", p.sample].join(" ");
      return matchesSearch(haystack, talentFilter.query);
    });
    if (talentFilter.sort === "rating") list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (talentFilter.sort === "tasks") list.sort((a, b) => (b.tasks || 0) - (a.tasks || 0));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProfiles, talentFilter, favorites]);

  const matchProfile =
    allProfiles.find((p) => p.id === matchProfileId) || profiles[0] || null;

  const filteredOpps = useMemo(() => {
    const list = allOpportunities.filter((o) => {
      if (oppFilter.favOnly && !isFavorite("o", o.id)) return false;
      if (oppFilter.type && o.type !== oppFilter.type) return false;
      if (oppFilter.track && o.track !== oppFilter.track) return false;
      if (oppFilter.city && o.city !== oppFilter.city) return false;
      if (oppFilter.remoteOnly && o.city !== "عن بُعد") return false;
      if (oppFilter.minPay && payValue(o.pay) < Number(oppFilter.minPay)) return false;
      const haystack = [o.title, o.org, o.city, o.desc, o.pay,
        OPP_TYPES[o.type] || "", TRACKS[o.track] || ""].join(" ");
      return matchesSearch(haystack, oppFilter.query);
    });
    if (oppFilter.sort === "pay") list.sort((a, b) => payValue(b.pay) - payValue(a.pay));
    if (oppFilter.sort === "match" && matchProfile) {
      list.sort((a, b) => matchScore(matchProfile, b).score - matchScore(matchProfile, a).score);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOpportunities, oppFilter, favorites, matchProfile]);

  function markInvalid(id, message) {
    setInvalidField(id);
    document.getElementById(id)?.focus();
    showToast(message, true);
    return false;
  }

  function requireFields(pairs) {
    for (const [id, value] of pairs) {
      if (!String(value || "").trim()) {
        return markInvalid(id, "يرجى تعبئة كل الحقول المطلوبة.");
      }
    }
    setInvalidField("");
    return true;
  }

  const fieldProps = (id) => ({
    id,
    "aria-invalid": invalidField === id || undefined,
    onInput: () => invalidField === id && setInvalidField(""),
  });

  async function submitProfile(e) {
    e.preventDefault();
    const f = profileForm;
    if (!requireFields([
      ["profile-name", f.name], ["profile-city", f.city], ["profile-title", f.title],
      ["profile-skills", f.skills], ["profile-sample", f.sample],
    ])) return;
    const skills = cleanStringArray(f.skills.split(/[،,]/), 20, 30);
    if (!skills.length) return markInvalid("profile-skills", "اذكر مهارة واحدة على الأقل.");
    if (skills.length > 8) return markInvalid("profile-skills", "اذكر 8 مهارات كحد أقصى، واختر الأقوى.");
    if (f.link.trim() && !isSafeLink(f.link)) {
      return markInvalid("profile-link", "رابط نموذج العمل يجب أن يبدأ بـ http:// أو https:// أو اتركه فارغاً.");
    }
    const profile = {
      id: makeId("user-p"), demo: false, name: f.name.trim(), track: f.track,
      city: cleanCity(f.city), title: f.title.trim(), skills,
      sample: f.sample.trim(), link: f.link.trim(),
      badges: ["بانتظار التحقق"], rating: null, tasks: 0,
    };
    const duplicate = profiles.some(
      (p) =>
        normalizeArabic(p.name) === normalizeArabic(profile.name) &&
        normalizeArabic(p.title) === normalizeArabic(profile.title) &&
        normalizeArabic(p.city) === normalizeArabic(profile.city)
    );
    if (duplicate) {
      showToast("يوجد ملف بنفس الاسم والعنوان والمدينة على هذا الجهاز. لم يُنشأ ملف مكرر.", true);
      return;
    }
    // Save to Supabase DB
    const newProfile = { ...profile, created_at: new Date().toISOString() };
    const { data, error } = await supabase.from("talent_profiles").insert([newProfile]).select();
    if (error) throw error;
    setProfiles([data[0], ...profiles]);
    logActivity(`أنشأت ملف مهارة: ${profile.name} (${profile.title})`);
    setProfileForm({ name: "", track: "solar", city: "", title: "", skills: "", sample: "", link: "" });
    showToast("تم نشر ملفك! ظهر الآن في قسم المواهب.");
    scrollToEl(document.getElementById("talents"));
  }

  async function submitOpportunity(e) {
    e.preventDefault();
    const f = oppForm;
    if (!requireFields([
      ["opp-title", f.title], ["opp-city", f.city], ["opp-pay", f.pay],
      ["opp-org", f.org], ["opp-desc", f.desc],
    ])) return;
    if (!isValidPay(f.pay)) {
      return markInvalid("opp-pay", "اذكر أجراً رقمياً موجباً واضحاً، مثل: 3,500 ل.س للمهمة. المهام التجريبية مدفوعة دائماً.");
    }
    const opp = {
      id: makeId("user-o"), demo: false, title: f.title.trim(), type: f.type,
      track: f.track, city: cleanCity(f.city), pay: f.pay.trim(),
      org: f.org.trim(), desc: f.desc.trim(),
    };
    const duplicate = opportunities.some(
      (o) =>
        normalizeArabic(o.title) === normalizeArabic(opp.title) &&
        normalizeArabic(o.org) === normalizeArabic(opp.org) &&
        normalizeArabic(o.city) === normalizeArabic(opp.city)
    );
    if (duplicate) {
      showToast("توجد فرصة بنفس العنوان والجهة والمكان على هذا الجهاز. لم تُنشر نسخة مكررة.", true);
      return;
    }
    // Save to Supabase DB
    const newOpp = { ...opp, created_at: new Date().toISOString() };
    const { data, error } = await supabase.from("opportunities").insert([newOpp]).select();
    if (error) throw error;
    setOpportunities([data[0], ...opportunities]);
    logActivity(`نشرت فرصة: ${opp.title}`);
    setOppForm({ title: "", type: "trial", track: "solar", city: "", pay: "", org: "", desc: "" });
    showToast("تم نشر الفرصة! ظهرت الآن في قسم الفرص.");
    scrollToEl(document.getElementById("opportunities"));
  }

  async function submitApplication(e) {
    e.preventDefault();
    const f = applyForm;
    const opportunityId = f.opportunityId || allOpportunities[0]?.id || "";
    if (!requireFields([
      ["apply-name", f.name], ["apply-contact", f.contact], ["apply-message", f.message],
    ])) return;
    if (!isValidContact(f.contact)) {
      return markInvalid("apply-contact", "أدخل رقم واتساب صحيحاً أو بريداً إلكترونياً صحيحاً.");
    }
    const opp = allOpportunities.find((o) => o.id === opportunityId);
    const contactKey = normalizeArabic(f.contact).replace(/[^0-9a-z@.]/g, "");
    const duplicate = applications.some(
      (a) =>
        a.opportunityId === opportunityId &&
        normalizeArabic(a.contact).replace(/[^0-9a-z@.]/g, "") === contactKey
    );
    if (duplicate) {
      showToast("سبق أن قدّمت إلى هذه الفرصة بنفس وسيلة التواصل على هذا الجهاز.", true);
      return;
    }
    const application = {
      id: makeId("user-a"), status: "sent", opportunityId,
      opportunityTitle: opp?.title || "", name: f.name.trim(),
      contact: f.contact.trim(), message: f.message.trim(),
      at: new Date().toISOString(),
    };
    // Save to Supabase DB
    const newApp = { ...application, created_at: new Date().toISOString() };
    const { data, error } = await supabase.from("applications").insert([newApp]).select();
    if (error) throw error;
    setApplications([data[0], ...applications]);
    logActivity(`قدّمت إلى فرصة: ${opp?.title || ""}`);
    setApplyForm({ opportunityId: "", name: "", contact: "", message: "" });
    showToast("تم إرسال طلبك التجريبي بنجاح. بالتوفيق!");
  }

  async function submitMentor(e) {
    e.preventDefault();
    const f = mentorForm;
    if (!requireFields([["mentor-name", f.name], ["mentor-goal", f.goal]])) return;
    const mentor = DEMO_MENTORS.find((m) => m.id === f.mentorId);
    const duplicate = mentorRequests.some(
      (r) =>
        r.mentorId === f.mentorId &&
        normalizeArabic(r.name) === normalizeArabic(f.name) &&
        normalizeArabic(r.goal) === normalizeArabic(f.goal)
    );
    if (duplicate) {
      showToast("سبق أن أرسلت نفس طلب الإرشاد إلى هذا المرشد على هذا الجهاز.", true);
      return;
    }
    const request = {
      mentorId: f.mentorId, mentorName: mentor?.name || "",
      name: f.name.trim(), goal: f.goal.trim(), at: new Date().toISOString(),
    };
    // Save to Supabase DB
    const newRequest = { ...request, created_at: new Date().toISOString() };
    const { data, error } = await supabase.from("mentor_requests").insert([newRequest]).select();
    if (error) throw error;
    setMentorRequests([data[0], ...mentorRequests]);
    logActivity(`طلبت مراجعة معرض أعمال من: ${mentor?.name || ""}`);
    setMentorForm({ mentorId: f.mentorId, name: "", goal: "" });
    showToast("تم إرسال طلب الإرشاد التجريبي بنجاح.");
  }

  function deleteOwn(kind, item) {
    const label = kind === "p" ? `ملفك «${item.name}»` : `فرصتك «${item.title}»`;
    if (!window.confirm(`سيُحذف ${label} من هذا الجهاز. يمكنك التراجع فوراً من التنبيه.`)) return;
    const prevProfiles = profiles;
    const prevOpps = opportunities;
    const prevFavorites = favorites;
    if (kind === "p") {
      // Delete from Supabase DB
      const { error } = await supabase.from("talent_profiles").delete().eq("id", item.id);
      if (error) throw error;
      setProfiles(profiles.filter((p) => p.id !== item.id));
    } else {
      // Delete opportunity from DB
      const { error } = await supabase.from("opportunities").delete().eq("id", item.id);
      if (error) throw error;
      setOpportunities(opportunities.filter((o) => o.id !== item.id));
    }
    const nextFav = favorites.filter((f) => f !== `${kind}:${item.id}`);
    // Update favorites in localStorage
    if (saveLocal(LS_KEYS.favorites, nextFav)) setFavorites(nextFav);
    logActivity(kind === "p" ? `حذفت ملف مهارة: ${item.name}` : `حذفت فرصة: ${item.title}`);
    setDetail(null);
    showToast("حُذف من هذا الجهاز.", false, {
      label: "تراجع",
      run: () => {
        if (kind === "p") {
          // Restore profile
          const { data, error } = await supabase.from("talent_profiles").select("*").eq("id", item.id);
          if (data && data.length > 0) {
            setProfiles([data[0], ...profiles.filter((p) => p.id !== item.id)]);
          }
        } else {
          // Restore opportunity
          const { data, error } = await supabase.from("opportunities").select("*").eq("id", item.id);
          if (data && data.length > 0) {
            setOpportunities([data[0], ...opportunities.filter((o) => o.id !== item.id)]);
          }
        }
        if (saveLocal(LS_KEYS.favorites, prevFavorites)) setFavorites(prevFavorites);
        setToast(null);
        showToast("استُعيد المحذوف.");
      },
    });
  }

  function clearAllData() {
    const total = profiles.length + opportunities.length + applications.length +
      mentorRequests.length + activity.length + favorites.length;
    if (!total) return showToast("لا توجد بيانات تجريبية محفوظة على هذا الجهاز.");
    if (!window.confirm("سيُمسح كل ما أنشأته على هذا الجهاز نهائياً ولا يمكن التراجع. متأكد؟")) return;
    // Clear all tables in Supabase DB
    const tables = ["talent_profiles", "opportunities", "applications", "mentor_requests", "favorites"];
    for (const table of tables) {
      const { error } = await supabase.from(table).delete().gte("id", 0);
      if (error) console.error(`Error clearing ${table}:`, error);
    }
    setProfiles([]); setOpportunities([]); setApplications[];
    setMentorRequests([]); setActivity([]); setFavorites([]); setRecent([]); setCompareIds([]); setSavedSearches[];
    showToast("تم مسح بياناتك من قاعدة البيانات.");
  }

  function exportData() {
    const payload = {
      app: "shwfny", version: 4, exportedAt: new Date().toISOString(),
      profiles, opportunities, applications, mentorRequests, favorites, activity, recent, savedSearches,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shwfny-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("نُزّلت نسختك الاحتياطية. احفظها في مكان آمن.");
  }

  function exportTrackerCsv() {
    if (!applications.length) return showToast("لا طلبات تقديم لتصديرها بعد.", true);
    const blob = new Blob([trackerCsv(applications)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shwfny-applications-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("نُزّل جدول طلباتك CSV.");
  }

  async function importData(file) {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      return showToast("الملف كبير جداً. نسخة شوفني الاحتياطية يجب أن تكون أصغر من 1MB.", true);
    }
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      return showToast("الملف ليس JSON صالحاً.", true);
    }
    if (!data || data.app !== "shwfny") {
      return showToast("هذا الملف ليس نسخة احتياطية من شوفني.", true);
    }
    if (!window.confirm("سيستبدل الاستيراد بياناتك الحالية على هذا الجهاز. متأكد؟")) return;
    const next = {
      profiles: normalizeProfiles(data.profiles),
      opportunities: normalizeOpportunities(data.opportunities),
      applications: normalizeApplications(data.applications),
      mentorRequests: normalizeMentorRequests(data.mentorRequests),
      favorites: normalizeFavorites(data.favorites),
      activity: normalizeActivity(data.activity),
      recent: normalizeRecent(data.recent),
      savedSearches: normalizeSavedSearches(data.savedSearches),
    };
    const ok =
      saveLocal(LS_KEYS.profiles, next.profiles) &&
      saveLocal(LS_KEYS.opportunities, next.opportunities) &&
      saveLocal(LS_KEYS.applications, next.applications) &&
      saveLocal(LS_KEYS.mentorRequests, next.mentorRequests) &&
      saveLocal(LS_KEYS.favorites, next.favorites) &&
      saveLocal(LS_KEYS.activity, next.activity) &&
      saveLocal(LS_KEYS.recent, next.recent) &&
      saveLocal(LS_KEYS.savedSearches, next.savedSearches);
    if (!ok) return showToast(SAVE_ERROR, true);
    setProfiles(next.profiles); setOpportunities(next.opportunities);
    setApplications(next.applications); setMentorRequests(next.mentorRequests);
    setFavorites(next.favorites); setRecent(next.recent); setSavedSearches(next.savedSearches);
    logActivity("استوردت نسخة احتياطية من بياناتك", next.activity);
    showToast("استُوردت بياناتك بنجاح.");
  }

  function startApply(opp) {
    setDetail(null);
    setApplyForm((f) => ({ ...f, opportunityId: opp.id }));
    scrollToEl(applyPanelRef.current);
    applyNameRef.current?.focus({ preventScroll: true });
  }

  function startMentorRequest(mentor) {
    setMentorForm((f) => ({ ...f, mentorId: mentor.id }));
    scrollToEl(mentorFormRef.current);
    mentorNameRef.current?.focus({ preventScroll: true });
  }

  const stats = [
    { num: profiles.length, label: "ملف مهارة أنشأته" },
    { num: opportunities.length, label: "فرصة نشرتها" },
    { num: applications.length, label: "طلب تقديم أرسلته" },
    { num: mentorRequests.length, label: "طلب إرشاد أرسلته" },
    { num: favorites.length, label: "عنصر محفوظ ♥" },
  ];

  return (
    <>
      <a className="skip-link" href="#main">تخطَّ إلى المحتوى</a>

      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" aria-label="شوفني — الصفحة الرئيسية">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
            </span>
            <span>شوفني</span>
          </a>
          <nav className="main-nav" aria-label="التنقل الرئيسي">
            <a href="#talents">المواهب</a>
            <a href="#opportunities">الفرص</a>
            <a href="#mentors">المرشدون</a>
            <a href="#how">كيف تعمل؟</a>
            <a href="#problems">المشاكل والحلول</a>
            <a href="#dashboard">طلباتي</a>
          </nav>
          {installPrompt && (
            <button
              className="btn btn-ghost btn-small"
              type="button"
              onClick={async () => {
                installPrompt.prompt();
                await installPrompt.userChoice;
                setInstallPrompt(null);
              }}
            >
              ثبّت التطبيق
            </button>
          )}
          <button
            className="theme-toggle"
            type="button"
            aria-label={fontLarge ? "تصغير حجم الخط" : "تكبير حجم الخط"}
            aria-pressed={fontLarge}
            onClick={() => setFontLarge(!fontLarge)}
          >
            {fontLarge ? "A" : "A+"}
          </button>
          <button
            className="theme-toggle"
            type="button"
            aria-label={theme === "dark" ? "التبديل إلى المظهر النهاري" : "التبديل إلى المظهر الليلي"}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <a className="btn btn-primary btn-small" href="#create-profile">أنشئ ملفك</a>
        </div>
      </header>

      <main id="main">
        <section className="hero" id="top">
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">منصة إثبات مهارات للشباب والعائدين السوريين</p>
              <h1>
                مو كل شخص ما لاقى فرصة يعني ما عنده موهبة…<br />
                <span className="accent">أحياناً كل اللي ناقصه حدا يشوفه.</span>
              </h1>
              <p className="lead">
                «شوفني» تُظهر قدرتك العملية بنماذج عمل وشارات تحقق، لا بالسيرة الذاتية فقط.
                أصحاب العمل يقدّمون مهام تجريبية <strong>مدفوعة</strong> وتدريباً مهنياً وعملاً
                محلياً وعن بُعد، ومرشدون يراجعون معرض أعمالك ويوجّهونك.
              </p>
              <div className="hero-actions">
                <a className="btn btn-primary" href="#create-profile">اعرض مهارتك</a>
                <a className="btn btn-ghost" href="#publish-opportunity">انشر فرصة</a>
              </div>
              <ul className="hero-points">
                <li>خمسة مسارات: طاقة شمسية، تصميم ومونتاج، بناء وتشطيب، برمجة ودعم تقني، حرف وخدمات</li>
                <li>مهام تجريبية مدفوعة فقط — لا مهام طويلة بلا أجر</li>
                <li>مجاني للباحثين عن عمل</li>
              </ul>
              <div className="skill-chips" aria-label="مهارات في المنصة">
                {["تركيب ألواح شمسية", "مونتاج فيديو", "هوية بصرية", "نجارة",
                  "دهان وتشطيب", "سباكة وبلاط", "برمجة React", "شبكات ودعم فني",
                  "خياطة", "حلاقة", "حلويات"].map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
              <div className="hero-stats" aria-label="أرقام المنصة التجريبية">
                <span><strong>{allProfiles.length}</strong> ملف مهارة</span>
                <span><strong>{allOpportunities.length}</strong> فرصة</span>
                <span><strong>{DEMO_MENTORS.length}</strong> مرشد</span>
                <span><strong>{applications.length}</strong> طلبك على الجهاز</span>
              </div>
            </div>
            <div className="hero-card" aria-label="ملخص المنصة">
              <div className="hero-card-head">
                <span className="demo-badge">نموذج تجريبي</span>
                <span className="hero-card-title">كيف تتحول المهارة إلى فرصة؟</span>
              </div>
              <ol className="steps-mini">
                {[
                  ["اعرض عملك", "صور وفيديو ونماذج حقيقية من شغلك."],
                  ["وثّق مهارتك", "اختبار عملي قصير وشارة verify."],
                  ["ابدأ بمهمة مدفوعة", "تجربة صغيرة بأجر واضح، ثم عمل أكبر."],
                  ["ابنِ سجلك", "تقييمات موثقة تفتح لك أبواباً أكثر."],
                ].map(([title, text], i) => (
                  <li key={title}>
                    <span className="step-num">{i + 1}</span>
                    <div><strong>{title}</strong><p>{text}</p></div>
                  </li>
                ))}
              </ol>
              <p className="notice">
                تنبيه: هذا نموذج أولي للتجربة والتحقق من الفكرة. الحسابات والفرص الافتتاحية
                موسومة «تجريبي»، ولا يوجد دفع حقيقي أو حسابات مستخدمين حقيقية بعد.
                بياناتك التجريبية تُحفظ في متصفحك فقط.
              </p>
            </div>
          </div>
        </section>

        <section className="section reveal" id="talents">
          <div className="container">
            <div className="section-head">
              <h2>مواهب تُرى بالعمل، لا بالكلام</h2>
              <p>ابحث وصفِّ حسب المسار أو المدينة أو المهارة. كل الملفات الافتتاحية تجريبية لعرض الفكرة.</p>
            </div>
            <form className="filters" aria-label="بحث وتصفية المواهب" onSubmit={(e) => e.preventDefault()}>
              <div className="field field-grow">
                <label htmlFor="talent-search">ابحث باسم أو مهارة</label>
                <input
                  type="search" id="talent-search" autoComplete="off"
                  placeholder="مثال: مونتاج، بطاريات، هوية بصرية…"
                  value={talentFilter.query}
                  onChange={(e) => { setTalentVisible(PAGE_SIZE); setTalentFilter({ ...talentFilter, query: e.target.value }); }}
                />
              </div>
              <div className="field">
                <label htmlFor="talent-track">المسار</label>
                <select id="talent-track" value={talentFilter.track}
                  onChange={(e) => setTalentFilter({ ...talentFilter, track: e.target.value })}>
                  <option value="">كل المسارات</option>
                  {Object.entries(TRACKS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="talent-city">المدينة</label>
                <select id="talent-city" value={talentFilter.city}
                  onChange={(e) => setTalentFilter({ ...talentFilter, city: e.target.value })}>
                  <option value="">كل المدن</option>
                  {talentCities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="talent-sort">الترتيب</label>
                <select id="talent-sort" value={talentFilter.sort}
                  onChange={(e) => setTalentFilter({ ...talentFilter, sort: e.target.value })}>
                  <option value="new">الأحدث أولاً</option>
                  <option value="rating">الأعلى تقييماً</option>
                  <option value="tasks">الأكثر مهام منجزة</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="talent-min-rating">أدنى تقييم</label>
                <select id="talent-min-rating" value={talentFilter.minRating}
                  onChange={(e) => setTalentFilter({ ...talentFilter, minRating: e.target.value })}>
                  <option value="">الكل</option>
                  <option value="4.5">4.5 فأعلى</option>
                  <option value="4.8">4.8 فأعلى</option>
                  <option value="5">5.0 فقط</option>
                </select>
              </div>
              <div className="field field-check">
                <label className="check-label" htmlFor="talent-fav-only">
                  <input type="checkbox" id="talent-fav-only" checked={talentFilter.favOnly}
                    onChange={(e) => setTalentFilter({ ...talentFilter, favOnly: e.target.checked })} />
                  المحفوظة فقط ♥
                </label>
              </div>
            </form>
            <p className="results-count" role="status">
              عرض {filteredTalents.length} من {allProfiles.length}{" "}
              {arabicCountLabel(allProfiles.length, "ملف مهارة", "ملفي مهارة", "ملفات مهارة", "ملف مهارة")}
            </p>
            {renderSavedSearches("talents")}
            <div className="cards-grid">
              {filteredTalents.slice(0, talentVisible).map((p) => (
                <TalentCard
                  key={p.id} profile={p} favorite={isFavorite("p", p.id)}
                  onToggleFavorite={(item) => toggleFavorite("p", item)}
                  onShare={shareProfile}
                  onDetail={(item) => openDetail("profile", item)}
                  onDelete={(item) => deleteOwn("p", item)}
                  compareSelected={compareIds.includes(p.id)}
                  onToggleCompare={toggleCompare}
                  allProfiles={allProfiles}
                  applications={applications}
                  mentorRequests={mentorRequests}
                />
              ))}
            </div>
            {filteredTalents.length === 0 && (
              <p className="empty-state">لا نتائج مطابقة. جرّب كلمة أخرى أو أعد ضبط التصفية.</p>
            )}
            {filteredTalents.length > talentVisible && (
              <div className="load-more-wrap">
                <button className="btn btn-ghost" type="button"
                  onClick={() => setTalentVisible(talentVisible + PAGE_SIZE)}>
                  عرض المزيد من المواهب
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="section section-alt reveal" id="opportunities">
          <div className="container">
            <div className="section-head">
              <h2>فرص تبدأ بمهمة صغيرة مدفوعة</h2>
              <p>مهام تجريبية مدفوعة، تدريبات، عمل محلي وعن بُعد. الفرص الافتتاحية تجريبية.</p>
            </div>
            <form className="filters" aria-label="بحث وتصفية الفرص" onSubmit={(e) => e.preventDefault()}>
              <div className="field field-grow">
                <label htmlFor="opp-search">ابحث في الفرص</label>
                <input type="search" id="opp-search" autoComplete="off"
                  placeholder="مثال: مونتاج، حمص، صيانة…"
                  value={oppFilter.query}
                  onChange={(e) => { setOppVisible(PAGE_SIZE); setOppFilter({ ...oppFilter, query: e.target.value }); }} />
              </div>
              <div className="field">
                <label htmlFor="opp-type">نوع الفرصة</label>
                <select id="opp-type" value={oppFilter.type}
                  onChange={(e) => setOppFilter({ ...oppFilter, type: e.target.value })}>
                  <option value="">كل الأنواع</option>
                  {Object.entries(OPP_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="opp-track">المسار</label>
                <select id="opp-track" value={oppFilter.track}
                  onChange={(e) => setOppFilter({ ...oppFilter, track: e.target.value })}>
                  <option value="">كل المسارات</option>
                  {Object.entries(TRACKS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="opp-city-filter">المكان</label>
                <select id="opp-city-filter" value={oppFilter.city}
                  onChange={(e) => setOppFilter({ ...oppFilter, city: e.target.value })}>
                  <option value="">كل الأماكن</option>
                  {oppCities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="opp-sort">الترتيب</label>
                <select id="opp-sort" value={oppFilter.sort}
                  onChange={(e) => setOppFilter({ ...oppFilter, sort: e.target.value })}>
                  <option value="new">الأحدث أولاً</option>
                  <option value="pay">الأعلى أجراً</option>
                  <option value="match">الأعلى تطابقاً مع ملفي</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="opp-min-pay">أدنى أجر (ل.س)</label>
                <select id="opp-min-pay" value={oppFilter.minPay}
                  onChange={(e) => setOppFilter({ ...oppFilter, minPay: e.target.value })}>
                  <option value="">الكل</option>
                  <option value="3000">3,000 ل.س فأعلى</option>
                  <option value="7000">7,000 ل.س فأعلى</option>
                  <option value="15000">15,000 ل.س فأعلى</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="match-profile">ملف المطابقة</label>
                <select id="match-profile" value={matchProfile?.id || ""}
                  onChange={(e) => setMatchProfileId(e.target.value)}>
                  {profiles.length === 0 && <option value="">أنشئ ملفك أولاً</option>}
                  {allProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}{p.demo ? " (تجريبي)" : " (ملفي)"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field field-check">
                <label className="check-label" htmlFor="opp-remote-only">
                  <input type="checkbox" id="opp-remote-only" checked={oppFilter.remoteOnly}
                    onChange={(e) => setOppFilter({ ...oppFilter, remoteOnly: e.target.checked })} />
                  عن بُعد فقط
                </label>
              </div>
              <div className="field field-check">
                <label className="check-label" htmlFor="opp-fav-only">
                  <input type="checkbox" id="opp-fav-only" checked={oppFilter.favOnly}
                    onChange={(e) => setOppFilter({ ...oppFilter, favOnly: e.target.checked })} />
                  المحفوظة فقط ♥
                </label>
              </div>
            </form>
            <p className="results-count" role="status">
              عرض {filteredOpps.length} من {allOpportunities.length}{" "}
              {arabicCountLabel(allOpportunities.length, "فرصة", "فرصتين", "فرص", "فرصة")}
            </p>
            {renderSavedSearches("opportunities")}
            {matchProfile && (
              <p className="form-hint">
                Degree matching calculated for file «{matchProfile.name}» from track and location and skills
                mentioned in the opportunity. Hover over the badge to see reasons.
              </p>
            )}
            <div className="cards-grid">
              {filteredOpps.slice(0, oppVisible).map((o) => (
                <OpportunityCard
                  key={o.id} opportunity={o} favorite={isFavorite("o", o.id)}
                  onToggleFavorite={(item) => toggleFavorite("o", item)}
                  onShare={shareOpportunity}
                  onDetail={(item) => openDetail("opportunity", item)}
                  onDelete={(item) => deleteOwn("o", item)}
                  onApply={startApply}
                  match={matchProfile ? matchScore(matchProfile, o) : null}
                />
              ))}
            </div>
            {filteredOpps.length === 0 && (
              <p className="empty-state">لا فرص مطابقة حالياً.</p>
            )}
            {filteredOpps.length > oppVisible && (
              <div className="load-more-wrap">
                <button className="btn btn-ghost" type="button"
                  onClick={() => setOppVisible(oppVisible + PAGE_SIZE)}>
                  عرض المزيد من الفرص
                </button>
              </div>
            )}

            <div className="panel" ref={applyPanelRef}>
              <h3>التقديم إلى فرصة</h3>
              <form onSubmit={submitApplication} noValidate>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="apply-opportunity">الفرصة</label>
                    <select id="apply-opportunity" required
                      value={applyForm.opportunityId || allOpportunities[0]?.id || ""}
                      onChange={(e) => setApplyForm({ ...applyForm, opportunityId: e.target.value })}>
                      {allOpportunities.map((o) => (
                        <option key={o.id} value={o.id}>{o.title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="apply-name">اسمك</label>
                    <input type="text" required maxLength="60" placeholder="الاسم الكامل"
                      ref={applyNameRef} {...fieldProps("apply-name")}
                      value={applyForm.name}
                      onChange={(e) => setApplyForm({ ...applyForm, name: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="apply-contact">وسيلة تواصل</label>
                    <input type="text" required maxLength="80" placeholder="رقم واتساب أو بريد إلكتروني"
                      {...fieldProps("apply-contact")}
                      value={applyForm.contact}
                      onChange={(e) => setApplyForm({ ...applyForm, contact: e.target.value })} />
                  </div>
                  <div className="field field-full">
                    <label htmlFor="apply-message">لماذا أنت مناسب؟ اذكر نموذج عمل واحداً على الأقل</label>
                    <textarea required maxLength="600" rows="3"
                      placeholder="مثال: ركّبت منظومة شمسية لمنزلين، وهذا رابط/وصف لعملي…"
                      {...fieldProps("apply-message")}
                      value={applyForm.message}
                      onChange={(e) => setApplyForm({ ...applyForm, message: e.target.value })} />
                  </div>
                </div>
                <div className="card-actions">
                  <button className="btn btn-primary" type="submit">أرسل الطلب</button>
                  <button className="btn btn-ghost" type="button" disabled={!matchProfile}
                    onClick={() => {
                      const opp = allOpportunities.find(
                        (o) => o.id === (applyForm.opportunityId || allOpportunities[0]?.id)
                      );
                      setApplyForm((f) => ({
                        ...f,
                        name: f.name || matchProfile.name,
                        message: applicationDraft(matchProfile, opp),
                      }));
                      showToast("وُلّدت مسودة تقديم من ملفك. راجعها وعدّلها قبل الإرسال.");
                    }}
                    ✎ ولّد مسودة من ملفي
                  </button>
                </div>
                <p className="form-hint">في هذا النموذج التجريبي يُحفظ طلبك في متصفحك فقط ولا يُرسل إلى جهة حقيقية.</p>
              </form>
            </div>
          </div>
        </section>

        <section className="section reveal" id="create-profile">
          <div className="container two-col">
            <div className="panel">
              <h2>أنشئ ملف مهارة</h2>
              <p>سيظهر ملفك فوراً في قسم المواهب ويُحفظ في متصفحك. مسودتك تُحفظ تلقائياً.</p>
              <form onSubmit={submitProfile} noValidate>
                <div className="field">
                  <label htmlFor="profile-name">الاسم</label>
                  <input type="text" required maxLength="60" placeholder="مثال: سامر حدّاد"