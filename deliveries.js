(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  async function openDeliveryForm(existing = null, onSaved) {
    const projects = (await DB.getAll('projects')) || [];
    const activeProjects = projects.filter((p) => p.status !== 'Arquivado');
    if (activeProjects.length === 0 && !existing) {
      UI.showToast('Cadastre um projeto antes de registrar entregas.', 'warning');
      return;
    }

    const isEdit = Boolean(existing);
    const defaultId = isEdit ? existing.id : V.generateId('ENT');
    const files = existing?.files || {
      finalSpreadsheet: false,
      imagesFolder: false,
      pendingReport: false,
      otherFiles: ''
    };

    UI.openModal(isEdit ? `Editar Entrega — ${existing.id}` : 'Registrar Entrega', `
      <div class="notice-box notice-warning" style="margin-bottom: 14px;">
        Atenção: o registro neste módulo documenta os arquivos preparados localmente. O envio efetivo ao cliente deve ser feito pelo canal combinado.
      </div>
      <form id="delivery-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="del-id">ID *</label>
            <input class="form-input" id="del-id" name="id" value="${V.escapeHTML(defaultId)}" ${isEdit ? 'readonly' : 'required'}>
          </div>
          <div class="form-group">
            <label class="form-label" for="del-project">Projeto *</label>
            <select class="form-select" id="del-project" name="projectId" required>
              ${activeProjects.map((p) => `<option value="${V.escapeHTML(p.id)}" ${existing?.projectId === p.id ? 'selected' : ''}>${V.escapeHTML(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="del-date">Data da Entrega *</label>
            <input class="form-input" type="date" id="del-date" name="deliveryDate" value="${V.escapeHTML(existing?.deliveryDate || new Date().toISOString().slice(0, 10))}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="del-status">Status *</label>
            <select class="form-select" id="del-status" name="status">
              ${V.DELIVERY_STATUSES.map((s) => `<option value="${s}" ${(existing?.status || 'Em preparação') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group form-group-full">
            <span class="form-label">Arquivos Previstos no Escopo</span>
            <div class="checkbox-list" style="margin-top: 4px;">
              <label class="checkbox-item"><input type="checkbox" name="finalSpreadsheet" ${files.finalSpreadsheet ? 'checked' : ''}> Planilha final</label>
              <label class="checkbox-item"><input type="checkbox" name="imagesFolder" ${files.imagesFolder ? 'checked' : ''}> Pasta de imagens</label>
              <label class="checkbox-item"><input type="checkbox" name="pendingReport" ${files.pendingReport ? 'checked' : ''}> Relatório de pendências</label>
            </div>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="del-other">Outros Arquivos Previstos</label>
            <input class="form-input" id="del-other" name="otherFiles" value="${V.escapeHTML(files.otherFiles || '')}" placeholder="Ex.: Manual de operação em PDF">
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="del-content">Descrição do Conteúdo Entregue *</label>
            <textarea class="form-textarea" id="del-content" name="contentSummary" required>${V.escapeHTML(existing?.contentSummary || '')}</textarea>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="del-notes">Observações</label>
            <textarea class="form-textarea" id="del-notes" name="notes">${V.escapeHTML(existing?.notes || '')}</textarea>
          </div>
        </div>
        <div id="delivery-form-errors" class="form-error" style="margin-top: 10px;"></div>
        <div class="modal-footer" style="padding: 16px 0 0 0; margin-top: 16px;">
          <button type="button" class="btn btn-secondary-light" id="del-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar alterações' : 'Registrar entrega'}</button>
        </div>
      </form>
    `);

    document.getElementById('del-cancel-btn').addEventListener('click', UI.closeModal);
    document.getElementById('delivery-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const record = {
        id: String(fd.get('id') || '').trim(),
        projectId: String(fd.get('projectId') || '').trim(),
        deliveryDate: String(fd.get('deliveryDate') || '').trim(),
        status: String(fd.get('status') || 'Em preparação'),
        contentSummary: String(fd.get('contentSummary') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
        files: {
          finalSpreadsheet: fd.get('finalSpreadsheet') === 'on',
          imagesFolder: fd.get('imagesFolder') === 'on',
          pendingReport: fd.get('pendingReport') === 'on',
          otherFiles: String(fd.get('otherFiles') || '').trim()
        },
        createdAt: existing ? existing.createdAt : new Date().toISOString()
      };

      const check = V.validateDelivery(record);
      const errBox = document.getElementById('delivery-form-errors');
      if (!check.valid) {
        errBox.textContent = check.errors.join(' ');
        return;
      }

      try {
        if (isEdit) {
          await DB.putRecordWithLog('deliveries', record, { entityType: 'delivery', entityId: record.id, action: 'Entrega atualizada', details: record.contentSummary });
          UI.showToast('Entrega atualizada.', 'success');
        } else {
          await DB.addUniqueWithLog('deliveries', record, { entityType: 'delivery', entityId: record.id, action: 'Entrega registrada', details: record.contentSummary });
          UI.showToast('Entrega registrada localmente.', 'success');
        }
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        errBox.textContent = err.message || 'Erro ao registrar entrega.';
      }
    });
  }

  async function render(container, topbarActions) {
    topbarActions.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" id="deliveries-new-btn">+ Nova Entrega</button>
    `;

    const [deliveries, projects] = await Promise.all([DB.getAll('deliveries'), DB.getAll('projects')]);
    const projMap = new Map((projects || []).map((p) => [p.id, p.name]));
    const sorted = [...(deliveries || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    container.innerHTML = sorted.length === 0
      ? UI.renderEmptyState(
          'Nenhuma entrega registrada',
          'Registre entregas locais de projetos com checklist de planilha final, imagens e relatório de pendências.',
          '<button type="button" class="btn btn-primary btn-sm" id="del-empty-new-btn">+ Nova Entrega</button>'
        )
      : `
        <div class="card" style="padding: 0; overflow: hidden;">
          <div class="table-wrapper" style="border: none; border-radius: 0;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Entrega / Conteúdo</th>
                  <th>Projeto</th>
                  <th>Arquivos</th>
                  <th>Data</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                ${sorted.map((d) => {
                  const tags = [];
                  if (d.files?.finalSpreadsheet) tags.push('Planilha');
                  if (d.files?.imagesFolder) tags.push('Imagens');
                  if (d.files?.pendingReport) tags.push('Relatório');
                  if (d.files?.otherFiles) tags.push(d.files.otherFiles);
                  return `
                    <tr>
                      <td><strong>${V.escapeHTML(d.contentSummary)}</strong><br><small style="color: var(--color-text-muted);">${V.escapeHTML(d.id)}</small></td>
                      <td>${V.escapeHTML(projMap.get(d.projectId) || d.projectId)}</td>
                      <td>${V.escapeHTML(tags.join(', ') || 'Nenhum marcado')}</td>
                      <td>${UI.formatDate(d.deliveryDate)}</td>
                      <td>${UI.getStatusBadge(d.status)}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-secondary-light btn-sm" data-del-action="edit" data-id="${V.escapeHTML(d.id)}">Editar</button>
                          <button type="button" class="btn btn-danger btn-sm" data-del-action="delete" data-id="${V.escapeHTML(d.id)}">Excluir</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

    const reload = () => render(container, topbarActions);
    document.getElementById('deliveries-new-btn').addEventListener('click', () => openDeliveryForm(null, reload));
    document.getElementById('del-empty-new-btn')?.addEventListener('click', () => openDeliveryForm(null, reload));

    container.querySelectorAll('[data-del-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-del-action');
        const item = await DB.getById('deliveries', id);
        if (!item) return;

        if (action === 'edit') {
          openDeliveryForm(item, reload);
        } else if (action === 'delete') {
          const ok = await UI.confirmAction('Excluir entrega', `Deseja excluir o registro de entrega ${item.id}?`, 'Excluir');
          if (!ok) return;
          await DB.deleteRecordWithLog('deliveries', id, { entityType: 'delivery', entityId: id, action: 'Entrega excluída', details: item.contentSummary });
          UI.showToast('Entrega excluída.', 'success');
          reload();
        }
      });
    });
  }

  root.TramaDeliveries = { render };
})(window);
