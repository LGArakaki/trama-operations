# TRAMA OPERATIONS (v1.0.5)

Sistema de gestão e controle operacional da **TRAMA**, desenvolvido como PWA instalável com armazenamento local estruturado em **IndexedDB**.

## Novidades da Versão v1.0.5

- **Backup em snapshot consistente (`database.js`):** `DB.exportAllData()` agora lê todas as 8 coleções operacionais (`projects`, `clients`, `workflow_stages`, `tasks`, `pending_items`, `audits`, `deliveries`, `activity_logs`) em uma única transação `readonly` do IndexedDB.
- **Validação completa de backup (`validation.js`):** Verificação obrigatória de `activity_logs` e `counts`, integridade de registros de histórico (`validateActivityLog` e `validateHistoryArray`), coerência das quantidades exportadas, existência das 8 etapas obrigatórias por projeto e bloqueio de ordens duplicadas no mesmo projeto.
- **Migração explícita de versões anteriores (`validation.js`, `backup.js`):** Compatibilidade controlada via mapa explícito `SUPPORTED_MIGRATIONS` (`1.0.0`–`1.0.4` → `1.0.5`), preservando backups da v1.0.4 e bloqueando versões desconhecidas ou futuras.
- **Histórico atômico nas operações críticas (`database.js`, `projects.js`, `clients.js`, `tasks.js`, `pending.js`, `audit.js`, `deliveries.js`, `workflow.js`, `backup.js`):** Cadastro, edição, exclusão, restauração e reabertura gravam o registro principal e o respectivo lançamento em `activity_logs` na mesma transação `readwrite` do IndexedDB.
- **Controle de versão centralizado (`version.js`):** Versão unificada para `1.0.5` em `version.js`, `index.html`, `app.js`, `database.js`, `sw.js` e `README.md`.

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
