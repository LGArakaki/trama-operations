# TRAMA OPERATIONS (v1.0.2)

Sistema de gestão e controle operacional da **TRAMA**, desenvolvido como PWA instalável com armazenamento local estruturado em **IndexedDB**.

## Novidades da Versão v1.0.2

- **Fonte única de versão (`version.js`):** A versão `1.0.2` é centralizada em `version.js` e consumida por `index.html` (`app.js`), `sw.js`, `database.js` e `backup.js`, eliminando divergências entre interface, cache e exportação.
- **Cópia de segurança pré-restauração aprimorada:** Antes de substituir os dados, o sistema gera a cópia de segurança, dispara o download imediato para a pasta local do usuário e persiste uma cópia no store `meta` do IndexedDB para recuperação posterior.
- **Proteção contra exclusão de projetos dependentes:** `deleteProjectSafely()` bloqueia a exclusão de projetos que possuam registros em `workflow_stages`, `tasks`, `pending_items`, `audits` ou `deliveries`, orientando o uso do arquivamento.
- **Política explícita de compatibilidade de backups:** `validation.js` distingue backups compatíveis (`1.0.2`), versões anteriores compatíveis (`1.0.0`, `1.0.1`), versões futuras não suportadas e arquivos inválidos.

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

1. Envie todos os arquivos (incluindo `version.js` e `sw.js` atualizados) para a raiz da branch `main` do repositório `trama-operations`.
2. Em **Settings > Pages**, verifique se o último commit foi publicado em **Deploy from a branch** (`main`, pasta `/ (root)`).
3. Ao acessar `https://<seu-usuario>.github.io/trama-operations/`, caso o navegador ainda exiba cache antigo, clique em **"Atualizar agora"** no banner do PWA ou recarregue com limpeza de cache.
