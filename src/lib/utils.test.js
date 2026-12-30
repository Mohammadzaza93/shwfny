import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeArabic,
  matchesSearch,
  isValidPay,
  isValidContact,
  normalizeProfiles,
  normalizeApplications,
  arabicCountLabel,
  profileCompleteness,
  matchScore,
  normalizeRecent,
  skillGaps,
  applicationDraft,
  trackerCsv,
  normalizeSavedSearches,
  formatSyp,
  CURRENCY,
  normalizeRemoteProfiles,
  normalizeRemoteOpportunities,
  normalizeRemoteMentors,
  checkBadgeEligibility,
} from "./utils.js";

describe("Arabic search", () => {
  it("normalizes hamza, ta marbuta and diacritics", () => {
    assert.equal(normalizeArabic("الإلكترونيّات"), "الالكترونيات");
    assert.equal(normalizeArabic("هوية"), "هويه");
    assert.equal(normalizeArabic("٢٥"), "25");
  });
  it("matches synonyms across Arabic and English", () => {
    assert.ok(matchesSearch("مونتيرة فيديو", "video editing"));
    assert.ok(matchesSearch("video editor", "مونتاج"));
    assert.ok(matchesSearch("تقنية إلكترونيات", "الكترونيات"));
    assert.ok(!matchesSearch("مصمم شعارات", "بطاريات"));
    assert.ok(matchesSearch("نجار أبواب", "carpentry"));
    assert.ok(matchesSearch("React developer", "برمجة"));
    assert.ok(matchesSearch("خياطة وتفصيل", "sewing"));
  });
});

describe("validation", () => {
  it("requires a positive numeric pay", () => {
    assert.ok(isValidPay("25$ للمهمة"));
    assert.ok(isValidPay("٢٥ دولار"));
    assert.ok(!isValidPay("مجاني"));
    assert.ok(!isValidPay("0"));
    assert.ok(!isValidPay("راتب شهري"));
  });
  it("accepts phone or email contact only", () => {
    assert.ok(isValidContact("+963 944 123 456"));
    assert.ok(isValidContact("a@b.co"));
    assert.ok(!isValidContact("اتصل بي"));
    assert.ok(!isValidContact("123"));
  });
});

describe("local data normalization", () => {
  it("drops corrupt profiles and strips self-granted badges", () => {
    const out = normalizeProfiles([
      null,
      "junk",
      {
        name: "أحمد",
        title: "فني",
        city: "حمص",
        track: "solar",
        skills: ["بطاريات", "بطاريات"],
        sample: "عمل",
        badges: ["مهارة موثّقة"],
        rating: 99,
        link: "javascript:alert(1)",
      },
      { name: "بلا عنوان" },
    ]);
    assert.equal(out.length, 1);
    assert.deepEqual(out[0].badges, ["بانتظار التحقق"]);
    assert.equal(out[0].rating, 5);
    assert.equal(out[0].link, "");
    assert.deepEqual(out[0].skills, ["بطاريات"]);
  });
  it("defaults unknown application status to sent", () => {
    const out = normalizeApplications([
      { opportunityId: "o1", name: "أ", contact: "a@b.co", status: "hacked" },
    ]);
    assert.equal(out[0].status, "sent");
    assert.ok(out[0].id);
  });
});

describe("Arabic counts", () => {
  it("uses correct plural forms", () => {
    const label = (n) => arabicCountLabel(n, "فرصة", "فرصتين", "فرص", "فرصة");
    assert.equal(label(1), "فرصة");
    assert.equal(label(2), "فرصتين");
    assert.equal(label(6), "فرص");
    assert.equal(label(20), "فرصة");
  });
});

describe("profile completeness and matching", () => {
  it("scores a complete profile at 100 and lists gaps", () => {
    const full = profileCompleteness({
      name: "أ", title: "فني", city: "حمص", skills: ["أ", "ب", "ج"],
      sample: "x".repeat(50), link: "https://example.com", badges: ["مهارة موثّقة"],
    });
    assert.equal(full.score, 100);
    assert.deepEqual(full.missing, []);
    const weak = profileCompleteness({ name: "أ", title: "فني", city: "حمص", skills: ["أ"], sample: "قصير", badges: ["بانتظار التحقق"] });
    assert.ok(weak.score < 50);
    assert.ok(weak.missing.includes("رابط نموذج عمل"));
  });
  it("matches track, city and skills", () => {
    const profile = { track: "media", city: "دمشق", skills: ["مونتاج", "ريلز"] };
    const opp = { track: "media", city: "عن بُعد", title: "مونتاج فيديو", desc: "ريلز قصيرة", org: "متجر" };
    const result = matchScore(profile, opp);
    assert.equal(result.score, 100);
    assert.deepEqual(result.matchedSkills, ["مونتاج", "ريلز"]);
    const far = matchScore(profile, { track: "solar", city: "حلب", title: "صيانة", desc: "بطاريات", org: "ورشة" });
    assert.equal(far.score, 0);
  });
  it("dedupes recently viewed", () => {
    const out = normalizeRecent([
      { kind: "profile", id: "p1", title: "أ" },
      { kind: "profile", id: "p1", title: "أ" },
      { kind: "junk", id: "x", title: "ب" },
    ]);
    assert.equal(out.length, 1);
  });
});

