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
