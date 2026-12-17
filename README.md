# TRAMA OPERATIONS (v1.0.6)

Sistema de gestão e controle operacional da **TRAMA**, desenvolvido como PWA instalável com armazenamento local estruturado em **IndexedDB**.

## Novidades da Versão v1.0.6

- **Compatibilidade rigorosa de versões (`validation.js`):** `checkBackupCompatibility()` passa a validar explicitamente `appVersion`, `schemaVersion` e `dbVersion`, rejeitando divergências silenciosas entre `appVersion` e `schemaVersion` (exceto migrações explícitas válidas com `migratedFrom`), além de bloquear versões desconhecidas, futuras ou com `dbVersion` incompatível.
- **Histórico obrigatório a partir da v1.0.5 (`validation.js`):** Em backups `>= 1.0.5`, `history` é obrigatório (array válido com `action` e `at`) tanto em `projects` quanto em `workflow_stages`, impedindo a ausência silenciosa do campo. Backups legados (`1.0.0`–`1.0.4`) recebem apenas adaptações documentadas sem inventar registros históricos.
- **Integridade oficial das oito etapas (`validation.js`):** Além da quantidade (8), ausência de ordens duplicadas e vínculo ao projeto, a validação de backup confirma se `key` e `name` correspondem exatamente à definição oficial de cada uma das 8 etapas (Entrada, Diagnóstico, Arquitetura, Estruturação, Roteamento, Operação, Auditoria e Conclusão).
- **Versão centralizada (`version.js`):** Atualização única para `1.0.6` refletida em `app.js`, `database.js`, `validation.js`, `sw.js` e `README.md`.

## Estrutura de Arquivos (Pasta Única / Raiz)

Todos os arquivos residem na raiz para facilitar o deploy direto no GitHub Pages:
- `index.html`, `manifest.json`, `sw.js`, `version.js`, `README.md`
- `styles.css`, `responsive.css`
- `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`
- `validation.js`, `database.js`, `ui.js`, `dashboard.js`, `projects.js`, `clients.js`, `workflow.js`, `tasks.js`, `pending.js`, `audit.js`, `deliveries.js`, `indicators.js`, `backup.js`, `app.js`

## Regras de Transição do Fluxo Operacional (8 Etapas)

1. **Entrada** (`entrada`) — Requer início e responsável antes de concluir.
2. **Diagnóstico** (`diagnostico`) — Exige Etapa 1 concluída, início e responsável.
3. **Arquitetura** (`arquitetura`) — Exige Etapa 2 concluída, início e responsável.
4. **Estruturação** (`estruturacao`) — Exige Etapa 3 concluída, início e responsável.
5. **Roteamento** (`roteamento`) — Exige Etapa 4 concluída, início e responsável.
6. **Operação** (`operacao`) — Exige Etapa 5 concluída, início e responsável.
7. **Auditoria** (`auditoria`) — Exige Etapa 6 concluída, ao menos 1 auditoria `Aprovado` e nenhuma pendência `Crítica` aberta.
8. **Conclusão** (`conclusao`) — Exige Etapa 7 concluída e ao menos 1 entrega marcada como `Concluída`.

## Publicação no GitHub Pages

1. Envie todos os arquivos para a raiz da branch `main` do repositório `trama-operations`.
2. Em **Settings > Pages**, confirme **Deploy from a branch** (`main`, pasta `/ (root)`).
3. Ao acessar `https://<seu-usuario>.github.io/trama-operations/`, clique em **"Atualizar agora"** caso o banner de atualização do PWA seja exibido.