describe("v6 helpers", () => {
  it("finds skill gaps by demand in same track", () => {
    const profile = { track: "media", skills: ["مونتاج"] };
    const opps = [
      { track: "media", title: "تصميم هوية بصرية", desc: "شعار وتصميم" },
      { track: "media", title: "هوية بصرية لمتجر", desc: "تصميم منشورات" },
      { track: "solar", title: "بطاريات", desc: "صيانة بطاريات" },
    ];
    const gaps = skillGaps(profile, opps);
    assert.ok(gaps.length >= 1);
    assert.ok(gaps.every((g) => g.skill !== "بطاريات"));
    assert.ok(gaps[0].demand >= gaps[gaps.length - 1].demand);
  });
  it("drafts an application from profile and opportunity", () => {
    const text = applicationDraft(
      { name: "نور", title: "مونتيرة", city: "دمشق", skills: ["مونتاج"], sample: "12 فيديو", link: "" },
      { title: "مونتاج فيديو", org: "متجر" }
    );
    assert.ok(text.includes("نور") && text.includes("مونتاج فيديو") && text.includes("12 فيديو"));
  });
  it("exports tracker as escaped CSV with BOM", () => {
    const csv = trackerCsv([{ opportunityTitle: 'فرصة "أ"', name: "سامر", contact: "a@b.co", status: "sent", at: "2026-12-29", message: "مرحباً" }]);
    assert.ok(csv.startsWith("\uFEFF"));
    assert.ok(csv.includes('""أ""') && csv.includes("أُرسل"));
  });
  it("normalizes saved searches", () => {
    assert.equal(normalizeSavedSearches([{ kind: "talents", label: "مونتاج", filter: {} }, { kind: "x", label: "y" }]).length, 1);
  });
});

describe("Syrian pound", () => {
  it("formats amounts in new Syrian pounds", () => {
  assert.equal(CURRENCY, "SYP");
  assert.equal(formatSyp(3500), "3,500 ل.س");
  assert.equal(formatSyp(56000), "56,000 ل.س");
  });
});

describe("remote public-read normalization (P0 data contract)", () => {
  it("maps talent_profiles schema rows to UI profiles without ownership", () => {
    const out = normalizeRemoteProfiles([{
      id: "11111111-1111-1111-1111-111111111111", display_name: "سامر",
      track: "solar", title: "فني ألواح", city: "حمص", skills: ["بطاريات"],
      work_sample: "ركّبت منظومة", portfolio_url: "javascript:alert(1)",
      badges: ["موثّق"], rating_avg: 4.5, tasks_done: 3, is_demo: false,
    }, null, { id: "", title: "بلا معرف" }]);
    assert.equal(out.length, 1);
    assert.equal(out[0].name, "سامر");
    assert.equal(out[0].sample, "ركّبت منظومة");
    assert.equal(out[0].link, "");
    assert.equal(out[0].owned, false);
    assert.equal(out[0].source, "remote");
  });
  it("maps opportunities schema rows and formats SYP pay", () => {
    const out = normalizeRemoteOpportunities([{
      id: "22222222-2222-2222-2222-222222222222", type: "trial", track: "media",
      title: "مونتاج فيديو", org_name: "متجر", city: "عن بُعد",
      description: "فيديو قصير", pay_amount_syp: 3500, pay_period: "task",
    }]);
    assert.equal(out[0].org, "متجر");
    assert.equal(out[0].desc, "فيديو قصير");
    assert.equal(out[0].pay, "3,500 ل.س للمهمة");
    assert.equal(out[0].owned, false);
  });
  it("maps mentors and drops junk", () => {
    assert.equal(normalizeRemoteMentors([{ id: "m1", name: "ليلى", track: "crafts", title: "خياطة", bio: "خبرة" }, {}]).length, 1);
  });
  it("badges only for owned profiles and never always-true", () => {
    const remote = { owned: false, name: "أ", title: "ب", city: "حمص", skills: ["1", "2", "3"], sample: "x".repeat(50) };
    assert.deepEqual(checkBadgeEligibility(remote, [], [], [], []), []);
    const own = { ...remote, owned: true };
    assert.ok(checkBadgeEligibility(own, [], [], [], []).includes("dedicated"));
    assert.deepEqual(checkBadgeEligibility({ owned: true }, [], [], [], []), []);
  });
  it("neutralizes CSV formula injection", () => {
    const csv = trackerCsv([{ opportunityTitle: "=2+2", name: "أ", contact: "a@b.co", status: "sent", at: "", message: "" }]);
    assert.ok(csv.includes("\"'=2+2\""));
  });
});
