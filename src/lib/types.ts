export type SubscriptionStatus = 'trial' | 'active' | 'blocked'
export type ShopSegment = 'barbershop' | 'pet'
export type PetBusinessType =
  | 'grooming'
  | 'veterinary_clinic'
  | 'pet_shop'
  | 'daycare_boarding'
  | 'dog_walker'
  | 'training'
  | 'mixed'
  | 'other'
export type PetOnboardingMode = 'self_service' | 'guided'
export type PetSize = 'pequeno' | 'medio' | 'grande'

export interface Shop {
  id: string
  owner_user_id: string
  name: string
  slogan: string | null
  address: string | null
  phone: string | null
  hours_text: string | null
  description?: string | null
  cpf_cnpj: string | null
  asaas_subscription_id?: string | null
  asaas_customer_id: string | null
  subscription_status: SubscriptionStatus
  trial_ends_at: string | null
  complimentary_until?: string | null
  onboarding_completed?: boolean
  pet_business_type?: PetBusinessType | null
  pet_onboarding_mode?: PetOnboardingMode | null
  pet_setup_help_requested_at?: string | null
  logo_url?: string | null
  slug?: string | null
  segment?: ShopSegment
  created_at: string
}

/** Fields intentionally exposed by the public_shops projection. */
export type PublicShop = Pick<
  Shop,
  | 'id'
  | 'name'
  | 'slogan'
  | 'address'
  | 'phone'
  | 'hours_text'
  | 'description'
  | 'subscription_status'
  | 'logo_url'
  | 'slug'
  | 'segment'
  | 'created_at'
>

export interface ShopPhoto {
  id: string
  shop_id: string
  url: string
  sort_order: number
  created_at: string
}

export interface Service {
  id: string
  shop_id: string
  name: string
  price: number
  duration_minutes: number
  is_active?: boolean
}

export interface Barber {
  can_manage_operations?: boolean
  id: string
  shop_id: string
  name: string
  photo_url?: string | null
  role?: string | null
  specialty?: string | null
  commission_percent?: number | null
  /** Linked auth user for staff panel login (set only via edge function). */
  user_id?: string | null
}

/** Public professional profile without commission or linked auth user id. */
export type PublicBarber = Pick<Barber, 'id' | 'shop_id' | 'name' | 'photo_url' | 'role'>

export type BookingStatus =
  | 'scheduled'
  | 'confirmed'
  | 'in_progress'
  | 'awaiting_payment'
  | 'completed'
  | 'no_show'
  | 'cancelled'
export type PaymentMethod = 'pix' | 'cartao' | 'dinheiro'

export interface BarberSchedule {
  id: string
  barber_id: string
  day_of_week: number
  is_active: boolean
  start_time: string
  end_time: string
}

export interface Client {
  id: string
  name: string
  phone: string | null
  created_at: string
}

export type ReviewStatus = 'awaiting' | 'reviewed' | 'unavailable'

export interface Booking {
  id: string
  shop_id: string
  barber_id: string
  client_id: string | null
  client_name: string
  client_phone: string
  date: string
  time: string
  status?: BookingStatus
  payment_method?: PaymentMethod | null
  completed_at?: string | null
  review_status?: ReviewStatus | null
  pet_id?: string | null
  shop_customer_id?: string | null
  amount_due?: number | null
  duration_minutes?: number | null
  customer_package_id?: string | null
  notes?: string | null
  quoted_amount?: number | null
  services_amount?: number | null
  package_base_services_amount?: number | null
  discount_amount?: number
  extras_amount?: number
  pet_transport_requested?: boolean
  pet_transport_fee?: number
  pet_transport_address?: string | null
  pet_transport_notes?: string | null
  confirmation_reminder_minutes?: 30 | 60 | 120 | 1440 | null
  confirmation_reminder_sent_at?: string | null
  created_at: string
}

export interface Review {
  id: string
  booking_id: string
  shop_id: string
  barber_id: string
  client_id: string
  rating: number
  comment: string | null
  created_at: string
  updated_at: string
}

