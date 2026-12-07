import { TutorPackages } from "./TutorPackages";
import { managementDate as formatDate } from "../../lib/management";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import {
  formatPrice,
  formatPhone,
  customerLabel,
  whatsappUrl,
} from "../../lib/format";
import {
  recurrence,
  type TutorSummary,
  inputClass,
} from "../../lib/management";
import type { Pet, ShopCustomer } from "../../lib/types";
import { DefaultAvatar } from "../MediaUI";
import { Metric, Section, Quiet, actionClass } from "./Primitives";
import { TutorHistory } from "./TutorHistory";
import { Purchases } from "./Purchases";
import { Receipts } from "./Receipts";
import { PetsTab } from "../../pages/dashboard/tabs/Pets";
import { Modal } from "../Modal";
export function TutorProfile({
  shopId,
  customer,
  operationalOnly,
  onBack,
  onUpdated,
}: {
  shopId: string;
  customer: ShopCustomer;
  operationalOnly: boolean;
  onBack: () => void;
  onUpdated: () => void;
}) {
  const [, navigate] = useSearchParams();
  const [tab, setTab] = useState("summary"),
    [summary, setSummary] = useState<TutorSummary | null>(null),
    [pets, setPets] = useState<Pet[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(false),
    [name, setName] = useState(customer.name),
    [phone, setPhone] = useState(formatPhone(customer.phone)),
    [notes, setNotes] = useState(customer.notes || ""),
    [saving, setSaving] = useState(false),
    [editError, setEditError] = useState(""),
    [petDialog, setPetDialog] = useState<string | null>(null);
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    void Promise.all([
      supabase.rpc("tutor_summary", {
        p_shop_id: shopId,
        p_customer_id: customer.id,
      }),
      supabase
        .from("pets")
        .select("*")
        .eq("shop_id", shopId)
        .eq("customer_id", customer.id)
        .order("name"),
    ]).then(([s, p]) => {
      if (!current) return;
      if (s.error || p.error) {
        setError("Não foi possível carregar o perfil completo.");
        setSummary(null);
      } else {
        setSummary(s.data);
        setPets(p.data || []);
      }
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [shopId, customer.id, version]);
  const changed = () => setVersion((v) => v + 1);
  const finance = !operationalOnly && summary?.canFinance === true;
  const rhythm = recurrence(
    summary?.lastVisit || null,
    summary?.frequency || null,
  );
  const goto = (aba: string, extra: Record<string, string> = {}) =>
    navigate({ aba, ...extra });
  const openBooking = (id: string) => goto("agenda", { atendimento: id });
  async function save() {
    if (saving) return;
    if (!/^\d{10,11}$/.test(phone.replace(/\D/g, ""))) {
      setEditError("Informe um telefone com DDD e 10 ou 11 dígitos.");
      return;
    }
    setSaving(true);
    setEditError("");
    const r = await supabase
      .from("shop_customers")
      .update({
        name: name.trim(),
        phone: phone.replace(/\D/g, ""),
        notes: notes.trim() || null,
      })
      .eq("id", customer.id)
      .eq("shop_id", shopId);
    setSaving(false);
    if (r.error) {
      setEditError(
        "Não foi possível salvar. Confira se o telefone já está cadastrado.",
      );
      return;
    }
    setEditing(false);
    onUpdated();
  }
  return (
    <div className="space-y-5">
      <button className={actionClass} onClick={onBack}>
        ← Clientes
      </button>
      <header className="space-y-4">
        <div className="flex items-start gap-3">
          <DefaultAvatar
            name={customerLabel(customer)}
            className="h-14 w-14 shrink-0 rounded-2xl text-lg"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-wider text-brass">
              Perfil do tutor
            </p>
            <h2 className="mt-1 break-words text-2xl font-semibold text-white">
              {customerLabel(customer)}
            </h2>
            <p className="mt-1 text-sm tabular-nums text-stone-400">
              {formatPhone(customer.phone)}
            </p>
          </div>
          <button className={actionClass} onClick={() => setEditing(true)}>
            Editar
          </button>
        </div>
        <p className="text-xs text-stone-400">
          Desde {formatDate(customer.created_at)}
          {!loading && !error
            ? " · " + pets.length + (pets.length === 1 ? " pet" : " pets")
            : ""}
          {summary?.lastVisit
            ? " · Última visita " + formatDate(summary.lastVisit)
            : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            className={actionClass}
            onClick={() => goto("agenda", { novo: customer.id })}
          >
            Novo agendamento
          </button>
          <button className={actionClass} onClick={() => setPetDialog("new")}>
            Adicionar pet
          </button>
          {finance && (
            <button className={actionClass} onClick={() => setTab("payments")}>
              Registrar pagamento
            </button>
          )}
          {whatsappUrl(customer.phone) && (
            <a
              className={actionClass}
              href={whatsappUrl(customer.phone)!}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp
            </a>
          )}
        </div>
      </header>
      <div
        role="tablist"
        aria-label="Perfil do tutor"
        className="grid grid-cols-4 gap-1 rounded-xl bg-white/5 p-1"
      >
        {[
          ["summary", "Resumo"],
          ["history", "Histórico"],
          ["payments", "Pagamentos"],
          ["pets", "Pets"],
        ].map(([id, label]) => (
          <button
            key={id}
            role="tab"
            id={"tutor-tab-" + id}
            aria-controls="tutor-panel"
            aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1}
            onKeyDown={(e) => {
              const ids = ["summary", "history", "payments", "pets"];
              const n = ids.indexOf(id);
              const target =
                e.key === "ArrowRight"
                  ? ids[(n + 1) % 4]
                  : e.key === "ArrowLeft"
                    ? ids[(n + 3) % 4]
                    : e.key === "Home"
                      ? ids[0]
                      : e.key === "End"
                        ? ids[3]
                        : null;
              if (target) {
                e.preventDefault();
                setTab(target);
                document.getElementById("tutor-tab-" + target)?.focus();
              }
            }}
            onClick={() => setTab(id)}
            className={
              "min-h-11 min-w-0 rounded-lg px-1 text-xs sm:text-sm " +
              (tab === id
                ? "bg-charcoal-light text-brass-light"
                : "text-stone-400")
            }
          >
            {label}
          </button>
        ))}
      </div>
      {loading ? (
        <Quiet>Carregando perfil…</Quiet>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button className={actionClass} onClick={changed}>
            Tentar novamente
          </button>
        </div>
      ) : (
        <div
          id="tutor-panel"
          role="tabpanel"
          aria-labelledby={"tutor-tab-" + tab}
          className="space-y-5"
        >
          {tab === "summary" && summary && (
            <>
              <Section title="Resumo inteligente">
                <p className="mb-4 text-xs text-stone-400">
                  Atendimentos concluídos e compras registradas
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Metric
                    label="Visitas · últimos 90 dias"
                    value={summary.visits90}
                  />
                  <Metric
                    label="Próximos agendamentos"
                    value={summary.upcoming}
                  />
                  <Metric
                    label="Frequência média"
                    value={
                      summary.frequency
                        ? `${summary.frequency} dias`
                        : "Histórico insuficiente"
                    }
                  />
                  <Metric
                    label="Dia mais frequente"
                    value={
                      summary.preferredDay == null
                        ? "Sem preferência definida"
                        : [
                            "Domingo",
                            "Segunda",
                            "Terça",
                            "Quarta",
                            "Quinta",
                            "Sexta",
                            "Sábado",
                          ][summary.preferredDay]
                    }
                  />
                  {finance && (
                    <Metric
                      label="Ticket médio · 90 dias"
                      value={
                        summary.finance?.ticket90 != null
                          ? formatPrice(Number(summary.finance.ticket90))
                          : "Sem compras no período"
                      }
                      hint="Compras, sem repetir usos de pacote"
                    />
                  )}
                  <Metric
                    label="Pacotes ativos"
                    value={summary.activePackages}
                  />
                </div>
              </Section>
              {rhythm && (
                <Section title="Ritmo de retorno">
                  <p className="text-sm text-stone-300">
                    Última visita há {rhythm.elapsed} dias · intervalo médio de{" "}
                    {summary.frequency} dias.
                  </p>
                  <p className="mt-2 text-sm text-stone-400">
                    Próxima visita estimada: {formatDate(rhythm.expected)}.
                  </p>
                  {rhythm.late && (
                    <p className="mt-2 text-sm text-brass-light">
                      Retorno acima do intervalo habitual. É uma estimativa
                      baseada no histórico.
                    </p>
                  )}
                </Section>
              )}
              <TutorHistory
                shopId={shopId}
                customerId={customer.id}
                pets={pets}
                upcoming
                canFinance={finance}
                onBooking={openBooking}
              />
              <TutorPackages
                shopId={shopId}
                customerId={customer.id}
                canFinance={finance}
                onOpen={(params) =>
                  goto("packages", { tutor: customer.id, ...params })
                }
              />
            </>
          )}
          {tab === "history" && (
            <>
              <TutorHistory
                shopId={shopId}
                customerId={customer.id}
                pets={pets}
                canFinance={finance}
                onBooking={openBooking}
              />
              {finance && (
                <Purchases
                  shopId={shopId}
                  customerId={customer.id}
                  onlyPending={false}
                  onChanged={changed}
                />
              )}
            </>
          )}
          {tab === "payments" &&
            (finance && summary?.finance ? (
              <>
                <Section title="Resumo financeiro">
                  <p className="mb-4 text-xs text-stone-400">
                    Histórico completo · compras com cobrança registrada
                  </p>
                  <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-3">
                    <Metric
                      label="Total"
                      value={formatPrice(Number(summary.finance.total))}
                    />
                    <Metric
                      label="Pago"
                      value={formatPrice(Number(summary.finance.paid))}
                      tone="paid"
                    />
                    <Metric
                      label="Em aberto"
                      value={formatPrice(Number(summary.finance.balance))}
                      tone="attention"
                    />
                  </div>
                  {!!summary.unknownSales && (
                    <p className="mt-3 text-xs text-stone-400">
                      {summary.unknownSales} registros antigos sem cobrança
                      definida não entram nestes totais.
                    </p>
                  )}
                </Section>
                <Purchases
                  key={version}
                  shopId={shopId}
                  customerId={customer.id}
                  onChanged={changed}
                />
                <div className="grid grid-cols-2 gap-3">
                  <label className="min-w-0 text-xs text-stone-400">
                    Recebimentos de
                    <input
                      type="date"
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="min-w-0 text-xs text-stone-400">
                    Até
                    <input
                      type="date"
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                </div>
                <p className="text-xs text-stone-400">
                  O filtro abaixo afeta somente o histórico de recebimentos.
                  Pendências permanecem completas.
                </p>
                <Receipts
                  shopId={shopId}
                  customerId={customer.id}
                  from={from}
                  to={to}
                  version={version}
                  onChanged={changed}
                />
              </>
            ) : (
              <Quiet>
                O financeiro está disponível somente para o responsável pelo
                estabelecimento.
              </Quiet>
            ))}
          {tab === "pets" && (
            <Section title="Pets deste tutor">
              {!pets.length ? (
                <Quiet>Ainda não há pets cadastrados.</Quiet>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {pets.map((p) => (
                    <button
                      key={p.id}
                      className="flex min-w-0 gap-3 rounded-xl border border-white/10 p-3 text-left"
                      onClick={() => setPetDialog(p.id)}
                    >
                      {p.photo_url ? (
                        <img
                          src={p.photo_url}
                          alt=""
                          className="h-14 w-14 shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <DefaultAvatar
                          name={p.name}
                          className="h-14 w-14 shrink-0 rounded-xl"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="break-words font-medium text-white">
                          {p.name}
                        </p>
                        <p className="text-xs text-stone-400">
                          {p.species === "cao"
                            ? "Cão"
                            : p.species === "gato"
                              ? "Gato"
                              : p.species}
                          {p.breed ? " · " + p.breed : ""} · {p.size}
                        </p>
                        {p.birth_date && (
                          <p className="mt-1 text-xs text-stone-400">
                            Nascimento {formatDate(p.birth_date)}
                          </p>
                        )}
                        {summary?.petVisits?.[p.id]?.last && (
                          <p className="mt-1 text-xs text-stone-400">
                            Última visita{" "}
                            {formatDate(summary.petVisits[p.id].last!)}
                          </p>
                        )}
                        {summary?.petVisits?.[p.id]?.next && (
                          <p className="mt-1 text-xs text-stone-400">
                            Próxima visita{" "}
                            {formatDate(summary.petVisits[p.id].next!)}
                          </p>
                        )}
                        {p.special_needs && (
                          <p className="mt-1 text-xs text-brass">
                            Cuidados especiais registrados
                          </p>
                        )}
                        {summary?.petPackages?.[p.id] && (
                          <p className="mt-1 text-xs text-brass">
                            {summary.petPackages[p.id]}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Section>
          )}
        </div>
      )}
      {editing && (
        <Modal
          label="Editar tutor"
          onClose={() => setEditing(false)}
          busy={saving}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
            className="max-h-[85dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-charcoal-dark p-5"
          >
            <h3 className="text-xl text-white">Editar tutor</h3>
            <label className="block text-sm">
              Nome
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              Telefone
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              Observações
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputClass}
              />
            </label>
            {editError && <p role="alert">{editError}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                className={actionClass}
                onClick={() => setEditing(false)}
              >
                Cancelar
              </button>
              <button disabled={saving} className={actionClass}>
                Salvar
              </button>
            </div>
          </form>
        </Modal>
      )}
      {petDialog && (
        <Modal
          label="Pet do tutor"
          onClose={() => {
            setPetDialog(null);
            changed();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3"
        >
          <div className="max-h-[85dvh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-charcoal-dark p-4">
            <button
              className={actionClass + " mb-4"}
              onClick={() => {
                setPetDialog(null);
                changed();
              }}
            >
              Voltar ao tutor
            </button>
            <PetsTab
              shopId={shopId}
              initialCustomerId={customer.id}
              initialPetId={petDialog === "new" ? undefined : petDialog}
              startNew={petDialog === "new"}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
