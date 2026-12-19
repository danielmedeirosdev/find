import {useSearchParams} from 'react-router-dom'
import {SetupDependencies} from '../../../components/SetupDependencies'
import { paymentToday } from '../../../lib/finance'
import { findCustomerPackages, type PackagePaymentFilter, type PackageSort } from '../../../lib/packageSearch'
import { Modal } from '../../../components/Modal'
import { DeleteMistakenPackage } from '../../../components/DeleteMistakenPackage'
import { customerLabel } from '../../../lib/format'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { formatPrice, formatDate } from '../../../lib/format'
import { packageRemaining } from '../../../lib/notifications'
import { FieldHint, FieldLabel } from '../../../components/FormHints'
import { Toast } from '../../../components/MediaUI'
import type {
  CustomerPackage,
  PackageUsage,
  Pet,
  ServicePackage,
  ShopCustomer,
} from '../../../lib/types'

interface Props {
  shopId: string
  operationalOnly?: boolean
}

export function PackagesTab({ shopId, operationalOnly = false }: Props) {
  const [routeParams,setRouteParams]=useSearchParams()
  const tutorFilter=routeParams.get('tutor')
  const [paidOn,setPaidOn]=useState(paymentToday)
 const [templates, setTemplates] = useState<ServicePackage[]>([])
  const [assigned, setAssigned] = useState<CustomerPackage[]>([])
  const [customers, setCustomers] = useState<ShopCustomer[]>([])
  const [pets, setPets] = useState<Pet[]>([])
  const [usages, setUsages] = useState<PackageUsage[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [paymentFilter, setPaymentFilter] = useState<PackagePaymentFilter>('all')
  const [sort, setSort] = useState<PackageSort>('pet')
  const [assigning,setAssigning] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<CustomerPackage | null>(null)

  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [tplName, setTplName] = useState('Pacote Banho')
  const [tplSessions, setTplSessions] = useState('10')
  const [tplPrice, setTplPrice] = useState('400')
  const [tplDays, setTplDays] = useState('90')

  const assignmentId=useRef(crypto.randomUUID())
  const [saleMode,setSaleMode]=useState('pending')
  const [paymentMethod,setPaymentMethod]=useState('pix')
  const [balances,setBalances]=useState<{package_id:string;total:number;received:number;balance:number}[]>([])
  const [receiving,setReceiving]=useState<string|null>(null)
  const [receiveAmount,setReceiveAmount]=useState('')
  const [receiveTotal,setReceiveTotal]=useState('')
  const [receiveMethod,setReceiveMethod]=useState('pix')
  const [receiveId,setReceiveId]=useState('')
  const [receivingBusy,setReceivingBusy]=useState(false)
  const receivingBalance = balances.find(b => b.package_id === receiving)
  const parsedReceiveTotal = Number(receiveTotal.replace(',', '.'))
  const parsedReceiveAmount = Number(receiveAmount.replace(',', '.'))
  const [assignPackageId, setAssignPackageId] = useState(routeParams.get('modelo')||'')
  const [assignCustomerId, setAssignCustomerId] = useState(routeParams.get('tutor')||'')
  const [assignPetId, setAssignPetId] = useState(routeParams.get('pet')||'')
  const [selectedPkgId, setSelectedPkgId] = useState<string | null>(routeParams.get('pacote'))
  const [reversingUsageId, setReversingUsageId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [{ data: t }, { data: a }, { data: c }, { data: p }] = await Promise.all([
      supabase.from('service_packages').select('*').eq('shop_id', shopId).order('name'),
      supabase
        .from('customer_packages')
        .select('*, service_packages(*), pets(id,name,size,photo_url), shop_customers(id,name,phone)')
        .eq('shop_id', shopId)
        .order('created_at', { ascending: false }),
      supabase.from('shop_customers').select('*').eq('shop_id', shopId).order('name'),
      supabase.from('pets').select('*').eq('shop_id', shopId).order('name'),
    ])
    const balanceResult=operationalOnly ? {data:[],error:null} : await supabase.rpc('package_balances',{p_shop_id:shopId})
    if(balanceResult.error){setBalances([]);setToast('Não foi possível carregar os saldos dos pacotes.');}else setBalances(balanceResult.data||[])
    setTemplates((t as ServicePackage[]) || [])
    setAssigned((a as CustomerPackage[]) || [])
    setCustomers((c as ShopCustomer[]) || [])
    setPets((p as Pet[]) || [])
    if (!assignPackageId && (t || []).length > 0) setAssignPackageId(t![0].id)
    setLoading(false)
  }, [shopId, assignPackageId, operationalOnly])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!selectedPkgId) {
      setUsages([])
      return
    }
    supabase
      .from('package_usages')
      .select('*')
      .eq('customer_package_id', selectedPkgId)
      .order('used_at', { ascending: false })
      .then(({ data }) => setUsages((data as PackageUsage[]) || []))
  }, [selectedPkgId])

  const petsForCustomer = useMemo(
    () => pets.filter((p) => p.customer_id === assignCustomerId),
    [pets, assignCustomerId]
  )

  const visiblePackages = useMemo(() => findCustomerPackages(tutorFilter?assigned.filter(p=>p.customer_id===tutorFilter):assigned, operationalOnly ? [] : balances, search, operationalOnly ? 'all' : paymentFilter, sort), [assigned, balances, search, paymentFilter, sort, operationalOnly,tutorFilter])

  const editTemplate = (tpl: ServicePackage) => {
    setEditingTemplateId(tpl.id)
    setTplName(tpl.name)
    setTplSessions(String(tpl.total_sessions))
    setTplPrice(String(tpl.price))
    setTplDays(tpl.validity_days == null ? '' : String(tpl.validity_days))
  }

  const cancelEdit = () => {
    setEditingTemplateId(null)
    setTplName('Pacote Banho')
    setTplSessions('10')
    setTplPrice('400')
    setTplDays('90')
  }

  const createTemplate = async () => {
    const sessions = Number(tplSessions)
    const price = Number(tplPrice)
    if (!tplName.trim() || !Number.isInteger(sessions) || sessions < 1 || !Number.isFinite(price) || price < 0 || (tplDays !== '' && (!Number.isInteger(Number(tplDays)) || Number(tplDays) < 1))) {
      setToast('Informe nome e quantidade de sessões.')
      return
    }
    setSavingTemplate(true)
    const values = {
      name: tplName.trim(),
      total_sessions: sessions,
      price,
      validity_days: tplDays ? Number(tplDays) : null,
    }
    const { error } = editingTemplateId
      ? await supabase.from('service_packages').update(values).eq('id', editingTemplateId).eq('shop_id', shopId)
      : await supabase.from('service_packages').insert({ ...values, shop_id: shopId, active: true })
    setSavingTemplate(false)
    if (error) {
      setToast(error.message)
      return
    }
    setToast(editingTemplateId ? 'Modelo de pacote atualizado.' : 'Modelo de pacote criado.')
    cancelEdit()
    load()
  }

  const assignPackage = async () => {
    if(assigning)return
    const tpl = templates.find((t) => t.id === assignPackageId)
    if (!tpl || !assignCustomerId || !assignPetId) {
      setToast('Selecione pacote, cliente e pet.')
      return
    }
    setAssigning(true)
    const base={p_id:assignmentId.current,p_shop_id:shopId,p_template_id:tpl.id,p_customer_id:assignCustomerId,p_pet_id:assignPetId}
    const {error}=saleMode==='legacy' ? await supabase.rpc('assign_operational_package',{...base,p_record_payment:false}) : await supabase.rpc('sell_customer_package',{...base,p_paid_now:saleMode==='paid',p_method:saleMode==='paid'?paymentMethod:null})
    if (error) {
      setAssigning(false)
      setToast(error.message)
      return
    }
    setAssigning(false)
    assignmentId.current=crypto.randomUUID()
    setToast('Pacote associado ao pet.')
    load()
  }

  const [editingAssignedId, setEditingAssignedId] = useState<string | null>(null)
  const [assignedSessions, setAssignedSessions] = useState('')
  const [assignedUsed, setAssignedUsed] = useState('')
  const [assignedExpiry, setAssignedExpiry] = useState('')
  const [savingAssigned, setSavingAssigned] = useState(false)

  const editAssigned = (pkg: CustomerPackage) => {
    setEditingAssignedId(pkg.id)
    setAssignedSessions(String(pkg.total_sessions))
    setAssignedUsed(String(pkg.used_sessions))
    setAssignedExpiry(pkg.expires_at || '')
  }

  const saveAssigned = async (pkg: CustomerPackage) => {
    const total = Number(assignedSessions)
    const used = Number(assignedUsed)
    if (!Number.isInteger(total) || total < 1 || !Number.isInteger(used) || used < 0 || used > total) {
      setToast('Confira as sessões totais e utilizadas.')
      return
    }
    setSavingAssigned(true)
    const { error } = operationalOnly ? await supabase.rpc('update_operational_package',{p_id:pkg.id,p_total:total,p_expiry:assignedExpiry||null}) : await supabase.from('customer_packages')
      .update({ total_sessions: total, used_sessions: used, expires_at: assignedExpiry || null, status: used >= total ? 'exhausted' : assignedExpiry && assignedExpiry < new Date().toLocaleDateString('en-CA') ? 'expired' : 'active' })
      .eq('id', pkg.id).eq('shop_id', shopId)
    setSavingAssigned(false)
    if (error) { setToast(error.message); return }
    setEditingAssignedId(null)
    setToast('Pacote ativo atualizado.')
    load()
  }

  const consumeOne = async (pkg: CustomerPackage) => {
    const { error } = await supabase.rpc('consume_package_session', {
      p_customer_package_id: pkg.id,
      p_booking_id: null,
      p_note: 'Uso manual',
    })
    if (error) {
      setToast(error.message)
      return
    }
    setToast('Sessão debitada.')
    setSelectedPkgId(pkg.id)
    load()
  }

  const reverseManualUsage = async (usage: PackageUsage) => {
    if (reversingUsageId || !window.confirm('Estornar este débito manual? A sessão volta ao pacote e o estorno fica no histórico.')) return
    setReversingUsageId(usage.id)
    const { error } = await supabase.rpc('reverse_manual_package_usage', { p_usage_id: usage.id })
    setReversingUsageId(null)
    if (error) { setToast(error.message); return }
    setUsages(current => current.map(item => item.id === usage.id ? { ...item, reversed_at: new Date().toISOString() } : item))
    await load()
    setToast('Débito manual estornado. Uma sessão voltou ao pacote.')
  }

  if (loading) return <p className="text-charcoal-muted">Carregando...</p>

  return (
    <div className="of-workspace space-y-8">
      {tutorFilter&&<div className="flex flex-wrap items-center gap-3 text-sm"><span className="text-stone-400">Pacotes deste tutor</span><button type="button" className="min-h-11 text-brass" onClick={()=>{const p=new URLSearchParams(routeParams);p.delete('tutor');setRouteParams(p)}}>Mostrar todos</button></div>}
      {(!customers.length||!pets.length)&&<SetupDependencies shopId={shopId} steps={[5]} onResolved={()=>void load()}/> }
      {receiving && <Modal label="Receber pacote" onClose={() => setReceiving(null)} busy={receivingBusy} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
        <div className="max-h-[90dvh] overflow-y-auto w-full max-w-md space-y-4 rounded-xl border border-charcoal-light bg-charcoal p-5">
          <h3 className="text-lg font-semibold text-white">Receber pacote</h3>
          <p className="text-sm text-charcoal-muted">Valor combinado para este pacote.</p>
          <label className="block text-sm text-white">Valor total deste pacote (R$)
            <input className="mt-1 min-h-11 w-full rounded-lg border border-charcoal-light bg-charcoal-dark p-3 text-white" inputMode="decimal" value={receiveTotal} onChange={e => {setReceiveTotal(e.target.value);setReceiveId(crypto.randomUUID())}} />
          </label>
          <p className="text-sm text-charcoal-muted">Já recebido: {formatPrice(Number(receivingBalance?.received || 0))}</p>
          <label className="block text-sm text-white">Receber agora (R$)
            <input className="mt-1 min-h-11 w-full rounded-lg border border-charcoal-light bg-charcoal-dark p-3 text-white" inputMode="decimal" value={receiveAmount} onChange={e => {setReceiveAmount(e.target.value);setReceiveId(crypto.randomUUID())}} />
          </label>
          <label className="block text-sm text-white">Data efetiva do pagamento<input type="date" required max={paymentToday()} value={paidOn} onChange={e=>setPaidOn(e.target.value)} className="my-2 min-h-11 w-full rounded-lg bg-charcoal-dark p-3"/></label><label className="block text-sm text-white">Forma de pagamento<select className="mt-1 min-h-11 w-full rounded-lg border border-charcoal-light bg-charcoal-dark p-3 text-white" value={receiveMethod} onChange={e => {setReceiveMethod(e.target.value);setReceiveId(crypto.randomUUID())}}>
              <option value="pix">Pix</option><option value="cartao">Cartão</option><option value="dinheiro">Dinheiro</option>
            </select>
          </label>
          {Number.isFinite(parsedReceiveTotal) && Number.isFinite(parsedReceiveAmount) &&
            <p className="text-sm text-brass">Restará: {formatPrice(Math.max(0,parsedReceiveTotal-Number(receivingBalance?.received||0)-parsedReceiveAmount))}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button disabled={receivingBusy} className="min-h-11 text-white" onClick={() => setReceiving(null)}>Cancelar</button>
            <button disabled={receivingBusy} className="min-h-11 rounded-lg bg-brass px-3 font-semibold text-charcoal disabled:opacity-50" onClick={async () => {
              if (!receiving || !receivingBalance || !/^\d+(?:[,.]\d{1,2})?$/.test(receiveTotal.trim()) || !/^\d+(?:[,.]\d{1,2})?$/.test(receiveAmount.trim()) || parsedReceiveAmount<=0 || parsedReceiveTotal>999999.99 || parsedReceiveTotal<Number(receivingBalance.received)+parsedReceiveAmount) {
                setToast('Confira o valor total e o recebido. O total não pode ser menor que o que já entrou.');return
              }
              setReceivingBusy(true)
              const {error} = await supabase.rpc('receive_package_payment_dated',{p_package_id:receiving,p_total:parsedReceiveTotal,p_amount:parsedReceiveAmount,p_method:receiveMethod,p_request_id:receiveId,p_paid_on:paidOn})
              if(error){setReceivingBusy(false);setToast(error.message);return}
              await load();setReceivingBusy(false);setReceiving(null);setToast('Recebimento registrado no pacote.')
            }}>{receivingBusy?'Salvando...':'Registrar recebimento'}</button>
          </div>
        </div>
      </Modal>}
      {deleting && <DeleteMistakenPackage pkg={deleting} all={assigned} onClose={() => setDeleting(null)} onDeleted={message => { setDeleting(null); setToast(message); void load() }} />}
      <Toast message={toast} onClose={() => setToast(null)} />
      <div className="of-work-heading">
        <h2 className="font-display text-2xl text-white mb-2">Pacotes</h2>

      </div>

      <div className="of-work-panel space-y-3">
        <h3 className="font-medium text-white">{editingTemplateId ? 'Editar modelo de pacote' : 'Novo modelo'}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Nome</FieldLabel>
            <input
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              className="w-full rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white"
            />
          </div>
          <div>
            <FieldLabel>Sessões</FieldLabel>
            <input
              value={tplSessions}
              onChange={(e) => setTplSessions(e.target.value)}
              type="number"
              min={1}
              className="w-full rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white"
            />
          </div>
          <div>
            <FieldLabel>Preço</FieldLabel>
            <input
              value={tplPrice}
              onChange={(e) => setTplPrice(e.target.value)}
              type="number"
              min={0}
              className="w-full rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white"
            />
          </div>
          <div>
            <FieldLabel>Validade (dias)</FieldLabel>
            <input
              value={tplDays}
              onChange={(e) => setTplDays(e.target.value)}
              type="number"
              min={1}
              className="w-full rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white"
            />
            <FieldHint>Deixe vazio se não expirar.</FieldHint>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={createTemplate} disabled={savingTemplate} className="rounded-lg bg-brass px-4 py-2 font-semibold text-charcoal disabled:opacity-50">
            {savingTemplate ? 'Salvando...' : editingTemplateId ? 'Salvar alterações' : 'Criar modelo'}
          </button>
          {editingTemplateId && <button onClick={cancelEdit} className="rounded-lg border border-charcoal-light px-4 py-2 text-white">Cancelar</button>}
        </div>
        {editingTemplateId && <p className="text-xs text-charcoal-muted">Mudanças valem para novas vendas.</p>}
      </div>

      <div className="of-work-panel space-y-3">
        <h3 className="font-medium text-white">Associar a cliente / pet</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={assignPackageId}
            onChange={(e) => setAssignPackageId(e.target.value)}
            className="rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white"
          >
            <option value="">Pacote</option>
            {templates.filter((t) => t.active).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.total_sessions}x)
              </option>
            ))}
          </select>
          <select
            value={assignCustomerId}
            onChange={(e) => {
              setAssignCustomerId(e.target.value)
              setAssignPetId('')
            }}
            className="rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white"
          >
            <option value="">Cliente</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {customerLabel(c)}
              </option>
            ))}
          </select>
          <select
            value={assignPetId}
            onChange={(e) => setAssignPetId(e.target.value)}
            className="rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white"
          >
            <option value="">Pet</option>
            {petsForCustomer.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {!operationalOnly && <label className="block text-sm text-white">Registro financeiro<select className="mt-2 min-h-11 w-full rounded-lg bg-charcoal px-3 text-white" value={saleMode} onChange={e=>setSaleMode(e.target.value)}><option value="pending">Nova venda — receber depois</option><option value="paid">Nova venda — pagamento recebido agora</option><option value="legacy">Pacote antigo já pago — somente sessões</option></select></label>}{!operationalOnly && saleMode==='paid'&&<label className="block text-sm text-white">Forma de pagamento<select className="min-h-11 w-full rounded-lg bg-charcoal px-3" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="pix">Pix</option><option value="cartao">Cartão</option><option value="dinheiro">Dinheiro</option></select></label>}<button disabled={assigning} onClick={assignPackage} className="rounded-lg bg-brass px-4 py-2 font-semibold text-charcoal">
          Associar pacote
        </button>
      </div>

      <div className="space-y-3">
        {!operationalOnly && <><div className="grid gap-3 sm:grid-cols-3"><p className="text-sm text-white">Vendido: {formatPrice(balances.reduce((v,b)=>v+Number(b.total),0))}</p><p className="text-sm text-white">Recebido: {formatPrice(balances.reduce((v,b)=>v+Number(b.received),0))}</p><p className="text-sm text-brass">A receber: {formatPrice(balances.reduce((v,b)=>v+Number(b.balance),0))}</p></div><p className="text-xs text-charcoal-muted">Totais das novas vendas. Pacotes antigos não incluídos.</p></>}
        <h3 className="font-medium text-white">Pacotes dos clientes</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="min-w-0 text-sm text-charcoal-muted">Buscar cliente, pet ou pacote
            <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Digite um nome" className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-charcoal-light bg-charcoal px-3 text-white" />
          </label>
          {!operationalOnly && <label className="min-w-0 text-sm text-charcoal-muted">Pagamento
            <select value={paymentFilter} onChange={e=>setPaymentFilter(e.target.value as PackagePaymentFilter)} className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-charcoal-light bg-charcoal px-3 text-white">
              <option value="all">Todos</option><option value="pending">A receber</option><option value="paid">Quitados</option>
            </select>
          </label>}
          <label className="min-w-0 text-sm text-charcoal-muted">Ordenar por
            <select value={sort} onChange={e=>setSort(e.target.value as PackageSort)} className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-charcoal-light bg-charcoal px-3 text-white">
              <option value="pet">Pet: A–Z</option><option value="customer">Cliente/tutor: A–Z</option><option value="recent">Mais recentes</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-charcoal-muted" role="status">{visiblePackages.length} de {assigned.length} pacotes · {sort === 'pet' ? 'Ordem pelo nome do pet' : sort === 'customer' ? 'Ordem pelo nome do cliente/tutor' : 'Mais recentes primeiro'}</p>
        {!operationalOnly && paymentFilter !== 'all' && <p className="text-xs text-charcoal-muted">Filtro pelo saldo registrado, independentemente das sessões restantes. Pacotes antigos sem cobrança registrada não entram neste filtro.</p>}
        {assigned.length === 0 ? (
          <p className="text-charcoal-muted text-sm">Nenhum pacote associado.</p>
        ) : (
          visiblePackages.length === 0 ? <div className="rounded-xl border border-charcoal-light p-5 text-sm text-charcoal-muted">
            <p>Nenhum pacote encontrado com essa busca ou filtro.</p>
            <button type="button" onClick={()=>{setSearch('');setPaymentFilter('all')}} className="mt-2 min-h-11 text-brass">Limpar busca e filtro</button>
          </div> : visiblePackages.map((pkg) => {
            const balance=balances.find(b=>b.package_id===pkg.id)
            const remaining = packageRemaining(pkg.total_sessions, pkg.used_sessions)
            return (
              <div key={pkg.id} className="of-work-panel">
                <div className="of-package-session-card">
                  <p className="of-kicker">{pkg.pets?.name ? `Pacote de ${pkg.pets.name}` : 'Pacote ativo'}</p>
                  <h4>{pkg.total_sessions} sessões</h4>
                  <div className="of-session-track" aria-label={`${pkg.used_sessions} de ${pkg.total_sessions} sessões utilizadas`}>
                    {Array.from({ length: Math.min(pkg.total_sessions, 12) }, (_, index) => (
                      <span key={index} className={`of-session-dot ${index < pkg.used_sessions ? 'is-used' : ''}`}>
                        {index < pkg.used_sessions ? '✓' : index + 1}
                      </span>
                    ))}
                    {pkg.total_sessions > 12 && <span className="of-session-more">+{pkg.total_sessions - 12}</span>}
                  </div>
                  <div className="of-session-counts"><strong>{pkg.used_sessions} usadas</strong><span>{remaining} restantes</span></div>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="text-white font-medium">
                      {pkg.service_packages?.name || 'Pacote'} · {pkg.pets?.name}
                    </p>
                    <p className="text-sm text-charcoal-muted">
                      {customerLabel(pkg.shop_customers)} · Restantes:{' '}
                      <span className="text-brass font-mono">
                        {remaining} de {pkg.total_sessions}
                      </span>
                      {pkg.expires_at && ` · Validade ${formatDate(pkg.expires_at)}`}
                    </p>
                    <p className="text-xs text-charcoal-muted mt-1 uppercase tracking-wide">{pkg.status}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {balance&&<p className="w-full text-sm text-brass">{Number(balance.balance)>0?`Pendente ${formatPrice(Number(balance.balance))}`:'Quitado'} · Recebido {formatPrice(Number(balance.received))}</p>}
                    {balance&&<button className="min-h-11 rounded-lg bg-brass px-3 text-sm text-charcoal" onClick={()=>{setPaidOn(paymentToday());setReceiving(pkg.id);setReceiveTotal(Number(balance.total).toFixed(2).replace('.',','));setReceiveAmount(Number(balance.balance).toFixed(2).replace('.',','));setReceiveMethod('pix');setReceiveId(crypto.randomUUID())}}>{Number(balance.balance)>0?'Receber pacote':'Ajustar valor e receber'}</button>}
                    <button onClick={() => editAssigned(pkg)} className="rounded-lg border border-brass px-3 py-1.5 text-sm text-brass">Editar</button>
                    {!operationalOnly && balance && Number(balance.received) === 0 && <button type="button" data-testid="delete-package" onClick={() => setDeleting(pkg)} className="rounded-lg border border-red-400/40 px-3 py-1.5 text-sm text-red-300">Excluir</button>}
                    <button
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className="rounded-lg border border-charcoal-light px-3 py-1.5 text-sm text-charcoal-muted hover:text-white"
                    >
                      Histórico
                    </button>
                    {pkg.status === 'active' && remaining > 0 && (
                      <button
                        onClick={() => consumeOne(pkg)}
                        className="rounded-lg bg-brass px-3 py-1.5 text-sm font-semibold text-charcoal"
                      >
                        Debitar 1
                      </button>
                    )}
                  </div>
                </div>
                {editingAssignedId === pkg.id && (
                  <div className="mt-3 border-t border-charcoal-light pt-3 space-y-3">
                    <p className="text-sm text-white">Editar pacote ativo</p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="text-sm text-charcoal-muted">Total de sessões<input type="number" min="1" value={assignedSessions} onChange={e => setAssignedSessions(e.target.value)} className="mt-1 w-full rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white" /></label>
                      <label className="text-sm text-charcoal-muted">Sessões utilizadas<input type="number" readOnly min="0" value={assignedUsed} onChange={e => setAssignedUsed(e.target.value)} className="mt-1 w-full rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white" /></label>
                      <label className="text-sm text-charcoal-muted">Validade<input type="date" value={assignedExpiry} onChange={e => setAssignedExpiry(e.target.value)} className="mt-1 w-full rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white" /></label>
                    </div>
                    <p className="text-xs text-charcoal-muted">Para corrigir um débito manual, abra o Histórico e estorne o lançamento. Usos vinculados a atendimentos permanecem registrados.</p>
                    <div className="flex gap-2">
                      <button disabled={savingAssigned} onClick={() => saveAssigned(pkg)} className="rounded-lg bg-brass px-3 py-2 text-sm font-semibold text-charcoal disabled:opacity-50">Salvar alterações</button>
                      <button onClick={() => setEditingAssignedId(null)} className="rounded-lg border border-charcoal-light px-3 py-2 text-sm text-white">Cancelar</button>
                    </div>
                  </div>
                )}
                {selectedPkgId === pkg.id && (
                  <div className="mt-3 border-t border-charcoal-light pt-3 space-y-2">
                    {usages.length === 0 ? (
                      <p className="text-sm text-charcoal-muted">Nenhum uso ainda.</p>
                    ) : (
                      usages.map((u) => (
                        <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-charcoal-light/50 py-2 text-sm text-charcoal-muted">
                          <span>{formatDate(u.used_at.slice(0, 10))} · {u.note || 'utilizado'}{u.booking_id ? ' · agendamento' : ''}{u.reversed_at ? ' · estornado' : ''}</span>
                          {!u.booking_id && u.note === 'Uso manual' && !u.reversed_at &&
                            <button disabled={!!reversingUsageId} onClick={() => reverseManualUsage(u)} className="min-h-11 rounded-lg border border-charcoal-light px-3 text-brass disabled:opacity-50">{reversingUsageId === u.id ? 'Estornando...' : 'Estornar débito'}</button>}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {templates.length > 0 && (
        <div>
          <h3 className="font-medium text-white mb-2">Modelos</h3>
          <div className="space-y-2">
            {templates.map((t) => (
              <div
                key={t.id}
                className="flex justify-between rounded-lg bg-charcoal-light/30 px-4 py-3 text-sm"
              >
                <span className="text-white">
                  {t.name} · {t.total_sessions} sessões
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-brass">{formatPrice(Number(t.price))}</span>
                  <button onClick={() => editTemplate(t)} className="rounded-lg border border-charcoal-light px-3 py-1 text-white hover:border-brass">Editar</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
