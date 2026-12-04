import { defineTool } from "@lovable.dev/mcp-js";

/** Per-caller facts used to decide which tools a caller can see. */
export interface AppContext {
  readonly isOwner: boolean;
}

export const defineAppTool = defineTool.withAppContext<AppContext>();
