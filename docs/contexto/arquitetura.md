# Arquitetura — inspeção do repositório em 08/12/2026

Fonte: clone de `main` em `f7a4628` (07/12/2026). 276 commits em `main`, 377 em todas as branches, 61 branches remotas. Primeiro commit `a5e6d20` (06/07/2026, "primeira versão do FIND").

## Frontend (`src/`)
- `pages/public/` — página pública da loja, agendamento, política de privacidade.
- `pages/dashboard/tabs/` — Agenda, CashFlow, Customers, Notifications, Overview, Packages, Pets, Referral, Reports, Reviews, Services, ShopInfo, ShopLink, Subscription, TeamSchedule.
- `lib/` — regras de negócio: booking, finance, financialPeriod, payments, servicePricing, packageSearch, receiptShare, onboarding, analytics, attribution, funnelEvents, asaas-billing, subscriptionBilling, adoption, referral, pwa, google/oauth.
- `components/management/` — telas de gestão (tutores, financeiro).

## Backend (`supabase/`)
- 91 migrations (`001_schema.sql` até as datadas de dez/2026). Existem dois arquivos com prefixo `010_`; respeitar a ordem do projeto.
- Edge Functions: apply-referral-reward, asaas-webhook, assisted-setup-worker, check-subscription, create-assisted-shop, create-subscription, expire-trials, heal-pet-services, manage-subscription, provision-staff-access, send-reminders. Compartilhados em `_shared/` (asaas, cors, entitlement).
- Publicação das funções: `scripts/deploy-functions.sh` (não cria secrets).

## Testes
- Unitários: `src/lib/__tests__`, `supabase/functions/tests`.
- E2E Playwright: `tests/e2e` (agenda, assisted-setup, booking, billing expirado, pagamentos flexíveis, horários passados, recuperação de pagamento, pet shop etc.), `tests/management`, `tests/ui`.
- Último relatório versionado de validação completa: `docs/transformation-status.md` (26/10/2026). Os testes **não** foram executados nesta migração.

## Documentos já existentes em `docs/`
adoption-monitoring, assisted-integration, finance-payment-dates, initial-setup-review, management-audit, management-review, management-rollback.sql, marketing-funnel-operations, marketing-story, pet-duration-audit, receipt-sharing, responsible-contact, transformation-status.

## Ainda não verificado
- Qual commit está em produção na Vercel e se o Supabase está ativo — exige login do Daniel.
- Se as branches abertas (ex.: `feature/initial-setup-review`) foram todas mescladas.
