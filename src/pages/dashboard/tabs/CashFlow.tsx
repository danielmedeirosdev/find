import { managementDate as formatDate } from "../../../lib/management";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "../../../lib/supabase";
import { cents, paymentToday } from "../../../lib/finance";
import {
  managementRange,
  type RangePreset,
  type FinanceSummary,
  type Purchase,
  inputClass,
  pendingTotal,
} from "../../../lib/management";
import { formatPrice, paymentMethodLabel } from "../../../lib/format";
import type { PaymentMethod } from "../../../lib/types";
import {
  Section,
  Metric,
  PeriodPicker,
  Quiet,
  actionClass,
} from "../../../components/management/Primitives";
import { FinanceCharts } from "../../../components/management/FinanceCharts";
import { PendingPayments } from "../../../components/management/PendingPayments";
import { Receipts } from "../../../components/management/Receipts";
export function CashFlowTab({ shopId }: { shopId: string }) {
  const [, navigate] = useSearchParams();
  const [preset, setPreset] = useState<RangePreset>("month"),
    [from, setFrom] = useState(paymentToday),
    [to, setTo] = useState(paymentToday),
    [data, setData] = useState<FinanceSummary | null>(null),
    [pending, setPending] = useState<Purchase[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0);
  const [showForm, setShowForm] = useState(false),
    [description, setDescription] = useState(""),
    [amount, setAmount] = useState(""),
    [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix"),
    [paidOn, setPaidOn] = useState(paymentToday),
    [saving, setSaving] = useState(false),
    [saveError, setSaveError] = useState("");
  let range: { from: string; to: string } | null = null;
  let rangeError = "";
  try {
    range = managementRange(preset, from, to);
  } catch {
    rangeError = "Confira o início e o fim do período.";
  }
  const start = range?.from,
    end = range?.to;
  const load = () => setVersion((v) => v + 1);
  useEffect(() => {
    let current = true;
    if (!start || !end) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    // Pendências pela data do atendimento (ou da venda do pacote) dentro do período.
    void Promise.all([
      supabase.rpc("management_finance", {
        p_shop_id: shopId,
        p_start: start,
        p_end: end,
      }),
      supabase
        .from("management_purchases")
        .select("*")
        .eq("shop_id", shopId)
        .gt("balance", 0)
        .gte("origin_date", start)
        .lte("origin_date", end)
        .order("origin_date", { ascending: true })
        .order("id")
        .range(0, 999),
    ]).then(([r, p]) => {
      if (!current) return;
      if (r.error || p.error) {
        setData(null);
        setPending([]);
        setError("Não foi possível carregar o financeiro completo.");
      } else {
        setData(r.data);
        setPending((p.data as Purchase[]) || []);
      }
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [shopId, start, end, version]);
  const [expenseRequestId, setExpenseRequestId] = useState(() =>
    crypto.randomUUID(),
  );
  const addExpense = async () => {
    if (saving) return;
    const value = Number(amount.replace(",", "."));
    if (
      !description.trim() ||
      !Number.isFinite(value) ||
      value <= 0 ||
      !paidOn ||
      paidOn > paymentToday()
    ) {
      setSaveError("Confira a descrição, o valor e a data.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const r = await supabase.rpc("record_management_expense", {
        p_shop_id: shopId,
        p_description: description.trim(),
        p_amount: value,
        p_method: paymentMethod,
        p_paid_on: paidOn,
        p_request_id: expenseRequestId,
      });
      if (r.error) throw r.error;
      setDescription("");
      setAmount("");
      setShowForm(false);
      setExpenseRequestId(crypto.randomUUID());
      load();
    } catch {
      setSaveError("Não foi possível confirmar a despesa. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };
  const tutor = (id: string) => navigate({ aba: "customers", tutor: id });
  return (
    <div className="of-workspace space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-white">Financeiro</h2>
          <p className="mt-1 text-sm text-stone-400">
            {range
              ? formatDate(range.from) + " a " + formatDate(range.to)
              : "Selecione um período"}{" "}
            · São Paulo
          </p>
        </div>
        <button
          className={actionClass}
          onClick={() => {
            setPaidOn(paymentToday());
            setShowForm(true);
          }}
        >
          Registrar despesa
        </button>
      </header>
      <PeriodPicker
        preset={preset}
        onPreset={setPreset}
        from={from}
        to={to}
        onFrom={setFrom}
        onTo={setTo}
      />
      {showForm && (
        <Section title="Nova despesa">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void addExpense();
            }}
            className="grid gap-3 sm:grid-cols-2"
          >
            <label className="text-sm sm:col-span-2">
              Descrição
              <input
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm">
              Valor
              <input
                required
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm">
              Data do pagamento
              <input
                required
                type="date"
                value={paidOn}
                max={paymentToday()}
                onChange={(e) => setPaidOn(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm">
              Forma de pagamento
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className={inputClass}
              >
                {(["pix", "cartao", "dinheiro"] as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {paymentMethodLabel(m)}
                  </option>
                ))}
              </select>
            </label>
            {saveError && (
              <p role="alert" className="text-sm text-rose-300 sm:col-span-2">
                {saveError}
              </p>
            )}
            <div className="flex gap-2 sm:col-span-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowForm(false)}
                className={actionClass}
              >
                Cancelar
              </button>
              <button disabled={saving} className={actionClass}>
                {saving ? "Salvando…" : "Salvar despesa"}
              </button>
            </div>
          </form>
        </Section>
      )}
      {rangeError ? (
        <p role="alert" className="text-amber-300">
          {rangeError}
        </p>
      ) : loading ? (
        <Quiet>Carregando financeiro…</Quiet>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button className={actionClass} onClick={load}>
            Tentar novamente
          </button>
        </div>
      ) : (
        data && (
          <>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Metric
                label="Recebido"
                value={formatPrice(Number(data.income))}
                tone="paid"
              />
              <Metric
                label="A receber"
                value={formatPrice(pendingTotal(pending))}
                tone="attention"
                hint="Pendências do período"
              />
              <Metric
                label="Despesas pagas"
                value={formatPrice(Number(data.expenses))}
              />
              <Metric
                label="Saldo realizado"
                value={formatPrice(
                  (cents(data.income) - cents(data.expenses)) / 100,
                )}
              />
            </div>
            <PendingPayments
              rows={pending}
              total={pendingTotal(pending)}
              totalAll={Number(data.receivable)}
              onChanged={load}
              onTutor={tutor}
            />
            <FinanceCharts data={data} />
            <Receipts
              shopId={shopId}
              from={start}
              to={end}
              version={version}
              onChanged={load}
              onTutor={tutor}
            />
          </>
        )
      )}
    </div>
  );
}
