import { describe, expect, it } from "vitest";
import type { User } from "@supabase/supabase-js";
import { initialAuthState, nextAuthState } from "./auth-state";

const member = { id: "member" } as User;
const other = { id: "other" } as User;
describe("app-wide sign-in refresh", () => {
  it("refreshes access immediately when a guest signs in", () => {
    const guest = nextAuthState(initialAuthState, "INITIAL_SESSION", null);
    expect(nextAuthState(guest, "SIGNED_IN", member)).toEqual({ user: member, loading: false, revision: 1 });
  });
  it("changes the access identity on sign-out and account switches", () => {
    const signedIn = nextAuthState(initialAuthState, "INITIAL_SESSION", member);
    expect(nextAuthState(signedIn, "SIGNED_OUT", null)).toEqual({ user: null, loading: false, revision: 1 });
    expect(nextAuthState(signedIn, "SIGNED_IN", other)).toEqual({ user: other, loading: false, revision: 1 });
  });
  it("does not reset the chart on token renewal or repeated sign-in events", () => {
    const state = nextAuthState(initialAuthState, "INITIAL_SESSION", member);
    expect(nextAuthState(state, "TOKEN_REFRESHED", member)).toBe(state);
    expect(nextAuthState(state, "SIGNED_IN", member)).toBe(state);
  });
  it("ignores a stale initial-session result after sign-in", () => {
    const guest = nextAuthState(initialAuthState, "INITIAL_SESSION", null);
    const signedIn = nextAuthState(guest, "SIGNED_IN", member);
    expect(nextAuthState(signedIn, "INITIAL_SESSION", null)).toBe(signedIn);
  });
  it("rechecks access after a user update", () => {
    const state = nextAuthState(initialAuthState, "INITIAL_SESSION", member);
    expect(nextAuthState(state, "USER_UPDATED", member).revision).toBe(1);
  });
});