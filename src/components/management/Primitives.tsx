import type { ReactNode } from "react";
import { inputClass, type RangePreset } from "../../lib/management";
export function Metric({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "paid" | "attention";
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/8 bg-white/[0.025] p-3 sm:p-4">
      <p className="text-xs text-stone-400">{label}</p>
      <p
        className={
          "mt-2 break-words text-lg font-semibold tabular-nums sm:text-2xl " +
          (tone === "paid"
            ? "text-emerald-300"
            : tone === "attention"
              ? "text-brass-light"
              : "text-white")
        }
      >
        {value}
      </p>
      {hint && (
        <p className="mt-1 text-xs leading-relaxed text-stone-400">{hint}</p>
      )}
    </div>
  );
}
export function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-white/10 bg-charcoal-dark/40 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-white">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Quiet({ children }: { children: ReactNode }) {
  return (
    <p className="py-4 text-sm leading-relaxed text-stone-400">{children}</p>
  );
}
export const actionClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 px-3 py-2 text-sm text-stone-200 hover:border-brass/60 focus-visible:outline-brass disabled:opacity-50";
export function PeriodPicker({
  preset,
  onPreset,
  from,
  to,
  onFrom,
  onTo,
}: {
  preset: RangePreset;
  onPreset: (x: RangePreset) => void;
  from: string;
  to: string;
  onFrom: (x: string) => void;
  onTo: (x: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["today", "Hoje"],
            ["week", "Esta semana"],
            ["month", "Este mês"],
            ["previous", "Mês anterior"],
            ["custom", "Personalizado"],
          ] as const
        ).map(([k, v]) => (
          <button
            key={k}
            type="button"
            aria-pressed={preset === k}
            onClick={() => onPreset(k)}
            className={
              actionClass +
              (preset === k ? " border-brass bg-brass/10 text-brass" : "")
            }
          >
            {v}
          </button>
        ))}
      </div>
      {preset === "custom" && (
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0 text-sm text-stone-400">
            De
            <input
              type="date"
              value={from}
              onChange={(e) => onFrom(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="min-w-0 text-sm text-stone-400">
            Até
            <input
              type="date"
              value={to}
              onChange={(e) => onTo(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>
      )}
    </div>
  );
}
