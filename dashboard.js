(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;
  const V = root.TramaValidation;

  async function render(container, topbarActions, navigate) {
    topbarActions.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" id="dash-new-project-btn">+ Novo Projeto</button>
    `;
    document.getElementById('dash-new-project-btn').addEventListener('click', () => {
      navigate('projects', { openNew: true });
    });

    const [projects, tasks, pendings, deliveries, logs, clients] = await Promise.all([
      DB.getAll('projects'),
      DB.getAll('tasks'),
      DB.getAll('pending_items'),
      DB.getAll('deliveries'),
      DB.getAll('activity_logs'),
      DB.getAll('clients')
    ]);

    const nonArchivedProjects = (projects || []).filter((p) => p.status !== 'Arquivado');
    const totalProjects = nonArchivedProjects.length;
    const activeProjects = nonArchivedProjects.filter((p) => ['Planejamento', 'Em andamento', 'Em auditoria'].includes(p.status)).length;
    const completedProjects = nonArchivedProjects.filter((p) => p.status === 'Concluído').length;
    const overdueProjects = nonArchivedProjects.filter((p) => V.isOverdue(p.deadline, p.status)).length;
    const auditProjects = nonArchivedProjects.filter((p) => p.status === 'Em auditoria').length;

    const pendingTasks = (tasks || []).filter((t) => ['Pendente', 'Em andamento', 'Bloqueada'].includes(t.status)).length;
    const openPendings = (pendings || []).filter((p) => p.status !== 'Resolvida').length;
    const completedDeliveries = (deliveries || []).filter((d) => d.status === 'Concluída').length;

    const clientMap = new Map((clients || []).map((c) => [c.id, c.name]));

    const recentProjects = [...nonArchivedProjects]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);

    const upcomingDeadlines = [...nonArchivedProjects]
      .filter((p) => p.status !== 'Concluído' && p.deadline)
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 5);

    const recentLogs = [...(logs || [])]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    container.innerHTML = `
      <section class="kpi-grid" aria-label="Indicadores principais">
        <div class="kpi-card kpi-card-dark">
          <span class="kpi-label">Total de Projetos</span>
          <strong class="kpi-value" data-kpi="total-projects">${totalProjects}</strong>
          <span class="kpi-meta">${(clients || []).length} cliente(s) cadastrado(s)</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Projetos Ativos</span>
          <strong class="kpi-value" data-kpi="active-projects">${activeProjects}</strong>
          <span class="kpi-meta">Planejamento, operação e auditoria</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Projetos Concluídos</span>
          <strong class="kpi-value" data-kpi="completed-projects">${completedProjects}</strong>
          <span class="kpi-meta">Finalizados no sistema</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Projetos Atrasados</span>
          <strong class="kpi-value" data-kpi="overdue-projects">${overdueProjects}</strong>
          <span class="kpi-meta">Prazo vencido e não concluído</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Tarefas Pendentes</span>
          <strong class="kpi-value" data-kpi="pending-tasks">${pendingTasks}</strong>
          <span class="kpi-meta">Pendentes, em andamento ou bloqueadas</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Pendências Abertas</span>
          <strong class="kpi-value" data-kpi="open-pendings">${openPendings}</strong>
          <span class="kpi-meta">Aguardando tratamento</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Projetos em Auditoria</span>
          <strong class="kpi-value" data-kpi="audit-projects">${auditProjects}</strong>
          <span class="kpi-meta">Em verificação de qualidade</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Entregas Realizadas</span>
          <strong class="kpi-value" data-kpi="completed-deliveries">${completedDeliveries}</strong>
          <span class="kpi-meta">Registradas como concluídas</span>
        </div>
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Projetos Recentes</h2>
            <button type="button" class="btn btn-secondary-light btn-sm" id="dash-view-projects">Ver todos</button>
          </div>
          ${recentProjects.length === 0
            ? UI.renderEmptyState(
                'Nenhum projeto cadastrado',
                'Cadastre o primeiro projeto operacional para acompanhar prazos, etapas e entregas.',
                '<button type="button" class="btn btn-primary btn-sm" id="dash-empty-new-proj">Criar primeiro projeto</button>'
              )
            : `
              <div class="table-wrapper">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Projeto</th>
                      <th>Cliente</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${recentProjects.map((p) => `
                      <tr>
                        <td><strong>${V.escapeHTML(p.name)}</strong><br><small style="color: var(--color-text-muted)">${V.escapeHTML(p.id)}</small></td>
                        <td>${V.escapeHTML(clientMap.get(p.clientId) || p.clientName || '—')}</td>
                        <td>${UI.getStatusBadge(p.status)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `
          }
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Próximos Prazos</h2>
            <button type="button" class="btn btn-secondary-light btn-sm" id="dash-view-workflow">Fluxo 8 etapas</button>
          </div>
          ${upcomingDeadlines.length === 0
            ? UI.renderEmptyState(
                'Sem prazos ativos',
                'Projetos em andamento com data de entrega aparecerão aqui em ordem cronológica.'
              )
            : `
              <div class="table-wrapper">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Projeto</th>
                      <th>Prazo</th>
                      <th>Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${upcomingDeadlines.map((p) => {
                      const late = V.isOverdue(p.deadline, p.status);
                      return `
                        <tr>
                          <td><strong>${V.escapeHTML(p.name)}</strong></td>
                          <td>${UI.formatDate(p.deadline)}</td>
                          <td>${late ? '<span class="badge badge-danger">Atrasado</span>' : UI.getPriorityBadge(p.priority)}</td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `
          }
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Atividades Recentes</h2>
          <button type="button" class="btn btn-secondary-light btn-sm" id="dash-view-indicators">Indicadores</button>
        </div>
        ${recentLogs.length === 0
          ? UI.renderEmptyState(
              'Nenhuma atividade registrada',
              'Todas as criações, edições, auditorias e entregas ficam registradas no histórico local.'
            )
          : `
            <div class="activity-list">
              ${recentLogs.map((log) => `
                <div class="activity-item">
                  <div>
                    <strong>${V.escapeHTML(log.action)}</strong> — ${V.escapeHTML(log.details)}
                  </div>
                  <span class="activity-time">${UI.formatDateTime(log.timestamp)}</span>
                </div>
              `).join('')}
            </div>
          `
        }
      </section>
    `;

    document.getElementById('dash-view-projects')?.addEventListener('click', () => navigate('projects'));
    document.getElementById('dash-view-workflow')?.addEventListener('click', () => navigate('workflow'));
    document.getElementById('dash-view-indicators')?.addEventListener('click', () => navigate('indicators'));
    document.getElementById('dash-empty-new-proj')?.addEventListener('click', () => navigate('projects', { openNew: true }));
  }

  root.TramaDashboard = { render };
})(window);
