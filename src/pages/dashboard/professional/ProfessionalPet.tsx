import { ConfirmationReminderBanner } from '../../../components/ConfirmationReminderBanner'
import { NotificationsTab } from '../tabs/Notifications'
import { lazy, Suspense, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Shop, SubscribeHandler } from '../../../lib/types'
import { ProfessionalShell } from './ProfessionalShell'
import { PetOverview } from './pet/PetOverview'
import { PetShopInfo } from './pet/PetShopInfo'
import { PetServices } from './pet/PetServices'
import { PetAgenda } from './pet/PetAgenda'
import { PetTeam } from './pet/PetTeam'
import { PetShopLink } from './pet/PetShopLink'
import { PetReviews } from './pet/PetReviews'
import { PetsTab } from '../tabs/Pets'
import { CustomersTab } from '../tabs/Customers'
import { PackagesTab } from '../tabs/Packages'
import { CashFlowTab } from '../tabs/CashFlow'
import { ReportsTab } from '../tabs/Reports'
import { SubscriptionTab } from '../tabs/Subscription'
import { ReferralTab } from '../tabs/Referral'
import type { ProfessionalTabGroup, ProfessionalTab } from './ProfessionalShell'

const PetClinical = lazy(() =>
  import('./pet/PetClinical').then((module) => ({ default: module.PetClinical }))
)
const PetInventory = lazy(() =>
  import('./pet/PetInventory').then((module) => ({ default: module.PetInventory }))
)

const PET_TAB_GROUPS: ProfessionalTabGroup[] = [
  {
    label: 'Dia a dia',
    tabs: [
      { id: 'overview', label: 'Visão geral', icon: 'home' },
      { id: 'agenda', label: 'Agenda', icon: 'agenda' },
      { id: 'notifications', label: 'Notificações', icon: 'bell' },
    ],
  },
  {
    label: 'Cadastros',
    tabs: [
      { id: 'pets', label: 'Pets', icon: 'paw' },
      { id: 'customers', label: 'Clientes', icon: 'users' },
      { id: 'services', label: 'Serviços', icon: 'briefcase' },
      { id: 'team', label: 'Equipe', icon: 'users' },
      { id: 'packages', label: 'Pacotes', icon: 'package' },
    ],
  },
  {
    label: 'Negócio',
    tabs: [
      { id: 'cashflow', label: 'Financeiro', icon: 'wallet' },
      { id: 'reports', label: 'Relatórios', icon: 'chart' },
      { id: 'reviews', label: 'Avaliações', icon: 'star' },
      { id: 'info', label: 'Meu pet shop', icon: 'store' },
      { id: 'link', label: 'Link público', icon: 'link' },
      { id: 'referral', label: 'Indique e ganhe', icon: 'heart' },
      { id: 'subscription', label: 'Plano', icon: 'receipt' },
    ],
  },
]

type PetTabId = string

interface Props {
  shop: Shop
  onUpdate: () => void
  onSubscribe: SubscribeHandler
  subscribing: boolean
  subscribeError: string
}

/** Experiência profissional FIND PET — gestão de pet shop / banho e tosa. */
export function ProfessionalPet({
  shop,
  onUpdate,
  onSubscribe,
  subscribing,
  subscribeError,
}: Props) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [pendingReminders,setPendingReminders]=useState<string[]>([])
  const [reminderVersion,setReminderVersion]=useState(0)
  const onPendingChange=useCallback((ids:string[])=>setPendingReminders(previous=>previous.join(',')===ids.join(',')?previous:ids),[])
  const reminderChanged=()=>setReminderVersion(version=>version+1)
  const resourceTabs: ProfessionalTab[] = []
  if (shop.pet_business_type === 'veterinary_clinic' || shop.pet_business_type === 'mixed') {
    resourceTabs.push({ id: 'clinical', label: 'Consultas e vacinas', icon: 'stethoscope' })
  }
  if (shop.pet_business_type === 'pet_shop' || shop.pet_business_type === 'mixed') {
    resourceTabs.push({ id: 'inventory', label: 'Estoque', icon: 'package' })
  }
  const petTabGroups = resourceTabs.length
    ? [
        ...PET_TAB_GROUPS.slice(0, 2),
        { label: 'Recursos PET', tabs: resourceTabs },
        ...PET_TAB_GROUPS.slice(2),
      ]
    : PET_TAB_GROUPS
  const petTabs = petTabGroups.flatMap((group) => group.tabs)
  const raw = searchParams.get('aba') || 'overview'
  const activeTab: PetTabId = petTabs.some((t) => t.id === raw)
    ? (raw as PetTabId)
    : 'overview'

  const setTab = (tab: string) => setSearchParams({ aba: tab })

  return (
    <ProfessionalShell
      shop={shop}
      segment="pet"
      tabs={petTabs}
      tabGroups={petTabGroups}
      activeTab={activeTab}
      onTabChange={setTab}
      title={shop.name?.trim() || 'Meu Pet Shop'}
      subtitle="Gestão profissional para negócios PET"
    >
      <ConfirmationReminderBanner shopId={shop.id} refreshKey={reminderVersion} onPendingChange={onPendingChange} onOpen={bookingId=>setSearchParams({aba:'agenda',atendimento:bookingId})}/>
      {activeTab === 'notifications' && <NotificationsTab shopId={shop.id} />}
      {activeTab === 'overview' && (
        <PetOverview shopId={shop.id} businessType={shop.pet_business_type} onNavigate={setTab} />
      )}
      {activeTab === 'info' && <PetShopInfo shop={shop} onUpdate={onUpdate} />}
      {activeTab === 'team' && <PetTeam shopId={shop.id} />}
      {activeTab === 'services' && <PetServices shopId={shop.id} />}
      {activeTab === 'agenda' && <PetAgenda shopId={shop.id} shopName={shop.name} pendingReminderIds={pendingReminders} initialCustomerId={searchParams.get('novo') || undefined} focusBookingId={searchParams.get('atendimento') || undefined} onReminderUpdate={reminderChanged}/>}
      {activeTab === 'customers' && <CustomersTab shopId={shop.id} />}
      {activeTab === 'pets' && <PetsTab shopId={shop.id} />}
      {activeTab === 'packages' && <PackagesTab shopId={shop.id} />}
      {activeTab === 'cashflow' && <CashFlowTab shopId={shop.id} />}
      {activeTab === 'reports' && <ReportsTab shopId={shop.id} />}
      {activeTab === 'reviews' && <PetReviews shopId={shop.id} />}
      {activeTab === 'clinical' ? (
        <Suspense fallback={<p className="text-charcoal-muted">Carregando clínica...</p>}>
          <PetClinical shopId={shop.id} />
        </Suspense>
      ) : null}
      {activeTab === 'inventory' ? (
        <Suspense fallback={<p className="text-charcoal-muted">Carregando estoque...</p>}>
          <PetInventory shopId={shop.id} />
        </Suspense>
      ) : null}
      {activeTab === 'link' && <PetShopLink shop={shop} onUpdate={onUpdate} />}
      {activeTab === 'referral' && <ReferralTab shop={shop} onUpdate={onUpdate} />}
      {activeTab === 'subscription' && (
        <SubscriptionTab
          shop={shop}
          onUpdate={onUpdate}
          onSubscribe={onSubscribe}
          subscribing={subscribing}
          subscribeError={subscribeError}
        />
      )}
    </ProfessionalShell>
  )
}
