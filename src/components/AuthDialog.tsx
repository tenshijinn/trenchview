import { useState } from "react";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export function AuthDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  /** "link" emails a one-tap sign-in link; "in"/"up" are the password forms. */
  const [mode, setMode] = useState<"link" | "in" | "up">("link");
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (!open) return null;

  const google = async () => {
    setMsg(null);
    const res = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (res?.error) setMsg(res.error.message);
    else if (!("redirected" in res && res.redirected)) onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "link") {
        const address = email.trim();
        const { error } = await supabase.auth.signInWithOtp({
          email: address,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        setSentTo(address);
      } else if (mode === "up") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        setMsg("Check your email to confirm your address, then sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onClose();
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: "link" | "in" | "up") => {
    setMode(next);
    setMsg(null);
    setSentTo(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="panel-frame relative w-full max-w-sm p-6"
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 className="text-lg font-bold">{mode === "up" ? "Create account" : "Sign in"}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Charts stay free. Sign in to unlock all tokens and alerts.
        </p>

        <button
          onClick={google}
          className="mt-4 w-full rounded-xl border-2 border-border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:border-primary"
        >
          Continue with Google
        </button>

        <div className="my-3 flex items-center gap-2 text-[11px] uppercase text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>

        {sentTo ? (
          <div className="rounded-lg border border-border bg-panel p-3 text-sm">
            <p className="font-semibold">Check your inbox</p>
            <p className="mt-1 text-xs text-muted-foreground">
              We sent a sign-in link to {sentTo}. Open it on this device to sign in. No password
              needed.
            </p>
            <button
              onClick={() => setSentTo(null)}
              className="mt-2 text-xs text-muted-foreground underline hover:text-foreground"
            >
              Use a different email
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-2">
            <input
              type="email"
              required
              autoComplete="email"
              aria-label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="rounded-lg border border-border bg-panel px-3 py-2 text-sm outline-none"
            />
            {mode !== "link" ? (
              <input
                type="password"
                required
                minLength={6}
                aria-label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="rounded-lg border border-border bg-panel px-3 py-2 text-sm outline-none"
              />
            ) : null}
            <button
              disabled={busy}
              className="mt-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
            >
              {busy
                ? "Please wait…"
                : mode === "link"
                  ? "Email me a sign-in link"
                  : mode === "in"
                    ? "Sign in"
                    : "Create account"}
            </button>
          </form>
        )}

        {msg ? <p className="mt-2 text-xs text-muted-foreground">{msg}</p> : null}

        {mode === "link" ? (
          <button
            onClick={() => switchMode("in")}
            className="mt-3 w-full text-xs text-muted-foreground hover:text-foreground"
          >
            Use a password instead
          </button>
        ) : (
          <div className="mt-3 flex flex-col gap-1">
            <button
              onClick={() => switchMode(mode === "in" ? "up" : "in")}
              className="w-full text-xs text-muted-foreground hover:text-foreground"
            >
              {mode === "in" ? "No account? Create one" : "Already have an account? Sign in"}
            </button>
            <button
              onClick={() => switchMode("link")}
              className="w-full text-xs text-muted-foreground hover:text-foreground"
            >
              Email me a sign-in link instead
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
