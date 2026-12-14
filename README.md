# TRAMA OPERATIONS (v1.0.4)

Sistema de gestão e controle operacional da **TRAMA**, desenvolvido como PWA instalável com armazenamento local estruturado em **IndexedDB**.

## Novidades da Versão v1.0.4

- **Revalidação abrangente de etapas posteriores (`workflow.js`, `validation.js`):** Ao reabrir uma etapa concluída, todas as etapas posteriores já iniciadas ou concluídas (`concluida`, `em_andamento` e `bloqueada`) são marcadas como `revalidacao_pendente`, preservando o histórico anterior sem duplicar registros em etapas já pendentes e mantendo etapas `nao_iniciada` intactas.
- **Proteção definitiva na camada de dados (`database.js`, `validation.js`):** `DB.putRecord` e `DB.addUnique` em `workflow_stages` validam automaticamente responsável, data de início, dependências anteriores, ausência de pendências de revalidação e critérios específicos de Auditoria (Etapa 7) e Conclusão (Etapa 8), impedindo que gravações diretas contornem as regras operacionais.
- **Atomicidade na reabertura de etapas (`database.js`, `workflow.js`):** Nova operação `DB.putWorkflowStagesAtomic` utilizando transação única `readwrite` no IndexedDB para gravar a etapa reaberta, todas as etapas afetadas e o log de atividade. Em caso de falha, todas as alterações da operação são revertidas automaticamente.
- **Versão centralizada (`version.js`):** Atualização única para `1.0.4` refletida na interface, `sw.js`, `database.js` e compatibilidade de backups (`1.0.0`–`1.0.3` aceitos).

## Estrutura de Arquivos (Pasta Única / Raiz)

Todos os arquivos residem na raiz para facilitar o deploy direto no GitHub Pages:
- `index.html`, `manifest.json`, `sw.js`, `version.js`, `README.md`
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
2. Em **Settings > Pages**, confirme **Deploy from a branch** (`main`, pasta `/ (root)`).
3. Ao acessar `https://<seu-usuario>.github.io/trama-operations/`, clique em **"Atualizar agora"** caso o banner de atualização do PWA seja exibido.
