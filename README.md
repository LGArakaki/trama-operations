# TRAMA OPERATIONS (v1.0.1)

Sistema de gestão e controle operacional da **TRAMA**, desenvolvido como PWA instalável com armazenamento local estruturado em **IndexedDB**.

## Novidades da Versão v1.0.1

- **Service Worker seguro (`sw.js`):** Limpeza restrita ao prefixo exclusivo `trama-ops-` sem afetar caches de outras aplicações na mesma origem, com tratamento resiliente de falhas de cache.
- **Backup e restauração blindados:** Validação integral de schema, tipos, unicidade de IDs e integridade referencial antes de restaurar; resumo de registros por coleção; cópia de segurança prévia e transação única IndexedDB com rollback automático.
- **Integridade relacional e duplicidade:** `addUnique()` baseado na restrição nativa de chave primária (`ConstraintError`) do IndexedDB e verificação de existência de projetos/clientes vinculados.
- **Fluxo operacional:** Confirmação obrigatória ao reabrir etapa já concluída, preservação do histórico anterior e exigência de nova validação para reconcluir.
- **Indicadores:** Renomeação de "Taxa de Retrabalho" para **Taxa de Auditorias com Correção**.

## Estrutura de Arquivos (Pasta Única / Raiz)

Todos os arquivos residem na raiz para facilitar o deploy direto no GitHub Pages:
- `index.html`, `manifest.json`, `sw.js`, `README.md`
- `styles.css`, `responsive.css`
- `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`
- `validation.js`, `database.js`, `ui.js`, `dashboard.js`, `projects.js`, `clients.js`, `workflow.js`, `tasks.js`, `pending.js`, `audit.js`, `deliveries.js`, `indicators.js`, `backup.js`, `app.js`

## Regras de Transição do Fluxo Operacional (8 Etapas)

1. **Entrada** — Requer início e responsável antes de concluir.
2. **Diagnóstico** — Exige Etapa 1 concluída, início e responsável.
3. **Arquitetura** — Exige Etapa 2 concluída, início e responsável.
4. **Estruturação** — Exige Etapa 3 concluída, início e responsável.
5. **Roteamento** — Exige Etapa 4 concluída, início e responsável.
6. **Operação** — Exige Etapa 5 concluída, início e responsável.
7. **Auditoria** — Exige Etapa 6 concluída, ao menos 1 auditoria `Aprovado` e nenhuma pendência `Crítica` aberta.
8. **Conclusão** — Exige Etapa 7 concluída e ao menos 1 entrega marcada como `Concluída`.

## Publicação no GitHub Pages

1. Envie todos os arquivos para a raiz da branch `main` do repositório `trama-operations`.
2. Em **Settings > Pages**, selecione **Deploy from a branch** (`main`, pasta `/ (root)`) e salve.
3. Acesse `https://<seu-usuario>.github.io/trama-operations/`.
