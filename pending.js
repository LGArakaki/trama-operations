(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  let filterStatus = 'TODAS';

  async function openPendingForm(existing = null, onSaved) {
    const projects = (await DB.getAll('projects')) || [];
    const activeProjects = projects.filter((p) => p.status !== 'Arquivado');
    if (activeProjects.length === 0 && !existing) {
      UI.showToast('Cadastre um projeto antes de registrar pendências.', 'warning');
      return;
    }

    const isEdit = Boolean(existing);
    const defaultId = isEdit ? existing.id : V.generateId('PND');

    UI.openModal(isEdit ? `Editar Pendência — ${existing.id}` : 'Nova Pendência', `
      <form id="pending-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="pnd-id">ID *</label>
            <input class="form-input" id="pnd-id" name="id" value="${V.escapeHTML(defaultId)}" ${isEdit ? 'readonly' : 'required'}>
          </div>
          <div class="form-group">
            <label class="form-label" for="pnd-project">Projeto Relacionado *</label>
            <select class="form-select" id="pnd-project" name="projectId" required>
              ${activeProjects.map((p) => `<option value="${V.escapeHTML(p.id)}" ${existing?.projectId === p.id ? 'selected' : ''}>${V.escapeHTML(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pnd-cat">Categoria *</label>
            <select class="form-select" id="pnd-cat" name="category">
              ${V.PENDING_CATEGORIES.map((c) => `<option value="${c}" ${existing?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pnd-prio">Prioridade *</label>
            <select class="form-select" id="pnd-prio" name="priority">
              ${V.PRIORITIES.map((p) => `<option value="${p}" ${(existing?.priority || 'Média') === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pnd-resp">Responsável</label>
            <input class="form-input" id="pnd-resp" name="responsible" value="${V.escapeHTML(existing?.responsible || '')}">
          </div>
          <div class="form-group">
            <label class="form-label" for="pnd-deadline">Prazo (quando aplicável)</label>
            <input class="form-input" type="date" id="pnd-deadline" name="deadline" value="${V.escapeHTML(existing?.deadline || '')}">
          </div>
          <div class="form-group">
            <label class="form-label" for="pnd-status">Status *</label>
            <select class="form-select" id="pnd-status" name="status">
              ${V.PENDING_STATUSES.map((s) => `<option value="${s}" ${(existing?.status || 'Aberta') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="pnd-desc">Descrição *</label>
            <textarea class="form-textarea" id="pnd-desc" name="description" required>${V.escapeHTML(existing?.description || '')}</textarea>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="pnd-res">Resolução</label>
            <textarea class="form-textarea" id="pnd-res" name="resolution">${V.escapeHTML(existing?.resolution || '')}</textarea>
          </div>
        </div>
        <div id="pending-form-errors" class="form-error" style="margin-top: 10px;"></div>
        <div class="modal-footer" style="padding: 16px 0 0 0; margin-top: 16px;">
          <button type="button" class="btn btn-secondary-light" id="pnd-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar alterações' : 'Registrar pendência'}</button>
        </div>
      </form>
    `);

    document.getElementById('pnd-cancel-btn').addEventListener('click', UI.closeModal);
    document.getElementById('pending-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const record = {
        id: String(fd.get('id') || '').trim(),
        projectId: String(fd.get('projectId') || '').trim(),
        category: String(fd.get('category') || ''),
        priority: String(fd.get('priority') || 'Média'),
        responsible: String(fd.get('responsible') || '').trim(),
        deadline: String(fd.get('deadline') || '').trim(),
        status: String(fd.get('status') || 'Aberta'),
        description: String(fd.get('description') || '').trim(),
        resolution: String(fd.get('resolution') || '').trim(),
        openedAt: existing ? existing.openedAt : new Date().toISOString()
      };

      const check = V.validatePending(record);
      const errBox = document.getElementById('pending-form-errors');
      if (!check.valid) {
        errBox.textContent = check.errors.join(' ');
        return;
      }

      try {
        if (isEdit) {
          await DB.putRecordWithLog('pending_items', record, { entityType: 'pending', entityId: record.id, action: 'Pendência atualizada', details: `${record.category} (${record.status})` });
          UI.showToast('Pendência atualizada.', 'success');
        } else {
          await DB.addUniqueWithLog('pending_items', record, { entityType: 'pending', entityId: record.id, action: 'Pendência aberta', details: record.category });
          UI.showToast('Pendência registrada.', 'success');
        }
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        errBox.textContent = err.message || 'Erro ao salvar pendência.';
      }
    });
  }

  async function render(container, topbarActions) {
    topbarActions.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" id="pending-new-btn">+ Nova Pendência</button>
    `;

    const [items, projects] = await Promise.all([DB.getAll('pending_items'), DB.getAll('projects')]);
    const projMap = new Map((projects || []).map((p) => [p.id, p.name]));

    const filtered = (items || []).filter((i) => filterStatus === 'TODAS' || i.status === filterStatus)
      .sort((a, b) => new Date(b.openedAt) - new Date(a.openedAt));

    container.innerHTML = `
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-filters">
            <select class="form-select" id="pnd-filter-status" style="max-width: 190px;">
              <option value="TODAS">Todos os status</option>
              ${V.PENDING_STATUSES.map((s) => `<option value="${s}" ${filterStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <span class="badge badge-neutral">${filtered.length} pendência(s)</span>
        </div>
      </div>

      ${filtered.length === 0
        ? UI.renderEmptyState(
            'Nenhuma pendência registrada',
            'Registre informações ausentes, dependências do cliente, inconsistências ou problemas técnicos.',
            '<button type="button" class="btn btn-primary btn-sm" id="pnd-empty-new-btn">+ Nova Pendência</button>'
          )
        : `
          <div class="card" style="padding: 0; overflow: hidden;">
            <div class="table-wrapper" style="border: none; border-radius: 0;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Categoria / Descrição</th>
                    <th>Projeto</th>
                    <th>Responsável</th>
                    <th>Prioridade</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map((i) => `
                    <tr>
                      <td><strong>${V.escapeHTML(i.category)}</strong><br><small style="color: var(--color-text-muted);">${V.escapeHTML(i.description)}</small></td>
                      <td>${V.escapeHTML(projMap.get(i.projectId) || i.projectId)}</td>
                      <td>${V.escapeHTML(i.responsible || '—')}</td>
                      <td>${UI.getPriorityBadge(i.priority)}</td>
                      <td>${UI.getStatusBadge(i.status)}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-secondary-light btn-sm" data-pnd-action="edit" data-id="${V.escapeHTML(i.id)}">Editar</button>
                          <button type="button" class="btn btn-danger btn-sm" data-pnd-action="delete" data-id="${V.escapeHTML(i.id)}">Excluir</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
      }
    `;

    const reload = () => render(container, topbarActions);
    document.getElementById('pending-new-btn').addEventListener('click', () => openPendingForm(null, reload));
    document.getElementById('pnd-empty-new-btn')?.addEventListener('click', () => openPendingForm(null, reload));
    document.getElementById('pnd-filter-status').addEventListener('change', (e) => {
      filterStatus = e.target.value;
      reload();
    });

    container.querySelectorAll('[data-pnd-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-pnd-action');
        const item = await DB.getById('pending_items', id);
        if (!item) return;

        if (action === 'edit') {
          openPendingForm(item, reload);
        } else if (action === 'delete') {
          const ok = await UI.confirmAction('Excluir pendência', `Deseja excluir a pendência ${item.id}?`, 'Excluir');
          if (!ok) return;
          await DB.deleteRecordWithLog('pending_items', id, { entityType: 'pending', entityId: id, action: 'Pendência excluída', details: item.category });
          UI.showToast('Pendência excluída.', 'success');
          reload();
        }
      });
    });
  }

  root.TramaPending = { render };
})(window);
