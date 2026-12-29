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