export interface RatingStats {
  avg_rating: number
  review_count: number
  star_5: number
  star_4: number
  star_3: number
  star_2: number
  star_1: number
}

export interface BarberRatingStats extends RatingStats {
  barber_id: string
  shop_id: string
}

export interface ShopRatingStats extends RatingStats {
  shop_id: string
}

export interface ReviewPublic extends Review {
  barbers?: Pick<Barber, 'id' | 'name' | 'photo_url'> | null
}

export interface ShopCustomer {
  id: string
  shop_id: string
  name: string
  phone: string
  notes: string | null
  created_at: string
}

export interface Pet {
  id: string
  shop_id: string
  customer_id: string
  name: string
  photo_url: string | null
  species: string
  breed: string | null
  size: PetSize
  weight_kg: number | null
  birth_date: string | null
  sex: 'macho' | 'femea' | null
  notes: string | null
  behavior: string | null
  special_needs: string | null
  allergies: string | null
  preferences: string | null
  last_visit: string | null
  recommended_frequency_days: number | null
  next_recommended_visit: string | null
  preferred_professional_id: string | null
  created_at: string
  shop_customers?: ShopCustomer
}

export interface ServiceBarber {
  service_id: string
  barber_id: string
  shop_id: string
  created_at?: string
}

export type ServiceCustomFieldType = 'single_choice' | 'text'
export interface ServiceCustomField { id: string; shop_id: string; service_id: string; label: string; field_type: ServiceCustomFieldType; required: boolean; sort_order: number }
export interface ServiceCustomFieldOption { id: string; shop_id: string; field_id: string; label: string; price_delta: number; sort_order: number }
export interface ServiceWeekdayDiscount { service_id: string; shop_id: string; day_of_week: number; discount_percent: number }
export interface ServicePetTransport {
  service_id: string
  shop_id: string
  enabled: boolean
  fee: number
  pricing_mode: 'quote' | 'fixed'
}
export interface CustomFieldAnswerInput { field_id: string; option_id?: string | null; value?: string | null }
export interface BookingCustomFieldAnswer { id: string; booking_id: string; shop_id: string; field_id: string | null; field_label: string; answer: string; price_delta: number }

export interface BarberTimeOff {
  id: string
  shop_id: string
  barber_id: string
  starts_on: string
  ends_on: string
  start_time: string | null
  end_time: string | null
  reason?: string | null
  created_at?: string
}

export interface ShopClosure {
  id: string
  shop_id: string
  starts_on: string
  ends_on: string
  label: string
  created_at?: string
}

/** Data avulsa em que o estabelecimento abre fora da escala semanal. */
export interface ShopExtraOpening {
  id: string
  shop_id: string
  opens_on: string
  start_time: string
  end_time: string
  label: string
  created_at?: string
}

export interface PetConsultation {
  id: string
  shop_id: string
  pet_id: string
  veterinarian_id: string | null
  consultation_date: string
  weight_kg: number | null
  notes: string | null
  return_date: string | null
  created_at: string
  pets?: Pick<Pet, 'id' | 'name'>
  barbers?: Pick<Barber, 'id' | 'name'> | null
}

export interface PetVaccination {
  id: string
  shop_id: string
  pet_id: string
  vaccine_name: string
  administered_on: string | null
  next_due_date: string | null
  veterinarian_name: string | null
  notes: string | null
  created_at: string
  pets?: Pick<Pet, 'id' | 'name'>
}

export interface InventoryProduct {
  id: string
  shop_id: string
  name: string
  sku: string | null
  cost_price: number
  sale_price: number
  quantity: number
  minimum_stock: number
  active: boolean
  created_at: string
  updated_at: string
}

export interface ServiceSizeRule {
  id: string
  service_id: string
  size: PetSize
  duration_minutes: number
  price: number | null
}

