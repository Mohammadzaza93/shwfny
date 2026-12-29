import { createClient } from '@supabase/supabase-js'

// بيانات Supabase من المستخدم
const supabaseUrl = 'https://dxrmdofafyuzhlcuxvhe.supabase.co'
const supabaseAnonKey = 'sb_publishable_Cqh-MsFBZFbM4hT1I2nF0w_t0rmycPF'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)