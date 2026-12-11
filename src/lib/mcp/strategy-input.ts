// Strategy inputs shared by the agent tools. They read the chart's own lists,
// so an indicator or trailing-stop level added to the chart is accepted by
// every tool without a second list to update.
import { z } from "zod";
import { SIGNAL_KEYS, SIGNAL_RULES } from "../backtest";
import { SIGNAL_LABELS } from "../alert-signal";
import { STOP_KEYS } from "../stop-levels";

const KEYS = SIGNAL_KEYS as [string, ...string[]];

/** "ema (EMA 21 above EMA 55); sma (...)" for tool descriptions. */
export const SIGNAL_GUIDE = SIGNAL_KEYS.map((k) => `${k} (${SIGNAL_RULES[k] ?? SIGNAL_LABELS[k] ?? k})`).join("; ");

export const signalsInput = (max: number) => z.array(z.enum(KEYS)).min(1).max(max);

export const trailingStopInput = () => z.union([z.boolean(), z.enum(STOP_KEYS)]).default(false);
