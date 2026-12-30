-- شوفني P0 (2026-12-30): RLS آمن افتراضياً + قراءة عامة محدودة
-- يُطبَّق يدوياً من صاحب المشروع على Supabase الحي (SQL Editor) بعد مراجعته.
-- لا يُطبَّق تلقائياً من الواجهة. آمن لإعادة التشغيل (idempotent قدر الإمكان).
--
-- العقد: الزائر المجهول يقرأ فقط الملفات والفرص المفتوحة والمرشدين المنشورين.
-- لا وصول مجهولاً إلى users أو applications أو favorites أو mentor_requests
-- أو ratings أو reports، ولا كتابة أو حذف للمجهول في أي جدول.
-- الكتابة للمستخدم المسجل فقط وعلى صفوفه (بافتراض users.id = auth.uid()).

-- أدوار Supabase موجودة أصلاً هناك؛ تُنشأ فقط في PostgreSQL محلي (docker)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END $$;

-- auth.uid() موجودة في Supabase؛ تُعرَّف محلياً فقط عند غيابها (تعيد NULL = لا مالك)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'auth' AND p.proname = 'uid'
  ) THEN
    CREATE SCHEMA IF NOT EXISTS auth;
    EXECUTE 'CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $f$ SELECT NULL::uuid $f$';
  END IF;
END $$;

ALTER TABLE users           ENABLE ROW LEVEL SECURITY;
ALTER TABLE talent_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunities   ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications    ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentors         ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentor_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings         ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites       ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports         ENABLE ROW LEVEL SECURITY;

-- صلاحيات الجداول: المجهول قراءة عامة محدودة فقط
REVOKE ALL ON users, talent_profiles, opportunities, applications, mentors,
  mentor_requests, ratings, favorites, reports FROM anon;
GRANT SELECT ON talent_profiles, opportunities, mentors TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON users, talent_profiles, opportunities,
  applications, mentors, mentor_requests, ratings, favorites, reports TO authenticated;

-- عرض عام آمن لملفات المواهب: أعمدة عرض فقط، بلا بريد أو هاتف أو كلمة مرور.
-- security_invoker=false مقصود هنا لأن العرض نفسه هو حد الأمان (أعمدة مختارة صراحة).
CREATE OR REPLACE VIEW public_talent_profiles
WITH (security_invoker = false) AS
SELECT tp.id, u.display_name, tp.track, tp.title, tp.city, tp.skills,
       tp.work_sample, tp.portfolio_url, tp.badges, tp.rating_avg,
       tp.tasks_done, tp.is_demo, tp.created_at
FROM talent_profiles tp
JOIN users u ON u.id = tp.user_id;
REVOKE ALL ON public_talent_profiles FROM anon, authenticated;
GRANT SELECT ON public_talent_profiles TO anon, authenticated;

-- سياسات القراءة العامة
DROP POLICY IF EXISTS talent_profiles_public_read ON talent_profiles;
CREATE POLICY talent_profiles_public_read ON talent_profiles
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS opportunities_public_read ON opportunities;
CREATE POLICY opportunities_public_read ON opportunities
  FOR SELECT TO anon, authenticated USING (status = 'open');

DROP POLICY IF EXISTS mentors_public_read ON mentors;
CREATE POLICY mentors_public_read ON mentors
  FOR SELECT TO anon, authenticated USING (true);

-- سياسات المالك للمستخدم المسجل فقط
DROP POLICY IF EXISTS users_own_select ON users;
CREATE POLICY users_own_select ON users
  FOR SELECT TO authenticated USING (id = auth.uid());
DROP POLICY IF EXISTS users_own_insert ON users;
CREATE POLICY users_own_insert ON users
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS users_own_update ON users;
CREATE POLICY users_own_update ON users
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS talent_profiles_own_write ON talent_profiles;
CREATE POLICY talent_profiles_own_write ON talent_profiles
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS talent_profiles_own_update ON talent_profiles;
CREATE POLICY talent_profiles_own_update ON talent_profiles
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS talent_profiles_own_delete ON talent_profiles;
CREATE POLICY talent_profiles_own_delete ON talent_profiles
  FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS opportunities_own_write ON opportunities;
