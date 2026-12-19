import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { userFacingError } from '../lib/userFacingError'
import type { CustomerPackage } from '../lib/types'
import { Modal } from './Modal'

/** Exclui um pacote lançado por engano (sem pagamento). Banhos já lançados vão para outro pacote do mesmo pet. */
export function DeleteMistakenPackage({ pkg, all, onClose, onDeleted }: {
  pkg: CustomerPackage
  all: CustomerPackage[]
  onClose: () => void
  onDeleted: (message: string) => void
}) {
  const used = pkg.used_sessions
  const targets = all.filter(other => other.id !== pkg.id && other.customer_id === pkg.customer_id && other.pet_id === pkg.pet_id
    && other.status === 'active' && other.total_sessions - other.used_sessions >= used)
  const [needsTarget, setNeedsTarget] = useState(used > 0)
  const [target, setTarget] = useState(targets.length === 1 ? targets[0].id : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const name = pkg.service_packages?.name || 'Pacote'
  const label = (p: CustomerPackage) => `Lançado ${new Date(p.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })} · ${p.used_sessions} de ${p.total_sessions} usados`

  const confirm = async () => {
    if (busy) return
    if (needsTarget && !target) { setError('Escolha o pacote que vai ficar com os banhos.'); return }
    setBusy(true); setError('')
    const { error: rpcError } = await supabase.rpc('delete_mistaken_package', { p_package_id: pkg.id, p_move_to: needsTarget ? target : null })
    setBusy(false)
    if (rpcError) {
      if (/Escolha o pacote/.test(rpcError.message)) setNeedsTarget(true)
      setError(userFacingError(rpcError, 'Não foi possível excluir o pacote. Tente novamente.'))
      return
    }
    onDeleted(needsTarget ? 'Pacote excluído. Os banhos foram para o outro pacote.' : 'Pacote excluído.')
  }

  return <Modal label="Excluir pacote" onClose={onClose} busy={busy} className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 sm:items-center sm:p-4">
    <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-charcoal-light bg-charcoal p-5">
      <h3 className="text-lg font-semibold text-white">Excluir pacote lançado por engano</h3>
      <p className="mt-2 text-sm text-charcoal-muted">{name}{pkg.pets?.name ? ` · ${pkg.pets.name}` : ''} · {used} de {pkg.total_sessions} usados</p>
      <p className="mt-3 text-sm text-white">O pacote some da lista e do financeiro. Nenhum valor recebido é alterado.</p>
      {needsTarget && (targets.length ? <label className="mt-4 block text-sm text-white">Passar os banhos já lançados para
        <select value={target} onChange={e => setTarget(e.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-charcoal-light bg-charcoal-dark px-3 text-white">
          <option value="">Escolha o pacote</option>
          {targets.map(t => <option key={t.id} value={t.id}>{label(t)}</option>)}
        </select>
      </label> : <p role="alert" className="mt-4 text-sm text-brass">Este pacote já tem banhos lançados e não há outro pacote ativo deste pet com sessões livres para recebê-los.</p>)}
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="min-h-12 rounded-lg border border-charcoal-light text-white">Cancelar</button>
        <button type="button" disabled={busy || (needsTarget && !targets.length)} onClick={() => void confirm()} className="min-h-12 rounded-lg bg-red-500/90 font-semibold text-white disabled:opacity-50">{busy ? 'Excluindo...' : 'Excluir pacote'}</button>
      </div>
    </div>
  </Modal>
}
