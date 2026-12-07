import { managementDate as formatDate } from "../../lib/management";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
type ReturnRow = {
  customer_id: string;
  name: string;
  last_visit: string;
  frequency: number;
  elapsed: number;
};
export function ReturnInsights({ shopId, onSelect }: {
  shopId: string;
  onSelect: (id: string) => void;
}) {
  const [rows, setRows] = useState<ReturnRow[]>([]);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setRows([]);
    setError(false);
    void supabase.rpc("management_returns", { p_shop_id: shopId }).then(result => {
      if (!current) return;
      if (result.error) setError(true);
      else setRows(result.data || []);
    }, () => { if (current) setError(true); });
    return () => { current = false; };
  }, [shopId, attempt]);
  if (error) return <p className="text-xs text-stone-400">Retornos indisponíveis. <button className="text-brass underline underline-offset-4" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></p>;
  if (!rows.length) return null;
  return (
    <details className="group rounded-xl border border-white/10 px-3.5">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 font-medium text-stone-200">Retornos para acompanhar</span>
        <span className="rounded-full bg-brass/10 px-2 py-0.5 text-xs tabular-nums text-brass">{rows.length}</span>
        <span aria-hidden="true" className="text-stone-400 transition-transform group-open:rotate-90">›</span>
      </summary>
      <p className="pb-2 text-xs leading-relaxed text-stone-400">Clientes há mais tempo sem atendimento que o habitual.</p>
      <div className="divide-y divide-white/10">
        {rows.map(row => (
          <button key={row.customer_id} onClick={() => onSelect(row.customer_id)} className="block w-full py-3 text-left">
            <p className="break-words text-sm font-medium text-white">{row.name || "Tutor"}</p>
            <p className="mt-1 text-xs leading-relaxed text-stone-400">Há {row.elapsed} dias sem visita · costuma voltar a cada {row.frequency} dias</p>
            <p className="mt-1 text-xs text-stone-500">Último atendimento em {formatDate(row.last_visit)}</p>
          </button>
        ))}
      </div>
      <details className="border-t border-white/10 py-3 text-xs text-stone-400">
        <summary className="cursor-pointer">Como calculamos</summary>
        <p className="mt-2 leading-relaxed">Estimativa baseada em pelo menos três dias de atendimento. Mostramos até 50 clientes cujo intervalo atual supera 1,5 vez a média entre visitas. Isso não indica que deixaram de ser clientes.</p>
      </details>
    </details>
  );
}
