# Histórico de decisões

Legenda: **[confirmado]** visto no código/Git · **[histórico]** relato do contexto migrado, não verificado.

## Produto
- [confirmado] Foco exclusivo no segmento pet (README).
- [histórico] Começou como FIND para barbearias (jul/2026); virou multi-tenant de serviços e depois PET.
- [histórico] Preço informado em nov/2026: R$60/mês, trial de 30 dias sem cartão, sem cobrança automática. R$79 apareceu só numa projeção hipotética; não é mudança de preço.
- [confirmado] Configuração guiada antiga removida (`SetupChoice`, `ProfessionalOnboarding`) — docs/transformation-status.md, 26/10.
- [confirmado] Onboarding: salvar ao continuar e rascunhos persistentes — commit `1faffd0` (26/11).
- [confirmado] Comprovante pelo WhatsApp com opção texto ou imagem — commit `8e7dc9e` (26/11).
- [confirmado] Datas reais de pagamento auditáveis — PR #43 (12/11).
- [confirmado] Gestão de tutores e financeiro centralizada + PWA — PR #45 (07/12).
- [histórico] Preço e duração por porte priorizados em 30/11 (ex.: pequeno R$50/45 min, médio R$70/60 min, grande R$90/90 min).
- [histórico] Daniel autorizou publicar a opção "só mensagem vs comprovante com imagem" sem testar Google. Isso não autoriza futuras publicações sem teste.

## Marketing
- [confirmado] Diagnóstico de funil sem dados pessoais e modo `?onefind_test=1` — docs/marketing-funnel-operations.md.
- [histórico] Auditoria Meta de 11/11: campanhas 04/04B/04C pausadas; R$119,79, 148 cliques, 125 visualizações do site, zero cadastros reais. Recomendação: manter pausa, corrigir observabilidade, eventual novo teste limitado a R$25 (não autorizado).
- [histórico] CompleteRegistration só após criação real; StartTrial só com entitlement real.

## Prospecção
- [histórico] 15 leads/dia, seg–sáb 9h30, nunca domingo. WhatsApp nunca enviado automaticamente; Daniel envia.
- [histórico] 30/11: removida a distinção "mandou mensagem sim/não". Todo lead entregue é registrado como contatado.
- [histórico] 03/12: tarefa antiga desativada por falhas de entrega e registro.
- [confirmado] 08/12: rodada executada pelo Claude, 15 leads registrados nas linhas 788–802 da aba Exclusão cumulativa e relidos.
