/* اختبارات دخان لشوفني — بلا اعتماديات: node tests/smoke.test.js */
const fs = require("fs");
const path = require("path");
const assert = require("assert");

class El {
  constructor(id) {
    this.id = id || ""; this.value = ""; this.innerHTML = ""; this.textContent = "";
    this.hidden = false; this.className = ""; this.handlers = {}; this.attrs = {};
    this.checked = false;
    const self = this;
    this.classList = { _s: new Set(),
      add(c){this._s.add(c);}, remove(c){this._s.delete(c);}, contains(c){return this._s.has(c);} };
  }
  addEventListener(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); }
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute(k) { delete this.attrs[k]; }
  focus() {}
  showModal() { this.open = true; }
  close() { this.open = false; }
  click() { (this.handlers.click || []).forEach(fn => fn({ target: this })); }
  remove() {}
  scrollIntoView() {}
  reset() { this.resetCalled = true; }
  querySelectorAll() { return this.requiredFields || []; }
  closest() { return null; }
  getAttribute(k) { return this.attrs[k]; }
}
const elements = {};
const forms = [new El("f1"), new El("f2")];
const docEl = new El("html");
global.document = {
  documentElement: docEl,
  getElementById(id) { return elements[id] || (elements[id] = new El(id)); },
  querySelectorAll(sel) { return sel === "form" ? forms : []; },
  querySelector() { return null; },
  createElement() { return new El("created"); },
  body: new El("body")
};
global.window = { matchMedia: () => ({ matches: true }), confirm: () => true,
  addEventListener() {}, print() {} };
let store = {
  shwfny_profiles: JSON.stringify([
    null, "junk",
    { name: "أحمد", title: "فني بطاريات", city: "حمص", track: "solar",
      skills: ["بطاريات", "بطاريات", "إنفرترات"], sample: "عمل",
      badges: ["مهارة موثّقة"], rating: 99, tasks: -3 },
    { name: "بلا عنوان" },
    { name: "سارة", title: "مونتيرة", city: "دمشق", track: "media", skills: "مونتاج", sample: "x" }
  ]),
  shwfny_opportunities: JSON.stringify({ not: "array" }),
  shwfny_applications: JSON.stringify([null, { opportunityId: "demo-o1", name: "أ", contact: "a@b.co" }]),
  shwfny_mentor_requests: "not-json{{{",
  shwfny_drafts: JSON.stringify({ "profile-form": { "profile-name": "اسم مسودة" } }),
  shwfny_activity: JSON.stringify([{ text: "نشاط", at: "invalid" }, null, { text: "" }])
};
let failSave = false;
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { if (failSave) throw new Error("quota"); store[k] = v; },
  removeItem: k => { delete store[k]; }
};

const code = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
eval(code + ";global.renderTalents=renderTalents;global.isValidPay=isValidPay;global.isValidContact=isValidContact;global.openProfileDetail=openProfileDetail;global.openOpportunityDetail=openOpportunityDetail;");

// corrupt local data normalized, page rendered
assert(elements["talent-grid"].innerHTML.includes("أحمد"), "valid profile rendered");
assert(!elements["talent-grid"].innerHTML.includes("بلا عنوان"), "incomplete profile dropped");
assert(elements["talent-grid"].innerHTML.includes("بانتظار التحقق"), "self-verified badge stripped");
assert(elements["talent-count"].textContent.includes("ملفات مهارة"), "plural count: " + elements["talent-count"].textContent);
assert(elements["opp-grid"].innerHTML.includes("قدّم الآن"), "demo opportunities rendered");
console.log("normalize/render OK; talent-count =", elements["talent-count"].textContent);
assert(document.getElementById("profile-name").value === "اسم مسودة", "draft restored");

// Arabic search normalization + synonyms
document.getElementById("talent-search").value = "الكترونيات";
renderTalents();
assert(elements["talent-grid"].innerHTML.includes("ليان"), "hamza-less search matches إلكترونيات profile");
document.getElementById("talent-search").value = "video editing";
renderTalents();
assert(elements["talent-grid"].innerHTML.includes("نور"), "english synonym matches مونتاج");
document.getElementById("talent-search").value = "";
renderTalents();
console.log("search OK");

// validators
assert(isValidPay("25$ للمهمة") && isValidPay("٢٥ دولار") && !isValidPay("مجاني") && !isValidPay("0") && !isValidPay("راتب شهري"), "pay validation");
assert(isValidContact("+963 944 123 456") && isValidContact("a@b.co") && !isValidContact("اتصل بي") && !isValidContact("123"), "contact validation");
console.log("validators OK");

// duplicate profile blocked
function setVals(map) { for (const [k, v] of Object.entries(map)) document.getElementById(k).value = v; }
function fakeForm(requiredIds) {
  const f = new El("form");
  f.requiredFields = requiredIds.map(id => document.getElementById(id));
  return f;
}
setVals({ "profile-name": "أحمد", "profile-track": "solar", "profile-city": "حمص.",
         "profile-title": "فني بطاريات", "profile-skills": "بطاريات", "profile-sample": "عمل" });
