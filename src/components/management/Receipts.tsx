import { managementDate as formatDate } from "../../lib/management";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import type { FinancialTransaction } from "../../lib/types";
import { formatPrice, paymentMethodLabel } from "../../lib/format";
import { receiptTitle } from "../../lib/finance";
import { PaymentDateEditor } from "../PaymentDateEditor";
import { Section, Quiet, actionClass } from "./Primitives";
export function Receipts({
  shopId,
  customerId,
  from,
  to,
  version = 0,
  onChanged,
  onTutor,
}: {
  shopId: string;
  customerId?: string;
  from?: string;
  to?: string;
  version?: number;
  onChanged: () => void;
  onTutor?: (id: string) => void;
}) {
  const [rows, setRows] = useState<
      (FinancialTransaction & { customer_id: string | null })[]
    >([]),
    [page, setPage] = useState(0),
    [more, setMore] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    setPage(0);
  }, [from, to, customerId]);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    let q = supabase
      .from("management_receipts")
      .select("*")
      .eq("shop_id", shopId);
    if (customerId) q = q.eq("customer_id", customerId);
    if (from) q = q.gte("cash_date", from);
    if (to) q = q.lte("cash_date", to);
    void q
      .order("cash_date", { ascending: false })
      .order("id")
      .range(page * 20, page * 20 + 20)
      .then((r) => {
        if (!current) return;
        if (r.error) {
          setError("Não foi possível carregar as movimentações.");
          setRows([]);
        } else {
          setRows((r.data || []).slice(0, 20));
          setMore((r.data || []).length > 20);
        }
        setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [shopId, customerId, from, to, page, version, retry]);
  return (
    <Section title={customerId ? "Histórico de pagamentos" : "Movimentações"}>
      {loading ? (
        <Quiet>Carregando movimentações…</Quiet>
      ) : error ? (
        <p role="alert">
          {error}
          <button
            className={actionClass}
            onClick={() => setRetry((r) => r + 1)}
          >
            Tentar novamente
          </button>
        </p>
      ) : !rows.length ? (
        <Quiet>Ainda não há movimentações neste período.</Quiet>
      ) : (
        <div className="divide-y divide-white/10">
          {rows.map((t) => (
            <article
              key={t.id}
              className="flex flex-wrap justify-between gap-3 py-4"
            >
              <div className="min-w-0 flex-1 basis-48">
                <p className="break-words font-medium text-white">
                  {receiptTitle(t)}
                </p>
                {t.service_name && (
                  <p className="mt-1 text-sm text-stone-400">
                    {t.service_name}
                  </p>
                )}
                <p className="mt-1 text-xs text-stone-400">
                  {t.paid_on
                    ? formatDate(t.paid_on)
                    : "Data efetiva desconhecida · registrado em " +
                      formatDate(t.cash_date!)}{" "}
                  · {paymentMethodLabel(t.payment_method)}
                </p>
                {t.payment_status && (
                  <p className="mt-1 text-xs text-brass">{t.payment_status}</p>
                )}
                {!customerId && t.customer_id && (
                  <button
                    className="mt-2 text-sm text-brass"
                    onClick={() => onTutor?.(t.customer_id!)}
                  >
                    Abrir tutor
                  </button>
                )}
                <PaymentDateEditor
                  transaction={t}
                  onSaved={() => {
                    setRetry((r) => r + 1);
                    onChanged();
                  }}
                />
              </div>
              <p
                className={
                  "font-semibold tabular-nums " +
                  (t.type === "entrada" ? "text-emerald-300" : "text-stone-300")
                }
              >
                {t.type === "entrada" ? "+" : "−"}
                {formatPrice(Number(t.amount))}
              </p>
            </article>
          ))}
        </div>
      )}
      {!loading && !error && (page > 0 || more) && (
        <div className="flex justify-between">
          <button
            className={actionClass}
            disabled={!page}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </button>
          <button
            className={actionClass}
            disabled={!more}
            onClick={() => setPage((p) => p + 1)}
          >
            Ver mais movimentações
          </button>
        </div>
      )}
    </Section>
  );
}
