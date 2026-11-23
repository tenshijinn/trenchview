import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { AuthDialog } from "./AuthDialog";
import { Popover } from "./Popover";
import { BarChart3, Moon, Sun } from "lucide-react";

type Props = { member: boolean; dark: boolean; onToggleDark: () => void; onCyclePalette: () => void };

function QuickIcons({ dark, onToggleDark, onCyclePalette }: Omit<Props, "member">) {
  const cls = "flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-foreground";
  return (
    <div className="flex items-center gap-1">
      <button onClick={onToggleDark} aria-label="Toggle theme" title="Light / dark" className={cls}>
        {dark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </button>
      <button onClick={onCyclePalette} aria-label="Change chart colours" title="Change chart colours" className={cls}>
        <BarChart3 className="h-4 w-4" />
      </button>
    </div>
  );
}

export function AccountButton({ member, ...quick }: Props) {
  const { user, signOut } = useAuth();
  const [dialog, setDialog] = useState(false);
  const [menu, setMenu] = useState(false);

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <div className="hidden sm:block"><QuickIcons {...quick} /></div>
        <button
          onClick={() => setDialog(true)}
          className="rounded-xl border-2 border-border bg-card px-3.5 py-2 text-sm font-semibold transition-colors hover:border-primary"
        >
          Sign in
        </button>
        <AuthDialog open={dialog} onClose={() => setDialog(false)} />
      </div>
    );
  }

  const initial = (user.email ?? "?").charAt(0).toUpperCase();

  return (
    <div className="relative">
      <button
        onClick={() => setMenu((m) => !m)}
        title={user.email ?? ""}
        className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-border bg-card text-sm font-bold transition-colors hover:border-primary"
      >
        {initial}
      </button>
      <Popover open={menu} onClose={() => setMenu(false)} align="right" placement="bottom">
        <div className="min-w-[210px] p-2 text-sm">
          <div className="flex items-center justify-between gap-2 px-2 py-1">
            <div className="min-w-0 truncate text-xs text-muted-foreground">{user.email}</div>
            <QuickIcons {...quick} />
          </div>
          <div className="px-2 pb-2 text-xs font-semibold">
            {member ? (
              <span className="text-up">Member</span>
            ) : (
              <span className="text-muted-foreground">Free plan</span>
            )}
          </div>
          <Link
            to="/pricing"
            onClick={() => setMenu(false)}
            className="block rounded-lg px-2 py-2 hover:bg-panel"
          >
            {member ? "Plan & billing" : "Upgrade — $15/month"}
          </Link>
          <Link
            to="/alerts"
            onClick={() => setMenu(false)}
            className="block rounded-lg px-2 py-2 hover:bg-panel"
          >
            Alerts
          </Link>
          <button
            onClick={() => {
              setMenu(false);
              void signOut();
            }}
            className="block w-full rounded-lg px-2 py-2 text-left hover:bg-panel"
          >
            Sign out
          </button>
        </div>
      </Popover>
    </div>
  );
}
