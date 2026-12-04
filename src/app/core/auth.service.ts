import { Injectable, computed, signal } from '@angular/core';
import type { Session } from '@supabase/supabase-js';
import { ProfileRow, supabase } from './supabase';

/** Login state (Supabase Auth: email magic link + Google) and the user's profile row. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly session = signal<Session | null>(null);
  readonly profile = signal<ProfileRow | null>(null);
  readonly user = computed(() => this.session()?.user ?? null);
  readonly loggedIn = computed(() => !!this.session());

  /** Resolves once the stored session (or the one in the login redirect URL) is known. */
  readonly ready: Promise<void>;
  private profileLoad?: Promise<ProfileRow | null>;

  constructor() {
    this.ready = supabase.auth.getSession().then(({ data }) => { this.session.set(data.session); });
    supabase.auth.onAuthStateChange((event, session) => {
      const changedUser = session?.user.id !== this.session()?.user.id;
      this.session.set(session);
      if (changedUser) { this.profile.set(null); this.profileLoad = undefined; }
      if (event === 'SIGNED_OUT') { this.profile.set(null); this.profileLoad = undefined; }
    });
  }

  /** Access token for our /api calls (refreshed automatically by supabase-js). */
  async token(): Promise<string | null> {
    await this.ready;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  loadProfile(force = false): Promise<ProfileRow | null> {
    if (!force && this.profileLoad) return this.profileLoad;
    this.profileLoad = (async () => {
      await this.ready;
      const uid = this.user()?.id;
      if (!uid) return null;
      let { data, error } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
      if (!error && !data) { // trigger didn't run (should not happen) → create it
        ({ data, error } = await supabase.from('profiles').insert({ id: uid }).select('*').single());
      }
      if (error) { this.profileLoad = undefined; throw error; }
      this.profile.set(data as ProfileRow);
      return data as ProfileRow;
    })();
    return this.profileLoad;
  }

  async updateProfile(patch: Partial<Omit<ProfileRow, 'id'>>): Promise<void> {
    const uid = this.user()?.id;
    if (!uid) return;
    this.profile.update(p => (p ? { ...p, ...patch } : p));
    const { error } = await supabase.from('profiles').update(patch).eq('id', uid);
    if (error) throw error;
  }

  private redirectTo(): string { return `${location.origin}/`; }

  async signInWithEmail(email: string): Promise<void> {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: this.redirectTo(), shouldCreateUser: true } });
    if (error) throw error;
  }

  async signInWithGoogle(): Promise<void> {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: this.redirectTo() } });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    await supabase.auth.signOut();
    this.session.set(null);
    this.profile.set(null);
    this.profileLoad = undefined;
  }

  async deleteAccount(): Promise<void> {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;
    await supabase.auth.signOut({ scope: 'local' });
    this.session.set(null);
    this.profile.set(null);
  }
}
