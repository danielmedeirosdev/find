# Pendências (08/12/2026)

## Infra e verificação
- [ ] Confirmar commit em produção (Vercel `find`) e estado do Supabase `znjgmtkmweujzitgwhos` (exige login do Daniel).
- [ ] Rodar `npm ci`, `npm test`, `npm run lint`, `npm run build` e Playwright no estado atual de `main`.
- [ ] Decidir onde roda a tarefa diária dos 15 leads (ver leads-procedimento.md). Não deixar duas automações rodando ao mesmo tempo; a antiga só pode ser desligada com autorização do Daniel.
- [ ] Gerar `git bundle` do histórico completo no computador do Daniel (backup).

## Produto [histórico, conferir no código antes]
- [ ] 01/12: botão "Continuar com Google" não clicável — investigar DOM, overlay, OAuth, CSP e logs sem assumir causa.
- [ ] Horários diferentes por dia; impedir horários passados (há `tests/e2e/past-slots.spec.ts`, verificar cobertura).
- [ ] Diferenciar reserva vs atendimento real; lembretes X horas antes.
- [ ] Extras fora do pacote: falha reproduzida em 30/11; não anunciar antes de corrigir.
- [ ] Financeiro: relatório por data real de pagamento, recebimento de pacote com pagador.
- [ ] Painel mobile-first, formulário interno mais simples, FAQ.
- [ ] Acesso administrativo (criar/editar estabelecimento, link de ativação) com permissões rígidas.

## Comercial
- [ ] Recuperar prints originais de clientes e do chat "Responder Lead" para validar dores.
- [ ] Follow-up único dois dias após o primeiro contato (regra histórica).
