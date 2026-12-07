import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, KeyRound, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createAgentKey, listAgentKeys, revokeAgentKey, type AgentKeyRow } from "@/lib/agent-keys.functions";

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="shrink-0"
      onClick={() => {
        void navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <Check /> : <Copy />} {copied ? "Copied" : label}
    </Button>
  );
}

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Create, copy and revoke the personal API keys chat-based agents connect with. */
export function AgentKeysPanel({ mcpUrl }: { mcpUrl: string }) {
  const list = useServerFn(listAgentKeys);
  const create = useServerFn(createAgentKey);
  const revoke = useServerFn(revokeAgentKey);
  const [keys, setKeys] = useState<AgentKeyRow[] | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setKeys(await list());
    } catch {
      setError("Could not load your API keys.");
      setKeys([]);
    }
  }, [list]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const onCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await create({ data: {} });
      if (result.key) setFresh(result.key);
      else setError(result.error ?? "Could not create a key. Try again.");
      await reload();
    } catch {
      setError("Could not create a key. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const onRevoke = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const result = await revoke({ data: { id } });
      if (!result.ok) setError("Could not revoke that key. Try again.");
      await reload();
    } catch {
      setError("Could not revoke that key. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const message = fresh
    ? `Add TrenchView as an MCP server. Address: ${mcpUrl} (Streamable HTTP). Authenticate with this API key as the Bearer token: ${fresh}`
    : "";

  return (
    <div className="space-y-3 rounded-xl border border-border bg-panel p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <KeyRound className="h-4 w-4 text-primary" /> Your API keys
        </p>
        <Button type="button" size="sm" disabled={busy} onClick={() => void onCreate()}>
          Create API key
        </Button>
      </div>

      {fresh ? (
        <div className="space-y-3 rounded-lg border border-primary bg-background p-3">
          <p className="text-xs font-semibold">Your new key — shown only this once</p>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <code data-testid="agent-key-value" className="min-w-0 truncate text-xs">{fresh}</code>
            <CopyButton value={fresh} label="Copy key" />
          </div>
          <p className="text-xs font-semibold">Message to paste into your agent’s chat</p>
          <p className="break-words rounded-md bg-panel p-2 font-mono text-[11px] leading-relaxed">{message}</p>
          <CopyButton value={message} label="Copy message" />
        </div>
      ) : null}

      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}

      {keys === null ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : keys.length === 0 ? (
        <p className="text-xs text-muted-foreground">No keys yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {keys.map((key) => (
            <li key={key.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2">
              <div className="min-w-0">
                <code className="block truncate text-xs">{key.key_prefix}</code>
                <span className="block truncate text-[11px] text-muted-foreground">
                  Created {day(key.created_at)} · {key.last_used_at ? `last used ${day(key.last_used_at)}` : "never used"}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                disabled={busy}
                onClick={() => void onRevoke(key.id)}
              >
                <Trash2 /> Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] leading-5 text-muted-foreground">
        A key lets an agent read TrenchView market data and manage your alerts as you. It cannot move funds or place trades. Revoke a key to cut off any agent using it.
      </p>
    </div>
  );
}
