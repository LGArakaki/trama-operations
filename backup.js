(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  let lastSafetySnapshot = null;

  function triggerJsonDownload(payload, filename) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Aguarda tempo suficiente para o navegador iniciar o download antes de revogar a URL
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  async function render(container, topbarActions) {
    topbarActions.innerHTML = '';

    const snapshot = await DB.exportAllData();
    const counts = snapshot.counts;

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
          ${lastSafetySnapshot ? `
            <div class="notice-box notice-warning" style="margin-top: 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
              <span>Cópia de segurança pré-restauração disponível (${UI.formatDateTime(lastSafetySnapshot.exportedAt)}).</span>
              <button type="button" class="btn btn-secondary-light btn-sm" id="backup-download-safety-btn">Baixar cópia anterior</button>
            </div>
          ` : ''}
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Estado do Sistema e PWA</h2>
          </div>
          <div class="detail-list">
            <div>
              <div class="detail-item-label">Versão da Aplicação</div>
              <div class="detail-item-value"><strong>v${DB.APP_VERSION}</strong></div>
            </div>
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
        const filename = `trama-operations-backup-${new Date().toISOString().slice(0, 10)}.json`;
        triggerJsonDownload(payload, filename);
        await DB.logActivity('system', 'backup', 'Backup exportado', filename);
        UI.showToast('Backup JSON exportado com sucesso.', 'success');
      } catch (err) {
        UI.showToast(err.message || 'Falha ao exportar backup.', 'error');
      }
    });

    document.getElementById('backup-download-safety-btn')?.addEventListener('click', () => {
      if (!lastSafetySnapshot) return;
      const filename = `trama-operations-seguranca-${new Date().toISOString().slice(0, 10)}.json`;
      triggerJsonDownload(lastSafetySnapshot, filename);
      UI.showToast('Cópia de segurança baixada.', 'success');
    });

    document.getElementById('backup-import-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      let parsed;
      try {
        const text = await file.text();
        parsed = JSON.parse(text);
      } catch (err) {
        UI.showToast(`Arquivo JSON malformado: ${err.message}`, 'error');
        return;
      }

      const check = V.validateBackupPayload(parsed);
      if (!check.valid) {
        UI.showToast(`Restauração bloqueada: ${check.errors.join(' ')}`, 'error');
        return;
      }

      const d = parsed.data;
      const summary = [
        `${d.projects.length} projeto(s)`,
        `${d.clients.length} cliente(s)`,
        `${d.workflow_stages.length} etapa(s)`,
        `${d.tasks.length} tarefa(s)`,
        `${d.pending_items.length} pendência(s)`,
        `${d.audits.length} auditoria(s)`,
        `${d.deliveries.length} entrega(s)`
      ].join(', ');

      const ok = await UI.confirmAction(
        'Confirmar restauração de backup',
        `Resumo do arquivo validado: ${summary}. ATENÇÃO: Todos os dados atuais serão substituídos por este backup (uma cópia de segurança do estado atual será mantida para recuperação). Deseja continuar?`,
        'Substituir e Restaurar'
      );
      if (!ok) return;

      // Cria cópia de segurança antes de iniciar a substituição
      let safetyCopy = null;
      try {
        safetyCopy = await DB.exportAllData();
        lastSafetySnapshot = safetyCopy;
      } catch (err) {
        UI.showToast(`Não foi possível criar cópia de segurança prévia: ${err.message}`, 'error');
        return;
      }

      try {
        await DB.replaceAllData(parsed.data);
        await DB.logActivity('system', 'restore', 'Backup restaurado', `${file.name} (${d.projects.length} projetos)`);
        UI.showToast('Backup restaurado com sucesso em transação única.', 'success');
        render(container, topbarActions);
      } catch (err) {
        // Em caso de erro, a transação IndexedDB já fez rollback; mantém cópia de segurança acessível
        UI.showToast(`Falha na restauração (dados preservados via rollback): ${err.message}`, 'error');
        render(container, topbarActions);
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
