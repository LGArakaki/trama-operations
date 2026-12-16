(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  let currentFilter = { search: '', status: 'TODOS', priority: 'TODAS', showArchived: false };

  function buildInitialStages(projectId) {
    return V.WORKFLOW_STAGES.map((stage) => ({
      id: `${projectId}::${stage.order}`,
      projectId,
      order: stage.order,
      key: stage.key,
      name: stage.name,
      status: 'nao_iniciada',
      startedAt: '',
      completedAt: '',
      responsible: '',
      notes: '',
      blockReason: '',
      revalidationRequired: null,
      history: []
    }));
  }

  async function initProjectWorkflow(projectId) {
    const existing = await DB.getByIndex('workflow_stages', 'projectId', projectId);
    if (existing.length > 0) return;

    for (const stage of buildInitialStages(projectId)) {
      await DB.putRecord('workflow_stages', stage);
    }
  }

  async function openProjectForm(existingProject = null, onSaved) {
    const clients = await DB.getAll('clients');
    const isEdit = Boolean(existingProject);
    const defaultId = isEdit ? existingProject.id : V.generateId('PRJ');

    const clientOptions = (clients || [])
      .filter((c) => !c.archived)
      .map((c) => `<option value="${V.escapeHTML(c.id)}" ${existingProject?.clientId === c.id ? 'selected' : ''}>${V.escapeHTML(c.name)} (${V.escapeHTML(c.id)})</option>`)
      .join('');

    UI.openModal(isEdit ? `Editar Projeto — ${existingProject.id}` : 'Novo Projeto Operacional', `
      <form id="project-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="proj-id">ID Único *</label>
            <input class="form-input" id="proj-id" name="id" value="${V.escapeHTML(defaultId)}" ${isEdit ? 'readonly' : 'required'}>
          </div>
          <div class="form-group">
            <label class="form-label" for="proj-status">Status *</label>
            <select class="form-select" id="proj-status" name="status">
              ${V.PROJECT_STATUSES.map((s) => `<option value="${s}" ${(existingProject?.status || 'Planejamento') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="proj-name">Nome do Projeto *</label>
            <input class="form-input" id="proj-name" name="name" value="${V.escapeHTML(existingProject?.name || '')}" placeholder="Ex.: Estruturação de catálogo e atendimento" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="proj-client">Cliente</label>
            <select class="form-select" id="proj-client" name="clientId">
              <option value="">Sem cliente vinculado</option>
              ${clientOptions}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="proj-service">Serviço *</label>
            <input class="form-input" id="proj-service" name="service" value="${V.escapeHTML(existingProject?.service || '')}" placeholder="Ex.: Organização operacional" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="proj-deadline">Prazo *</label>
            <input class="form-input" type="date" id="proj-deadline" name="deadline" value="${V.escapeHTML(existingProject?.deadline || '')}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="proj-priority">Prioridade *</label>
            <select class="form-select" id="proj-priority" name="priority">
              ${V.PRIORITIES.map((p) => `<option value="${p}" ${(existingProject?.priority || 'Média') === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="proj-description">Descrição</label>
            <textarea class="form-textarea" id="proj-description" name="description" placeholder="Escopo resumido e objetivos do projeto">${V.escapeHTML(existingProject?.description || '')}</textarea>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="proj-notes">Observações</label>
            <textarea class="form-textarea" id="proj-notes" name="notes" placeholder="Restrições, premissas ou notas internas">${V.escapeHTML(existingProject?.notes || '')}</textarea>
          </div>
        </div>
        <div id="project-form-errors" class="form-error" style="margin-top: 10px;"></div>
        <div class="modal-footer" style="padding: 16px 0 0 0; margin-top: 16px;">
          <button type="button" class="btn btn-secondary-light" id="proj-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary" id="proj-save-btn">${isEdit ? 'Salvar alterações' : 'Criar projeto'}</button>
        </div>
      </form>
    `);

    document.getElementById('proj-cancel-btn').addEventListener('click', UI.closeModal);

    document.getElementById('project-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const clientId = String(formData.get('clientId') || '').trim();
      const selectedClient = (clients || []).find((c) => c.id === clientId);
      const nextStatus = String(formData.get('status') || 'Planejamento');
      const nowIso = new Date().toISOString();

      const wasCompleted = isEdit && existingProject.status === 'Concluído';
      const isReopening = wasCompleted && nextStatus !== 'Concluído' && nextStatus !== 'Arquivado';
      const isConcluding = nextStatus === 'Concluído';

      let completedAt = existingProject?.completedAt || '';
      let reopenedAt = existingProject?.reopenedAt || '';

      if (isConcluding) {
        completedAt = wasCompleted && existingProject.completedAt ? existingProject.completedAt : nowIso;
      } else if (isReopening) {
        // Não manter data de conclusão em projeto reaberto como ativo
        completedAt = '';
        reopenedAt = nowIso;
      }

      const record = {
        id: String(formData.get('id') || '').trim(),
        name: String(formData.get('name') || '').trim(),
        clientId,
        clientName: selectedClient ? selectedClient.name : '',
        description: String(formData.get('description') || '').trim(),
        service: String(formData.get('service') || '').trim(),
        createdAt: existingProject ? existingProject.createdAt : nowIso,
        updatedAt: nowIso,
        completedAt,
        reopenedAt,
        deadline: String(formData.get('deadline') || '').trim(),
        priority: String(formData.get('priority') || 'Média'),
        status: nextStatus,
        notes: String(formData.get('notes') || '').trim(),
        history: existingProject?.history ? [...existingProject.history] : []
      };

      const check = V.validateProject(record);
      const errBox = document.getElementById('project-form-errors');
      if (!check.valid) {
        errBox.textContent = check.errors.join(' ');
        return;
      }

      try {
        if (isEdit) {
          if (isReopening) {
            const prevCompletedLabel = existingProject.completedAt
              ? UI.formatDateTime(existingProject.completedAt)
              : 'não registrada';
            record.history.unshift({
              at: nowIso,
              action: `Projeto reaberto para "${nextStatus}" (conclusão anterior: ${prevCompletedLabel})`
            });
          } else if (isConcluding && !wasCompleted) {
            record.history.unshift({
              at: nowIso,
              action: 'Projeto concluído após validação da Etapa 8'
            });
          } else {
            record.history.unshift({
              at: nowIso,
              action: `Projeto atualizado (Status: ${record.status})`
            });
          }

          await DB.putRecordWithLog('projects', record, {
            entityType: 'project',
            entityId: record.id,
            action: isReopening ? 'Projeto reaberto' : 'Projeto editado',
            details: `${record.name} (${record.id})`
          });
          UI.showToast(isReopening ? 'Projeto reaberto e histórico preservado.' : 'Projeto atualizado com sucesso.', 'success');
        } else {
          record.history.unshift({
            at: nowIso,
            action: 'Projeto criado'
          });
          await DB.createProjectWithWorkflowAtomic(record, buildInitialStages(record.id), {
            entityType: 'project',
            entityId: record.id,
            action: 'Projeto criado',
            details: `${record.name} (${record.id})`
          });
          UI.showToast('Projeto criado com sucesso.', 'success');
        }
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        errBox.textContent = err.message || 'Erro ao salvar projeto.';
      }
    });
  }

  async function openProjectDetails(projectId, navigate) {
    const project = await DB.getById('projects', projectId);
    if (!project) {
      UI.showToast('Projeto não encontrado.', 'error');
      return;
    }

    const stages = (await DB.getByIndex('workflow_stages', 'projectId', projectId))
      .sort((a, b) => a.order - b.order);
    const currentStage = stages.find((s) => s.status !== 'concluida') || stages[stages.length - 1];

    UI.openModal(`Detalhes do Projeto — ${project.id}`, `
      <div class="detail-list">
        <div>
          <div class="detail-item-label">Nome</div>
          <div class="detail-item-value"><strong>${V.escapeHTML(project.name)}</strong></div>
        </div>
        <div>
          <div class="detail-item-label">Status</div>
          <div class="detail-item-value">${UI.getStatusBadge(project.status)}</div>
        </div>
        <div>
          <div class="detail-item-label">Cliente</div>
          <div class="detail-item-value">${V.escapeHTML(project.clientName || 'Não vinculado')}</div>
        </div>
        <div>
          <div class="detail-item-label">Serviço</div>
          <div class="detail-item-value">${V.escapeHTML(project.service)}</div>
        </div>
        <div>
          <div class="detail-item-label">Criado em</div>
          <div class="detail-item-value">${UI.formatDateTime(project.createdAt)}</div>
        </div>
        <div>
          <div class="detail-item-label">Prazo</div>
          <div class="detail-item-value">${UI.formatDate(project.deadline)}</div>
        </div>
        <div>
          <div class="detail-item-label">Conclusão</div>
          <div class="detail-item-value">${project.completedAt ? UI.formatDateTime(project.completedAt) : '—'}</div>
        </div>
        <div>
          <div class="detail-item-label">Última Reabertura</div>
          <div class="detail-item-value">${project.reopenedAt ? UI.formatDateTime(project.reopenedAt) : '—'}</div>
        </div>
        <div>
          <div class="detail-item-label">Prioridade</div>
          <div class="detail-item-value">${UI.getPriorityBadge(project.priority)}</div>
        </div>
        <div>
          <div class="detail-item-label">Etapa Atual</div>
          <div class="detail-item-value">${currentStage ? `${currentStage.order}. ${V.escapeHTML(currentStage.name)}` : '1. Entrada (fluxo não iniciado)'}</div>
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <div class="detail-item-label">Descrição</div>
        <div class="detail-item-value">${V.escapeHTML(project.description || 'Sem descrição')}</div>
      </div>

      <div class="form-group" style="margin-bottom: 16px;">
        <div class="detail-item-label">Observações</div>
        <div class="detail-item-value">${V.escapeHTML(project.notes || 'Sem observações')}</div>
      </div>

      <div>
        <div class="detail-item-label" style="margin-bottom: 8px;">Histórico do Projeto</div>
        <div class="activity-list">
          ${(project.history || []).map((h) => `
            <div class="activity-item">
              <span>${V.escapeHTML(h.action)}</span>
              <span class="activity-time">${UI.formatDateTime(h.at)}</span>
            </div>
          `).join('') || '<p style="font-size: 0.875rem; color: var(--color-text-muted);">Sem registros de histórico.</p>'}
        </div>
      </div>

      <div class="modal-footer" style="padding: 16px 0 0 0; margin-top: 16px;">
        <button type="button" class="btn btn-secondary-light" id="det-workflow-btn">Abrir Fluxo Operacional</button>
        <button type="button" class="btn btn-primary" id="det-close-btn">Fechar</button>
      </div>
    `);

    document.getElementById('det-close-btn').addEventListener('click', UI.closeModal);
    document.getElementById('det-workflow-btn').addEventListener('click', () => {
      UI.closeModal();
      navigate('workflow', { projectId: project.id });
    });
  }

  async function render(container, topbarActions, navigate, params = {}) {
    topbarActions.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" id="projects-new-btn">+ Novo Projeto</button>
    `;

    const allProjects = (await DB.getAll('projects')) || [];
    const filtered = allProjects.filter((p) => {
      if (!currentFilter.showArchived && p.status === 'Arquivado') return false;
      if (currentFilter.status !== 'TODOS' && p.status !== currentFilter.status) return false;
      if (currentFilter.priority !== 'TODAS' && p.priority !== currentFilter.priority) return false;
      if (currentFilter.search) {
        const q = currentFilter.search.toLowerCase();
        const text = `${p.id} ${p.name} ${p.clientName || ''} ${p.service}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    container.innerHTML = `
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-filters">
            <input type="search" class="form-input" id="proj-search-input" style="max-width: 260px;" placeholder="Pesquisar ID, nome, cliente..." value="${V.escapeHTML(currentFilter.search)}">
            <select class="form-select" id="proj-filter-status" style="max-width: 170px;">
              <option value="TODOS">Todos os status</option>
              ${V.PROJECT_STATUSES.map((s) => `<option value="${s}" ${currentFilter.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
            <select class="form-select" id="proj-filter-priority" style="max-width: 160px;">
              <option value="TODAS">Todas prioridades</option>
              ${V.PRIORITIES.map((p) => `<option value="${p}" ${currentFilter.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
            <label class="checkbox-item" style="margin-left: 6px;">
              <input type="checkbox" id="proj-show-archived" ${currentFilter.showArchived ? 'checked' : ''}>
              <span>Mostrar arquivados</span>
            </label>
          </div>
          <span class="badge badge-neutral">${filtered.length} registro(s)</span>
        </div>
      </div>

      ${filtered.length === 0
        ? UI.renderEmptyState(
            'Nenhum projeto encontrado',
            allProjects.length === 0
              ? 'Crie o primeiro projeto para iniciar o controle operacional na TRAMA.'
              : 'Nenhum projeto corresponde aos filtros atuais.',
            '<button type="button" class="btn btn-primary btn-sm" id="proj-empty-new-btn">+ Novo Projeto</button>'
          )
        : `
          <div class="card" style="padding: 0; overflow: hidden;">
            <div class="table-wrapper" style="border: none; border-radius: 0;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>ID / Projeto</th>
                    <th>Cliente</th>
                    <th>Serviço</th>
                    <th>Prazo</th>
                    <th>Prioridade</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map((p) => {
                    const late = V.isOverdue(p.deadline, p.status);
                    return `
                      <tr>
                        <td>
                          <strong>${V.escapeHTML(p.name)}</strong><br>
                          <small style="color: var(--color-text-muted);">${V.escapeHTML(p.id)}</small>
                        </td>
                        <td>${V.escapeHTML(p.clientName || '—')}</td>
                        <td>${V.escapeHTML(p.service)}</td>
                        <td>
                          ${UI.formatDate(p.deadline)}
                          ${late ? '<br><span class="badge badge-danger">Atrasado</span>' : ''}
                        </td>
                        <td>${UI.getPriorityBadge(p.priority)}</td>
                        <td>${UI.getStatusBadge(p.status)}</td>
                        <td>
                          <div class="table-actions">
                            <button type="button" class="btn btn-secondary-light btn-sm" data-action="view" data-id="${V.escapeHTML(p.id)}">Detalhes</button>
                            <button type="button" class="btn btn-secondary-light btn-sm" data-action="edit" data-id="${V.escapeHTML(p.id)}">Editar</button>
                            <button type="button" class="btn btn-secondary-light btn-sm" data-action="archive" data-id="${V.escapeHTML(p.id)}">${p.status === 'Arquivado' ? 'Reativar' : 'Arquivar'}</button>
                            <button type="button" class="btn btn-danger btn-sm" data-action="delete" data-id="${V.escapeHTML(p.id)}">Excluir</button>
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

    const reload = () => render(container, topbarActions, navigate);

    document.getElementById('projects-new-btn').addEventListener('click', () => openProjectForm(null, reload));
    document.getElementById('proj-empty-new-btn')?.addEventListener('click', () => openProjectForm(null, reload));

    document.getElementById('proj-search-input').addEventListener('input', (e) => {
      currentFilter.search = e.target.value;
      reload();
    });
    document.getElementById('proj-filter-status').addEventListener('change', (e) => {
      currentFilter.status = e.target.value;
      reload();
    });
    document.getElementById('proj-filter-priority').addEventListener('change', (e) => {
      currentFilter.priority = e.target.value;
      reload();
    });
    document.getElementById('proj-show-archived').addEventListener('change', (e) => {
      currentFilter.showArchived = e.target.checked;
      reload();
    });

    container.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-action');
        const project = await DB.getById('projects', id);
        if (!project) return;

        if (action === 'view') {
          openProjectDetails(id, navigate);
        } else if (action === 'edit') {
          openProjectForm(project, reload);
        } else if (action === 'archive') {
          const isArchived = project.status === 'Arquivado';
          const ok = await UI.confirmAction(
            isArchived ? 'Reativar projeto' : 'Arquivar projeto',
            isArchived
              ? `Deseja reativar o projeto "${project.name}" para Planejamento?`
              : `Deseja arquivar o projeto "${project.name}"? Ele permanecerá no histórico com todos os seus registros.`,
            isArchived ? 'Reativar' : 'Arquivar'
          );
          if (!ok) return;
          project.status = isArchived ? 'Planejamento' : 'Arquivado';
          project.updatedAt = new Date().toISOString();
          project.history = project.history || [];
          project.history.unshift({ at: project.updatedAt, action: isArchived ? 'Projeto reativado' : 'Projeto arquivado' });
          await DB.putRecordWithLog('projects', project, {
            entityType: 'project',
            entityId: project.id,
            action: isArchived ? 'Projeto reativado' : 'Projeto arquivado',
            details: project.name
          });
          UI.showToast(isArchived ? 'Projeto reativado.' : 'Projeto arquivado.', 'success');
          reload();
        } else if (action === 'delete') {
          const deps = await DB.getProjectDependencies(id);
          if (deps.total > 0) {
            try {
              await DB.deleteProjectSafely(id);
            } catch (err) {
              UI.showToast(err.message, 'warning');
            }
            return;
          }

          const ok = await UI.confirmAction(
            'Excluir projeto sem dependências',
            `Tem certeza que deseja excluir "${project.name}" (${project.id})? Esta ação é irreversível.`,
            'Excluir'
          );
          if (!ok) return;
          try {
            await DB.deleteProjectSafely(id, {
              entityType: 'project',
              entityId: id,
              action: 'Projeto excluído',
              details: project.name
            });
            UI.showToast('Projeto excluído.', 'success');
            reload();
          } catch (err) {
            UI.showToast(err.message || 'Não foi possível excluir o projeto.', 'error');
          }
        }
      });
    });

    if (params.openNew) {
      openProjectForm(null, reload);
    }
  }

  root.TramaProjects = { render, initProjectWorkflow };
})(window);
