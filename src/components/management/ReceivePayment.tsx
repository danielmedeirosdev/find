import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { cents, paymentToday } from "../../lib/finance";
import { formatPrice } from "../../lib/format";
import { type Purchase, inputClass } from "../../lib/management";
import { Modal } from "../Modal";
import { actionClass } from "./Primitives";
export function ReceivePayment({
  purchase,
  onClose,
  onSaved,
}: {
  purchase: Purchase;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState(
      Number(purchase.balance).toFixed(2).replace(".", ","),
    ),
    [date, setDate] = useState(paymentToday),
    [method, setMethod] = useState("pix"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [requestId] = useState(() => crypto.randomUUID());
  async function save() {
    if (busy) return;
    const n = Number(amount.replace(",", "."));
    if (
      !Number.isFinite(n) ||
      n <= 0 ||
      cents(n) > cents(purchase.balance) ||
      Math.abs(n * 100 - Math.round(n * 100)) > 0.00001 ||
      !date ||
      date > paymentToday()
    ) {
      setError("Confira o valor e a data do recebimento.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const args = {
        p_amount: n,
        p_method: method,
        p_request_id: requestId,
        p_paid_on: date,
      };
      const r =
        purchase.kind === "booking"
          ? await supabase.rpc("receive_booking_payment_dated", {
              ...args,
              p_booking_id: purchase.id,
            })
          : await supabase.rpc("receive_package_payment_dated", {
              ...args,
              p_package_id: purchase.id,
              p_total: Number(purchase.total),
            });
      if (r.error) throw r.error;
      onSaved();
    } catch {
      setError(
        "Não foi possível confirmar o recebimento. Tente novamente; a mesma operação não será duplicada.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      label="Registrar pagamento"
      onClose={onClose}
      busy={busy}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="max-h-[85dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-white/15 bg-charcoal-dark p-5"
      >
        <h3 className="text-xl font-semibold text-white">
          Registrar pagamento
        </h3>
        <p className="break-words text-sm text-stone-300">
          {purchase.item}
          {purchase.pet_name ? " · " + purchase.pet_name : ""}
        </p>
        <p className="text-sm text-brass">
          Em aberto: {formatPrice(Number(purchase.balance))}
        </p>
        <label className="block text-sm">
          Valor recebido
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm">
          Data efetiva do pagamento
          <input
            required
            type="date"
            max={paymentToday()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm">
          Forma de pagamento
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className={inputClass}
          >
            <option value="pix">Pix</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="cartao">Cartão</option>
          </select>
        </label>
        <p className="text-xs text-stone-400">
          Aceita pagamento parcial. A data do atendimento permanece a mesma.
        </p>
        {error && (
          <p role="alert" className="text-sm text-rose-300">
            {error}
          </p>
        )}
        <div className="sticky bottom-0 grid grid-cols-2 gap-3 bg-charcoal-dark pt-2">
          <button
            type="button"
            disabled={busy}
            className={actionClass}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            disabled={busy}
            className={actionClass + " bg-brass text-charcoal"}
          >
            {busy ? "Registrando…" : "Registrar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
