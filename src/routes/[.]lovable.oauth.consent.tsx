import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { getEntitlement } from "@/lib/account.functions";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

type OAuthApi = {
  getAuthorizationDetails: (
    id: string,
  ) => Promise<{ data: any; error: { message: string } | null }>;
  approveAuthorization: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
  denyAuthorization: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
};

const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

export const Route = createFileRoute("/.lovable/oauth/consent")({
  staticData: { sitemap: false },
  ssr: false,
  head: () => ({
    meta: [
      { title: "Approve AI Connection — TrenchView" },
      { name: "description", content: "Approve a member-only AI assistant connection to TrenchView." },
      { property: "og:title", content: "Approve AI Connection — TrenchView" },
      { property: "og:description", content: "Securely connect a supported AI assistant to TrenchView." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({
    authorization_id: typeof s['authorization_id'] === "string" ? s['authorization_id'] : "",
  }),
  component: Consent,
});

function Consent() {
  const { user, loading, revision } = useAuth();
  const { authorization_id } = Route.useSearch();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [details, setDetails] = useState<any>(null);
  const [member, setMember] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    setMember(null);
    setDetails(null);
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!data.session) {
        setSignedIn(false);
        return;
      }
      setSignedIn(true);
      const entitlement = await getEntitlement().catch(() => null);
      if (cancelled) return;
      setMember(Boolean(entitlement?.member));
      if (!authorization_id) {
        setError("Missing authorization request.");
        return;
      }
      const res = await oauth().getAuthorizationDetails(authorization_id);
      if (cancelled) return;
      if (res.error) {
        setError(res.error.message);
        return;
      }
      const immediate = res.data?.redirect_url ?? res.data?.redirect_to;
      if (immediate && !res.data?.client) {
        window.location.href = immediate;
        return;
      }
      setDetails(res.data);
    })();
    return () => {
      cancelled = true;
    };
  }, [authorization_id, loading, user?.id, revision]);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    const api = oauth();
    const { data, error: err } = approve
      ? await api.approveAuthorization(authorization_id)
      : await api.denyAuthorization(authorization_id);
    if (err) {
      setBusy(false);
      setError(err.message);
      return;
    }
    const target = data?.redirect_url ?? data?.redirect_to;
    if (!target) {
      setBusy(false);
      setError("No redirect returned by the authorization server.");
      return;
    }
    window.location.href = target;
  }

  return (
    <main className="flex min-h-[100svh] items-center justify-center p-6">
      <div className="panel-frame w-full max-w-sm p-6">
        {signedIn === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : signedIn === false ? (
          <SignIn onDone={() => window.location.reload()} />
        ) : member === null ? (
          <p className="text-sm text-muted-foreground">Checking membership…</p>
        ) : !member ? (
          <>
            <h1 className="text-lg font-bold">Membership required</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              AI assistant connections are included with TrenchView membership. Upgrade before approving this connection.
            </p>
            {error ? <p role="alert" className="mt-3 text-xs text-destructive">{error}</p> : null}
            <Button asChild className="mt-5 w-full rounded-xl">
              <Link to="/pricing">Unlock AI connections — $15/month</Link>
            </Button>
            <Button variant="outline" className="mt-2 w-full rounded-xl" onClick={() => void decide(false)} disabled={busy}>
              Deny connection
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-lg font-bold">
              Connect {details?.client?.name ?? "an app"} to your account
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              This lets {details?.client?.name ?? "the app"} use TrenchView as you — read market
              data and manage your alerts.
            </p>
            {error ? (
              <p role="alert" className="mt-3 text-xs text-destructive">
                {error}
              </p>
            ) : null}
            <div className="mt-5 flex gap-2">
              <button
                disabled={busy || !details}
                onClick={() => decide(true)}
                className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
              >
                Approve
              </button>
              <button
                disabled={busy}
                onClick={() => decide(false)}
                className="flex-1 rounded-xl border-2 border-border px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                Deny
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const google = async () => {
    setMsg(null);
    const res = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.href,
    });
    if (res?.error) setMsg(res.error.message);
    else if (!("redirected" in res && res.redirected)) onDone();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMsg(error.message);
    else onDone();
  };

  return (
    <>
      <h1 className="text-lg font-bold">Sign in to continue</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Sign in to your TrenchView account to approve this connection.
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
      <form onSubmit={submit} className="flex flex-col gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className="rounded-lg border border-border bg-panel px-3 py-2 text-sm outline-none"
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="rounded-lg border border-border bg-panel px-3 py-2 text-sm outline-none"
        />
        <button
          disabled={busy}
          className="mt-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {busy ? "Please wait…" : "Sign in"}
        </button>
      </form>
      {msg ? <p className="mt-2 text-xs text-muted-foreground">{msg}</p> : null}
    </>
  );
}
