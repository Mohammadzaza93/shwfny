import { createClient } from '@supabase/supabase-js'

// مفتاح publishable/anon علني بطبيعته؛ الحماية الحقيقية هي RLS (database/migrations/20261230_p0_rls_public_read.sql)
const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL || 'https://dxrmdofafyuzhlcuxvhe.supabase.co'
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Cqh-MsFBZFbM4hT1I2nF0w_t0rmycPF'

// قراءة عامة فقط بلا جلسة: لا تخزين رموز ولا تجديد ولا كشف جلسة من الرابط.
// ملاحظة اقتران: تغيير النطاق يستلزم تحديث connect-src في index.html.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})