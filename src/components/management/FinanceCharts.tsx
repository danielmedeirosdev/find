import { managementDate as formatDate } from "../../lib/management";
import { useState } from "react";
import { formatPrice, paymentMethodLabel } from "../../lib/format";
import type { FinanceSummary } from "../../lib/management";
import { Section, Quiet } from "./Primitives";
export function FinanceCharts({ data }: { data: FinanceSummary }) {
  const [selected, setSelected] = useState<string | null>(null);
  const maximum = Math.max(1, ...data.series.map((x) => Number(x.amount)));
  const point = data.series.find((x) => x.day === selected);
  return (
    <>
      <Section title="Recebimentos ao longo do período">
        <p className="mb-3 text-xs text-stone-400">
          Somente recebimentos com data efetiva conhecida. Toque em uma barra
          para consultar.
        </p>
        {!data.series.length ? (
          <Quiet>
            Sem recebimentos com data efetiva informada neste período.
          </Quiet>
        ) : (
          <>
            <div
              className="flex h-40 items-end gap-1 overflow-x-auto border-b border-white/15"
              aria-label="Gráfico de recebimentos"
            >
              {data.series.map((s) => (
                <button
                  key={s.day}
                  type="button"
                  onClick={() => setSelected(s.day)}
                  aria-label={`${formatDate(s.day)}: ${formatPrice(Number(s.amount))}`}
                  title={`${formatDate(s.day)}: ${formatPrice(Number(s.amount))}`}
                  className="group flex h-full min-w-5 flex-1 items-end justify-center px-0.5"
                >
                  <span
                    style={{
                      height:
                        Math.max(3, (Number(s.amount) / maximum) * 100) + "%",
                    }}
                    className={
                      "block w-full max-w-12 rounded-t bg-brass/70 group-hover:bg-brass " +
                      (selected === s.day ? "bg-brass-light" : "")
                    }
                  />
                </button>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-xs text-stone-400">
              <span>{formatDate(data.series[0].day)}</span>
              <span>{formatDate(data.series[data.series.length - 1].day)}</span>
            </div>
            <p
              aria-live="polite"
              className="mt-3 min-h-6 text-sm text-brass-light"
            >
              {point
                ? `${formatDate(point.day)} · ${formatPrice(Number(point.amount))}`
                : "Selecione um período no gráfico."}
            </p>
          </>
        )}
        {Number(data.unknownDate) > 0 && (
          <p className="mt-3 text-xs text-stone-400">
            {formatPrice(Number(data.unknownDate))} em registros antigos sem
            data de pagamento conhecida ficam fora do gráfico; entram nos totais
            pela data de registro.
          </p>
        )}
      </Section>
      <div className="grid gap-5 lg:grid-cols-2">
        <Distribution title="Origem dos recebimentos" rows={data.sources} />
        <Distribution
          title="Formas de pagamento"
          rows={data.methods.map((m) => ({
            ...m,
            label: paymentMethodLabel(m.label),
          }))}
        />
      </div>
    </>
  );
}
function Distribution({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; amount: number }[];
}) {
  const total = rows.reduce((s, r) => s + Number(r.amount), 0);
  return (
    <Section title={title}>
      {!rows.length ? (
        <Quiet>Nenhum recebimento no período.</Quiet>
      ) : (
        <div className="space-y-4">
          {rows.map((r) => {
            const percent = total ? (Number(r.amount) / total) * 100 : 0;
            return (
              <div key={r.label}>
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <span className="text-stone-300">{r.label}</span>
                  <span className="tabular-nums text-white">
                    {formatPrice(Number(r.amount))}{" "}
                    <span className="text-xs text-stone-400">
                      · {percent.toFixed(1)}%
                    </span>
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: percent + "%" }}
                    className="h-full rounded-full bg-brass/80"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}
