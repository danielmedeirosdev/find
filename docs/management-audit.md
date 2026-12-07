# Gestão e perfil do tutor — auditoria 07/12/2026

Base remota confirmada: efc76680839b5de7afce30dd006e59e18d55c986. Trabalho isolado; sem publicação ou alteração de dados de produção.

## Estrutura existente
React 19, Vite, TypeScript, Tailwind; ProfessionalPet organiza abas por query string. StaffProfessional tem navegação própria. Componentes Modal, EmptyState, DefaultAvatar, PaymentDateEditor e fluxos PetAgenda, PetsTab, PackagesTab serão reutilizados. Tema preto/carvão/dourado e fonte Onefind Sans mantidos.

shop_customers possui nome, telefone, observações e data de cadastro; não possui CPF, foto, e-mail ou endereço. pets possui foto, porte, nascimento, preferências, alergias e cuidados. bookings vincula shop_customer_id, pet_id e booking_pets (vários pets), booking_services e profissional. customer_packages vincula tutor/pet/modelo, total/uso/validade e sale_amount/sold_at. package_usages preserva uso e reversão operacional.

financial_transactions é o razão de recebimentos/despesas; financial_receipts é projeção security_invoker, com uma linha por transação. paid_on é data efetiva; cash_date preserva fallback histórico explicitamente rotulado. amount_due e sale_amount preservam valores de vendas sem usar preços atuais do catálogo. Funções receive_*_payment_dated têm autorização, locks, saldo e chave de idempotência. Não criar outro razão nem gravar métricas derivadas.

## Limitações verificadas
- Clientes carrega todos os tutores/pets, histórico limitado a 30 e sem erro ou proteção de corrida.
- Financeiro carrega razão paginado mas apresenta lista inteira e não reúne pacotes nas pendências.
- Não há registro financeiro estruturado de estorno/cancelamento, nem distinção crédito/débito: métodos atuais pix/cartao/dinheiro. Reversão de sessão não é reembolso. Não inferir reembolso pelo texto.
- Pacotes antigos podem não ter sale_amount; agendamentos antigos podem não ter amount_due. Valores desconhecidos devem ser indicados, nunca reconstruídos pelo preço atual.
- RLS permite funcionários ler agenda e cadastros da própria loja. Gerenciar operação não concede financeiro. financial_transactions e funções financeiras são owner-only. Nova projeção deve filtrar no banco e não entregar totais a funcionários.
- Há valores de orçamento nas linhas operacionais já visíveis a staff; não ampliar essa exposição com novos agregados financeiros.
- Uso de pacote não cria venda; extras cobrados no atendimento são independentes.

## Decisões
Consultas agregadas no banco para resumo, histórico paginado sob demanda; projeção compartilhada de compras usa fontes existentes. Datas de visita são datas de atendimento concluído; vários pets no mesmo dia contam como um dia para frequência. Indicadores de 90 dias excluem futuro/cancelado. Preferência só com pelo menos três dias e líder único. Estimativa só após três dias distintos; intervalo médio e atraso acima de 1,5 vez esse intervalo, claramente estimativo.

## Validação
Preparar PostgreSQL isolado e navegador com dados sintéticos. Nenhum teste de mutação em lojas reais. Testes de UI simulados não equivalem a E2E Supabase hospedado. Resultados e limitações serão registrados após execução.
