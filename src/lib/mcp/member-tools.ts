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

export const memberTools = [
  listTopGainers,
  compareTokens,
  getRatioCandles,
  backtestStrategy,
  getMembership,
  listAlerts,
  createAlert,
  deleteAlert,
  getRecentSignals,
  getAlertWebhook,
  setAlertWebhook,
  removeAlertWebhook,
] as const;