CREATE POLICY opportunities_own_write ON opportunities
  FOR INSERT TO authenticated WITH CHECK (employer_id = auth.uid());
DROP POLICY IF EXISTS opportunities_own_update ON opportunities;
CREATE POLICY opportunities_own_update ON opportunities
  FOR UPDATE TO authenticated USING (employer_id = auth.uid()) WITH CHECK (employer_id = auth.uid());
DROP POLICY IF EXISTS opportunities_own_delete ON opportunities;
CREATE POLICY opportunities_own_delete ON opportunities
  FOR DELETE TO authenticated USING (employer_id = auth.uid());
-- صاحب العمل يرى فرصه غير المفتوحة أيضاً
DROP POLICY IF EXISTS opportunities_own_select ON opportunities;
CREATE POLICY opportunities_own_select ON opportunities
  FOR SELECT TO authenticated USING (employer_id = auth.uid());

DROP POLICY IF EXISTS mentors_own_write ON mentors;
CREATE POLICY mentors_own_write ON mentors
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS mentors_own_update ON mentors;
CREATE POLICY mentors_own_update ON mentors
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS mentors_own_delete ON mentors;
CREATE POLICY mentors_own_delete ON mentors
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- الطلبات: صاحب الملف ينشئ ويرى طلباته؛ صاحب الفرصة يرى طلبات فرصه ويحدّث حالتها
DROP POLICY IF EXISTS applications_talent_insert ON applications;
CREATE POLICY applications_talent_insert ON applications
  FOR INSERT TO authenticated WITH CHECK (
    talent_id IN (SELECT id FROM talent_profiles WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS applications_party_select ON applications;
CREATE POLICY applications_party_select ON applications
  FOR SELECT TO authenticated USING (
    talent_id IN (SELECT id FROM talent_profiles WHERE user_id = auth.uid())
    OR opportunity_id IN (SELECT id FROM opportunities WHERE employer_id = auth.uid()));
DROP POLICY IF EXISTS applications_employer_update ON applications;
CREATE POLICY applications_employer_update ON applications
  FOR UPDATE TO authenticated USING (
    opportunity_id IN (SELECT id FROM opportunities WHERE employer_id = auth.uid()))
  WITH CHECK (
    opportunity_id IN (SELECT id FROM opportunities WHERE employer_id = auth.uid()));

DROP POLICY IF EXISTS mentor_requests_talent_insert ON mentor_requests;
CREATE POLICY mentor_requests_talent_insert ON mentor_requests
  FOR INSERT TO authenticated WITH CHECK (
    talent_id IN (SELECT id FROM talent_profiles WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS mentor_requests_party_select ON mentor_requests;
CREATE POLICY mentor_requests_party_select ON mentor_requests
  FOR SELECT TO authenticated USING (
    talent_id IN (SELECT id FROM talent_profiles WHERE user_id = auth.uid())
    OR mentor_id IN (SELECT id FROM mentors WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS mentor_requests_mentor_update ON mentor_requests;
CREATE POLICY mentor_requests_mentor_update ON mentor_requests
  FOR UPDATE TO authenticated USING (
    mentor_id IN (SELECT id FROM mentors WHERE user_id = auth.uid()))
  WITH CHECK (
    mentor_id IN (SELECT id FROM mentors WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS favorites_own_all ON favorites;
CREATE POLICY favorites_own_all ON favorites
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS ratings_rater_insert ON ratings;
CREATE POLICY ratings_rater_insert ON ratings
  FOR INSERT TO authenticated WITH CHECK (rater_id = auth.uid());
DROP POLICY IF EXISTS ratings_party_select ON ratings;
CREATE POLICY ratings_party_select ON ratings
  FOR SELECT TO authenticated USING (
    rater_id = auth.uid()
    OR application_id IN (
      SELECT a.id FROM applications a
      JOIN talent_profiles tp ON tp.id = a.talent_id
      WHERE tp.user_id = auth.uid()));

DROP POLICY IF EXISTS reports_own_insert ON reports;
CREATE POLICY reports_own_insert ON reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
DROP POLICY IF EXISTS reports_own_select ON reports;
CREATE POLICY reports_own_select ON reports
  FOR SELECT TO authenticated USING (reporter_id = auth.uid());
