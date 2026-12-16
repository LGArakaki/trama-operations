(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  let filterStatus = 'TODAS';
  let onlyOverdue = false;

  async function openTaskForm(existing = null, onSaved) {
    const projects = (await DB.getAll('projects')) || [];
    const activeProjects = projects.filter((p) => p.status !== 'Arquivado');
    if (activeProjects.length === 0 && !existing) {
      UI.showToast('Cadastre um projeto antes de criar tarefas.', 'warning');
      return;
    }

    const isEdit = Boolean(existing);
    const defaultId = isEdit ? existing.id : V.generateId('TSK');

    UI.openModal(isEdit ? `Editar Tarefa — ${existing.id}` : 'Nova Tarefa', `
      <form id="task-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="tsk-id">ID *</label>
            <input class="form-input" id="tsk-id" name="id" value="${V.escapeHTML(defaultId)}" ${isEdit ? 'readonly' : 'required'}>
          </div>
          <div class="form-group">
            <label class="form-label" for="tsk-project">Projeto *</label>
            <select class="form-select" id="tsk-project" name="projectId" required>
              ${activeProjects.map((p) => `<option value="${V.escapeHTML(p.id)}" ${existing?.projectId === p.id ? 'selected' : ''}>${V.escapeHTML(p.name)} (${V.escapeHTML(p.id)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="tsk-title">Título *</label>
            <input class="form-input" id="tsk-title" name="title" value="${V.escapeHTML(existing?.title || '')}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="tsk-priority">Prioridade</label>
            <select class="form-select" id="tsk-priority" name="priority">
              ${V.PRIORITIES.map((p) => `<option value="${p}" ${(existing?.priority || 'Média') === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="tsk-status">Status</label>
            <select class="form-select" id="tsk-status" name="status">
              ${V.TASK_STATUSES.map((s) => `<option value="${s}" ${(existing?.status || 'Pendente') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="tsk-deadline">Prazo</label>
            <input class="form-input" type="date" id="tsk-deadline" name="deadline" value="${V.escapeHTML(existing?.deadline || '')}">
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="tsk-desc">Descrição</label>
            <textarea class="form-textarea" id="tsk-desc" name="description">${V.escapeHTML(existing?.description || '')}</textarea>
          </div>
        </div>
        <div id="task-form-errors" class="form-error" style="margin-top: 10px;"></div>
        <div class="modal-footer" style="padding: 16px 0 0 0; margin-top: 16px;">
          <button type="button" class="btn btn-secondary-light" id="tsk-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar alterações' : 'Criar tarefa'}</button>
        </div>
      </form>
    `);

    document.getElementById('tsk-cancel-btn').addEventListener('click', UI.closeModal);
    document.getElementById('task-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const record = {
        id: String(fd.get('id') || '').trim(),
        projectId: String(fd.get('projectId') || '').trim(),
        title: String(fd.get('title') || '').trim(),
        priority: String(fd.get('priority') || 'Média'),
        status: String(fd.get('status') || 'Pendente'),
        deadline: String(fd.get('deadline') || '').trim(),
        description: String(fd.get('description') || '').trim(),
        createdAt: existing ? existing.createdAt : new Date().toISOString(),
        completedAt: fd.get('status') === 'Concluída' ? (existing?.completedAt || new Date().toISOString()) : ''
      };

      const check = V.validateTask(record);
      const errBox = document.getElementById('task-form-errors');
      if (!check.valid) {
        errBox.textContent = check.errors.join(' ');
        return;
      }

      try {
        if (isEdit) {
          await DB.putRecordWithLog('tasks', record, { entityType: 'task', entityId: record.id, action: 'Tarefa atualizada', details: record.title });
          UI.showToast('Tarefa atualizada.', 'success');
        } else {
          await DB.addUniqueWithLog('tasks', record, { entityType: 'task', entityId: record.id, action: 'Tarefa criada', details: record.title });
          UI.showToast('Tarefa criada.', 'success');
        }
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        errBox.textContent = err.message || 'Erro ao salvar tarefa.';
      }
    });
  }

  async function render(container, topbarActions) {
    topbarActions.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" id="tasks-new-btn">+ Nova Tarefa</button>
    `;

    const [tasks, projects] = await Promise.all([DB.getAll('tasks'), DB.getAll('projects')]);
    const projMap = new Map((projects || []).map((p) => [p.id, p.name]));

    const filtered = (tasks || []).filter((t) => {
      if (filterStatus !== 'TODAS' && t.status !== filterStatus) return false;
      if (onlyOverdue && !V.isOverdue(t.deadline, t.status)) return false;
      return true;
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    container.innerHTML = `
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-filters">
            <select class="form-select" id="tsk-filter-status" style="max-width: 190px;">
              <option value="TODAS">Todos os status</option>
              ${V.TASK_STATUSES.map((s) => `<option value="${s}" ${filterStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
            <label class="checkbox-item">
              <input type="checkbox" id="tsk-filter-overdue" ${onlyOverdue ? 'checked' : ''}>
              <span>Somente atrasadas</span>
            </label>
          </div>
          <span class="badge badge-neutral">${filtered.length} tarefa(s)</span>
        </div>
      </div>

      ${filtered.length === 0
        ? UI.renderEmptyState(
            'Nenhuma tarefa encontrada',
            'Associe tarefas operacionais aos projetos ativos para acompanhar execução e prazos.',
            '<button type="button" class="btn btn-primary btn-sm" id="tsk-empty-new-btn">+ Nova Tarefa</button>'
          )
        : `
          <div class="card" style="padding: 0; overflow: hidden;">
            <div class="table-wrapper" style="border: none; border-radius: 0;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Tarefa</th>
                    <th>Projeto</th>
                    <th>Prazo</th>
                    <th>Prioridade</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map((t) => {
                    const late = V.isOverdue(t.deadline, t.status);
                    return `
                      <tr>
                        <td><strong>${V.escapeHTML(t.title)}</strong><br><small style="color: var(--color-text-muted);">${V.escapeHTML(t.id)}</small></td>
                        <td>${V.escapeHTML(projMap.get(t.projectId) || t.projectId)}</td>
                        <td>${UI.formatDate(t.deadline)} ${late ? '<br><span class="badge badge-danger">Atrasada</span>' : ''}</td>
                        <td>${UI.getPriorityBadge(t.priority)}</td>
                        <td>${UI.getStatusBadge(t.status)}</td>
                        <td>
                          <div class="table-actions">
                            ${t.status !== 'Concluída' ? `<button type="button" class="btn btn-primary btn-sm" data-tsk-action="complete" data-id="${V.escapeHTML(t.id)}">Concluir</button>` : ''}
                            <button type="button" class="btn btn-secondary-light btn-sm" data-tsk-action="edit" data-id="${V.escapeHTML(t.id)}">Editar</button>
                            <button type="button" class="btn btn-danger btn-sm" data-tsk-action="delete" data-id="${V.escapeHTML(t.id)}">Excluir</button>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
      }
    `;

    const reload = () => render(container, topbarActions);
    document.getElementById('tasks-new-btn').addEventListener('click', () => openTaskForm(null, reload));
    document.getElementById('tsk-empty-new-btn')?.addEventListener('click', () => openTaskForm(null, reload));
    document.getElementById('tsk-filter-status').addEventListener('change', (e) => {
      filterStatus = e.target.value;
      reload();
    });
    document.getElementById('tsk-filter-overdue').addEventListener('change', (e) => {
      onlyOverdue = e.target.checked;
      reload();
    });

    container.querySelectorAll('[data-tsk-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-tsk-action');
        const task = await DB.getById('tasks', id);
        if (!task) return;

        if (action === 'complete') {
          task.status = 'Concluída';
          task.completedAt = new Date().toISOString();
          await DB.putRecordWithLog('tasks', task, { entityType: 'task', entityId: task.id, action: 'Tarefa concluída', details: task.title });
          UI.showToast('Tarefa marcada como concluída.', 'success');
          reload();
        } else if (action === 'edit') {
          openTaskForm(task, reload);
        } else if (action === 'delete') {
          const ok = await UI.confirmAction('Excluir tarefa', `Excluir a tarefa "${task.title}"?`, 'Excluir');
          if (!ok) return;
          await DB.deleteRecordWithLog('tasks', id, { entityType: 'task', entityId: id, action: 'Tarefa excluída', details: task.title });
          UI.showToast('Tarefa excluída.', 'success');
          reload();
        }
      });
    });
  }

  root.TramaTasks = { render };
})(window);