let before = JSON.parse(store.shwfny_profiles || "[]").length;
elements["profile-form"].handlers.submit[0]({ preventDefault() {}, target: fakeForm(["profile-name","profile-city","profile-title","profile-skills","profile-sample"]) });
assert(elements["toast"].textContent.includes("مكرر"), "duplicate profile toast: " + elements["toast"].textContent);
console.log("duplicate profile blocked OK");

// save failure -> error toast, no phantom success, state rolled back
setVals({ "profile-name": "زائر فريد", "profile-city": "حلب", "profile-title": "مصمم", "profile-skills": "شعارات", "profile-sample": "عمل" });
failSave = true;
elements["profile-form"].handlers.submit[0]({ preventDefault() {}, target: fakeForm(["profile-name","profile-city","profile-title","profile-skills","profile-sample"]) });
failSave = false;
assert(elements["toast"].textContent.includes("تعذّر الحفظ"), "save error toast");
assert(!elements["talent-grid"].innerHTML.includes("زائر فريد"), "rolled back, not rendered as saved");
console.log("save-failure OK");

// unpaid opportunity blocked
setVals({ "opp-title": "مهمة", "opp-form-type": "trial", "opp-form-track": "media",
          "opp-city": "عن بُعد", "opp-pay": "مجاني", "opp-org": "جهة", "opp-desc": "وصف" });
elements["opportunity-form"].handlers.submit[0]({ preventDefault() {}, target: fakeForm(["opp-title","opp-city","opp-pay","opp-org","opp-desc"]) });
assert(elements["toast"].textContent.includes("أجراً رقمياً"), "unpaid blocked: " + elements["toast"].textContent);
console.log("unpaid opportunity blocked OK");


 // v2: favorites, sort, theme, delete own, link validation
assert(elements["talent-grid"].innerHTML.includes("data-fav-profile"), "fav buttons rendered");
assert(elements["talent-grid"].innerHTML.includes("مشاركة"), "share buttons rendered");
document.getElementById("talent-sort").value = "rating";
renderTalents();
assert(elements["talent-grid"].innerHTML.indexOf("نور") < elements["talent-grid"].innerHTML.indexOf("سامر"), "rating sort: 5.0 before 4.9");
document.getElementById("talent-sort").value = "new";
// favorite toggle via grid delegation
const favTarget = { closest(sel) { return sel === "[data-fav-profile]"
  ? { getAttribute: () => "demo-p1" } : null; } };
elements["talent-grid"].handlers.click[0]({ target: favTarget });
assert(JSON.parse(store.shwfny_favorites).includes("p:demo-p1"), "favorite saved");
document.getElementById("talent-fav-only").checked = true;
renderTalents();
assert(elements["talent-grid"].innerHTML.includes("سامر") && !elements["talent-grid"].innerHTML.includes("نور"), "fav-only filter");
document.getElementById("talent-fav-only").checked = false;
renderTalents();
console.log("favorites/sort OK");
// theme toggle
elements["theme-toggle"].handlers.click[0]();
assert(docEl.attrs["data-theme"] === "dark" || docEl.attrs["data-theme"] === "light", "theme set");
assert(store.shwfny_theme === docEl.attrs["data-theme"], "theme persisted");
console.log("theme OK:", docEl.attrs["data-theme"]);
// bad profile link blocked
setVals({ "profile-name": "رابط سيئ", "profile-city": "حمص", "profile-title": "مصمم",
          "profile-skills": "شعارات", "profile-sample": "عمل", "profile-link": "javascript:alert(1)" });
elements["profile-form"].handlers.submit[0]({ preventDefault() {}, target: fakeForm(["profile-name","profile-city","profile-title","profile-skills","profile-sample"]) });
assert(elements["toast"].textContent.includes("http"), "bad link blocked");
// good link accepted and rendered
setVals({ "profile-name": "صاحب رابط", "profile-link": "https://example.com/work" });
elements["profile-form"].handlers.submit[0]({ preventDefault() {}, target: fakeForm(["profile-name","profile-city","profile-title","profile-skills","profile-sample"]) });
assert(elements["talent-grid"].innerHTML.includes("عرض نموذج العمل"), "sample link rendered");
console.log("profile link OK");

 // v3: draft restore, detail dialog, tracker
openProfileDetail("demo-p1");
assert(elements["detail-dialog"].open === true, "detail dialog opens");
assert(elements["detail-content"].innerHTML.includes("سامر"), "detail content rendered");
openOpportunityDetail("demo-o1");
assert(elements["detail-content"].innerHTML.includes("قدّم الآن"), "opp detail apply action");
assert(elements["applications-list"].innerHTML.includes("data-app-status"), "tracker rendered");
assert(elements["talent-more"].hidden === true, "load-more hidden when few results");
console.log("v3 dialog/tracker/draft OK");
console.log("ALL TESTS PASSED");
