import { createClient } from '@supabase/supabase-js';

// Public values – safe in the browser (all tables are protected by Row Level Security).
export const SUPABASE_URL = 'https://ukhgnwnsrbbbhpylpxmz.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_HNeVlR6n4kw556LazlCrvQ_wHjxWskM';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
});

export interface ProfileRow {
  id: string;
  display_name: string | null;
  level: string | null;
  level_confidence: number | null;
  level_source: 'test' | 'manual' | 'auto' | null;
  settings: Record<string, unknown>;
  onboarding_done: boolean;
  groq_key_hint: string | null;
  level_suggestion_dismissed_at: string | null;
}
