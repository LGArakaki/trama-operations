(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  async function render(container, topbarActions) {
    topbarActions.innerHTML = '';

    const snapshot = await DB.exportAllData();
    const counts = {
      projects: snapshot.data.projects.length,
      clients: snapshot.data.clients.length,
      tasks: snapshot.data.tasks.length,
      pending_items: snapshot.data.pending_items.length,
      audits: snapshot.data.audits.length,
      deliveries: snapshot.data.deliveries.length
    };

    const swSupported = 'serviceWorker' in navigator;
    let swState = 'Não suportado';
    if (swSupported) {
      const reg = await navigator.serviceWorker.getRegistration();
      swState = reg?.active ? 'Ativo (Offline pronto)' : 'Registrando / Aguardando';
    }

    container.innerHTML = `
      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Backup e Restauração (JSON)</h2>
          </div>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-bottom: 16px;">
            Exporte todos os dados locais do IndexedDB em um arquivo JSON estruturado para segurança ou migração futura.
          </p>
          <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px;">
            <button type="button" class="btn btn-primary" id="backup-export-btn">Exportar Backup JSON</button>
            <label class="btn btn-secondary-light" for="backup-import-input" style="cursor: pointer;">
              Restaurar Backup JSON
              <input type="file" id="backup-import-input" accept="application/json,.json" class="hidden">
            </label>
          </div>
          <div id="backup-status-msg" class="notice-box">
            Registros atuais: <strong>${counts.projects}</strong> projetos, <strong>${counts.clients}</strong> clientes,
            <strong>${counts.tasks}</strong> tarefas, <strong>${counts.pending_items}</strong> pendências,
            <strong>${counts.audits}</strong> auditorias, <strong>${counts.deliveries}</strong> entregas.
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Estado do Sistema e PWA</h2>
          </div>
          <div class="detail-list">
            <div>
              <div class="detail-item-label">Armazenamento Principal</div>
              <div class="detail-item-value">IndexedDB (<code>${DB.DB_NAME}</code> v${DB.DB_VERSION})</div>
            </div>
            <div>
              <div class="detail-item-label">Service Worker</div>
              <div class="detail-item-value">${V.escapeHTML(swState)}</div>
            </div>
            <div>
              <div class="detail-item-label">Conexão Atual</div>
              <div class="detail-item-value">${navigator.onLine ? 'Online' : 'Offline (Modo local)'}</div>
            </div>
            <div>
              <div class="detail-item-label">Arquitetura</div>
              <div class="detail-item-value">Operador único local (Pronto para futura camada em nuvem)</div>
            </div>
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 10px;">
            <button type="button" class="btn btn-secondary-light btn-sm" id="sw-check-update-btn">Verificar atualização do PWA</button>
            <button type="button" class="btn btn-danger btn-sm" id="clear-all-data-btn">Limpar todos os dados locais</button>
          </div>
        </section>
      </div>
    `;

    document.getElementById('backup-export-btn').addEventListener('click', async () => {
      try {
        const payload = await DB.exportAllData();
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `trama-operations-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        await DB.logActivity('system', 'backup', 'Backup exportado', a.download);
        UI.showToast('Backup JSON exportado com sucesso.', 'success');
      } catch (err) {
        UI.showToast(err.message || 'Falha ao exportar backup.', 'error');
      }
    });

    document.getElementById('backup-import-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const check = V.validateBackupPayload(parsed);
        if (!check.valid) {
          UI.showToast(`Backup inválido: ${check.errors.join(' ')}`, 'error');
          return;
        }

        const ok = await UI.confirmAction(
          'Confirmar restauração de backup',
          `O arquivo contém ${parsed.data.projects.length} projeto(s) e ${parsed.data.clients.length} cliente(s). Os dados locais atuais serão substituídos. Deseja continuar?`,
          'Substituir e Restaurar'
        );
        if (!ok) return;

        await DB.replaceAllData(parsed.data);
        await DB.logActivity('system', 'restore', 'Backup restaurado', file.name);
        UI.showToast('Backup restaurado com sucesso.', 'success');
        render(container, topbarActions);
      } catch (err) {
        UI.showToast(`Erro ao ler arquivo de backup: ${err.message}`, 'error');
      }
    });

    document.getElementById('sw-check-update-btn').addEventListener('click', async () => {
      if (!swSupported) {
        UI.showToast('Service Worker não suportado neste navegador.', 'warning');
        return;
      }
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        UI.showToast('Nenhum Service Worker registrado.', 'warning');
        return;
      }
      await reg.update();
      UI.showToast('Verificação de atualização concluída.', 'info');
    });

    document.getElementById('clear-all-data-btn').addEventListener('click', async () => {
      const ok = await UI.confirmAction(
        'Apagar todos os dados locais',
        'Esta ação removerá permanentemente todos os projetos, clientes, tarefas, pendências, auditorias e entregas deste navegador. Faça um backup antes se desejar preservar os dados.',
        'Apagar tudo'
      );
      if (!ok) return;
      await DB.clearAllOperationalData();
      UI.showToast('Todos os dados locais foram removidos.', 'success');
      render(container, topbarActions);
    });
  }

  root.TramaBackup = { render };
})(window);
