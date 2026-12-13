# TRAMA OPERATIONS (v1.0.0)

Sistema de gestão e controle operacional da **TRAMA**, desenvolvido como PWA instalável com armazenamento local estruturado em **IndexedDB**.

## Identidade Visual

Construído sobre os tokens oficiais do site institucional **TRAMA Platform** (`https://lgarakaki.github.io/trama-platform/`):
- **Cores principais:** `#0B1220` (Navy), `#111C2E` (Navy 2), `#F5F7FA` (Fundo claro), `#FFFFFF` (Superfícies)
- **Destaques:** `#2563EB` (Azul primário), `#22D3EE` (Ciano destaque), `#34D399` (Verde status)
- **Tipografia:** `Space Grotesk` (Títulos e marca) + `Inter` (Corpo)

## Estrutura de Arquivos

```text
pasta raiz do repositório/
├── index.html
├── manifest.json
├── sw.js
├── README.md
├── assets/
│   ├── icons/
│   │   ├── icon.svg
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   └── apple-touch-icon.png
│   └── images/
├── css/
│   ├── styles.css
│   └── responsive.css
└── js/
    ├── validation.js
    ├── database.js
    ├── ui.js
    ├── dashboard.js
    ├── projects.js
    ├── clients.js
    ├── workflow.js
    ├── tasks.js
    ├── pending.js
    ├── audit.js
    ├── deliveries.js
    ├── indicators.js
    ├── backup.js
    └── app.js
```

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

1. Crie um repositório no GitHub (ex.: `trama-operations`) e envie todo o conteúdo da pasta `pasta raiz do repositório/` para a branch `main`.
2. Acesse **Settings > Pages** no repositório.
3. Em **Build and deployment**, selecione **Deploy from a branch**, escolha `main` e pasta `/ (root)` e clique em **Save**.
4. Após alguns instantes, o PWA estará disponível em `https://<seu-usuario>.github.io/pasta raiz do repositório/`.
