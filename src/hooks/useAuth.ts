import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { initialAuthState, nextAuthState } from "./auth-state";

const AuthContext = createContext(initialAuthState);

/** One app-wide subscription so every feature observes the same identity transition. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialAuthState);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setState(current => nextAuthState(current, event, session?.user ?? null));
    });
    supabase.auth.getSession().then(({ data }) => {
      setState(current => nextAuthState(current, "INITIAL_SESSION", data.session?.user ?? null));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return createElement(AuthContext.Provider, { value: state }, children);
}

export function useAuth() {
  const state = useContext(AuthContext);
  const queryClient = useQueryClient();
  return { ...state, signOut: async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    return supabase.auth.signOut();
  } };
}
