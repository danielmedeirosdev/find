import { managementDate as formatDate } from "../../lib/management";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { type TutorBooking, inputClass } from "../../lib/management";
import type { Pet } from "../../lib/types";
import { formatTime, formatPrice, bookingStatusLabel } from "../../lib/format";
import { Section, Quiet, actionClass } from "./Primitives";
export function TutorHistory({
  shopId,
  customerId,
  pets,
  upcoming = false,
  canFinance,
  onBooking,
}: {
  shopId: string;
  customerId: string;
  pets: Pet[];
  upcoming?: boolean;
  canFinance: boolean;
  onBooking: (id: string) => void;
}) {
  const [rows, setRows] = useState<TutorBooking[]>([]),
    [page, setPage] = useState(0),
    [pet, setPet] = useState(""),
    [status, setStatus] = useState(""),
    [service, setService] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [more, setMore] = useState(false),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    let q = supabase
      .from("management_bookings")
      .select("*")
      .eq("shop_id", shopId)
      .eq("customer_id", customerId);
    if (pet) q = q.contains("pet_ids", [pet]);
    if (status) q = q.eq("status", status);
    if (service.trim())
      q = q.ilike("service_name", "%" + service.replace(/[%_]/g, "") + "%");
    if (from) q = q.gte("date", from);
    if (to) q = q.lte("date", to);
    if (upcoming) {
      const d = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).format(new Date());
      const [date, time] = d.split(" ");
      q = q
        .not("status", "in", "(completed,cancelled,no_show)")
        .is("archived_at", null)
        .or(`date.gt.${date},and(date.eq.${date},time.gte.${time})`);
    }
    void q
      .order("date", { ascending: upcoming })
      .order("time", { ascending: upcoming })
      .order("id")
      .range(page * 15, page * 15 + 15)
      .then((r) => {
        if (!current) return;
        if (r.error) {
          setError("Não foi possível carregar os atendimentos.");
          setRows([]);
        } else {
          setMore((r.data || []).length > 15);
          setRows((r.data || []).slice(0, 15));
        }
        setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [
    shopId,
    customerId,
    pet,
    status,
    service,
    from,
    to,
    page,
    upcoming,
    retry,
  ]);
  return (
    <Section
      title={upcoming ? "Próximos atendimentos" : "Histórico de atendimentos"}
    >
      {!upcoming && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <label className="text-xs text-stone-400">
            Pet
            <select
              className={inputClass}
              value={pet}
              onChange={(e) => {
                setPet(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todos</option>
              {pets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-stone-400">
            Situação
            <select
              className={inputClass}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todas</option>
              {[
                "scheduled",
                "completed",
                "cancelled",
                "no_show",
                "in_progress",
                "awaiting_payment",
              ].map((s) => (
                <option key={s} value={s}>
                  {bookingStatusLabel(
                    s as Parameters<typeof bookingStatusLabel>[0],
                  )}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-stone-400">
            De
            <input
              type="date"
              className={inputClass}
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(0);
              }}
            />
          </label>
          <label className="text-xs text-stone-400">
            Até
            <input
              type="date"
              className={inputClass}
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(0);
              }}
            />
          </label>
          <label className="col-span-2 text-xs text-stone-400">
            Serviço
            <input
              type="search"
              placeholder="Nome do serviço"
              className={inputClass}
              value={service}
              onChange={(e) => {
                setService(e.target.value);
                setPage(0);
              }}
            />
          </label>
        </div>
      )}
      {loading ? (
        <Quiet>Carregando atendimentos…</Quiet>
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
          {upcoming
            ? "Nenhum atendimento futuro agendado."
            : "Ainda não há atendimentos neste filtro."}
        </Quiet>
      ) : (
        <div className="divide-y divide-white/10">
          {rows.map((b) => (
            <article key={b.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium text-brass-light">
                  {formatDate(b.date)} · {formatTime(b.time)}
                </p>
                <span className="text-xs text-stone-400">
                  {bookingStatusLabel(
                    b.status as Parameters<typeof bookingStatusLabel>[0],
                  )}
                </span>
              </div>
              <button
                className="my-2 text-left font-medium text-white hover:text-brass"
                onClick={() => onBooking(b.id)}
              >
                {b.pet_names || "Atendimento"} · {b.service_name}
              </button>
              {b.professional_name && (
                <p className="text-xs text-stone-400">{b.professional_name}</p>
              )}
              <p className="mt-2 text-xs text-stone-400">
                {b.customer_package_id
                  ? "Utilização de pacote"
                  : "Serviço avulso"}
                {b.historical_entry ? " · Registro histórico" : ""}
                {b.archived_at ? " · Arquivado" : ""}
                {canFinance && (b.amount_due != null || b.quoted_amount != null)
                  ? " · " + formatPrice(Number(b.amount_due ?? b.quoted_amount))
                  : ""}
              </p>
              {canFinance && b.payment_status && (
                <p className="mt-2 text-xs text-brass">{b.payment_status}</p>
              )}
              {b.notes && (
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-stone-300">
                  {b.notes}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
      {!loading && !error && (page > 0 || more) && (
        <div className="mt-4 flex justify-between">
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
            Próxima
          </button>
        </div>
      )}
    </Section>
  );
}
