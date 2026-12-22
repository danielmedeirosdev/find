# ONEFIND — instruções para o Claude

Leia este arquivo inteiro antes de qualquer tarefa neste repositório.

## O que é
ONEFIND (onefind) é um SaaS multi-tenant para banho e tosa e pet shops. Começou como FIND para barbearias; hoje o foco comercial é 100% PET. Site: https://www.onefind.com.br. Repositório: danielmedeirosdev/find, branch `main`.

## Fontes de verdade (nessa ordem)
1. O código e o histórico Git deste repositório.
2. Supabase de produção (`znjgmtkmweujzitgwhos`) e projeto Vercel `find`, consultados com credenciais do próprio Daniel.
3. Os documentos em `docs/` (escritos durante o desenvolvimento).
4. `docs/contexto/` — contexto migrado de outro assistente. Tudo marcado **[histórico]** é relato não verificado; confirme antes de agir.

Não reconstrua funcionalidades que já existem. Antes de mudar algo: `git status`, `git log`, ler o código envolvido, as migrations e o doc correspondente em `docs/`.

## Regras de conduta (pedidas pelo Daniel)
- Execute em vez de responder com planos, promessas ou desculpas. Quando ele autoriza uma tarefa, faça todos os passos possíveis e entregue o resultado.
- Nunca diga que executou, testou, registrou, publicou ou fez deploy sem verificar (reler a planilha, rodar o teste, conferir o deploy). Nunca chame uma lista vazia ou parcial de concluída.
- Diferencie: hipótese, relato de cliente, inspeção de código, teste em produção e resultado comercial.
- Não invente telefone, fonte, métrica, depoimento, commit ou status.
- Se algo falhar, tente uma alternativa segura e diga exatamente o que faltou.
- Histórico de conversa não autoriza operação destrutiva. Sem `reset --hard`, `push --force`, exclusão de contas ou dados reais sem pedido explícito.
- Não copie credenciais para arquivos nem logs. Não exponha dados de clientes. Contexto pessoal e dados comerciais sensíveis ficam fora do Git.
- Português brasileiro natural. Texto comercial curto, sem travessões artificiais, elogios genéricos ou linguagem publicitária.

## Stack (confirmado no código em 08/12/2026)
React 19 + TypeScript + Vite 6 + Tailwind 4 + React Router 7; Supabase (Postgres, Auth, RLS, Edge Functions); pagamentos Asaas; Vitest e Playwright; deploy na Vercel. Detalhes em `docs/contexto/arquitetura.md`.

## Comandos
```bash
npm ci && npm test && npm run lint && npm run build
npx playwright test   # exige .env.local e conta QA em /tmp (ver docs/transformation-status.md)
```
Valide mobile em 320–430 px. Use lojas fictícias e isoladas para testes.

## Integração assistida
Para configurar estabelecimento e gerar link de ativação: `docs/assisted-integration.md` e `AGENTS.md`. Use `public.submit_assisted_setup`; não crie outra conta administrativa.

## Tarefa diária: 15 leads
Procedimento em `docs/contexto/leads-procedimento.md`; deduplicação em `scripts/leads/dedup.py`. Regras comerciais e IDs da planilha ficam no contexto privado (fora do Git).

## Mais contexto
- `docs/contexto/decisoes.md` — histórico de decisões
- `docs/contexto/pendencias.md` — o que está aberto
