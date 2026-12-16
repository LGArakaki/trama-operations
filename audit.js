(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  async function openAuditForm(onSaved) {
    const projects = (await DB.getAll('projects')) || [];
    const activeProjects = projects.filter((p) => p.status !== 'Arquivado');
    if (activeProjects.length === 0) {
      UI.showToast('Cadastre um projeto antes de registrar verificações de auditoria.', 'warning');
      return;
    }

    const defaultId = V.generateId('AUD');

    UI.openModal('Registrar Verificação de Auditoria', `
      <div class="notice-box" style="margin-bottom: 14px;">
        Toda aprovação exige uma verificação efetivamente registrada. Inconsistências devem ser documentadas.
      </div>
      <form id="audit-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="aud-id">ID *</label>
            <input class="form-input" id="aud-id" name="id" value="${V.escapeHTML(defaultId)}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="aud-project">Projeto *</label>
            <select class="form-select" id="aud-project" name="projectId" required>
              ${activeProjects.map((p) => `<option value="${V.escapeHTML(p.id)}">${V.escapeHTML(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="aud-item">Item Verificado *</label>
            <input class="form-input" id="aud-item" name="itemChecked" placeholder="Ex.: Conferência da planilha de catálogo e imagens" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="aud-decision">Decisão *</label>
            <select class="form-select" id="aud-decision" name="decision">
              ${V.AUDIT_DECISIONS.map((d) => `<option value="${d}">${d}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="aud-auditor">Auditor / Operador</label>
            <input class="form-input" id="aud-auditor" name="auditor" placeholder="Nome de quem verificou">
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="aud-incons">Inconsistências Identificadas</label>
            <textarea class="form-textarea" id="aud-incons" name="inconsistencies" placeholder="Descreva desvios encontrados, se houver"></textarea>
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="aud-notes">Observações</label>
            <textarea class="form-textarea" id="aud-notes" name="notes"></textarea>
          </div>
        </div>
        <div id="audit-form-errors" class="form-error" style="margin-top: 10px;"></div>
        <div class="modal-footer" style="padding: 16px 0 0 0; margin-top: 16px;">
          <button type="button" class="btn btn-secondary-light" id="aud-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary">Registrar auditoria</button>
        </div>
      </form>
    `);

    document.getElementById('aud-cancel-btn').addEventListener('click', UI.closeModal);
    document.getElementById('audit-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const record = {
        id: String(fd.get('id') || '').trim(),
        projectId: String(fd.get('projectId') || '').trim(),
        itemChecked: String(fd.get('itemChecked') || '').trim(),
        decision: String(fd.get('decision') || ''),
        auditor: String(fd.get('auditor') || '').trim(),
        inconsistencies: String(fd.get('inconsistencies') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
        createdAt: new Date().toISOString()
      };

      const check = V.validateAudit(record);
      const errBox = document.getElementById('audit-form-errors');
      if (!check.valid) {
        errBox.textContent = check.errors.join(' ');
        return;
      }

      try {
        await DB.addUniqueWithLog('audits', record, { entityType: 'audit', entityId: record.id, action: `Auditoria: ${record.decision}`, details: record.itemChecked });
        UI.showToast('Verificação de auditoria registrada.', 'success');
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        errBox.textContent = err.message || 'Erro ao registrar auditoria.';
      }
    });
  }

  async function render(container, topbarActions) {
    topbarActions.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" id="audit-new-btn">+ Nova Verificação</button>
    `;

    const [audits, projects] = await Promise.all([DB.getAll('audits'), DB.getAll('projects')]);
    const projMap = new Map((projects || []).map((p) => [p.id, p.name]));
    const sorted = [...(audits || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    container.innerHTML = sorted.length === 0
      ? UI.renderEmptyState(
          'Nenhuma verificação de auditoria registrada',
          'Registre verificações de qualidade para aprovar, reprovar ou solicitar correções antes da conclusão dos projetos.',
          '<button type="button" class="btn btn-primary btn-sm" id="aud-empty-new-btn">+ Nova Verificação</button>'
        )
      : `
        <div class="card" style="padding: 0; overflow: hidden;">
          <div class="table-wrapper" style="border: none; border-radius: 0;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Item Verificado</th>
                  <th>Projeto</th>
                  <th>Decisão</th>
                  <th>Inconsistências</th>
                  <th>Data</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                ${sorted.map((a) => `
                  <tr>
                    <td><strong>${V.escapeHTML(a.itemChecked)}</strong><br><small style="color: var(--color-text-muted);">${V.escapeHTML(a.id)}</small></td>
                    <td>${V.escapeHTML(projMap.get(a.projectId) || a.projectId)}</td>
                    <td>${UI.getStatusBadge(a.decision)}</td>
                    <td>${V.escapeHTML(a.inconsistencies || 'Nenhuma')}</td>
                    <td>${UI.formatDateTime(a.createdAt)}</td>
                    <td>
                      <button type="button" class="btn btn-danger btn-sm" data-aud-del="${V.escapeHTML(a.id)}">Excluir</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

    const reload = () => render(container, topbarActions);
    document.getElementById('audit-new-btn').addEventListener('click', () => openAuditForm(reload));
    document.getElementById('aud-empty-new-btn')?.addEventListener('click', () => openAuditForm(reload));

    container.querySelectorAll('[data-aud-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-aud-del');
        const ok = await UI.confirmAction('Excluir registro de auditoria', `Deseja excluir a verificação ${id}?`, 'Excluir');
        if (!ok) return;
        await DB.deleteRecordWithLog('audits', id, { entityType: 'audit', entityId: id, action: 'Registro de auditoria excluído', details: id });
        UI.showToast('Registro excluído.', 'success');
        reload();
      });
    });
  }

  root.TramaAudit = { render };
})(window);
