// The tools every TrenchView account can reach, shared by the sign-in (OAuth)
// server and the personal-API-key server so both always offer the same set.
import listTopGainers from "./tools/list-top-gainers";
import compareTokens from "./tools/compare-tokens";
import getRatioCandles from "./tools/get-ratio-candles";
import backtestStrategy from "./tools/backtest-strategy";
import getMembership from "./tools/get-membership";
import listAlerts from "./tools/list-alerts";
import createAlert from "./tools/create-alert";
import deleteAlert from "./tools/delete-alert";
import getRecentSignals from "./tools/get-recent-signals";
import getAlertWebhook from "./tools/get-alert-webhook";
import setAlertWebhook from "./tools/set-alert-webhook";
import removeAlertWebhook from "./tools/remove-alert-webhook";
import getRunnerStatus from "./tools/get-runner-status";
import acknowledgeRunnerSignal from "./tools/acknowledge-runner-signal";
import { countApi } from "../api-usage.server";

/** Counts each tool call (and failed ones) for the business reports without changing what the tool returns. */
function withUsage<T extends { name: string; handler: unknown }>(tool: T): T {
  const run = tool.handler as (...args: unknown[]) => unknown;
  const handler = async (...args: unknown[]) => {
    const bump = countApi("mcp", tool.name);
    try {
      const result = await run(...args);
      await bump;
      if (result && typeof result === "object" && (result as { isError?: boolean }).isError) await countApi("mcp", tool.name, { errors: 1 });
      return result;
    } catch (error) {
      await bump;
      await countApi("mcp", tool.name, { errors: 1 });
      throw error;
    }
  };
  return { ...tool, handler } as T;
}

export const memberTools = [
  withUsage(listTopGainers),
  withUsage(compareTokens),
  withUsage(getRatioCandles),
  withUsage(backtestStrategy),
  withUsage(getMembership),
  withUsage(listAlerts),
  withUsage(createAlert),
  withUsage(deleteAlert),
  withUsage(getRecentSignals),
  withUsage(getAlertWebhook),
  withUsage(setAlertWebhook),
  withUsage(removeAlertWebhook),
  withUsage(getRunnerStatus),
  withUsage(acknowledgeRunnerSignal),
] as const;
