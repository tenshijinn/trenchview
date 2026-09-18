import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Copy, ExternalLink, PlugZap } from "lucide-react";
import bannerAsset from "@/assets/trenchingview-ai-banner.png.asset.json";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const CONNECTOR_NAME = "TrenchingView";

function ClaudeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M8.3 2.2h2.2l.5 5.4 2.1-5 2 .8-1.5 5.2 4.1-3.5 1.5 1.6-3.6 3.9 5.3-1 .4 2.2-5.2 1.5 5.2 1.6-.7 2.1-5.1-1.1 3.6 4-1.6 1.5-4-3.5 1.4 5.2-2.1.7-2.1-5-1.7.5 5.4H8.4l.4-5.4-1.7-.5-2.2 5-2-.8 1.4-5.2-4.1 3.5-1.5-1.6 3.7-3.9-5.3 1-.4-2.2 5.2-1.5-5.1-1.6.7-2.1 5.1 1.1-3.6-4 1.6-1.5 4 3.5-1.4-5.2 2.1-.7 2.1 5z" />
    </svg>
  );
}

function ChatGptMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M9.2 4.1A4.1 4.1 0 0 1 16.8 6a4.1 4.1 0 0 1 2.8 6.9 4.1 4.1 0 0 1-4.8 5.9 4.1 4.1 0 0 1-7.6-.8 4.1 4.1 0 0 1-2.8-6.9A4.1 4.1 0 0 1 9.2 4.1Z" />
      <path d="m8.2 7.3 3.8-2.2 3.8 2.2v4.4L12 13.9l-3.8-2.2V7.3Zm7.6 4.4v4.4L12 18.3l-3.8-2.2v-4.4" />
    </svg>
  );
}

const platforms = [
  { id: "claude", label: "Claude", Mark: ClaudeMark },
  { id: "chatgpt", label: "ChatGPT", Mark: ChatGptMark },
] as const;

function useMcpUrl() {
  return useMemo(() => {
    if (typeof window === "undefined") return "/mcp";
    return `${window.location.origin}/mcp`;
  }, []);
}