export interface FinancialTransaction {
  paid_on?: string | null
  cash_date?: string
  customer_package_id?: string | null
  customer_name?: string | null
  pet_name?: string | null
  service_name?: string | null
  booking_date?: string | null
  payment_status?: string | null
  barber_id?: string | null
  id: string
  shop_id: string
  booking_id: string | null
  type: 'entrada' | 'saida'
  description: string
  amount: number
  payment_method: string | null
  created_at: string
}

export interface PublicBookingSlot {
  shop_id: string
  barber_id: string
  date: string
  time: string
  duration_minutes?: number
}

export interface BookingConfirmationState {
  shopId?: string
  shopName: string
  shopAddress: string | null
  shopPhone: string | null
  barberName: string
  date: string
  time: string
  clientName: string
  clientPhone: string
  services: Service[]
  petName?: string
  petSize?: string
  durationMinutes?: number
  notes?: string
  quotedAmount?: number
  discountAmount?: number
  extrasAmount?: number
  petTransportRequested?: boolean
  petTransportFee?: number
  petTransportAddress?: string
}

export interface BookingService {
  booking_id: string
  service_id: string
}

export interface BookingWithDetails extends Booking {
  shop_customers?: Pick<ShopCustomer, 'name' | 'phone'> | null
  barbers?: Pick<Barber, 'name'> & Partial<Omit<PublicBarber, 'name'>>
  shops?: Shop
  pets?: Pet
  booking_pets?: Array<{ pet_id: string; pets: Pet }>
  booking_services?: Array<{
    service_id: string
    services: Service
  }>
  booking_custom_field_answers?: BookingCustomFieldAnswer[]
}

export interface ServicePackage {
  id: string
  shop_id: string
  name: string
  description: string | null
  total_sessions: number
  price: number
  validity_days: number | null
  active: boolean
  created_at: string
}

export type CustomerPackageStatus = 'active' | 'exhausted' | 'expired' | 'cancelled'

export interface CustomerPackage {
  id: string
  shop_id: string
  package_id: string
  customer_id: string
  pet_id: string
  total_sessions: number
  used_sessions: number
  expires_at: string | null
  status: CustomerPackageStatus
  created_at: string
  service_packages?: ServicePackage
  pets?: Pick<Pet, 'id' | 'name' | 'size' | 'photo_url'>
  shop_customers?: Pick<ShopCustomer, 'id' | 'name' | 'phone'>
}

export interface PackageUsage {
  id: string
  customer_package_id: string
  booking_id: string | null
  note: string | null
  used_at: string
  created_at: string
  reversed_at: string | null
  reversed_by: string | null
}

export interface AppNotification {
  id: string
  shop_id: string
  audience: 'owner' | 'customer'
  kind: string
  title: string
  body: string | null
  booking_id: string | null
  read_at: string | null
  created_at: string
}

export interface NoShowPolicy {
  shop_id: string
  enabled: boolean
  hours_before: number
  fee_amount: number
  terms_text: string
  terms_version: string
  updated_at: string
}

export interface TermsAcceptance {
  id: string
  shop_id: string
  booking_id: string | null
  shop_customer_id: string | null
  phone: string
  policy_version: string
  terms_text: string
  fee_amount: number
  hours_before: number
  accepted_at: string
  payment_provider_reference: string | null
}

export interface PaymentMethodReference {
  id: string
  shop_id: string
  shop_customer_id: string | null
  customer_phone: string | null
  provider: string
  provider_customer_ref: string | null
  provider_payment_method_ref: string
  brand: string | null
  last4: string | null
  created_at: string
}

export const DAY_NAMES = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const

export const PET_SIZES: { value: PetSize; label: string }[] = [
  { value: 'pequeno', label: 'Pequeno' },
  { value: 'medio', label: 'Médio' },
  { value: 'grande', label: 'Grande' },
]

export const SUBSCRIPTION_PRICE = 60

export type BillingType = 'PIX' | 'CREDIT_CARD'
export type SubscribeHandler = (billingType: BillingType, cpfCnpj?: string) => void
