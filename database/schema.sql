-- شوفني — مخطط قاعدة البيانات الرسمي
-- المحرك المختار: PostgreSQL 16+ (علائقي، مفتوح المصدر، قابل للاستضافة الذاتية أو عبر Supabase/Neon)
-- العملة الرسمية: الليرة السورية الجديدة SYP. كل مبلغ يُخزَّن رقماً صحيحاً بالليرة + رمز العملة.
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pg_trgm;    -- بحث عربي تقريبي بالتشابه
CREATE EXTENSION IF NOT EXISTS citext;     -- بريد غير حساس لحالة الأحرف

CREATE TYPE track_key AS ENUM ('solar','media','construction','tech','crafts');
CREATE TYPE opportunity_type AS ENUM ('trial','local','remote','apprenticeship');
CREATE TYPE application_status AS ENUM ('sent','review','interview','accepted','rejected');
CREATE TYPE user_role AS ENUM ('talent','employer','mentor','admin');

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role          user_role NOT NULL DEFAULT 'talent',
  display_name  text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  phone         text UNIQUE,               -- يُحفظ بصيغة دولية +963...
  email         citext UNIQUE,
  password_hash text,                      -- Argon2id؛ NULL عند الدخول برقم الهاتف/OTP
  city          text,
  is_verified   boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (phone IS NOT NULL OR email IS NOT NULL)
);

CREATE TABLE talent_profiles (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  track         track_key NOT NULL,
  title         text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  city          text NOT NULL,
  skills        text[] NOT NULL DEFAULT '{}' CHECK (cardinality(skills) <= 8),
  work_sample   text NOT NULL CHECK (char_length(work_sample) >= 20),
  portfolio_url text CHECK (portfolio_url ~ '^https?://'),
  badges        text[] NOT NULL DEFAULT '{}',  -- تُمنح من الإدارة/المرشد فقط، لا ذاتياً
  rating_avg    numeric(2,1) NOT NULL DEFAULT 0 CHECK (rating_avg BETWEEN 0 AND 5),
  tasks_done    integer NOT NULL DEFAULT 0 CHECK (tasks_done >= 0),
  is_demo       boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX talent_profiles_track_city_idx ON talent_profiles (track, city);
CREATE INDEX talent_profiles_skills_idx ON talent_profiles USING gin (skills);
CREATE INDEX talent_profiles_search_idx ON talent_profiles
  USING gin ((title || ' ' || work_sample) gin_trgm_ops);

CREATE TABLE opportunities (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          opportunity_type NOT NULL,
  track         track_key NOT NULL,
  title         text NOT NULL CHECK (char_length(title) BETWEEN 5 AND 140),
  org_name      text NOT NULL,
  city          text NOT NULL,             -- أو 'عن بُعد'
  description   text NOT NULL CHECK (char_length(description) >= 20),
  pay_amount_syp integer NOT NULL CHECK (pay_amount_syp > 0),  -- ليرة سورية جديدة، موجب دائماً
  currency      char(3) NOT NULL DEFAULT 'SYP' CHECK (currency = 'SYP'),
  pay_period    text NOT NULL DEFAULT 'task' CHECK (pay_period IN ('task','month','training')),
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','paused','closed')),
  is_demo       boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX opportunities_track_city_idx ON opportunities (track, city, status);
CREATE INDEX opportunities_pay_idx ON opportunities (pay_amount_syp DESC);

CREATE TABLE applications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id  uuid NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  talent_id       uuid NOT NULL REFERENCES talent_profiles(id) ON DELETE CASCADE,
  message         text NOT NULL CHECK (char_length(message) >= 10),
  status          application_status NOT NULL DEFAULT 'sent',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (opportunity_id, talent_id)       -- منع التقديم المكرر على مستوى القاعدة
);
CREATE INDEX applications_talent_idx ON applications (talent_id, status);

CREATE TABLE mentors (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  name       text NOT NULL,
  track      track_key NOT NULL,
  title      text NOT NULL,
  bio        text NOT NULL,
  is_demo    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mentor_requests (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id  uuid NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  talent_id  uuid NOT NULL REFERENCES talent_profiles(id) ON DELETE CASCADE,
  message    text NOT NULL,
  status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','done','declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mentor_id, talent_id)
);

CREATE TABLE ratings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id  uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  rater_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stars           smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment         text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, rater_id)
);

CREATE TABLE favorites (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('talent','opportunity')),
  target_id  uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, target_id)
);

CREATE TABLE reports (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_kind text NOT NULL CHECK (target_kind IN ('talent','opportunity','user')),
  target_id   uuid NOT NULL,
  reason      text NOT NULL,
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewed','actioned','dismissed')),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- تحديث updated_at تلقائياً
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER users_touch BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER applications_touch BEFORE UPDATE ON applications
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ===== P0: RLS والقراءة العامة (نفس محتوى database/migrations/20261230_p0_rls_public_read.sql) =====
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
