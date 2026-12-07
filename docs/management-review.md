# Perfil do tutor e financeiro — entrega para revisão

Data: 07/12/2026. Base: `efc76680839b5de7afce30dd006e59e18d55c986`.

**Produção não alterada. Esta entrega está em desenvolvimento/revisão; não representa validação completa de todos os critérios de aceite.** Não houve migration hospedada, merge na main, alteração em pagamentos reais ou envio de mensagens. A autorização de produção será solicitada somente após resolver os bloqueios de validação descritos abaixo.

## Implementação

| Antes | Agora | Motivo |
|---|---|---|
| Lista completa de clientes e todos os pets carregados juntos | Lista paginada em 30, perfil individual | Evitar carregamento crescente com toda a base |
| Painel lateral com 30 atendimentos | Perfil com Resumo, Histórico, Pagamentos e Pets | Centralizar a consulta |
| Valores e histórico misturados | Indicadores, visitas, pacotes e ações hierarquizados | Facilitar leitura no celular |
| Financeiro centrado em uma lista extensa | Quatro indicadores, gráfico, origens, métodos, razão paginado e pendências | Explicar situação financeira |
| Pendências de agendamentos separadas dos pacotes | Lista conjunta, com pagamento parcial no mesmo contexto | Resolver a dívida sem criar outra venda |

### Perfil
Cabeçalho com nome/telefone/avatar, data de cadastro, pets e última visita. Edição dos dados existentes em modal. Quatro abas com suporte a teclado, históricos paginados e filtros por pet, serviço, status e datas. Atalhos utilizam PetAgenda, PetsTab e PackagesTab existentes: agendamento abre com tutor preenchido, pet abre no contexto correto, pacotes preservam o tutor e permitem voltar à lista completa. Pagamento reutiliza os RPCs datados existentes. Correção de data e auditoria reutilizam PaymentDateEditor.

Resumo reúne visitas concluídas em 90 dias, próximos atendimentos, frequência, dia mais frequente, ticket médio e pacotes ativos. Retorno é uma estimativa; não declara inatividade. Cards de pets mostram dados existentes, cuidados especiais e datas de última/próxima visita quando disponíveis. Pacotes mostram uso, saldo de sessões, validade e cobrança conhecida. Histórico de compras é separado de utilização de pacote.

### Financeiro
Hoje, semana, mês, mês anterior e intervalo personalizado. Datas em São Paulo. Recebido, despesas pagas e saldo realizado usam o período; A receber contém **todas** as pendências com cobrança conhecida. Não é lucro contábil. Gráfico agrupa por dia até 45 dias, semana até 180, mês acima disso; barras selecionáveis e valores acessíveis. Origem separa pacote, avulso e outras receitas. Métodos refletem apenas valores existentes. Paginação de 20 em movimentações e pendências, acesso ao tutor, recebimento parcial e WhatsApp sem envio automático. Nova despesa usa o mesmo razão com request ID único para recuperação sem duplicação.

### Componentes e arquitetura
`components/management`: Primitives, TutorProfile, TutorHistory, TutorPackages, Purchases, Receipts, ReceivePayment, FinanceCharts, ReturnInsights. `lib/management.ts`: tipos, períodos, datas e regra de retorno. Reutilizados Modal, DefaultAvatar, PaymentDateEditor, PetAgenda, PetsTab e PackagesTab. Fontes, cores e shell existentes mantidos.

## Banco de dados
Migration aditiva `20261207142656_management_read_models.sql`, **somente no código e no PostgreSQL isolado**:
- Views security_invoker `management_bookings`, `management_purchases`, `management_receipts`, `management_package_cards`.
- Funções security_invoker `tutor_summary`, `management_finance`, `management_returns`, `record_management_expense`.
- Índices por estabelecimento/tutor/pet/data e vínculos de recebimento.
- Nenhuma nova tabela, coluna pessoal ou cópia de pagamentos.
- RLS existente preservada. Projeções financeiras restringem acesso no banco a `is_shop_owner`, além das políticas do razão. Metadados financeiros de atendimentos são nulos para funcionários nas novas consultas.
- Reversão em `management-rollback.sql`: publicar frontend anterior antes de remover as novas consultas. Não apaga recebimentos nem cadastros.

