# Procedimento — 15 leads diários

Executado e validado em 08/12/2026. Planilha e regras de texto: ver contexto privado (fora do Git) e a aba "LEIA ANTES — padrão leads" da própria planilha, que deve ser lida a cada rodada.

1. Ler a aba "LEIA ANTES — padrão leads".
2. Ler a aba "Exclusão cumulativa" inteira (A:F). Pela API, pedidos grandes são salvos em arquivo; usar isso para guardar um snapshot JSON.
3. Pesquisar mais candidatos que o necessário (banho e tosa no estado de SP, celular comercial publicado em diretório, site, matéria local ou perfil). Guardar a URL pública de cada número. Nada inventado.
4. Rodar `python3 -I scripts/leads/dedup.py snapshot.json candidatos.json`. Ele normaliza telefone (remove +55, pontuação), compara nome, núcleo do nome e número contra todo o histórico e dentro da própria rodada. Revisar também alias parecidos à mão.
5. Escrever as mensagens: começam com "oi, tudo bem?" e uma pergunta concreta sobre a operação, variando o tema. Respeitar as proibições da aba LEIA ANTES.
6. Registrar na planilha (append): nome, número só com dígitos, "Contatado — envio presumido conforme orientação do usuário", data, "SIM", observação com cidade e URL.
7. Reler as linhas escritas. Só então entregar.
8. Entregar uma página com LEAD 01–15 e três botões separados (Nome, Número, Texto).
9. Se não houver 15 válidos, entregar os que houver, dizer quantos faltam e por quê. Nunca dizer 15/15 sem 15.

Falha de escrita: reler a planilha antes de tentar de novo, para não duplicar.
