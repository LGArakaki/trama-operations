(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  let searchQuery = '';

  function openClientForm(existing = null, onSaved) {
    const isEdit = Boolean(existing);
    const defaultId = isEdit ? existing.id : V.generateId('CLI');

    UI.openModal(isEdit ? `Editar Cliente — ${existing.id}` : 'Novo Cliente', `
      <div class="notice-box" style="margin-bottom: 14px;">
        Dados cadastrais são armazenados apenas localmente no dispositivo e tratados como informações privadas.
      </div>
      <form id="client-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="cli-id">ID *</label>
            <input class="form-input" id="cli-id" name="id" value="${V.escapeHTML(defaultId)}" ${isEdit ? 'readonly' : 'required'}>
          </div>
          <div class="form-group">
            <label class="form-label" for="cli-business">Tipo de Negócio</label>
            <input class="form-input" id="cli-business" name="businessType" value="${V.escapeHTML(existing?.businessType || '')}" placeholder="Ex.: Comércio local, Clínica">
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="cli-name">Nome ou Razão Social *</label>
            <input class="form-input" id="cli-name" name="name" value="${V.escapeHTML(existing?.name || '')}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="cli-contact">Nome de Contato</label>
            <input class="form-input" id="cli-contact" name="contactName" value="${V.escapeHTML(existing?.contactName || '')}">
          </div>
          <div class="form-group">
            <label class="form-label" for="cli-email">E-mail</label>
            <input class="form-input" type="email" id="cli-email" name="email" value="${V.escapeHTML(existing?.email || '')}">
          </div>
          <div class="form-group">
            <label class="form-label" for="cli-phone">Telefone</label>
            <input class="form-input" id="cli-phone" name="phone" value="${V.escapeHTML(existing?.phone || '')}">
          </div>
          <div class="form-group form-group-full">
            <label class="form-label" for="cli-notes">Observações</label>
            <textarea class="form-textarea" id="cli-notes" name="notes">${V.escapeHTML(existing?.notes || '')}</textarea>
          </div>
        </div>
        <div id="client-form-errors" class="form-error" style="margin-top: 10px;"></div>
        <div class="modal-footer" style="padding: 16px 0 0 0; margin-top: 16px;">
          <button type="button" class="btn btn-secondary-light" id="cli-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar alterações' : 'Cadastrar cliente'}</button>
        </div>
      </form>
    `);

    document.getElementById('cli-cancel-btn').addEventListener('click', UI.closeModal);
    document.getElementById('client-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const record = {
        id: String(fd.get('id') || '').trim(),
        name: String(fd.get('name') || '').trim(),
        contactName: String(fd.get('contactName') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        businessType: String(fd.get('businessType') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
        createdAt: existing ? existing.createdAt : new Date().toISOString(),
        archived: existing ? Boolean(existing.archived) : false
      };

      const check = V.validateClient(record);
      const errBox = document.getElementById('client-form-errors');
      if (!check.valid) {
        errBox.textContent = check.errors.join(' ');
        return;
      }

      try {
        if (isEdit) {
          await DB.putRecordWithLog('clients', record, { entityType: 'client', entityId: record.id, action: 'Cliente atualizado', details: record.name });
          UI.showToast('Cliente atualizado.', 'success');
        } else {
          await DB.addUniqueWithLog('clients', record, { entityType: 'client', entityId: record.id, action: 'Cliente cadastrado', details: record.name });
          UI.showToast('Cliente cadastrado.', 'success');
        }
        UI.closeModal();
        if (onSaved) onSaved();
      } catch (err) {
        errBox.textContent = err.message || 'Erro ao salvar cliente.';
      }
    });
  }

  async function render(container, topbarActions) {
    topbarActions.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" id="clients-new-btn">+ Novo Cliente</button>
    `;

    const allClients = (await DB.getAll('clients')) || [];
    const filtered = allClients.filter((c) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return `${c.id} ${c.name} ${c.contactName || ''} ${c.businessType || ''}`.toLowerCase().includes(q);
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    container.innerHTML = `
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-filters">
            <input type="search" class="form-input" id="cli-search-input" style="max-width: 300px;" placeholder="Pesquisar cliente, contato ou ramo..." value="${V.escapeHTML(searchQuery)}">
          </div>
          <span class="badge badge-neutral">${filtered.length} cliente(s)</span>
        </div>
      </div>

      ${filtered.length === 0
        ? UI.renderEmptyState(
            'Nenhum cliente cadastrado',
            'Cadastre clientes para associá-los aos projetos sem misturar dados de empresas diferentes.',
            '<button type="button" class="btn btn-primary btn-sm" id="cli-empty-new-btn">+ Novo Cliente</button>'
          )
        : `
          <div class="card" style="padding: 0; overflow: hidden;">
            <div class="table-wrapper" style="border: none; border-radius: 0;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>ID / Razão Social</th>
                    <th>Contato</th>
                    <th>Ramo</th>
                    <th>Cadastro</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map((c) => `
                    <tr>
                      <td><strong>${V.escapeHTML(c.name)}</strong><br><small style="color: var(--color-text-muted);">${V.escapeHTML(c.id)}</small></td>
                      <td>${V.escapeHTML(c.contactName || '—')}<br><small style="color: var(--color-text-muted);">${V.escapeHTML(c.email || c.phone || '')}</small></td>
                      <td>${V.escapeHTML(c.businessType || '—')}</td>
                      <td>${UI.formatDate(c.createdAt)}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-secondary-light btn-sm" data-cli-action="edit" data-id="${V.escapeHTML(c.id)}">Editar</button>
                          <button type="button" class="btn btn-danger btn-sm" data-cli-action="delete" data-id="${V.escapeHTML(c.id)}">Excluir</button>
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
    document.getElementById('clients-new-btn').addEventListener('click', () => openClientForm(null, reload));
    document.getElementById('cli-empty-new-btn')?.addEventListener('click', () => openClientForm(null, reload));
    document.getElementById('cli-search-input').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      reload();
    });

    container.querySelectorAll('[data-cli-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-cli-action');
        const client = await DB.getById('clients', id);
        if (!client) return;

        if (action === 'edit') {
          openClientForm(client, reload);
        } else if (action === 'delete') {
          const linkedProjects = await DB.getByIndex('projects', 'clientId', id);
          if (linkedProjects.length > 0) {
            UI.showToast(`Cliente vinculado a ${linkedProjects.length} projeto(s). Desvincule antes de excluir.`, 'warning');
            return;
          }
          const ok = await UI.confirmAction(
            'Excluir cliente',
            `Deseja excluir o cliente "${client.name}" (${client.id})?`,
            'Excluir'
          );
          if (!ok) return;
          await DB.deleteRecordWithLog('clients', id, { entityType: 'client', entityId: id, action: 'Cliente excluído', details: client.name });
          UI.showToast('Cliente excluído.', 'success');
          reload();
        }
      });
    });
  }

  root.TramaClients = { render };
})(window);
