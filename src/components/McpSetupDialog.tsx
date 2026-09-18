import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const CONNECTOR_NAME = "TrenchingView";

function useMcpUrl() {
  return useMemo(() => {
    if (typeof window === "undefined") return "/mcp";
    return `${window.location.origin}/mcp`;
  }, []);
}

function CopyRow({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-panel px-3 py-2">
      <code className="flex-1 truncate text-xs text-foreground">{value}</code>
      <button
        onClick={() => {
          void navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="shrink-0 rounded-md border border-border px-2 py-1 text-xs font-semibold hover:border-primary"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
      {steps.map((step, i) => (
        <li key={i}>{step}</li>
      ))}
    </ol>
  );
}

export function McpSetupDialog({ open, onClose, member }: { open: boolean; onClose: () => void; member: boolean }) {
  const mcpUrl = useMcpUrl();
  const claudeDeepLink = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(
    CONNECTOR_NAME,
  )}&connectorUrl=${encodeURIComponent(mcpUrl)}`;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Connect an AI app to TrenchingView</DialogTitle>
          <DialogDescription>
            TrenchingView exposes an OAuth-protected MCP server at <code className="text-foreground">{mcpUrl}</code>.
            Connecting lets your AI assistant pull top gainers, compare tokens, and manage your alerts — this is a
            member feature, since every tool but membership status requires your signed-in TrenchingView account.
          </DialogDescription>
        </DialogHeader>

        {!member ? (
          <div className="rounded-lg border border-border bg-panel p-4 text-sm">
            <p className="mb-2 font-semibold">Members only</p>
            <p className="mb-3 text-muted-foreground">
              Connecting AI apps requires an active TrenchingView membership ($15/month) since the connected tools
              read your account's data and alerts.
            </p>
            <Link
              to="/pricing"
              onClick={onClose}
              className="inline-block rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
            >
              Upgrade — $15/month
            </Link>
          </div>
        ) : (
          <Tabs defaultValue="claude" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="claude">Claude</TabsTrigger>
              <TabsTrigger value="chatgpt">ChatGPT</TabsTrigger>
              <TabsTrigger value="grok">Grok</TabsTrigger>
              <TabsTrigger value="other">Other</TabsTrigger>
            </TabsList>

            <TabsContent value="claude" className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Claude.ai, Claude Desktop, and Claude mobile support remote MCP connectors on every plan (Free
                connectors are limited to one custom connector).
              </p>
              <a
                href={claudeDeepLink}
                target="_blank"
                rel="noreferrer"
                className="inline-block rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
              >
                Open in Claude
              </a>
              <p className="text-xs text-muted-foreground">
                Claude will ask you to confirm the pre-filled URL, then walk you through signing in. If the button
                doesn't work, add it manually:
              </p>
              <StepList
                steps={[
                  "In Claude, go to Settings (or Organization settings for Team/Enterprise) → Connectors.",
                  'Click "Add custom connector" ("Add" → "Custom" for Team/Enterprise).',
                  `Paste the server URL: ${mcpUrl}`,
                  'Click "Add", then "Connect" and sign in with your TrenchingView account.',
                ]}
              />
              <CopyRow value={mcpUrl} />
            </TabsContent>

            <TabsContent value="chatgpt" className="space-y-3">
              <p className="text-sm text-muted-foreground">
                ChatGPT supports arbitrary remote MCP servers as "custom connectors" via Developer Mode, currently
                available on Plus/Pro/Team/Enterprise/Edu plans (rolling out; exact plan gating may vary). There is
                no official one-click deep link yet, so add it from Settings.
              </p>
              <StepList
                steps={[
                  "In ChatGPT, open Settings → Connectors → Advanced, and turn on Developer mode.",
                  'Click "Create" (or "Add custom connector") and accept the third-party warning.',
                  `Enter a name (e.g. "TrenchingView") and the server URL: ${mcpUrl}`,
                  'Choose OAuth as the authentication method, click "Create", then sign in with your TrenchingView account.',
                  "Enable the connector for a chat from the “+” → Connectors menu.",
                ]}
              />
              <CopyRow value={mcpUrl} />
            </TabsContent>

            <TabsContent value="grok" className="space-y-3">
              <p className="text-sm text-muted-foreground">
                xAI's API and agentic tools (the Grok CLI / Grok Build) support remote MCP servers directly. The
                consumer grok.com chat app does not yet have a documented public "add custom connector" flow, so use
                one of these instead:
              </p>
              <div>
                <p className="mb-1 text-xs font-semibold text-foreground">Grok CLI</p>
                <CopyRow value={`grok mcp add --transport http trenchingview ${mcpUrl}`} />
                <p className="mt-1 text-xs text-muted-foreground">
                  OAuth is handled automatically on first use — a browser window opens for you to sign in.
                </p>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-foreground">xAI API (Responses / SDK)</p>
                <p className="text-xs text-muted-foreground">
                  Pass <code>server_url</code> in the request's <code>mcp</code> tool, e.g.{" "}
                  <code>{`{ type: "mcp", server_url: "${mcpUrl}", authorization: "<oauth token>" }`}</code>.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="other" className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Any MCP client that supports remote, OAuth-authenticated servers (e.g. Cursor, Windsurf, VS Code
                Copilot Chat, Gemini CLI/Antigravity) can connect using the same URL — MCP is an open standard.
                Add a new remote/HTTP MCP server pointing at:
              </p>
              <CopyRow value={mcpUrl} />
              <p className="text-xs text-muted-foreground">
                Your client will redirect you to sign in with your TrenchingView account via OAuth; no API key or
                secret is needed.
              </p>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
