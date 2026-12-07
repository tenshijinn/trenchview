import { defineTool } from "@lovable.dev/mcp-js";

export type MemberSubscription = { status: string; source: string; current_period_end: string };

/** A caller identified by a personal API key instead of an OAuth sign-in. */
export interface KeyCaller {
  readonly key: string;
  readonly userId: string;
  readonly email: string | null;
  readonly subscription: MemberSubscription | null;
}

/** Per-caller facts used to decide which tools a caller can see and whose data they reach. */
export interface AppContext {
  readonly isOwner: boolean;
  readonly keyCaller?: KeyCaller;
}

export const defineAppTool = defineTool.withAppContext<AppContext>();
