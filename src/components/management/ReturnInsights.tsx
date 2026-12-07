import { managementDate as formatDate } from "../../lib/management";
import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { actionClass, Quiet } from "./Primitives";
type ReturnRow = {
  customer_id: string;
  name: string;
  last_visit: string;
  frequency: number;
  elapsed: number;
};
export function ReturnInsights({
  shopId,
  onSelect,
}: {
  shopId: string;
  onSelect: (id: string) => void;
}) {
  const [rows, setRows] = useState<ReturnRow[] | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  async function load() {
    setLoading(true);
    setError("");
    const r = await supabase.rpc("management_returns", { p_shop_id: shopId });
    if (r.error) setError("Não foi possível consultar os retornos.");
    else setRows(r.data || []);
    setLoading(false);
  }
  return (
    <details
      className="rounded-2xl border border-white/10 p-4"
      onToggle={(e) => {
        if (e.currentTarget.open && rows === null && !loading) void load();
      }}
    >
      <summary className="cursor-pointer text-sm text-brass">
        Retornos acima do intervalo habitual
      </summary>
      <p className="mt-3 text-xs leading-relaxed text-stone-400">
        Estimativa após pelo menos três dias de visitas. Mostra até 50 tutores
        com intervalo atual acima de 1,5 vez sua média. Não significa abandono.
      </p>
      {loading ? (
        <Quiet>Consultando histórico…</Quiet>
      ) : error ? (
        <p role="alert">
          {error}
          <button className={actionClass} onClick={() => void load()}>
            Tentar novamente
          </button>
        </p>
      ) : !rows?.length ? (
        <Quiet>Nenhum retorno acima do intervalo identificado.</Quiet>
      ) : (
        <div className="divide-y divide-white/10">
          {rows.map((r) => (
            <button
              key={r.customer_id}
              onClick={() => onSelect(r.customer_id)}
              className="block w-full py-3 text-left"
            >
              <p className="text-sm font-medium text-white">
                {r.name || "Tutor"}
              </p>
              <p className="mt-1 text-xs text-stone-400">
                Última visita {formatDate(r.last_visit)} · há {r.elapsed} dias ·
                média {r.frequency} dias
              </p>
            </button>
          ))}
        </div>
      )}
    </details>
  );
}