## Regras de cálculo
- Visitas: status completed, data do atendimento até hoje, janela inclusiva hoje-89 a hoje. IDs não se multiplicam por relações com serviços/pets.
- Frequência: média dos intervalos entre datas distintas concluídas, histórico completo; mínimo três dias. Dia frequente: mínimo três dias e um vencedor único; empates não geram preferência.
- Retorno: última data + frequência média arredondada. Acima do habitual quando dias transcorridos > 1,5 × média. Esta é uma heurística documentada, não um diagnóstico de abandono.
- Próximos: data/hora no futuro, não concluídos/cancelados/não realizados, não arquivados.
- Pacote ativo: status ativo, sessões disponíveis e validade não expirada.
- Compras: amount_due do atendimento concluído e sale_amount da contratação. Não usar preço atual do catálogo. Uso coberto de pacote tem cobrança zero; extras efetivamente cobrados permanecem separados. Ticket: média das compras positivas com data conhecida nos últimos 90 dias.
- Pago/saldo: recebimentos do mesmo razão vinculados à compra; mesma origem no perfil e no financeiro. Saldos por compra não negativos, aritmética numeric no PostgreSQL e centavos no cálculo de saldo exibido.
- Recebido/despesas: cash_date existente; registros antigos sem paid_on usam data de registro **com aviso**. O gráfico exclui datas efetivas desconhecidas, sem inventá-las.

## Testes executados

| Camada | Resultado e alcance |
|---|---|
| Unitários/regressão disponíveis | 188 testes em 29 arquivos; inclui regras de data/frequência e contratos financeiros existentes |
| TypeScript/build | Build com `tsc -b` e Vite aprovado; aviso de tamanho de bundle já existente |
| Lint | 0 erros; 21 avisos preexistentes |
| PostgreSQL isolado/PGlite | Migration executada; formatos de colunas e políticas RLS lidos da produção; funções existentes de recebimento e utilização copiadas sem modificar sua lógica |
| Financeiro isolado | Atendimento pago total/parcial, quitação posterior, pacote parcial/total, repetição de request ID, uso repetido do mesmo pacote/atendimento sem nova sessão ou receita, correção auditada de data, limites de período pela data paga, precisão inválida rejeitada, despesa idempotente |
| Indicadores isolados | Vários pets, datas de visita deduplicadas, cancelado/não realizado excluído, legado desconhecido explícito, próximos e pacote ativo, fontes e totais perfil/geral correspondentes |
| Segurança isolada | Proprietário, funcionário operacional sem financeiro, outro proprietário, identificador de outro estabelecimento e acesso anônimo |
| Volume isolado | Tutor com 1.001 atendimentos; totais completos e duas páginas sem IDs repetidos. Execução observada em aproximadamente 212 ms no WASM; não é benchmark de produção |
| Chromium/Playwright | 320, 360, 375, 390, 393, 414, 430, 768, 1024, 1440 px: quatro abas, modal de recebimento parcial, filtros, ausência de overflow horizontal; capturas em 390/1440 |
| Estados/UI | Vazio, histórico insuficiente, erro sem valores zerados, bloqueio financeiro sem consultar endpoints financeiros, abertura do agendamento existente com tutor pré-selecionado |

**Distinção importante:** UI usa respostas interceptadas com dados sintéticos; o banco é validado separadamente. Isto não equivale a E2E conectado ao Supabase hospedado. A estrutura de teste reproduz as tabelas necessárias e as políticas reais, mas não todo o ambiente Supabase/Auth/Storage/Edge Functions.

## Evidências visuais

| Tela | Celular | Desktop |
|---|---|---|
| Resumo | [390 px](management-screenshots/resumo-390.png) | [1440 px](management-screenshots/resumo-1440.png) |
| Histórico | [390 px](management-screenshots/historico-390.png) | [1440 px](management-screenshots/historico-1440.png) |
| Pagamentos | [390 px](management-screenshots/pagamentos-390.png) | [1440 px](management-screenshots/pagamentos-1440.png) |
| Pets | [390 px](management-screenshots/pets-390.png) | [1440 px](management-screenshots/pets-1440.png) |
| Financeiro | [390 px](management-screenshots/financeiro-390.png) | [1440 px](management-screenshots/financeiro-1440.png) |
| Recebimento | [390 px](management-screenshots/recebimento-390.png) | [1440 px](management-screenshots/recebimento-1440.png) |

