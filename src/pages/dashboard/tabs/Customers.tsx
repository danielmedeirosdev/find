import { ReturnInsights } from "../../../components/management/ReturnInsights";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "../../../lib/supabase";
import { formatPhone, customerLabel } from "../../../lib/format";
import type { ShopCustomer } from "../../../lib/types";
import { inputClass } from "../../../lib/management";
import { DefaultAvatar } from "../../../components/MediaUI";
import { TutorProfile } from "../../../components/management/TutorProfile";
import {
  Section,
  Quiet,
  actionClass,
} from "../../../components/management/Primitives";
export function CustomersTab({
  shopId,
  operationalOnly = false,
}: {
  shopId: string;
  operationalOnly?: boolean;
}) {
  const [params, setParams] = useSearchParams(),
    [customers, setCustomers] = useState<ShopCustomer[]>([]),
    [selected, setSelected] = useState<ShopCustomer | null>(null),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0),
    [more, setMore] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0),
    [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [saving, setSaving] = useState(false),
    [saveError, setSaveError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const selectedId = params.get("tutor");
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    if (selectedId) {
      void supabase
        .from("shop_customers")
        .select("*")
        .eq("shop_id", shopId)
        .eq("id", selectedId)
        .maybeSingle()
        .then((r) => {
          if (!current) return;
          setSelected(r.data);
          if (r.error || !r.data)
            setError("Tutor não encontrado ou acesso indisponível.");
          setLoading(false);
        });
    } else {
      setSelected(null);
      let q = supabase.from("shop_customers").select("*").eq("shop_id", shopId);
      const term = search.replace(/[%_,().]/g, "").trim();
      if (term) {
        const digits = term.replace(/\D/g, "");
        q = digits
          ? q.or(`name.ilike.%${term}%,phone.ilike.%${digits}%`)
          : q.ilike("name", "%" + term + "%");
      }
      void q
        .order("name")
        .order("id")
        .range(page * 30, page * 30 + 30)
        .then((r) => {
          if (!current) return;
          if (r.error) {
            setError("Não foi possível carregar os clientes.");
            setCustomers([]);
          } else {
            setCustomers((r.data || []).slice(0, 30));
            setMore((r.data || []).length > 30);
          }
          setLoading(false);
        });
    }
    return () => {
      current = false;
    };
  }, [shopId, selectedId, search, page, version]);
  const select = (id?: string) => {
    const next = new URLSearchParams(params);
    if (id) next.set("tutor", id);
    else next.delete("tutor");
    setParams(next);
  };
  async function add() {
    if (saving) return;
    const digits = phone.replace(/\D/g, "");
    if (!/^\d{10,11}$/.test(digits)) {
      setSaveError("Informe um telefone com DDD e 10 ou 11 dígitos.");
      return;
    }
    setSaving(true);
    const r = await supabase
      .from("shop_customers")
      .insert({ shop_id: shopId, name: name.trim(), phone: digits })
      .select()
      .single();
    setSaving(false);
    if (r.error) {
      setSaveError(
        "Não foi possível cadastrar. Confira se o telefone já existe.",
      );
      return;
    }
    setName("");
    setPhone("");
    setSaveError("");
    select(r.data.id);
  }
  if (selected && !loading && !error)
    return (
      <div className="of-workspace">
        <TutorProfile
          key={selected.id}
          shopId={shopId}
          customer={selected}
          operationalOnly={operationalOnly}
          onBack={() => select()}
          onUpdated={() => setVersion((v) => v + 1)}
        />
      </div>
    );
  return (
    <div className="of-workspace space-y-5">
      <header>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold text-white">Clientes</h2>
          <button type="button" aria-expanded={showCreate} aria-controls="cadastrar-cliente" className="min-h-11 shrink-0 px-2 text-sm font-medium text-brass" onClick={() => setShowCreate(value => !value)}>{showCreate ? 'Fechar' : '+ Cliente'}</button>
        </div>
        <p className="mt-1 text-sm text-stone-400">
          Pets, atendimentos e relacionamento em um só lugar.
        </p>
      </header>
      {showCreate && <div id="cadastrar-cliente" className="rounded-xl border border-white/10 p-4">
        <form
          className="mt-4 grid gap-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <label className="text-sm">
            Nome (opcional)
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="text-sm">
            Telefone
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
              className={inputClass}
            />
          </label>
          <button disabled={saving} className={actionClass + " self-end"}>
            {saving ? "Salvando…" : "Adicionar"}
          </button>
          {saveError && (
            <p role="alert" className="sm:col-span-3">
              {saveError}
            </p>
          )}
        </form>
      </div>}
      {!selectedId && (
        <label className="block text-sm text-stone-400">
          Buscar cliente
          <input
            type="search"
            placeholder="Nome ou telefone"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className={inputClass}
          />
        </label>
      )}
      {!loading && !error && customers.length > 0 && (
        <ReturnInsights key={shopId} shopId={shopId} onSelect={select} />
      )}
      {loading ? (
        <Quiet>Carregando clientes…</Quiet>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button
            className={actionClass}
            onClick={() => {
              select();
              setVersion((v) => v + 1);
            }}
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <Section title="Seus tutores">
          {!customers.length ? (
            <Quiet>
              {search
                ? "Nenhum cliente encontrado."
                : "Ainda não há clientes cadastrados."}
            </Quiet>
          ) : (
            <div className="divide-y divide-white/10">
              {customers.map((c) => (
                <button
                  key={c.id}
                  onClick={() => select(c.id)}
                  className="flex w-full items-center gap-3 py-4 text-left"
                >
                  <DefaultAvatar
                    name={customerLabel(c)}
                    className="h-11 w-11 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium text-white">
                      {customerLabel(c)}
                    </p>
                    <p className="mt-1 text-sm tabular-nums text-stone-400">
                      {formatPhone(c.phone)}
                    </p>
                  </div>
                  <span aria-hidden="true" className="text-brass">
                    →
                  </span>
                </button>
              ))}
            </div>
          )}
          {(page > 0 || more) && (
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
      )}
    </div>
  );
}
