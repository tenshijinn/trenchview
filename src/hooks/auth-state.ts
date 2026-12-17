import type { AuthChangeEvent, User } from "@supabase/supabase-js";

export type AuthState = { user: User | null; loading: boolean; revision: number };
export const initialAuthState: AuthState = { user: null, loading: true, revision: 0 };

/** Identity changes refresh access; token renewals and repeated focus events do not. */
export function nextAuthState(state: AuthState, event: AuthChangeEvent, user: User | null): AuthState {
  if (!state.loading && event === "INITIAL_SESSION") return state;
  const changed = state.user?.id !== user?.id;
  const refresh = !state.loading && (changed || event === "USER_UPDATED");
  if (!state.loading && !refresh) return state;
  return { user, loading: false, revision: state.revision + (refresh ? 1 : 0) };
}