## Problemas encontrados e corrigidos
Histórico truncado sem navegação; consultas sem proteção contra resposta antiga; falta de contexto ao iniciar agendamento pelo tutor; CPF/e-mail/endereço inexistentes no cadastro não devem aparecer como campos vazios; distinção entre reversão de sessão e estorno financeiro; necessidade de não dar acesso financeiro ao funcionário operacional. Nos testes, corrigidos erro de alias SQL, importação duplicada de data e seleção de botão antes do carregamento na própria rotina de teste.

## Limitações e bloqueios reais de aceite
1. Falta E2E integrado em Supabase de homologação: cadastro/edição real, finalização de atendimento, nova contratação/renovação, fluxo externo e regressão completa de Auth/convites. Nenhuma conta real foi criada para esta revisão.
2. Auditoria PWA executada em Chromium mobile local: sem manifesto, sem service worker e recarga offline falhou. Instalação, modo instalado e atualização de PWA não aprovados. Safari físico e WebKit continuam não testados; Chromium em viewport de iPhone não comprova Safari.
3. O modelo atual não tem transação de reembolso/anulação financeira nem identifica formalmente renovação. Não se inventou essa informação: cancelamento operacional de pacote não apaga dívida existente, e estorno de sessão não é dinheiro devolvido. Um módulo de estorno financeiro exigiria decisão própria e validação contábil adicional.
4. Compras antigas sem amount_due/sale_amount ficam fora dos totais de compras conhecidas, com contagem explícita. Recebimentos históricos continuam no razão, sem reescrever datas. Não se deve chamar esses totais de reconstrução completa do passado.
5. Pacotes do perfil têm paginação de 10 e filtro Ativos/Todos; a consulta inicial não carrega contratos antigos. O indicador conta todos. Renovação abre o fluxo existente com modelo/tutor/pet selecionados e exige confirmação da venda.
6. Cadastro não contém CPF, e-mail, endereço ou foto de tutor; não foram criadas colunas sem necessidade. O módulo de estoque existente não registra vendas vinculadas ao tutor; produtos não foram inventados no histórico de compras.
7. Datas de vencimento de dívida e observações de pagamentos não existem no razão atual. São exibidas apenas informações disponíveis.
8. Nenhuma consulta mutável nem teste de autorização foi executado contra dados de clientes em produção. A inspeção hospedada foi somente leitura de código/esquema/políticas.

## Reprodução
`npm ci`; `npx playwright install chromium`; `npm test`; `npm run build`; `npm run lint`; `npm run test:management:db`; `npm run test:management:ui`.
O runner de UI inicia o Vite com `stub.supabase.test`, intercepta a API e usa sessão sintética; não utiliza credenciais reais. O teste de banco usa memória isolada, não precisa de senha do Supabase.

## Revalidação em 07/12/2026 e auditoria PWA

- 188 testes em 29 arquivos passaram novamente; build/TypeScript passou; lint sem erros, com 21 avisos preexistentes.
- Banco isolado: todas as verificações de pagamentos, idempotência, datas, pacotes, legado, permissões e isolamento passaram novamente. Consulta de 1.001 atendimentos observada em 192 ms, sem representar benchmark de produção.
- Playwright Chromium: as dez larguras de 320 a 1440 px passaram novamente, incluindo abas, filtros e modal de pagamento; API interceptada, não E2E hospedado.
- `node tests/management/pwa.cjs`: auditoria local, sem acesso ao Supabase real. Contexto seguro, manifesto ausente, metadado Apple standalone ausente, zero service workers e display-mode standalone falso. Recarga online passou; recarga offline falhou.
- Resultado PWA: **não aprovado**. Não houve instalação real, execução instalada, validação de atualização entre versões nem teste de Safari/iPhone físico. A ausência de manifesto não impede necessariamente um atalho manual no iPhone; esse atalho não foi testado.
- O script é diagnóstico e termina normalmente mesmo quando relata recursos ausentes; exit code zero não significa PWA aprovado.
- Nenhum recurso de cache offline foi introduzido, nenhuma migration foi aplicada ao banco hospedado e produção permanece inalterada. Aceite completo segue pendente do E2E em homologação e do dispositivo real.
