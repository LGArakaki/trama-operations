(function (root) {
  'use strict';

  const { escapeHTML } = root.TramaValidation;

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3800);
  }

  function openModal(title, htmlContent) {
    const overlay = document.getElementById('modal-overlay');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    if (!overlay || !titleEl || !bodyEl) return;

    titleEl.textContent = title;
    bodyEl.innerHTML = htmlContent;
    overlay.classList.remove('hidden');
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    const bodyEl = document.getElementById('modal-body');
    if (!overlay || !bodyEl) return;

    overlay.classList.add('hidden');
    bodyEl.innerHTML = '';
  }

  function confirmAction(title, message, confirmLabel = 'Confirmar') {
    return new Promise((resolve) => {
      const overlay = document.getElementById('confirm-overlay');
      const titleEl = document.getElementById('confirm-title');
      const msgEl = document.getElementById('confirm-message');
      const okBtn = document.getElementById('confirm-ok-btn');
      const cancelBtn = document.getElementById('confirm-cancel-btn');

      titleEl.textContent = title;
      msgEl.textContent = message;
      okBtn.textContent = confirmLabel;
      overlay.classList.remove('hidden');

      const cleanup = (result) => {
        overlay.classList.add('hidden');
        okBtn.removeEventListener('click', onOk);
        cancelBtn.removeEventListener('click', onCancel);
        resolve(result);
      };

      const onOk = () => cleanup(true);
      const onCancel = () => cleanup(false);

      okBtn.addEventListener('click', onOk);
      cancelBtn.addEventListener('click', onCancel);
    });
  }

  function formatDate(isoOrDate) {
    if (!isoOrDate) return '—';
    const d = new Date(isoOrDate.length === 10 ? `${isoOrDate}T00:00:00` : isoOrDate);
    if (Number.isNaN(d.getTime())) return escapeHTML(isoOrDate);
    return d.toLocaleDateString('pt-BR');
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return escapeHTML(iso);
    return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  function getStatusBadge(status) {
    const map = {
      'Planejamento': 'badge-neutral',
      'Pendente': 'badge-neutral',
      'nao_iniciada': 'badge-neutral',
      'Em preparação': 'badge-neutral',
      'Em andamento': 'badge-info',
      'em_andamento': 'badge-info',
      'Em tratamento': 'badge-info',
      'Em auditoria': 'badge-dark',
      'Concluído': 'badge-success',
      'Concluída': 'badge-success',
      'concluida': 'badge-success',
      'Resolvida': 'badge-success',
      'Aprovado': 'badge-success',
      'Pausado': 'badge-warning',
      'Aberta': 'badge-warning',
      'Correção solicitada': 'badge-warning',
      'revalidacao_pendente': 'badge-warning',
      'Bloqueada': 'badge-danger',
      'bloqueada': 'badge-danger',
      'Reprovado': 'badge-danger',
      'Cancelada': 'badge-neutral',
      'Arquivado': 'badge-neutral'
    };
    const cls = map[status] || 'badge-neutral';
    const labelMap = {
      'nao_iniciada': 'Não iniciada',
      'em_andamento': 'Em andamento',
      'revalidacao_pendente': 'Revalidação pendente',
      'concluida': 'Concluída',
      'bloqueada': 'Bloqueada'
    };
    return `<span class="badge ${cls}">${escapeHTML(labelMap[status] || status)}</span>`;
  }

  function getPriorityBadge(priority) {
    const map = {
      'Baixa': 'badge-neutral',
      'Média': 'badge-info',
      'Alta': 'badge-warning',
      'Crítica': 'badge-danger'
    };
    return `<span class="badge ${map[priority] || 'badge-neutral'}">${escapeHTML(priority)}</span>`;
  }

  function renderEmptyState(title, text, actionHtml = '') {
    return `
      <div class="empty-state">
        <h3 class="empty-state-title">${escapeHTML(title)}</h3>
        <p class="empty-state-text">${escapeHTML(text)}</p>
        ${actionHtml}
      </div>
    `;
  }

  root.TramaUI = {
    showToast,
    openModal,
    closeModal,
    confirmAction,
    formatDate,
    formatDateTime,
    getStatusBadge,
    getPriorityBadge,
    renderEmptyState
  };
})(window);
