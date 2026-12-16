(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  function triggerJsonDownload(payload, filename) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  async function render(container, topbarActions) {
    topbarActions.innerHTML = '';

    const [snapshot, savedSafety] = await Promise.all([
      DB.exportAllData(),
      DB.getPreRestoreSnapshot()
    ]);
    const counts = snapshot.counts;

    const swSupported = 'serviceWorker' in navigator;
    let swState = 'Não suportado';
    if (swSupported) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        swState = reg?.active ? 'Ativo (Offline pronto)' : 'Registrando / Aguardando';
      } catch (_) {
        swState = 'Indisponível neste contexto';
      }
    }

    container.innerHTML = `
      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Backup e Restauração (JSON)</h2>
          </div>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-bottom: 16px;">
            Exporte todos os dados locais do IndexedDB em JSON. Antes de qualquer restauração, o sistema gera e baixa automaticamente uma cópia de segurança do estado atual.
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
          ${savedSafety ? `
            <div class="notice-box notice-warning" style="margin-top: 12px; display: flex; flex-direction: column; gap: 8px;">
              <span>
                <strong>Cópia de segurança pré-restauração salva localmente</strong> (${UI.formatDateTime(savedSafety.exportedAt)}).
                Guarde o arquivo baixado na pasta de Downloads ou nuvem pessoal para recuperação externa.
              </span>
              <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                <button type="button" class="btn btn-secondary-light btn-sm" id="backup-download-safety-btn">Baixar cópia anterior</button>
                <button type="button" class="btn btn-secondary-light btn-sm" id="backup-restore-safety-btn">Restaurar cópia anterior</button>
              </div>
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
        UI.showToast('Backup JSON exportado. Guarde o arquivo na sua pasta de Downloads ou nuvem pessoal.', 'success');
      } catch (err) {
        UI.showToast(err.message || 'Falha ao exportar backup.', 'error');
      }
    });

    document.getElementById('backup-download-safety-btn')?.addEventListener('click', () => {
      if (!savedSafety) return;
      const filename = `trama-operations-seguranca-${new Date().toISOString().slice(0, 10)}.json`;
      triggerJsonDownload(savedSafety, filename);
      UI.showToast('Cópia de segurança baixada. Guarde em local seguro.', 'success');
    });

    document.getElementById('backup-restore-safety-btn')?.addEventListener('click', async () => {
      if (!savedSafety) return;
      const ok = await UI.confirmAction(
        'Restaurar cópia de segurança anterior',
        `Deseja restaurar o estado salvo antes da última importação (${UI.formatDateTime(savedSafety.exportedAt)})?`,
        'Restaurar cópia'
      );
      if (!ok) return;
      try {
        const safetyCheck = V.validateBackupPayload(savedSafety);
        if (!safetyCheck.valid) {
          UI.showToast(`Cópia de segurança inválida: ${safetyCheck.errors.join(' ')}`, 'error');
          return;
        }
        const safetyData = (safetyCheck.migratedPayload || savedSafety).data;
        await DB.replaceAllData(safetyData, {
          entityType: 'system',
          entityId: 'restore',
          action: 'Cópia de segurança restaurada',
          details: savedSafety.exportedAt
        });
        UI.showToast('Cópia de segurança anterior restaurada.', 'success');
        render(container, topbarActions);
      } catch (err) {
        UI.showToast(`Falha ao restaurar cópia: ${err.message}`, 'error');
      }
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
        `${check.compatibilityMessage} Resumo: ${summary}. Os dados atuais serão substituídos após o download automático de uma cópia de segurança (guarde-a na sua pasta de Downloads ou nuvem). Continuar?`,
        'Gerar cópia e Restaurar'
      );
      if (!ok) return;

      // 1. Exportar e persistir cópia de segurança antes de alterar qualquer dado
      try {
        const safetyCopy = await DB.exportAllData();
        await DB.savePreRestoreSnapshot(safetyCopy);
        const safetyFilename = `trama-operations-copia-seguranca-${new Date().toISOString().slice(0, 10)}.json`;
        triggerJsonDownload(safetyCopy, safetyFilename);
      } catch (err) {
        UI.showToast(`Restauração abortada: não foi possível criar a cópia de segurança (${err.message}).`, 'error');
        return;
      }

      // 2. Executar substituição em transação única IndexedDB (com histórico atômico)
      try {
        const restoredPayload = check.migratedPayload || parsed;
        await DB.replaceAllData(restoredPayload.data, {
          entityType: 'system',
          entityId: 'restore',
          action: 'Backup restaurado',
          details: `${file.name} (${restoredPayload.data.projects.length} projetos)`
        });
        UI.showToast('Backup restaurado! A cópia de segurança anterior foi baixada para sua pasta de Downloads.', 'success');
        render(container, topbarActions);
      } catch (err) {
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
