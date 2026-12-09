import { useState } from "react";
import { formatPrice, whatsappUrl } from "../../lib/format";
import { managementDate as formatDate, type Purchase } from "../../lib/management";
import { ReceivePayment } from "./ReceivePayment";
import { Quiet, Section, actionClass } from "./Primitives";

/** Pendências do período, uma por linha: quem deve, de qual pet, o quê, quando e quanto falta. */
export function PendingPayments({
  rows,
  total,
  totalAll,
  onChanged,
  onTutor,
}: {
  rows: Purchase[];
  total: number;
  totalAll: number;
  onChanged: () => void;
  onTutor?: (id: string) => void;
}) {
  const [selected, setSelected] = useState<Purchase | null>(null);
  const outside = Math.round((totalAll - total) * 100) / 100;
  return (
    <Section
      title="Pendências do período"
      action={
        <span className="text-base font-semibold tabular-nums text-brass-light">
          {formatPrice(total)}
        </span>
      }
    >
      {!rows.length ? (
        <Quiet>Nenhuma pendência neste período.</Quiet>
      ) : (
        <ul className="divide-y divide-white/10" data-testid="pending-list">
          {rows.map((p) => (
            <li key={p.kind + p.id} className="space-y-2 py-3">
              <div className="flex items-center justify-between gap-3">
                {p.customer_id && onTutor ? (
                  <button
                    type="button"
                    className="min-w-0 break-words text-left font-medium text-white underline-offset-2 hover:underline"
                    onClick={() => onTutor(p.customer_id!)}
                  >
                    {p.customer_name || "Cliente"}
                  </button>
                ) : (
                  <p className="min-w-0 break-words font-medium text-white">
                    {p.customer_name || "Cliente"}
                  </p>
                )}
                <p className="shrink-0 font-semibold tabular-nums text-brass-light">
                  {formatPrice(Number(p.balance))}
                </p>
              </div>
              <div className="-mt-1">
                <p className="break-words text-sm text-stone-300">
                  {[p.pet_name, p.kind === "package" ? "Pacote " + p.item : p.item]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="text-xs text-stone-400">
                  {p.kind === "package" ? "Venda" : "Atendimento"}{" "}
                  {p.origin_date ? formatDate(p.origin_date) : "sem data"}
                  {Number(p.received) > 0 &&
                    " · pago " +
                      formatPrice(Number(p.received)) +
                      " de " +
                      formatPrice(Number(p.total))}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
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
            </li>
          ))}
        </ul>
      )}
      {outside > 0 && (
        <p className="mt-3 text-xs text-stone-400">
          Outros períodos: {formatPrice(outside)} em aberto. Mude o período
          acima para ver.
        </p>
      )}
      {selected && (
        <ReceivePayment
          purchase={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            onChanged();
          }}
        />
      )}
    </Section>
  );
}