function CopyRow({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-panel p-2 pl-3">
      <code className="min-w-0 flex-1 truncate text-xs text-foreground">{value}</code>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Copy connection address"
        title="Copy connection address"
        onClick={() => {
          void navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  );
}

function StepList({ children }: { children: ReactNode[] }) {
  return (
    <ol className="divide-y divide-border border-y border-border">
      {children.map((step, index) => (
        <li key={index} className="grid grid-cols-[2rem_1fr] gap-3 py-4 text-sm leading-6">
          <span className="font-mono text-xs text-primary">{String(index + 1).padStart(2, "0")}</span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

export function McpConnectButton({ member }: { member: boolean }) {
  const [open, setOpen] = useState(false);
  const [platformIndex, setPlatformIndex] = useState(0);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const timer = window.setInterval(
      () => setPlatformIndex((current) => (current + 1) % platforms.length),
      2600,
    );
    return () => window.clearInterval(timer);
  }, []);

  const activePlatform = platforms[platformIndex] ?? platforms[0];
  const ActiveMark = activePlatform.Mark;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="h-10 w-[132px] justify-between rounded-xl border-2 bg-card px-3 hover:border-primary hover:bg-card"
        >
          <span>Connect AI</span>
          <span key={platformIndex} className="animate-in fade-in zoom-in-95 duration-300">
            <ActiveMark className="h-5 w-5 text-primary" />
          </span>
        </Button>
      </DialogTrigger>
      <McpSetupDialog member={member} />
    </Dialog>
  );
}

function McpSetupDialog({ member }: { member: boolean }) {
  const mcpUrl = useMcpUrl();
  const claudeDeepLink = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(CONNECTOR_NAME)}&connectorUrl=${encodeURIComponent(mcpUrl)}`;

  return (
    <DialogContent className="max-h-[92svh] w-[calc(100%-1.5rem)] max-w-2xl gap-0 overflow-hidden border-2 p-0 sm:rounded-2xl">
      <div className="max-h-[92svh] overflow-y-auto">
        <img
          src={bannerAsset.url}
          alt="Purple hands studying a token chart"
          className="h-44 w-full object-cover sm:h-56"
        />
        <div className="p-5 sm:p-7">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="text-2xl">Bring TrenchingView into your AI assistant</DialogTitle>
            <DialogDescription className="mt-2 leading-6">
              Ask for top gainers, compare any two tokens, and manage signal alerts from a connected conversation.
            </DialogDescription>
          </DialogHeader>

          {!member ? (
            <div className="mt-6">
              <div className="mb-5 flex gap-2" aria-label="Available AI platforms">
                {platforms.map(({ id, label, Mark }) => (
                  <div key={id} className="flex h-11 items-center gap-2 rounded-lg border border-border bg-panel px-3 text-sm font-semibold">
                    <Mark className="h-5 w-5 text-primary" /> {label}
                  </div>
                ))}
                <div className="flex h-11 items-center gap-2 rounded-lg border border-border bg-panel px-3 text-sm font-semibold">
                  <PlugZap className="h-5 w-5 text-primary" /> MCP
                </div>
              </div>
              <div className="rounded-lg border border-border bg-panel p-5">
                <p className="font-semibold">AI connections are included with membership.</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Connect once, approve access securely, then use TrenchingView market comparisons and your alerts from supported AI assistants.
                </p>
                <Button asChild className="mt-5 h-11 rounded-lg px-5">
                  <Link to="/pricing">Unlock AI connections — $15/month</Link>
                </Button>
              </div>
            </div>
          ) : (
            <Tabs defaultValue="claude" className="mt-6 w-full">
              <TabsList className="grid h-12 w-full grid-cols-3 border border-border bg-panel p-1">
                <TabsTrigger value="claude"><ClaudeMark className="mr-2 h-4 w-4" />Claude</TabsTrigger>
                <TabsTrigger value="chatgpt"><ChatGptMark className="mr-2 h-4 w-4" />ChatGPT</TabsTrigger>
                <TabsTrigger value="other"><PlugZap className="mr-2 h-4 w-4" />Other</TabsTrigger>
              </TabsList>

              <TabsContent value="claude" className="mt-5 space-y-4">
                <StepList>
                  <span>Open Claude’s connector settings using the button below.</span>
                  <span>Confirm the pre-filled TrenchingView connection, then choose Connect.</span>
                  <span>Sign in to TrenchingView and approve the requested access.</span>
                </StepList>
                <Button asChild className="h-10 rounded-lg">
                  <a href={claudeDeepLink} target="_blank" rel="noreferrer">Open Claude settings <ExternalLink /></a>
                </Button>
                <div>
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Manual connection address</p>
                  <CopyRow value={mcpUrl} />
                </div>
              </TabsContent>

              <TabsContent value="chatgpt" className="mt-5 space-y-4">
                <StepList>
                  <span>In ChatGPT, open Settings → Connectors → Advanced and enable Developer mode.</span>
                  <span>Create a custom connector named TrenchingView using the address below and OAuth authentication.</span>
                  <span>Sign in, approve access, then enable TrenchingView from the Connectors menu in a conversation.</span>
                </StepList>
                <CopyRow value={mcpUrl} />
                <p className="text-xs leading-5 text-muted-foreground">Custom connectors require an eligible ChatGPT plan and may still be rolling out to some accounts.</p>
              </TabsContent>

              <TabsContent value="other" className="mt-5 space-y-4">
                <StepList>
                  <span>Choose a client that supports remote HTTP MCP servers with OAuth.</span>
                  <span>Add a new server named TrenchingView and paste the connection address below.</span>
                  <span>Complete the TrenchingView sign-in and approval window opened by your client.</span>
                </StepList>
                <CopyRow value={mcpUrl} />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </DialogContent>
  );
}