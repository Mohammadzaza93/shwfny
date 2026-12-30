import { useEffect, useMemo, useRef, useState } from "react";
import {
  TRACKS,
  OPP_TYPES,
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
  LS_KEYS,
  loadLocal,
  saveLocal,
  normalizeRemoteProfiles,
  normalizeRemoteOpportunities,
  normalizeRemoteMentors,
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
  /* عقد البيانات (P0): بياناتك الشخصية محلية على هذا الجهاز حتى تتوفر مصادقة وملكية.
     Supabase للقراءة العامة فقط: ملفات وفرص ومرشدون منشورون، دون طلبات أو مفضلة أو تواصل. */
  const [profiles, setProfiles] = useState(() => loadLocal(LS_KEYS.profiles, normalizeProfiles));
  const [opportunities, setOpportunities] = useState(() => loadLocal(LS_KEYS.opportunities, normalizeOpportunities));
  const [applications, setApplications] = useState(() => loadLocal(LS_KEYS.applications, normalizeApplications));
  const [mentorRequests, setMentorRequests] = useState(() => loadLocal(LS_KEYS.mentorRequests, normalizeMentorRequests));
  const [activity, setActivity] = useState(() => loadLocal(LS_KEYS.activity, normalizeActivity));
  const [favorites, setFavorites] = useState(() => loadLocal(LS_KEYS.favorites, normalizeFavorites));
  const [recent, setRecent] = useState(() => loadLocal(LS_KEYS.recent, normalizeRecent));
  const [savedSearches, setSavedSearches] = useState(() => loadLocal(LS_KEYS.savedSearches, normalizeSavedSearches));
  const [remoteProfiles, setRemoteProfiles] = useState([]);
  const [remoteOpportunities, setRemoteOpportunities] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [remoteState, setRemoteState] = useState("loading"); // loading | ok | error

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [p, o, m] = await Promise.all([
          supabase.from("public_talent_profiles")
            .select("id,display_name,track,title,city,skills,work_sample,portfolio_url,badges,rating_avg,tasks_done,is_demo,created_at")
            .order("created_at", { ascending: false }),
          supabase.from("opportunities")
            .select("id,type,track,title,org_name,city,description,pay_amount_syp,currency,pay_period,status,is_demo,created_at")
            .eq("status", "open").order("created_at", { ascending: false }),
          supabase.from("mentors")
            .select("id,name,track,title,bio,is_demo,created_at")
            .order("created_at", { ascending: false }),
        ]);
        const failed = [p, o, m].find((r) => r.error);
        if (failed) throw failed.error;
        if (cancelled) return;
        setRemoteProfiles(normalizeRemoteProfiles(p.data));
        setRemoteOpportunities(normalizeRemoteOpportunities(o.data));
        setMentors(normalizeRemoteMentors(m.data));
        setRemoteState("ok");
      } catch (error) {
        if (cancelled) return;
        console.error("Supabase public read failed:", error);
        setRemoteState("error");
      }
    })();
    return () => { cancelled = true; };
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
    mentorId: "", name: "", goal: "",
  });
  const [invalidField, setInvalidField] = useState("");
  const dialogRef = useRef(null);
  const compareRef = useRef(null);
  const applyPanelRef = useRef(null);
  const applyNameRef = useRef(null);
  const mentorFormRef = useRef(null);
  const mentorNameRef = useRef(null);
  const importFileRef = useRef(null);
  const toastTimer = useRef(null);

  const allProfiles = useMemo(() => {
    const localIds = new Set(profiles.map((x) => x.id));
    return [...profiles, ...remoteProfiles.filter((x) => !localIds.has(x.id))];
  }, [profiles, remoteProfiles]);
  const allOpportunities = useMemo(() => {
    const localIds = new Set(opportunities.map((x) => x.id));
    return [...opportunities, ...remoteOpportunities.filter((x) => !localIds.has(x.id))];
  }, [opportunities, remoteOpportunities]);

  function showToast(message, isError = false, action = null) {
    setToast({ message, isError, action });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), action ? 9000 : 4500);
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
              }}>
              ✕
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

  function submitProfile(e) {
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
    profile.owned = true; profile.source = "local";
    if (!commit(setProfiles, LS_KEYS.profiles, [profile, ...profiles])) return;
    logActivity(`أنشأت ملف مهارة: ${profile.name} (${profile.title})`);
    setProfileForm({ name: "", track: "solar", city: "", title: "", skills: "", sample: "", link: "" });
    showToast("حُفظ ملفك على هذا الجهاز وظهر في قسم المواهب. النشر العام يتطلب حساباً، وهو قيد التطوير.");
    scrollToEl(document.getElementById("talents"));
  }

  function submitOpportunity(e) {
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
    opp.owned = true; opp.source = "local";
    if (!commit(setOpportunities, LS_KEYS.opportunities, [opp, ...opportunities])) return;
    logActivity(`أنشأت فرصة: ${opp.title}`);
    setOppForm({ title: "", type: "trial", track: "solar", city: "", pay: "", org: "", desc: "" });
    showToast("حُفظت الفرصة على هذا الجهاز وظهرت في قسم الفرص. النشر العام يتطلب حساباً، وهو قيد التطوير.");
    scrollToEl(document.getElementById("opportunities"));
  }

  function submitApplication(e) {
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
    if (!commit(setApplications, LS_KEYS.applications, [application, ...applications])) return;
    logActivity(`قدّمت إلى فرصة: ${opp?.title || ""}`);
    setApplyForm({ opportunityId: "", name: "", contact: "", message: "" });
    showToast("حُفظ طلبك على هذا الجهاز فقط، ولم يُرسل إلى جهة العمل بعد. بالتوفيق!");
  }

  function submitMentor(e) {
    e.preventDefault();
    const f = mentorForm;
    const mentor = mentors.find((m) => m.id === f.mentorId) || mentors[0];
    if (!mentor) {
      return showToast("لا يوجد مرشدون منشورون حالياً، فلا يمكن إرسال طلب إرشاد.", true);
    }
    if (!requireFields([["mentor-name", f.name], ["mentor-goal", f.goal]])) return;
    const duplicate = mentorRequests.some(
      (r) =>
        r.mentorId === mentor.id &&
        normalizeArabic(r.name) === normalizeArabic(f.name) &&
        normalizeArabic(r.goal) === normalizeArabic(f.goal)
    );
    if (duplicate) {
      showToast("سبق أن حفظت نفس طلب الإرشاد إلى هذا المرشد على هذا الجهاز.", true);
      return;
    }
    const request = {
      mentorId: mentor.id, mentorName: mentor.name, name: f.name.trim(),
      goal: f.goal.trim(), at: new Date().toISOString(),
    };
    if (!commit(setMentorRequests, LS_KEYS.mentorRequests, [request, ...mentorRequests])) return;
    logActivity(`طلبت مراجعة معرض أعمال من ${mentor.name}`);
    setMentorForm({ mentorId: mentor.id, name: "", goal: "" });
    showToast("حُفظ طلب الإرشاد على هذا الجهاز فقط، ولم يُرسل إلى المرشد بعد.");
  }

  function deleteOwn(kind, item) {
    if (!item.owned) {
      return showToast("هذا العنصر منشور من حساب آخر، ولا يمكنك حذفه من هنا.", true);
    }
    const label = kind === "p" ? `ملفك «${item.name}»` : `فرصتك «${item.title}»`;
    if (!window.confirm(`سيُحذف ${label} من هذا الجهاز. يمكنك التراجع فوراً من التنبيه.`)) return;
    const prevProfiles = profiles;
    const prevOpps = opportunities;
    const prevFavorites = favorites;
    const nextFav = favorites.filter((f) => f !== `${kind}:${item.id}`);
    const ok = kind === "p"
      ? commit(setProfiles, LS_KEYS.profiles, profiles.filter((x) => x.id !== item.id))
      : commit(setOpportunities, LS_KEYS.opportunities, opportunities.filter((x) => x.id !== item.id));
    if (!ok) return;
    if (saveLocal(LS_KEYS.favorites, nextFav)) setFavorites(nextFav);
    logActivity(kind === "p" ? `حذفت ملف مهارة: ${item.name}` : `حذفت فرصة: ${item.title}`);
    setDetail(null);
    showToast("حُذف من هذا الجهاز.", false, {
      label: "تراجع",
      run: () => {
        if (kind === "p") commit(setProfiles, LS_KEYS.profiles, prevProfiles);
        else commit(setOpportunities, LS_KEYS.opportunities, prevOpps);
        if (saveLocal(LS_KEYS.favorites, prevFavorites)) setFavorites(prevFavorites);
        setToast(null);
        showToast("استُعيد المحذوف.");
      },
    });
  }

  /* مسح محلي فقط: لا يمس أي جدول في Supabase ولا بيانات أي مستخدم آخر */
  function clearAllData() {
    const total = profiles.length + opportunities.length + applications.length +
      mentorRequests.length + activity.length + favorites.length + recent.length + savedSearches.length;
    if (!total) return showToast("لا توجد بيانات محفوظة على هذا الجهاز.");
    if (!window.confirm("سيُمسح كل ما أنشأته على هذا الجهاز نهائياً ولا يمكن التراجع. لن تُمس أي بيانات منشورة أو بيانات مستخدمين آخرين. متأكد؟")) return;
    for (const key of [LS_KEYS.profiles, LS_KEYS.opportunities, LS_KEYS.applications,
      LS_KEYS.mentorRequests, LS_KEYS.activity, LS_KEYS.favorites, LS_KEYS.recent,
      LS_KEYS.savedSearches, LS_KEYS.drafts]) {
      try { localStorage.removeItem(key); } catch { /* تجاهل */ }
    }
    setProfiles([]); setOpportunities([]); setApplications([]);
    setMentorRequests([]); setActivity([]); setFavorites([]); setRecent([]);
    setCompareIds([]); setSavedSearches([]);
    setProfileForm({ name: "", track: "solar", city: "", title: "", skills: "", sample: "", link: "" });
    setOppForm({ title: "", type: "trial", track: "solar", city: "", pay: "", org: "", desc: "" });
    showToast("مُسحت بياناتك من هذا الجهاز فقط.");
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
    { num: opportunities.length, label: "فرصة على جهازي" },
    { num: applications.length, label: "طلب تقديم محفوظ" },
    { num: mentorRequests.length, label: "طلب إرشاد محفوظ" },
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
        {remoteState === "loading" && (
          <p className="notice" role="status">جارٍ تحميل الملفات والفرص المنشورة… بياناتك على هذا الجهاز متاحة فوراً.</p>
        )}
        {remoteState === "error" && (
          <p className="notice" role="alert">تعذّر تحميل البيانات المنشورة من قاعدة البيانات حالياً. بياناتك على هذا الجهاز ما زالت متاحة، وحاول تحديث الصفحة لاحقاً.</p>
        )}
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
                <span><strong>{mentors.length}</strong> مرشد منشور</span>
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
                تنبيه: هذا نموذج أولي. الملفات والفرص والمرشدون المنشورون يُقرؤون من قاعدة
                البيانات، أما ما تنشئه أنت فيُحفظ على جهازك فقط حتى تتوفر حسابات وملكية
                موثقة. لا يوجد دفع حقيقي بعد.
              </p>
            </div>
          </div>
        </section>

        <section className="section reveal" id="talents">
          <div className="container">
            <div className="section-head">
              <h2>مواهب تُرى بالعمل، لا بالكلام</h2>
              <p>ابحث وصفِّ حسب المسار أو المدينة أو المهارة. ملفاتك المحلية موسومة «ملفك على هذا الجهاز».</p>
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
                  compareIds={compareIds}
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
              <p>مهام تجريبية مدفوعة، تدريبات، عمل محلي وعن بُعد.</p>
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
                      {p.name}{p.demo ? " (تجريبي)" : p.owned ? " (ملفي)" : " (منشور)"}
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
                تُحسب درجة التطابق لملف «{matchProfile.name}» من المسار والمكان والمهارات
                المذكورة في الفرصة. مرّر فوق الشارة لعرض الأسباب.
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
                  <button className="btn btn-primary" type="submit">احفظ الطلب على جهازي</button>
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
                    }}>
                    ✎ ولّد مسودة من ملفي
                  </button>
                </div>
                <p className="form-hint">يُحفظ طلبك ووسيلة تواصلك على جهازك فقط ولا يُرسلان إلى أي خادم أو جهة عمل بعد.</p>
              </form>
            </div>
          </div>
        </section>

        <section className="section reveal" id="create-profile">
          <div className="container two-col">
            <div className="panel">
              <h2>أنشئ ملف مهارة</h2>
              <p>سيظهر ملفك فوراً في قسم المواهب ويُحفظ على جهازك. مسودتك تُحفظ تلقائياً.</p>
              <form onSubmit={submitProfile} noValidate>
                <div className="field">
                  <label htmlFor="profile-name">الاسم</label>
                  <input type="text" required maxLength="60" placeholder="مثال: سامر حدّاد"
                    {...fieldProps("profile-name")} value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="profile-track">المسار</label>
                    <select id="profile-track" required value={profileForm.track}
                      onChange={(e) => setProfileForm({ ...profileForm, track: e.target.value })}>
                      {Object.entries(TRACKS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="profile-city">المدينة</label>
                    <input type="text" required maxLength="40" placeholder="مثال: حمص" list="cities"
                      {...fieldProps("profile-city")} value={profileForm.city}
                      onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="profile-title">عنوانك المهني</label>
                  <input type="text" required maxLength="80" placeholder="مثال: فني تركيب منظومات شمسية"
                    {...fieldProps("profile-title")} value={profileForm.title}
                    onChange={(e) => setProfileForm({ ...profileForm, title: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="profile-skills">مهاراتك (افصل بينها بفاصلة، 8 كحد أقصى)</label>
                  <input type="text" required maxLength="160" placeholder="مثال: تركيب ألواح، صيانة بطاريات، تمديدات"
                    {...fieldProps("profile-skills")} value={profileForm.skills}
                    onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="profile-sample">نموذج عمل واحد تفتخر به</label>
                  <textarea required maxLength="300" rows="3"
                    placeholder="صِف عملاً أنجزته فعلاً: ماذا فعلت؟ وما النتيجة؟"
                    {...fieldProps("profile-sample")} value={profileForm.sample}
                    onChange={(e) => setProfileForm({ ...profileForm, sample: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="profile-link">رابط نموذج العمل (اختياري)</label>
                  <input type="url" maxLength="300" placeholder="https://… رابط فيديو أو معرض أعمال" dir="ltr"
                    {...fieldProps("profile-link")} value={profileForm.link}
                    onChange={(e) => setProfileForm({ ...profileForm, link: e.target.value })} />
                </div>
                <button className="btn btn-primary" type="submit">احفظ ملفي على جهازي</button>
              </form>
            </div>

            <div className="panel" id="publish-opportunity">
              <h2>أنشئ فرصة</h2>
              <p>لأصحاب العمل والورش والشركات. تذكّر: المهام التجريبية مدفوعة دائماً.</p>
              <form onSubmit={submitOpportunity} noValidate>
                <div className="field">
                  <label htmlFor="opp-title">عنوان الفرصة</label>
                  <input type="text" required maxLength="90" placeholder="مثال: مهمة مدفوعة: مونتاج فيديو تعريفي"
                    {...fieldProps("opp-title")} value={oppForm.title}
                    onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })} />
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="opp-form-type">النوع</label>
                    <select id="opp-form-type" required value={oppForm.type}
                      onChange={(e) => setOppForm({ ...oppForm, type: e.target.value })}>
                      {Object.entries(OPP_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="opp-form-track">المسار</label>
                    <select id="opp-form-track" required value={oppForm.track}
                      onChange={(e) => setOppForm({ ...oppForm, track: e.target.value })}>
                      {Object.entries(TRACKS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="opp-city">المكان</label>
                    <input type="text" required maxLength="40" placeholder="مدينة أو: عن بُعد" list="cities-remote"
                      {...fieldProps("opp-city")} value={oppForm.city}
                      onChange={(e) => setOppForm({ ...oppForm, city: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="opp-pay">الأجر / المقابل (مبلغ رقمي واضح)</label>
                    <input type="text" required maxLength="60" placeholder="مثال: 3,500 ل.س للمهمة"
                      {...fieldProps("opp-pay")} value={oppForm.pay}
                      onChange={(e) => setOppForm({ ...oppForm, pay: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="opp-org">الجهة</label>
                  <input type="text" required maxLength="70" placeholder="اسم الورشة أو الشركة"
                    {...fieldProps("opp-org")} value={oppForm.org}
                    onChange={(e) => setOppForm({ ...oppForm, org: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="opp-desc">وصف المهمة وما المطلوب تسليمه</label>
                  <textarea required maxLength="500" rows="3"
                    placeholder="كن محدداً: الناتج المطلوب، المدة، ومعيار القبول."
                    {...fieldProps("opp-desc")} value={oppForm.desc}
                    onChange={(e) => setOppForm({ ...oppForm, desc: e.target.value })} />
                </div>
                <button className="btn btn-primary" type="submit">احفظ الفرصة على جهازي</button>
              </form>
            </div>
          </div>
        </section>

        <section className="section section-alt reveal" id="mentors">
          <div className="container">
            <div className="section-head">
              <h2>مرشدون يرون ما لا يراه غيرهم</h2>
              <p>خبراء سوريون في الداخل والخارج يراجعون معرض أعمالك ويعطونك ملاحظات عملية.</p>
            </div>
            <div className="cards-grid">
              {mentors.map((m) => (
                <MentorCard key={m.id} mentor={m} onRequest={startMentorRequest} />
              ))}
            </div>
            {mentors.length === 0 && (
              <p className="empty-state">لا يوجد مرشدون منشورون بعد. ستظهر هنا ملفات المرشدين عند نشرها.</p>
            )}
            <div className="panel" ref={mentorFormRef}>
              <h3>اطلب مراجعة معرض أعمال</h3>
              <form onSubmit={submitMentor} noValidate>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="mentor-select">المرشد</label>
                    <select id="mentor-select" required value={mentorForm.mentorId}
                      onChange={(e) => setMentorForm({ ...mentorForm, mentorId: e.target.value })}>
                      {mentors.length === 0 && <option value="">لا مرشدين منشورين بعد</option>}
                      {mentors.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} — {m.title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="mentor-name">اسمك</label>
                    <input type="text" required maxLength="60" placeholder="الاسم الكامل"
                      ref={mentorNameRef} {...fieldProps("mentor-name")} value={mentorForm.name}
                      onChange={(e) => setMentorForm({ ...mentorForm, name: e.target.value })} />
                  </div>
                  <div className="field field-full">
                    <label htmlFor="mentor-goal">ما الذي تريد تحسينه؟</label>
                    <textarea required maxLength="400" rows="3"
                      placeholder="مثال: أريد رأيك في نماذج المونتاج قبل التقديم إلى عمل عن بُعد."
                      {...fieldProps("mentor-goal")} value={mentorForm.goal}
                      onChange={(e) => setMentorForm({ ...mentorForm, goal: e.target.value })} />
                  </div>
                </div>
                <button className="btn btn-primary" type="submit" disabled={mentors.length === 0}>احفظ طلب الإرشاد</button>
                <p className="form-hint">يُحفظ طلبك على جهازك فقط ولا يُرسل إلى المرشد بعد.</p>
              </form>
            </div>
          </div>
        </section>

        <section className="section reveal" id="how">
          <div className="container">
            <div className="section-head">
              <h2>كيف تعمل «شوفني»؟</h2>
              <p>التدريب لا يُقدَّم عشوائياً؛ بل يُبنى على مهارات يطلبها أصحاب العمل فعلاً.</p>
            </div>
            <div className="cards-grid">
              {[
                ["1. إثبات لا ادّعاء", "ملفك يعرض نماذج عمل حقيقية واختباراً عملياً قصيراً، فتحصل على شارة مهارة موثّقة يثق بها صاحب العمل."],
                ["2. مهمة مدفوعة أولاً", "بدل مقابلات طويلة، تبدأ بمهمة صغيرة محددة الناتج والأجر. تنجح؟ تتحول إلى تدريب أو عمل أكبر."],
                ["3. سجل يتراكم", "كل مهمة منجزة وتقييم موثق يضاف إلى سجلك المهني، فتصبح فرصك التالية أسهل."],
              ].map(([title, text]) => (
                <article className="info-card" key={title}><h3>{title}</h3><p>{text}</p></article>
              ))}
            </div>
            <div className="panel trust-panel">
              <h3>الثقة والسلامة — سياستنا عند الإطلاق</h3>
              <p className="form-hint">
                تنبيه صريح: لا يوجد بعد تحقق من الهوية ولا إشراف ولا دفع حقيقي. ما تنشئه
                يبقى على جهازك، والمنشور يُقرأ فقط من قاعدة البيانات. القواعد التالية هي
                ما سنفرضه عند الإطلاق الحقيقي، لا ما يعمل اليوم:
              </p>
              <ul className="trust-list">
                <li><strong>مهام مدفوعة فقط:</strong> ستُمنع المهام التجريبية الطويلة غير المدفوعة؛ التجربة الصغيرة سيكون لها أجر رقمي واضح قبل البدء.</li>
                <li><strong>تحقق من أصحاب العمل:</strong> لن تُنشر الفرص إلا بعد التحقق من هوية الجهة وجدّيتها ومراجعة الفرصة.</li>
                <li><strong>ناتج محدد ومعيار قبول:</strong> كل مهمة ستصف المطلوب تسليمه وكيف سيُقيَّم، حتى لا يضيع جهد أحد.</li>
                <li><strong>تقييم متبادل:</strong> الشاب وصاحب العمل سيقيّمان بعضهما بعد كل مهمة منجزة وموثقة، ويظهر التقييم في السجل.</li>
                <li><strong>إبلاغ وحماية:</strong> أي طلب دفع مقابل التوظيف أو عمل بلا أجر سيُبلَّغ عنه ويُحظر صاحبه.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="section reveal" id="problems">
          <div className="container">
            <div className="section-head">
              <h2>مشاكل حقيقية في سوريا… وحلول عملية لها</h2>
              <p>
                بحثنا في تقارير سوق العمل والعودة والاتصال والدفع، وحوّلنا كل مشكلة موثقة
                إلى ميزة أو قاعدة داخل «شوفني». الأرقام من مصادرها المذكورة، وبعضها من
                عينات مسحية لا تعمَّم على كل سوريا.
              </p>
            </div>
            <div className="cards-grid">
              {PROBLEMS.map((problem) => (
                <article className="info-card problem-card" key={problem.id}>
                  <h3>{problem.title}</h3>
                  <p><strong>المشكلة:</strong> {problem.evidence}</p>
                  <p className="problem-solution"><strong>حلّنا:</strong> {problem.solution}</p>
                  <p className="meta">
                    المصدر:{" "}
                    <a href={problem.url} target="_blank" rel="noopener noreferrer">
                      {problem.source} ↗
                    </a>
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-alt reveal" id="dashboard">
          <div className="container">
            <div className="section-head">
              <h2>طلباتي على هذا الجهاز</h2>
              <p>ملخص ما أنشأته وحفظته على هذا الجهاز فقط.</p>
            </div>
            <div className="stats-grid">
              {stats.map((s) => (
                <div className="stat" key={s.label}>
                  <div className="num">{s.num}</div>
                  <div className="label">{s.label}</div>
                </div>
              ))}
            </div>

            {(() => {
              const stale = applications.filter(
                (a) => ["sent", "review"].includes(a.status) &&
                  Date.now() - Date.parse(a.at) > 7 * 24 * 60 * 60 * 1000
              );
              const incomplete = profiles.filter((p) => profileCompleteness(p).score < 100);
              if (!stale.length && !incomplete.length && !recent.length) return null;
              return (
                <div className="panel">
                  <h3>تذكيرات وآخر ما شاهدته</h3>
                  {stale.map((a) => (
                    <p className="reminder" key={a.id}>
                      ⏰ تقديمك إلى «{a.opportunityTitle}» بلا تحديث منذ أكثر من أسبوع —
                      حدّث حالته أو تابع مع الجهة.
                    </p>
                  ))}
                  {incomplete.map((p) => (
                    <p className="reminder" key={p.id}>
                      ✦ ملفك «{p.name}» مكتمل بنسبة {profileCompleteness(p).score}% —
                      ينقصه: {profileCompleteness(p).missing.join("، ")}.
                    </p>
                  ))}
                  {recent.length > 0 && (
                    <>
                      <p className="form-hint">آخر ما شاهدته على هذا الجهاز:</p>
                      <div className="card-actions">
                        {recent.map((r) => {
                          const item = r.kind === "profile"
                            ? allProfiles.find((x) => x.id === r.id)
                            : allOpportunities.find((x) => x.id === r.id);
                          if (!item) return null;
                          return (
                            <button className="btn btn-ghost btn-small" type="button"
                              key={`${r.kind}:${r.id}`}
                              onClick={() => openDetail(r.kind, item)}>
                              {r.kind === "profile" ? "◎" : "⬢"} {r.title}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            })()}

            {matchProfile && (
              <div className="panel">
                <h3>خارطة تطوير مهارات «{matchProfile.name}»</h3>
                <p className="form-hint">
                  مهارات تطلبها فرص مسارك الحالي ولا تظهر في ملفك بعد، مرتبة بالأكثر طلباً.
                  تعلّم واحدة وأضف نموذج عمل لها لترتفع درجة تطابقك.
                </p>
                {skillGaps(matchProfile, allOpportunities).length ? (
                  <div className="tags">
                    {skillGaps(matchProfile, allOpportunities).map((gap) => (
                      <span className="tag" key={gap.skill}>
                        {gap.skill} · مطلوبة في {gap.demand}{" "}
                        {arabicCountLabel(gap.demand, "فرصة", "فرصتين", "فرص", "فرصة")}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="empty-state">لا فجوات واضحة: مهاراتك تغطي ما تطلبه فرص مسارك الحالية.</p>
                )}
              </div>
            )}

            <div className="panel">
              <h3>متابعة طلباتي</h3>
              <p className="form-hint">
                حدّث حالة كل تقديم بنفسك لتبقى صورتك واضحة: أُرسل، قيد المراجعة، مقابلة،
                مقبول، أو مرفوض. كل شيء يبقى على جهازك.
              </p>
              <div className="tracker-list">
                {applications.map((a) => (
                  <div className={`tracker-item status-${a.status}`} key={a.id}>
                    <div>
                      <strong>{a.opportunityTitle || "فرصة"}</strong>
                      <span className="meta">
                        قدّمت باسم {a.name} · {new Date(a.at).toLocaleDateString("ar-SY")}
                      </span>
                    </div>
                    <label className="tracker-status">
                      الحالة
                      <select
                        value={a.status}
                        aria-label={`حالة التقديم إلى ${a.opportunityTitle || "الفرصة"}`}
                        onChange={(e) => {
                          const next = applications.map((x) =>
                            x.id === a.id ? { ...x, status: e.target.value } : x
                          );
                          if (!commit(setApplications, LS_KEYS.applications, next)) return;
                          logActivity(
                            `حدّثت حالة تقديمك إلى «${a.opportunityTitle || "فرصة"}»: ${APP_STATUSES[e.target.value]}`
                          );
                          showToast(`حُدّثت حالة التقديم: ${APP_STATUSES[e.target.value]}`);
                        }}
                      >
                        {Object.entries(APP_STATUSES).map(([v, l]) => (
                          <option key={v} value={v}>{l}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                ))}
              </div>
              {applications.length === 0 && (
                <p className="empty-state">لا طلبات تقديم بعد. قدّم إلى فرصة وستظهر هنا للمتابعة.</p>
              )}
              <div className="tracker-list">
                {mentorRequests.map((r, i) => (
                  <div className="tracker-item" key={`${r.mentorId}-${i}`}>
                    <div>
                      <strong>طلب إرشاد: {r.mentorName || "مرشد"}</strong>
                      <span className="meta">{r.goal}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h3>بياناتي على هذا الجهاز</h3>
              <p className="form-hint">
                صدّر نسخة احتياطية من بياناتك المحلية فقط، أو استورد نسخة سابقة،
                أو اطبع ملخصك. لا تُرسل بياناتك الشخصية إلى خادم.
              </p>
              <div className="card-actions data-tools">
                <button className="btn btn-ghost btn-small" type="button" onClick={exportData}>
                  تصدير نسخة احتياطية JSON
                </button>
                <button className="btn btn-ghost btn-small" type="button"
                  onClick={() => importFileRef.current?.click()}>
                  استيراد نسخة
                </button>
                <input
                  type="file" accept="application/json,.json" hidden ref={importFileRef}
                  onChange={(e) => {
                    importData(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button className="btn btn-ghost btn-small" type="button" onClick={exportTrackerCsv}>
                  تصدير طلباتي CSV
                </button>
                <button className="btn btn-ghost btn-small" type="button"
                  onClick={() => window.print()}>
                  طباعة ملخصي
                </button>
              </div>
            </div>

            <div className="panel">
              <h3>آخر نشاطاتي</h3>
              <ul className="activity-list">
                {activity.map((a, i) => (
                  <li key={`${a.at}-${i}`}>
                    {a.text}
                    <span className="when">
                      {new Date(a.at).toLocaleString("ar-SY", {
                        dateStyle: "medium", timeStyle: "short",
                      })}
                    </span>
                  </li>
                ))}
              </ul>
              {activity.length === 0 && (
                <p className="empty-state">
                  لا نشاط بعد. أنشئ ملفاً أو قدّم إلى فرصة أو اطلب إرشاداً وستظهر هنا.
                </p>
              )}
              <button className="btn btn-ghost btn-small" type="button" onClick={clearAllData}>
                مسح بياناتي من هذا الجهاز
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p><strong>شوفني</strong> — لأن الموهبة أحياناً تحتاج عيناً تراها.</p>
          <p className="footer-note">
            نموذج أولي للتحقق من الفكرة. لا يوجد دفع حقيقي أو حسابات مستخدمين بعد،
            وبياناتك الشخصية تبقى على جهازك.
          </p>
          <p className="footer-note">
            شوفني v9 — React وNode.js وPostgreSQL، يعمل دون اتصال بعد أول زيارة، وبياناتك تبقى على جهازك.
          </p>
        </div>
      </footer>

      <dialog
        className="detail-dialog" ref={dialogRef} aria-labelledby="detail-title"
        onClose={() => setDetail(null)}
        onClick={(e) => { if (e.target === e.currentTarget) setDetail(null); }}
      >
        <button className="dialog-close" type="button" aria-label="إغلاق التفاصيل"
          onClick={() => setDetail(null)}>
          ✕
        </button>
        {detail?.kind === "profile" && (
          <div>
            <p className="eyebrow">
              {TRACKS[detail.item.track] || ""}{detail.item.demo ? " · ملف تجريبي" : detail.item.owned ? " · ملفك على هذا الجهاز" : " · ملف منشور"}
            </p>
            <h2 id="detail-title">{detail.item.name}</h2>
            <p className="subtitle">{detail.item.title} · {detail.item.city}</p>
            <div className="badges">
              {(detail.item.badges || []).map((b) => (
                <span className="badge" key={b}>✓ {b}</span>
              ))}
            </div>
            <div className="sample">
              <strong>نموذج عمل</strong>
              {detail.item.sample}
              {isSafeLink(detail.item.link) && (
                <a className="sample-link" href={detail.item.link} target="_blank" rel="noopener noreferrer">
                  عرض نموذج العمل ↗
                </a>
              )}
            </div>
            <div className="tags">
              {(detail.item.skills || []).map((s) => <span className="tag" key={s}>{s}</span>)}
            </div>
            <p className="meta">
              {detail.item.rating
                ? `التقييم ★ ${Number(detail.item.rating).toFixed(1)} · ${detail.item.tasks || 0} مهمة منجزة`
                : "ملف جديد بانتظار أول مهمة مدفوعة"}
            </p>
            <div className="card-actions">
              <button className="btn btn-primary btn-small" type="button"
                onClick={() => toggleFavorite("p", detail.item)}>
                {isFavorite("p", detail.item.id) ? "♥ محفوظ" : "♡ احفظ الملف"}
              </button>
              <button className="btn btn-ghost btn-small" type="button"
                onClick={() => shareProfile(detail.item)}>
                مشاركة
              </button>
            </div>
          </div>
        )}
        {detail?.kind === "opportunity" && (
          <div>
            <p className="eyebrow">
              {OPP_TYPES[detail.item.type] || ""}{detail.item.demo ? " · فرصة تجريبية" : detail.item.owned ? " · فرصتك على هذا الجهاز" : " · فرصة منشورة"}
            </p>
            <h2 id="detail-title">{detail.item.title}</h2>
            <p className="subtitle">
              {detail.item.org} · {detail.item.city} · {TRACKS[detail.item.track] || ""}
            </p>
            <p className="pay detail-pay">{detail.item.pay}</p>
            <p>{detail.item.desc}</p>
            <p className="form-hint">
              تذكير بالسياسة عند الإطلاق: مهمة محددة الناتج، أجر واضح قبل البدء،
              ومعيار قبول متفق عليه.
            </p>
            <div className="card-actions">
              <button className="btn btn-primary btn-small" type="button"
                onClick={() => startApply(detail.item)}>
                قدّم الآن
              </button>
              <button className="btn btn-ghost btn-small" type="button"
                onClick={() => toggleFavorite("o", detail.item)}>
                {isFavorite("o", detail.item.id) ? "♥ محفوظة" : "♡ احفظ الفرصة"}
              </button>
              <button className="btn btn-ghost btn-small" type="button"
                onClick={() => shareOpportunity(detail.item)}>
                مشاركة
              </button>
            </div>
          </div>
        )}
      </dialog>

      {compareIds.length > 0 && (
        <div className="compare-bar" role="region" aria-label="مقارنة المواهب">
          <span>
            للمقارنة: {compareIds.map((id) => allProfiles.find((p) => p.id === id)?.name).filter(Boolean).join("، ")}
          </span>
          <button className="btn btn-primary btn-small" type="button"
            disabled={compareIds.length < 2} onClick={() => setCompareOpen(true)}>
            قارن الآن
          </button>
          <button className="btn btn-ghost btn-small" type="button"
            onClick={() => setCompareIds([])}>
            إلغاء
          </button>
        </div>
      )}

      <dialog className="detail-dialog compare-dialog" ref={compareRef}
        aria-labelledby="compare-title" onClose={() => setCompareOpen(false)}
        onClick={(e) => { if (e.target === e.currentTarget) setCompareOpen(false); }}>
        <button className="dialog-close" type="button" aria-label="إغلاق المقارنة"
          onClick={() => setCompareOpen(false)}>✕</button>
        <h2 id="compare-title">مقارنة المواهب</h2>
        <div className="compare-table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>المعيار</th>
                {compareIds.map((id) => {
                  const p = allProfiles.find((x) => x.id === id);
                  return <th key={id}>{p?.name}</th>;
                })}
              </tr>
            </thead>
            <tbody>
              {[
                ["العنوان", (p) => p.title],
                ["المدينة", (p) => p.city],
                ["المسار", (p) => TRACKS[p.track] || ""],
                ["التقييم", (p) => (p.rating ? `★ ${Number(p.rating).toFixed(1)}` : "جديد")],
                ["مهام منجزة", (p) => p.tasks || 0],
                ["المهارات", (p) => (p.skills || []).join("، ")],
                ["الشارات", (p) => (p.badges || []).join("، ")],
                ["اكتمال الملف", (p) => `${profileCompleteness(p).score}%`],
              ].map(([label, get]) => (
                <tr key={label}>
                  <th>{label}</th>
                  {compareIds.map((id) => {
                    const p = allProfiles.find((x) => x.id === id);
                    return <td key={id}>{p ? get(p) : "—"}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </dialog>

      <nav className="mobile-nav" aria-label="تنقل سريع">
        <a href="#talents"><span aria-hidden="true">◎</span>المواهب</a>
        <a href="#opportunities"><span aria-hidden="true">⬢</span>الفرص</a>
        <a href="#create-profile" className="mobile-nav-cta"><span aria-hidden="true">＋</span>أنشئ ملفك</a>
        <a href="#mentors"><span aria-hidden="true">✦</span>المرشدون</a>
        <a href="#dashboard"><span aria-hidden="true">▤</span>طلباتي</a>
      </nav>

      <datalist id="cities">
        {CITIES.map((c) => <option key={c} value={c} />)}
      </datalist>
      <datalist id="cities-remote">
        <option value="عن بُعد" />
        {CITIES.map((c) => <option key={c} value={c} />)}
      </datalist>

      {toast && (
        <div className={`toast${toast.isError ? " error" : ""}`} role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.action && (
            <button className="toast-action" type="button" onClick={toast.action.run}>
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </>
  );
}
