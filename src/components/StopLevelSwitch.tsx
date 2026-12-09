import { STOP_LEVELS, type StopAtr } from "@/lib/stop-levels";

const OPTIONS: { atr: StopAtr; label: string; hint: string }[] = [
  { atr: 0, label: "Off", hint: "No trailing stop" },
  ...STOP_LEVELS.map((l) => ({ atr: l.atr, label: l.label, hint: `${l.label}: ${l.atr}× ATR below the close` })),
];

/** Off | Tight | Basic | Risky switch for the trailing stop, shared by the backtest and alert forms. */
export function StopLevelSwitch({ value, onChange, label = "Trailing Stop", title }: {
  value: StopAtr;
  onChange: (atr: StopAtr) => void;
  label?: string;
  title?: string;
}) {
  return (
    <div className="inline-flex max-w-full items-center rounded-lg border border-border p-0.5 text-[12px] font-semibold" role="group" aria-label={label} title={title}>
      <span className="px-2 text-muted-foreground max-sm:hidden">{label}</span>
      {OPTIONS.map((option) => (
        <button
          key={option.atr}
          type="button"
          onClick={() => onChange(option.atr)}
          aria-pressed={value === option.atr}
          title={option.hint}
          className={`rounded-md px-2.5 py-1 transition-colors ${
            value === option.atr ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
