import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
   process.env.DATABASE_URL,
  process.env.sb_publishable_Cqh-MsFBZFbM4hT1I2nF0w_t0rmycPF
)

// في App.jsx، بدلاً من localStorage:
async function saveProfile(profile) {
  const { data, error } = await supabase
    .from('talent_profiles')
    .insert([profile])
  return data
}