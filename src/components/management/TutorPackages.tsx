import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { paymentToday } from "../../lib/finance";
import { addDays, managementDate } from "../../lib/management";
import { formatPrice, packageStatusLabel } from "../../lib/format";
import { Section, Quiet, actionClass } from "./Primitives";
import type { CustomerPackageStatus } from "../../lib/types";
type PackageCard = {
  id: string;
  package_id: string;
  pet_id: string;
  package_name: string;
  pet_name: string | null;
  total_sessions: number;
  used_sessions: number;
  expires_at: string | null;
  sold_at: string | null;
  created_at: string;
  status: CustomerPackageStatus;
  is_active: boolean;
  total: number | null;
  received: number | null;
  balance: number | null;
};
export function TutorPackages({
  shopId,
  customerId,
  canFinance,
  onOpen,
}: {
  shopId: string;
  customerId: string;
  canFinance: boolean;
  onOpen: (params: Record<string, string>) => void;
}) {
  const [active, setActive] = useState(true),
    [rows, setRows] = useState<PackageCard[]>([]),
    [page, setPage] = useState(0),
    [more, setMore] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    let q = supabase
      .from("management_package_cards")
      .select("*")
      .eq("shop_id", shopId)
      .eq("customer_id", customerId);
    if (active) q = q.eq("is_active", true);
    void q
      .order("created_at", { ascending: false })
      .order("id")
      .range(page * 10, page * 10 + 10)
      .then((r) => {
        if (!current) return;
        if (r.error) {
          setError("Não foi possível carregar os pacotes.");
          setRows([]);
        } else {
          setRows((r.data || []).slice(0, 10));
          setMore((r.data || []).length > 10);
        }
        setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [shopId, customerId, active, page, retry]);
  return (
    <Section
      title="Pacotes do tutor"
      action={
        <button className={actionClass} onClick={() => onOpen({})}>
          Contratar pacote
        </button>
      }
    >
      <div className="mb-3 flex gap-2">
        {[true, false].map((value) => (
          <button
            key={String(value)}
            aria-pressed={active === value}
            className={
              actionClass +
              (active === value ? " text-brass border-brass/40" : "")
            }
            onClick={() => {
              setActive(value);
              setPage(0);
            }}
          >
            {value ? "Ativos" : "Todos"}
          </button>
        ))}
      </div>
      {loading ? (
        <Quiet>Carregando pacotes…</Quiet>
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
        <Quiet>
          {active
            ? "Este tutor não possui pacotes ativos."
            : "Ainda não há pacotes vinculados."}
        </Quiet>
      ) : (
        <div className="divide-y divide-white/10">
          {rows.map((p) => (
            <article key={p.id} className="space-y-2 py-4">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="break-words font-medium text-white">
                  {p.package_name}
                  {p.pet_name ? " · " + p.pet_name : ""}
                </p>
                <span className="text-xs text-stone-400">
                  {p.is_active
                    ? "Ativo"
                    : p.status === "active"
                      ? "Sem disponibilidade"
                      : packageStatusLabel(p.status)}
                </span>
              </div>
              <p className="text-sm text-stone-400">
                {p.used_sessions} de {p.total_sessions} utilizações ·{" "}
                {Math.max(0, p.total_sessions - p.used_sessions)} restantes
              </p>
              <progress
                aria-label={"Uso de " + p.package_name}
                value={p.used_sessions}
                max={p.total_sessions}
                className="of-payment-progress w-full"
              />
              <p className="text-xs text-stone-400">
                {p.sold_at
                  ? "Contratado em " + managementDate(p.sold_at)
                  : "Cadastro em " + managementDate(p.created_at)}
                {p.expires_at
                  ? " · Validade " + managementDate(p.expires_at)
                  : ""}
              </p>
              {canFinance && (
                <p className="text-xs text-stone-400">
                  {p.total == null
                    ? "Cobrança não definida neste registro"
                    : Number(p.balance) > 0
                      ? "Pago " +
                        formatPrice(Number(p.received)) +
                        " · em aberto " +
                        formatPrice(Number(p.balance))
                      : "Quitado"}
                </p>
              )}
              {p.is_active && p.total_sessions - p.used_sessions <= 1 && (
                <p className="text-xs text-brass">
                  Última utilização disponível
                </p>
              )}
              {p.is_active &&
                p.expires_at &&
                p.expires_at <= addDays(paymentToday(), 7) && (
                  <p className="text-xs text-brass">Validade próxima do fim</p>
                )}
              <button
                className={actionClass}
                onClick={() =>
                  onOpen({ modelo: p.package_id, pet: p.pet_id, pacote: p.id })
                }
              >
                Abrir pacote / renovar
              </button>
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
            Mais pacotes
          </button>
        </div>
      )}
    </Section>
  );
}
