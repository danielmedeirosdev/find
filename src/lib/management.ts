import { paymentToday } from "./finance";
export interface Purchase {
  id: string;
  shop_id: string;
  customer_id: string | null;
  pet_id: string | null;
  kind: "booking" | "package";
  origin_date: string | null;
  total: number;
  received: number;
  balance: number;
  status: string;
  item: string;
  pet_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
}
export interface TutorBooking {
  payment_status?: string | null;
  id: string;
  date: string;
  time: string;
  status: string;
  notes: string | null;
  pet_id: string | null;
  pet_ids: string[];
  pet_names: string | null;
  service_name: string;
  service_ids: string[];
  professional_name: string | null;
  amount_due: number | null;
  quoted_amount: number | null;
  customer_package_id: string | null;
  archived_at: string | null;
  historical_entry: boolean;
}
export interface TutorSummary {
  petPackages?: Record<string, string>;
  petVisits?: Record<string, { last: string | null; next: string | null }>;
  visits90: number;
  visitDays: number;
  lastVisit: string | null;
  frequency: number | null;
  preferredDay: number | null;
  upcoming: number;
  activePackages: number;
  canFinance: boolean;
  unknownSales: number | null;
  finance: {
    total: number;
    paid: number;
    balance: number;
    ticket90: number | null;
  } | null;
}
export interface FinanceSummary {
  income: number;
  expenses: number;
  receivable: number;
  unknownDate: number;
  sources: { label: string; amount: number }[];
  methods: { label: string; amount: number }[];
  series: { day: string; amount: number }[];
}
export const inputClass =
  "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-charcoal px-3 py-2 text-sm text-white";
export function addDays(day: string, n: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function recurrence(
  last: string | null,
  frequency: number | null,
  now = paymentToday(),
) {
  if (!last || !frequency || frequency <= 0) return null;
  const elapsed = Math.floor(
    (Date.parse(now + "T12:00:00Z") - Date.parse(last + "T12:00:00Z")) /
      86400000,
  );
  return {
    elapsed,
    expected: addDays(last, Math.round(frequency)),
    late: elapsed > frequency * 1.5,
  };
}
export type RangePreset = "today" | "week" | "month" | "previous" | "custom";
export function managementRange(
  preset: RangePreset,
  from: string,
  to: string,
  now = paymentToday(),
) {
  if (preset === "custom") {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(to) ||
      from > to ||
      !validDay(from) ||
      !validDay(to)
    )
      throw Error("Confira o início e o fim do período.");
    return { from, to };
  }
  if (preset === "today") return { from: now, to: now };
  if (preset === "week") {
    const day = new Date(now + "T12:00:00Z").getUTCDay();
    return { from: addDays(now, -day), to: now };
  }
  const first = now.slice(0, 7) + "-01";
  if (preset === "previous") {
    const end = addDays(first, -1);
    return { from: end.slice(0, 7) + "-01", to: end };
  }
  return { from: first, to: now };
}
function validDay(day: string) {
  const n = new Date(day + "T12:00:00Z");
  return !Number.isNaN(n.valueOf()) && n.toISOString().slice(0, 10) === day;
}

export function managementDate(value: string) {
  const day =
    value.includes("T") && !Number.isNaN(Date.parse(value))
      ? paymentToday(new Date(value))
      : value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? day.split("-").reverse().join("/")
    : value;
}
/** Soma, em centavos, o que ainda falta receber. Pendência nunca entra como recebido. */
export function pendingTotal(rows: Pick<Purchase, "balance">[]) {
  return (
    rows.reduce(
      (sum, row) => sum + Math.max(0, Math.round(Number(row.balance) * 100)),
      0,
    ) / 100
  );
}
