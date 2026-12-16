(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  let selectedProjectId = '';

  function openStageModal(stage, allStages, onSaved) {
    const ruleDef = V.WORKFLOW_STAGES.find((s) => s.order === stage.order);
    const historyHtml = (stage.history || []).length > 0
      ? `
        <div style="margin-top: 14px; border-top: 1px solid var(--color-border-light); padding-top: 12px;">
          <div class="detail-item-label" style="margin-bottom: 6px;">Histórico da Etapa</div>
          <div class="activity-list">
            ${stage.history.map((h) => `
              <div class="activity-item">
                <span>${V.escapeHTML(h.action || `Status: ${h.status}`)} (${V.escapeHTML(h.responsible || 'Não informado')})</span>
                <span class="activity-time">${UI.formatDateTime(h.at)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `
      : '';

    const revalBanner = stage.status === 'revalidacao_pendente' && stage.revalidationRequired
      ? `
        <div class="notice-box notice-warning" style="margin-bottom: 14px;">
          <strong>Revalidação pendente:</strong> A Etapa ${stage.revalidationRequired.reopenedStageOrder} (${V.escapeHTML(stage.revalidationRequired.reopenedStageName)}) foi reaberta em ${UI.formatDateTime(stage.revalidationRequired.since)}.
          ${stage.revalidationRequired.justification ? `Justificativa: ${V.escapeHTML(stage.revalidationRequired.justification)}.` : ''}
          Revise os dados desta etapa e salve como <strong>Concluída</strong> após confirmar as dependências anteriores.
        </div>
      `
      : '';

    UI.openModal(`Etapa ${stage.order} — ${stage.name}`, `
      <div class="notice-box" style="margin-bottom: 14px;">
        <strong>Critério obrigatório:</strong> ${V.escapeHTML(ruleDef ? ruleDef.rule : '')}
      </div>
      ${revalBanner}
      <form id="stage-form">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="stg-status">Situação da Etapa</label>
            <select class="form-select" id="stg-status" name="status">
              <option value="nao_iniciada" ${stage.status === 'nao_iniciada' ? 'selected' : ''}>Não iniciada</option>
              <option value="em_andamento" ${stage.status === 'em_andamento' ? 'selected' : ''}>Em andamento</option>
              <option value="bloqueada" ${stage.status === 'bloqueada' ? 'selected' : ''}>Bloqueada</option>
              ${stage.status === 'revalidacao_pendente' ? '<option value="revalidacao_pendente" selected>Revalidação pendente</option>' : ''}
              <option value="concluida" ${stage.status === 'concluida' ? 'selected' : ''}>Concluída</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="stg-resp">Responsável</label>
            <input class="form-input" id="stg-resp" name="responsible" value="${V.escapeHTML(stage.responsible || '')}" placeholder="Nome do operador responsável">
          </div>
          <div class="form-group">
            <label class="form-label" for="stg-start">Data de Início</label>
            <input class="form-input" type="date" id="stg-start" name="startedAt" value="${V.escapeHTML(stage.startedAt ? stage.startedAt.slice(0, 10) : '')}">
          </div>
          <div class="form-group">
            <label class="form-label" for="stg-end">Data de Conclusão</label>
            <input class="form-input" type="date" id="stg-end" name="completedAt" value="${V.escapeHTML(stage.completedAt ? stage.completedAt.slice(0, 10) : '')}">
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="stg-justification">Justificativa (para reabertura ou revalidação)</label>
            <input class="form-input" id="stg-justification" name="justification" placeholder="Descreva o motivo da reabertura ou revisão">
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="stg-block">Motivo do Bloqueio (se bloqueada)</label>
            <input class="form-input" id="stg-block" name="blockReason" value="${V.escapeHTML(stage.blockReason || '')}" placeholder="Descreva o impedimento">
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="stg-notes">Observações</label>
            <textarea class="form-textarea" id="stg-notes" name="notes">${V.escapeHTML(stage.notes || '')}</textarea>
          </div>
        </div>
        <div id="stage-form-errors" class="form-error" style="margin-top: 10px;"></div>
        <div class="modal-footer" style="padding: 16px 0 0 0; margin-top: 16px;">
          <button type="button" class="btn btn-secondary-light" id="stg-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary" id="stg-save-btn">Salvar etapa</button>
        </div>
      </form>
      ${historyHtml}
    `);

    document.getElementById('stg-cancel-btn').addEventListener('click', UI.closeModal);
    document.getElementById('stage-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nextStatus = String(fd.get('status'));
      const justification = String(fd.get('justification') || '').trim();
      const wasCompleted = stage.status === 'concluida';
      const wasPendingReval = stage.status === 'revalidacao_pendente';
      const isReopening = wasCompleted && nextStatus !== 'concluida';
      const nowIso = new Date().toISOString();

      const updated = {
        ...stage,
        status: nextStatus,
        responsible: String(fd.get('responsible') || '').trim(),
        startedAt: String(fd.get('startedAt') || '').trim(),
        completedAt: String(fd.get('completedAt') || '').trim(),
        blockReason: String(fd.get('blockReason') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
        history: stage.history ? [...stage.history] : []
      };

      const errBox = document.getElementById('stage-form-errors');

      if (nextStatus === 'em_andamento' && !updated.startedAt) {
        updated.startedAt = nowIso.slice(0, 10);
      }

      if (nextStatus === 'bloqueada' && !updated.blockReason) {
        errBox.textContent = 'Informe o motivo do bloqueio para marcar a etapa como bloqueada.';
        return;
      }

      const affectedSubsequent = [];
      if (isReopening) {
        const eligibleStatuses = V.STAGE_REVALIDATION_ELIGIBLE_STATUSES || ['concluida', 'em_andamento', 'bloqueada'];
        const subsequentAffected = allStages.filter(
          (s) => s.order > stage.order && eligibleStatuses.includes(s.status)
        );
        const subsequentNames = subsequentAffected.map((s) => `${s.order}. ${s.name}`).join(', ');
        const msg = subsequentAffected.length > 0
          ? `A Etapa ${stage.order} (${stage.name}) já estava concluída. Reabri-la marcará as etapas posteriores iniciadas ou concluídas (${subsequentNames}) como "Revalidação pendente" até serem revisadas na ordem do fluxo. Etapas não iniciadas não serão alteradas e todo o histórico anterior será preservado. Continuar?`
          : `A Etapa ${stage.order} (${stage.name}) já estava concluída. Reabri-la exigirá nova validação para concluir novamente. O histórico anterior será preservado. Continuar?`;

        const confirmed = await UI.confirmAction('Reabrir etapa já concluída', msg, 'Reabrir etapa');
        if (!confirmed) return;

        // Preserva histórico e registra a conclusão anterior antes de limpar completedAt ativo
        const prevCompletedText = stage.completedAt ? ` (conclusão anterior: ${stage.completedAt})` : '';
        const justText = justification ? ` — Justificativa: ${justification}` : '';
        updated.completedAt = '';
        updated.revalidationRequired = null;
        updated.history.unshift({
          at: nowIso,
          action: `Etapa reaberta para "${nextStatus}"${prevCompletedText}${justText}`,
          status: updated.status,
          responsible: updated.responsible || 'Não informado'
        });

        for (const sub of subsequentAffected) {
          const subHistory = sub.history ? [...sub.history] : [];
          const subPrevInfo = sub.completedAt
            ? ` (conclusão anterior: ${sub.completedAt})`
            : ` (status anterior: ${sub.status})`;
          subHistory.unshift({
            at: nowIso,
            action: `Marcada para revalidação devido à reabertura da Etapa ${stage.order} (${stage.name})${subPrevInfo}${justText}`,
            status: 'revalidacao_pendente',
            responsible: updated.responsible || sub.responsible || 'Operador'
          });
          affectedSubsequent.push({
            ...sub,
            status: 'revalidacao_pendente',
            completedAt: '',
            revalidationRequired: {
              since: nowIso,
              reopenedStageOrder: stage.order,
              reopenedStageName: stage.name,
              previousStatus: sub.status,
              justification,
              operator: updated.responsible || 'Operador'
            },
            history: subHistory
          });
        }
      }

      if (nextStatus === 'concluida') {
        const [audits, pendings, deliveries] = await Promise.all([
          DB.getByIndex('audits', 'projectId', stage.projectId),
          DB.getByIndex('pending_items', 'projectId', stage.projectId),
          DB.getByIndex('deliveries', 'projectId', stage.projectId)
        ]);
        const check = V.validateStageCompletion(updated, allStages, audits, pendings, deliveries);
        if (!check.valid) {
          errBox.textContent = check.errors.join(' ');
          return;
        }
        if (!updated.completedAt) {
          updated.completedAt = nowIso.slice(0, 10);
        }
        updated.revalidationRequired = null;
        updated.history.unshift({
          at: nowIso,
          action: wasPendingReval
            ? `Etapa revalidada e concluída${justification ? ` — ${justification}` : ''}`
            : 'Etapa concluída',
          status: updated.status,
          responsible: updated.responsible || 'Não informado'
        });
      } else if (!isReopening) {
        updated.history.unshift({
          at: nowIso,
          action: `Status atualizado para ${updated.status}`,
          status: updated.status,
          responsible: updated.responsible || 'Não informado'
        });
      }

      try {
        if (isReopening) {
          await DB.putWorkflowStagesAtomic([updated, ...affectedSubsequent], {
            entityType: 'workflow',
            entityId: stage.projectId,
            action: `Etapa ${stage.order} reaberta (${stage.name})`,
            details: affectedSubsequent.length > 0
              ? `Status: ${updated.status}; ${affectedSubsequent.length} etapa(s) marcada(s) para revalidação`
              : `Status: ${updated.status}`
          });
        } else {
          await DB.putRecordWithLog('workflow_stages', updated, {
            entityType: 'workflow',
            entityId: stage.projectId,
            action: wasPendingReval && nextStatus === 'concluida' ? `Etapa ${stage.order} revalidada (${stage.name})` : `Etapa ${stage.order} (${stage.name})`,
            details: `Status: ${updated.status}`
          });
        }
        UI.showToast(
          isReopening
            ? `Etapa ${stage.order} reaberta. ${affectedSubsequent.length} etapa(s) posterior(es) sinalizada(s) para revalidação.`
            : (wasPendingReval && nextStatus === 'concluida' ? `Etapa ${stage.order} revalidada com sucesso.` : `Etapa ${stage.order} atualizada.`),
          'success'
        );
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        errBox.textContent = err.message || 'Erro ao atualizar etapa.';
      }
    });
  }

  async function render(container, topbarActions, navigate, params = {}) {
    topbarActions.innerHTML = '';

    const projects = (await DB.getAll('projects')) || [];
    const activeList = projects.filter((p) => p.status !== 'Arquivado');

    if (params.projectId) {
      selectedProjectId = params.projectId;
    } else if (!selectedProjectId || !activeList.some((p) => p.id === selectedProjectId)) {
      selectedProjectId = activeList[0]?.id || '';
    }

    if (activeList.length === 0) {
      container.innerHTML = UI.renderEmptyState(
        'Nenhum projeto para acompanhar no fluxo',
        'Crie um projeto primeiro para gerenciar as 8 etapas oficiais do fluxo operacional da TRAMA.',
        '<button type="button" class="btn btn-primary btn-sm" id="wf-go-projects">Ir para Projetos</button>'
      );
      document.getElementById('wf-go-projects').addEventListener('click', () => navigate('projects', { openNew: true }));
      return;
    }

    await root.TramaProjects.initProjectWorkflow(selectedProjectId);
    const stages = (await DB.getByIndex('workflow_stages', 'projectId', selectedProjectId))
      .sort((a, b) => a.order - b.order);

    const completedCount = stages.filter((s) => s.status === 'concluida').length;
    const revalCount = stages.filter((s) => s.status === 'revalidacao_pendente').length;

    container.innerHTML = `
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-filters">
            <label class="form-label" for="wf-project-select">Projeto selecionado:</label>
            <select class="form-select" id="wf-project-select" style="max-width: 380px;">
              ${activeList.map((p) => `<option value="${V.escapeHTML(p.id)}" ${p.id === selectedProjectId ? 'selected' : ''}>${V.escapeHTML(p.name)} (${V.escapeHTML(p.id)})</option>`).join('')}
            </select>
          </div>
          <div style="display: flex; gap: 8px; align-items: center;">
            ${revalCount > 0 ? `<span class="badge badge-warning">${revalCount} em revalidação</span>` : ''}
            <span class="badge badge-dark">${completedCount} / 8 etapas concluídas</span>
          </div>
        </div>
      </div>

      <div class="workflow-stepper">
        ${stages.map((st) => {
          const ruleDef = V.WORKFLOW_STAGES.find((r) => r.order === st.order);
          return `
            <article class="stage-card stage-${V.escapeHTML(st.status)}">
              <div class="stage-header">
                <span class="stage-number">ETAPA 0${st.order}</span>
                ${UI.getStatusBadge(st.status)}
              </div>
              <h3 class="stage-title">${V.escapeHTML(st.name)}</h3>
              <div class="stage-meta">
                <span><strong>Responsável:</strong> ${V.escapeHTML(st.responsible || 'Não definido')}</span>
                <span><strong>Início:</strong> ${UI.formatDate(st.startedAt)}</span>
                <span><strong>Conclusão:</strong> ${UI.formatDate(st.completedAt)}</span>
                ${st.status === 'bloqueada' && st.blockReason ? `<span style="color: var(--color-error);"><strong>Bloqueio:</strong> ${V.escapeHTML(st.blockReason)}</span>` : ''}
                ${st.status === 'revalidacao_pendente' && st.revalidationRequired ? `<span style="color: var(--color-warning-text);"><strong>Revalidar após:</strong> Etapa ${st.revalidationRequired.reopenedStageOrder}</span>` : ''}
              </div>
              <p style="font-size: 0.75rem; color: var(--color-text-muted);">${V.escapeHTML(ruleDef?.rule || '')}</p>
              <button type="button" class="btn btn-secondary-light btn-sm" data-stage-id="${V.escapeHTML(st.id)}" style="margin-top: auto;">Gerenciar etapa</button>
            </article>
          `;
        }).join('')}
      </div>
    `;

    const reload = () => render(container, topbarActions, navigate);

    document.getElementById('wf-project-select').addEventListener('change', (e) => {
      selectedProjectId = e.target.value;
      reload();
    });

    container.querySelectorAll('[data-stage-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stId = btn.getAttribute('data-stage-id');
        const st = stages.find((item) => item.id === stId);
        if (st) openStageModal(st, stages, reload);
      });
    });
  }

  root.TramaWorkflow = { render };
})(window);
