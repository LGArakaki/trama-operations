(function (root) {
  'use strict';

  const DB = root.TramaDB;
  const UI = root.TramaUI;

  async function render(container, topbarActions) {
    topbarActions.innerHTML = '';

    const [projects, tasks, pendings, audits, deliveries] = await Promise.all([
      DB.getAll('projects'),
      DB.getAll('tasks'),
      DB.getAll('pending_items'),
      DB.getAll('audits'),
      DB.getAll('deliveries')
    ]);

    const nonArchived = (projects || []).filter((p) => p.status !== 'Arquivado');
    const completed = nonArchived.filter((p) => p.status === 'Concluído');
    const active = nonArchived.filter((p) => ['Planejamento', 'Em andamento', 'Em auditoria'].includes(p.status));

    // Tempo médio de execução apenas quando houver projetos concluídos com datas válidas
    const durations = completed
      .map((p) => {
        if (!p.createdAt || !p.completedAt) return null;
        const diffMs = new Date(p.completedAt) - new Date(p.createdAt);
        return diffMs >= 0 ? diffMs / (1000 * 60 * 60 * 24) : null;
      })
      .filter((d) => d !== null);

    const avgExecutionDays = durations.length > 0
      ? `${(durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1)} dias`
      : 'Dados insuficientes';

    const completedTasks = (tasks || []).filter((t) => t.status === 'Concluída').length;
    const openPendings = (pendings || []).filter((p) => p.status !== 'Resolvida').length;

    // Taxa de retrabalho calculada apenas se houver ao menos 1 auditoria registrada
    const totalAudits = (audits || []).length;
    const reworkAudits = (audits || []).filter((a) => a.decision === 'Reprovado' || a.decision === 'Correção solicitada').length;
    const reworkRate = totalAudits > 0
      ? `${((reworkAudits / totalAudits) * 100).toFixed(1)}%`
      : 'Dados insuficientes';

    const deliveriesCount = (deliveries || []).filter((d) => d.status === 'Concluída').length;

    const hasAnyData = nonArchived.length > 0 || (tasks || []).length > 0 || totalAudits > 0;

    container.innerHTML = `
      <div class="notice-box">
        Todos os indicadores abaixo são calculados exclusivamente a partir de registros reais armazenados no IndexedDB. Nenhum valor financeiro ou de produtividade é estimado sem base registrada.
      </div>

      ${!hasAnyData
        ? UI.renderEmptyState(
            'Ainda não há dados operacionais para calcular indicadores',
            'Conforme projetos, tarefas, auditorias e entregas forem registrados, os indicadores reais aparecerão aqui.'
          )
        : `
          <section class="kpi-grid">
            <div class="kpi-card kpi-card-dark">
              <span class="kpi-label">Projetos Concluídos</span>
              <strong class="kpi-value">${completed.length}</strong>
              <span class="kpi-meta">De ${nonArchived.length} projeto(s) não arquivado(s)</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Projetos Ativos</span>
              <strong class="kpi-value">${active.length}</strong>
              <span class="kpi-meta">Em planejamento, operação ou auditoria</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Tempo Médio de Execução</span>
              <strong class="kpi-value" style="font-size: 1.35rem;">${avgExecutionDays}</strong>
              <span class="kpi-meta">${durations.length} projeto(s) concluído(s) medido(s)</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Tarefas Concluídas</span>
              <strong class="kpi-value">${completedTasks}</strong>
              <span class="kpi-meta">De ${(tasks || []).length} tarefa(s) total(is)</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Pendências Abertas</span>
              <strong class="kpi-value">${openPendings}</strong>
              <span class="kpi-meta">De ${(pendings || []).length} pendência(s) total(is)</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Taxa de Retrabalho</span>
              <strong class="kpi-value" style="font-size: 1.35rem;">${reworkRate}</strong>
              <span class="kpi-meta">${totalAudits > 0 ? `${reworkAudits} reprovações/correções em ${totalAudits} auditorias` : 'Nenhuma auditoria registrada'}</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Quantidade de Entregas</span>
              <strong class="kpi-value">${deliveriesCount}</strong>
              <span class="kpi-meta">Entregas marcadas como concluídas</span>
            </div>
          </section>
        `
      }
    `;
  }

  root.TramaIndicators = { render };
})(window);
