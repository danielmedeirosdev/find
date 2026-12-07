import { managementDate as formatDate } from "../../lib/management";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { type Purchase, inputClass } from "../../lib/management";
import { formatPrice, whatsappUrl } from "../../lib/format";
import { ReceivePayment } from "./ReceivePayment";
import { Section, Quiet, actionClass } from "./Primitives";
export function Purchases({
  shopId,
  customerId,
  onlyPending = true,
  onChanged,
  onTutor,
}: {
  shopId: string;
  customerId?: string;
  onlyPending?: boolean;
  onChanged: () => void;
  onTutor?: (id: string) => void;
}) {
  const [rows, setRows] = useState<Purchase[]>([]),
    [page, setPage] = useState(0),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [more, setMore] = useState(false),
    [version, setVersion] = useState(0),
    [selected, setSelected] = useState<Purchase | null>(null),
    [search, setSearch] = useState("");
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    let q = supabase
      .from("management_purchases")
      .select("*")
      .eq("shop_id", shopId);
    if (customerId) q = q.eq("customer_id", customerId);
    if (onlyPending) q = q.gt("balance", 0);
    if (search.trim())
      q = q.ilike("customer_name", "%" + search.replace(/[%_]/g, "") + "%");
    void q
      .order("origin_date", { ascending: !onlyPending, nullsFirst: false })
      .order("id")
      .range(page * 20, page * 20 + 20)
      .then((r) => {
        if (!current) return;
        if (r.error) {
          setError("Não foi possível carregar as compras.");
          setRows([]);
        } else {
          setMore((r.data || []).length > 20);
          setRows((r.data || []).slice(0, 20));
        }
        setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [shopId, customerId, onlyPending, page, version, search]);
  return (
    <Section
      title={onlyPending ? "Pagamentos em aberto" : "Compras e serviços"}
    >
      {!customerId && (
        <label className="block text-sm text-stone-400">
          Buscar tutor
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className={inputClass}
          />
        </label>
      )}
      {loading ? (
        <Quiet>Carregando…</Quiet>
      ) : error ? (
        <p role="alert">
          {error}
          <button
            className={actionClass}
            onClick={() => setVersion((v) => v + 1)}
          >
            Tentar novamente
          </button>
        </p>
      ) : !rows.length ? (
        <Quiet>
          {onlyPending
            ? "Nenhum pagamento em aberto encontrado."
            : "Ainda não há compras com valor registrado."}
        </Quiet>
      ) : (
        <div className="divide-y divide-white/10">
          {rows.map((p) => (
            <article key={p.kind + p.id} className="space-y-2 py-4">
              <div className="flex flex-wrap justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words font-medium text-white">
                    {p.item}
                    {p.pet_name ? " · " + p.pet_name : ""}
                  </p>
                  {!customerId && p.customer_id && (
                    <button
                      className="text-sm text-brass"
                      onClick={() => onTutor?.(p.customer_id!)}
                    >
                      {p.customer_name || "Abrir tutor"}
                    </button>
                  )}
                  <p className="text-xs text-stone-400">
                    {p.kind === "package" ? "Compra de pacote" : "Atendimento"}
                    {p.origin_date
                      ? " · " + formatDate(p.origin_date)
                      : " · Data da venda não informada"}
                  </p>
                  {p.status === "cancelled" && (
                    <p className="text-xs text-amber-300">
                      Pacote cancelado · cobrança registrada preservada
                    </p>
                  )}
                </div>
                <p className="font-semibold tabular-nums text-white">
                  {formatPrice(Number(p.total))}
                </p>
              </div>
              <p className="text-sm text-stone-400">
                Pago {formatPrice(Number(p.received))} ·{" "}
                <span
                  className={
                    Number(p.balance) > 0
                      ? "text-brass-light"
                      : "text-emerald-300"
                  }
                >
                  {Number(p.balance) > 0
                    ? "Em aberto " + formatPrice(Number(p.balance))
                    : "Quitado"}
                </span>
              </p>
              {Number(p.balance) > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    className={actionClass}
                    onClick={() => setSelected(p)}
                  >
                    Registrar pagamento
                  </button>
                  {p.customer_phone && whatsappUrl(p.customer_phone) && (
                    <a
                      className={actionClass}
                      href={whatsappUrl(p.customer_phone)!}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {!loading && !error && (page > 0 || more) && (
        <div className="flex justify-between gap-2">
          <button
            className={actionClass}
            disabled={!page}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </button>
          <span className="self-center text-sm text-stone-400">{page + 1}</span>
          <button
            className={actionClass}
            disabled={!more}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </button>
        </div>
      )}
      {selected && (
        <ReceivePayment
          purchase={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            setVersion((v) => v + 1);
            onChanged();
          }}
        />
      )}
    </Section>
  );
}
