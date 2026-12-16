(function (root) {
  'use strict';

  const CURRENT_BACKUP_VERSION = root.TRAMA_VERSION || '1.0.5';
  const COMPATIBLE_PREVIOUS_VERSIONS = ['1.0.0', '1.0.1', '1.0.2', '1.0.3', '1.0.4'];

  const PROJECT_STATUSES = ['Planejamento', 'Em andamento', 'Em auditoria', 'Concluído', 'Pausado', 'Arquivado'];
  const PRIORITIES = ['Baixa', 'Média', 'Alta', 'Crítica'];
  const TASK_STATUSES = ['Pendente', 'Em andamento', 'Bloqueada', 'Concluída', 'Cancelada'];
  const PENDING_CATEGORIES = [
    'Informações ausentes',
    'Dados inconsistentes',
    'Problema identificado',
    'Dependência do cliente',
    'Problema técnico',
    'Necessidade de revisão'
  ];
  const PENDING_STATUSES = ['Aberta', 'Em tratamento', 'Resolvida'];
  const AUDIT_DECISIONS = ['Aprovado', 'Reprovado', 'Correção solicitada'];
  const DELIVERY_STATUSES = ['Em preparação', 'Concluída'];
  const STAGE_STATUSES = ['nao_iniciada', 'em_andamento', 'bloqueada', 'revalidacao_pendente', 'concluida'];
  const STAGE_REVALIDATION_ELIGIBLE_STATUSES = ['concluida', 'em_andamento', 'bloqueada'];

  const WORKFLOW_STAGES = [
    { order: 1, key: 'entrada', name: 'Entrada', rule: 'Registrar início e responsável antes de concluir.' },
    { order: 2, key: 'diagnostico', name: 'Diagnóstico', rule: 'Etapa 1 concluída; registrar início e responsável.' },
    { order: 3, key: 'arquitetura', name: 'Arquitetura', rule: 'Etapa 2 concluída; registrar início e responsável.' },
    { order: 4, key: 'estruturacao', name: 'Estruturação', rule: 'Etapa 3 concluída; registrar início e responsável.' },
    { order: 5, key: 'roteamento', name: 'Roteamento', rule: 'Etapa 4 concluída; registrar início e responsável.' },
    { order: 6, key: 'operacao', name: 'Operação', rule: 'Etapa 5 concluída; registrar início e responsável.' },
    { order: 7, key: 'auditoria', name: 'Auditoria', rule: 'Etapa 6 concluída e ao menos 1 auditoria Aprovada sem pendências críticas abertas.' },
    { order: 8, key: 'conclusao', name: 'Conclusão', rule: 'Etapa 7 concluída e ao menos 1 entrega marcada como Concluída.' }
  ];

  function escapeHTML(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateId(prefix) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${y}${m}${d}-${rand}`;
  }

  function isValidEmail(email) {
    if (!email) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
  }

  function isValidDateString(str) {
    if (!str) return false;
    const d = new Date(str);
    return !Number.isNaN(d.getTime());
  }

  function isOverdue(deadline, status, closedStatuses = ['Concluído', 'Concluída', 'Cancelada', 'Arquivado', 'Resolvida']) {
    if (!deadline || closedStatuses.includes(status)) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(`${deadline}T00:00:00`);
    return !Number.isNaN(due.getTime()) && due < today;
  }

  function compareSemver(a, b) {
    const pa = String(a).split('.').map(Number);
    const pb = String(b).split('.').map(Number);
    if (pa.length !== 3 || pb.length !== 3 || pa.some(Number.isNaN) || pb.some(Number.isNaN)) {
      return null;
    }
    for (let i = 0; i < 3; i += 1) {
      if (pa[i] > pb[i]) return 1;
      if (pa[i] < pb[i]) return -1;
    }
    return 0;
  }

  function clonePayload(payload) {
    return JSON.parse(JSON.stringify(payload));
  }

  function migrateFromLegacy10x(payload, sourceVersion) {
    const cloned = clonePayload(payload);
    if (!cloned.data || typeof cloned.data !== 'object' || Array.isArray(cloned.data)) {
      return cloned;
    }
    cloned.data.projects = (Array.isArray(cloned.data.projects) ? cloned.data.projects : []).map((p) => ({
      ...p,
      reopenedAt: p.reopenedAt || '',
      completedAt: p.completedAt || '',
      history: Array.isArray(p.history) ? p.history : []
    }));
    cloned.data.workflow_stages = (Array.isArray(cloned.data.workflow_stages) ? cloned.data.workflow_stages : []).map((s) => ({
      ...s,
      revalidationRequired: s.revalidationRequired !== undefined ? s.revalidationRequired : null,
      history: Array.isArray(s.history) ? s.history : []
    }));
    if (!Array.isArray(cloned.data.activity_logs) && ['1.0.0', '1.0.1', '1.0.2'].includes(sourceVersion)) {
      cloned.data.activity_logs = [];
    }
    cloned.migratedFrom = sourceVersion;
    cloned.schemaVersion = CURRENT_BACKUP_VERSION;
    return cloned;
  }

  function migrateFrom103Or104(payload, sourceVersion) {
    const cloned = clonePayload(payload);
    cloned.migratedFrom = sourceVersion;
    cloned.schemaVersion = CURRENT_BACKUP_VERSION;
    return cloned;
  }

  const SUPPORTED_MIGRATIONS = {
    '1.0.0': (p) => migrateFromLegacy10x(p, '1.0.0'),
    '1.0.1': (p) => migrateFromLegacy10x(p, '1.0.1'),
    '1.0.2': (p) => migrateFromLegacy10x(p, '1.0.2'),
    '1.0.3': (p) => migrateFrom103Or104(p, '1.0.3'),
    '1.0.4': (p) => migrateFrom103Or104(p, '1.0.4')
  };

  function checkBackupCompatibility(payload) {
    const version = payload?.schemaVersion || payload?.appVersion;
    if (!version || typeof version !== 'string') {
      return {
        status: 'invalid',
        compatible: false,
        message: 'Versão do formato de backup ausente ou inválida.'
      };
    }

    if (payload?.appVersion && payload?.schemaVersion && payload.appVersion !== payload.schemaVersion && !payload.migratedFrom) {
      const cmpPair = compareSemver(payload.appVersion, payload.schemaVersion);
      if (cmpPair === null) {
        return {
          status: 'invalid',
          compatible: false,
          message: 'Versões de aplicativo e esquema inválidas no backup.'
        };
      }
    }

    const cmp = compareSemver(version, CURRENT_BACKUP_VERSION);
    if (cmp === null) {
      return {
        status: 'invalid',
        compatible: false,
        message: `Formato de versão inválido no backup ("${version}").`
      };
    }

    if (cmp > 0 || (typeof payload.dbVersion === 'number' && payload.dbVersion > 1)) {
      return {
        status: 'future_unsupported',
        compatible: false,
        message: `Backup de versão futura não suportada (${version}, banco v${payload.dbVersion}). Atualize o TRAMA OPERATIONS antes de restaurar.`
      };
    }

    if (version === CURRENT_BACKUP_VERSION) {
      return {
        status: 'compatible',
        compatible: true,
        message: `Backup compatível (v${version}).`
      };
    }

    if (Object.prototype.hasOwnProperty.call(SUPPORTED_MIGRATIONS, version)) {
      return {
        status: 'previous_compatible',
        compatible: true,
        message: `Backup de versão anterior com migração explícita (v${version} → v${CURRENT_BACKUP_VERSION}).`
      };
    }

    return {
      status: 'invalid',
      compatible: false,
      message: `Versão de backup desconhecida ou sem migração implementada ("${version}").`
    };
  }

  function validateProject(data) {
    const errors = [];
    if (!data || typeof data !== 'object') return { valid: false, errors: ['Registro de projeto inválido.'] };
    if (!data.id || !String(data.id).trim()) errors.push('ID do projeto é obrigatório.');
    if (!data.name || String(data.name).trim().length < 2) errors.push('Nome do projeto deve ter ao menos 2 caracteres.');
    if (!data.service || !String(data.service).trim()) errors.push('Serviço é obrigatório.');
    if (!data.deadline || !isValidDateString(data.deadline)) errors.push('Prazo válido é obrigatório.');
    if (!PRIORITIES.includes(data.priority)) errors.push('Prioridade inválida.');
    if (!PROJECT_STATUSES.includes(data.status)) errors.push('Status inválido.');
    return { valid: errors.length === 0, errors };
  }

  function validateClient(data) {
    const errors = [];
    if (!data || typeof data !== 'object') return { valid: false, errors: ['Registro de cliente inválido.'] };
    if (!data.id || !String(data.id).trim()) errors.push('ID do cliente é obrigatório.');
    if (!data.name || String(data.name).trim().length < 2) errors.push('Nome ou razão social é obrigatório.');
    if (data.email && !isValidEmail(data.email)) errors.push('E-mail informado é inválido.');
    return { valid: errors.length === 0, errors };
  }

  function validateTask(data) {
    const errors = [];
    if (!data || typeof data !== 'object') return { valid: false, errors: ['Registro de tarefa inválido.'] };
    if (!data.id || !String(data.id).trim()) errors.push('ID da tarefa é obrigatório.');
    if (!data.projectId || !String(data.projectId).trim()) errors.push('Projeto associado é obrigatório.');
    if (!data.title || String(data.title).trim().length < 2) errors.push('Título da tarefa é obrigatório.');
    if (!PRIORITIES.includes(data.priority)) errors.push('Prioridade inválida.');
    if (!TASK_STATUSES.includes(data.status)) errors.push('Status inválido.');
    return { valid: errors.length === 0, errors };
  }

  function validatePending(data) {
    const errors = [];
    if (!data || typeof data !== 'object') return { valid: false, errors: ['Registro de pendência inválido.'] };
    if (!data.id || !String(data.id).trim()) errors.push('ID da pendência é obrigatório.');
    if (!data.projectId || !String(data.projectId).trim()) errors.push('Projeto relacionado é obrigatório.');
    if (!data.description || String(data.description).trim().length < 3) errors.push('Descrição da pendência é obrigatória.');
    if (!PENDING_CATEGORIES.includes(data.category)) errors.push('Categoria inválida.');
    if (!PRIORITIES.includes(data.priority)) errors.push('Prioridade inválida.');
    if (!PENDING_STATUSES.includes(data.status)) errors.push('Status inválido.');
    return { valid: errors.length === 0, errors };
  }

  function validateAudit(data) {
    const errors = [];
    if (!data || typeof data !== 'object') return { valid: false, errors: ['Registro de auditoria inválido.'] };
    if (!data.id || !String(data.id).trim()) errors.push('ID da auditoria é obrigatório.');
    if (!data.projectId || !String(data.projectId).trim()) errors.push('Projeto é obrigatório.');
    if (!data.itemChecked || String(data.itemChecked).trim().length < 2) errors.push('Item verificado é obrigatório.');
    if (!AUDIT_DECISIONS.includes(data.decision)) errors.push('Decisão da auditoria é inválida.');
    return { valid: errors.length === 0, errors };
  }

  function validateDelivery(data) {
    const errors = [];
    if (!data || typeof data !== 'object') return { valid: false, errors: ['Registro de entrega inválido.'] };
    if (!data.id || !String(data.id).trim()) errors.push('ID da entrega é obrigatório.');
    if (!data.projectId || !String(data.projectId).trim()) errors.push('Projeto é obrigatório.');
    if (!data.contentSummary || String(data.contentSummary).trim().length < 3) errors.push('Descrição do conteúdo entregue é obrigatória.');
    if (!data.deliveryDate || !isValidDateString(data.deliveryDate)) errors.push('Data da entrega válida é obrigatória.');
    if (!DELIVERY_STATUSES.includes(data.status)) errors.push('Status da entrega inválido.');
    return { valid: errors.length === 0, errors };
  }

  function validateWorkflowStage(data) {
    const errors = [];
    if (!data || typeof data !== 'object') return { valid: false, errors: ['Registro de etapa inválido.'] };
    if (!data.id || !String(data.id).trim()) errors.push('ID da etapa é obrigatório.');
    if (!data.projectId || !String(data.projectId).trim()) errors.push('Projeto da etapa é obrigatório.');
    if (typeof data.order !== 'number' || data.order < 1 || data.order > 8) errors.push('Ordem da etapa inválida.');
    if (!data.name || !String(data.name).trim()) errors.push('Nome da etapa é obrigatório.');
    if (!STAGE_STATUSES.includes(data.status)) errors.push('Status da etapa inválido.');
    return { valid: errors.length === 0, errors };
  }

  function validateStageCompletion(stage, allStages, projectAudits, projectPendings, projectDeliveries) {
    const errors = [];
    if (!stage) {
      return { valid: false, errors: ['Etapa não encontrada.'] };
    }
    if (stage.status === 'bloqueada') {
      errors.push('Etapa está marcada como bloqueada. Desbloqueie antes de concluir.');
    }
    if (!stage.startedAt) {
      errors.push('É obrigatório registrar o início da etapa antes de concluí-la.');
    }
    if (!stage.responsible || !String(stage.responsible).trim()) {
      errors.push('É obrigatório informar o responsável pela etapa.');
    }
    if (stage.order > 1) {
      const earlierPendingReval = (allStages || []).find(
        (s) => s.order < stage.order && s.status === 'revalidacao_pendente'
      );
      const prev = (allStages || []).find((s) => s.order === stage.order - 1);
      if (!prev || prev.status !== 'concluida') {
        if (prev && prev.status === 'revalidacao_pendente') {
          errors.push(`A etapa anterior (${stage.order - 1}) está pendente de revalidação.`);
        } else {
          errors.push(`A etapa anterior (${stage.order - 1}) precisa estar concluída.`);
        }
      }
      if (earlierPendingReval && (!prev || prev.order !== earlierPendingReval.order)) {
        errors.push(`Existe dependência anterior (${earlierPendingReval.order}. ${earlierPendingReval.name}) pendente de revalidação.`);
      }
    }
    if (stage.order === 7) {
      const hasApprovedAudit = (projectAudits || []).some((a) => a.decision === 'Aprovado');
      if (!hasApprovedAudit) {
        errors.push('Etapa 7 (Auditoria) exige ao menos 1 verificação registrada como Aprovado.');
      }
      const hasCriticalOpen = (projectPendings || []).some(
        (p) => p.status !== 'Resolvida' && p.priority === 'Crítica'
      );
      if (hasCriticalOpen) {
        errors.push('Existem pendências críticas abertas impedindo a conclusão da Auditoria.');
      }
    }
    if (stage.order === 8) {
      const hasConcludedDelivery = (projectDeliveries || []).some((d) => d.status === 'Concluída');
      if (!hasConcludedDelivery) {
        errors.push('Etapa 8 (Conclusão) exige ao menos 1 entrega registrada como Concluída.');
      }
    }
    return { valid: errors.length === 0, errors };
  }

  function validateProjectCompletion(project, allStages, projectPendings, projectAudits, projectDeliveries) {
    const errors = [];
    if (!allStages || allStages.length < 8) {
      errors.push('O projeto não possui as 8 etapas oficiais do fluxo operacional iniciadas e concluídas.');
      return { valid: false, errors };
    }

    const pendingReval = allStages.filter((s) => s.status === 'revalidacao_pendente');
    if (pendingReval.length > 0) {
      errors.push(`Existem etapas pendentes de revalidação (${pendingReval.map((s) => `${s.order}. ${s.name}`).join(', ')}).`);
    }

    const notCompleted = allStages.filter((s) => s.status !== 'concluida' && s.status !== 'revalidacao_pendente');
    if (notCompleted.length > 0) {
      errors.push(`Todas as 8 etapas precisam estar concluídas antes de concluir o projeto (pendentes: ${notCompleted.map((s) => s.order).join(', ')}).`);
    }

    const stage8 = allStages.find((s) => s.order === 8);
    if (!stage8 || stage8.status !== 'concluida') {
      errors.push('A Etapa 8 (Conclusão) precisa estar concluída.');
    } else {
      const stage8Check = validateStageCompletion(stage8, allStages, projectAudits, projectPendings, projectDeliveries);
      if (!stage8Check.valid) {
        errors.push(...stage8Check.errors);
      }
    }

    const criticalOpen = (projectPendings || []).filter(
      (p) => p.status !== 'Resolvida' && p.priority === 'Crítica'
    );
    if (criticalOpen.length > 0) {
      errors.push(`Existem ${criticalOpen.length} pendência(s) crítica(s) em aberto.`);
    }

    return { valid: errors.length === 0, errors };
  }

  function validateHistoryArray(history, contextLabel) {
    const errors = [];
    if (history === undefined) return errors;
    if (!Array.isArray(history)) {
      errors.push(`Histórico inválido em ${contextLabel}: deve ser uma lista.`);
      return errors;
    }
    for (let i = 0; i < history.length; i += 1) {
      const entry = history[i];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`Entrada histórica inválida em ${contextLabel} (posição ${i + 1}).`);
        break;
      }
      if (!entry.action || !String(entry.action).trim()) {
        errors.push(`Entrada histórica sem descrição de ação em ${contextLabel} (posição ${i + 1}).`);
        break;
      }
      if (!entry.at || !isValidDateString(entry.at)) {
        errors.push(`Entrada histórica com data inválida em ${contextLabel} (posição ${i + 1}).`);
        break;
      }
    }
    return errors;
  }

  function validateActivityLog(data) {
    const errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { valid: false, errors: ['Registro de histórico de atividade inválido.'] };
    }
    if (!data.id || !String(data.id).trim()) errors.push('ID do log de atividade é obrigatório.');
    if (!data.entityType || !String(data.entityType).trim()) errors.push('Tipo de entidade do log é obrigatório.');
    if (!data.entityId || !String(data.entityId).trim()) errors.push('ID da entidade do log é obrigatório.');
    if (!data.action || !String(data.action).trim()) errors.push('Ação do log é obrigatória.');
    if (!data.timestamp || !isValidDateString(data.timestamp)) errors.push('Timestamp válido do log é obrigatório.');
    return { valid: errors.length === 0, errors };
  }

  function validateBackupPayload(payload) {
    const errors = [];
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { valid: false, compatibility: 'invalid', compatibilityMessage: 'Arquivo JSON inválido.', errors: ['Arquivo JSON inválido.'] };
    }
    if (payload.app !== 'TRAMA_OPERATIONS') {
      errors.push('Arquivo não pertence ao sistema TRAMA OPERATIONS.');
    }
    if (typeof payload.dbVersion !== 'number' || payload.dbVersion < 1) {
      errors.push('Versão de banco inválida no arquivo de backup.');
    }

    const compat = checkBackupCompatibility(payload);
    if (!compat.compatible) {
      errors.push(compat.message);
    }

    const sourceVersion = payload.schemaVersion || payload.appVersion;
    const requiredStores = [
      'projects',
      'clients',
      'workflow_stages',
      'tasks',
      'pending_items',
      'audits',
      'deliveries',
      'activity_logs'
    ];

    if (!payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
      errors.push('Estrutura "data" ausente ou inválida no backup.');
      return { valid: false, compatibility: compat.status, compatibilityMessage: compat.message, errors };
    }

    if (errors.length > 0) {
      return {
        valid: false,
        compatibility: compat.status === 'future_unsupported' ? 'future_unsupported' : 'invalid',
        compatibilityMessage: compat.message,
        errors
      };
    }

    const normalizedPayload = compat.status === 'previous_compatible' && SUPPORTED_MIGRATIONS[sourceVersion]
      ? SUPPORTED_MIGRATIONS[sourceVersion](payload)
      : clonePayload(payload);

    for (const store of requiredStores) {
      if (!Array.isArray(normalizedPayload.data[store])) {
        errors.push(`Coleção obrigatória "${store}" ausente ou inválida no backup.`);
      }
    }

    if (errors.length > 0) {
      return { valid: false, compatibility: 'invalid', compatibilityMessage: errors[0], errors };
    }

    // Coerência das quantidades informadas (obrigatório na v1.0.5; validado se presente em versões anteriores)
    if (sourceVersion === CURRENT_BACKUP_VERSION) {
      if (!normalizedPayload.counts || typeof normalizedPayload.counts !== 'object' || Array.isArray(normalizedPayload.counts)) {
        errors.push('Metadado "counts" ausente ou inválido no backup.');
      } else {
        for (const store of requiredStores) {
          if (normalizedPayload.counts[store] !== normalizedPayload.data[store].length) {
            errors.push(`Divergência de quantidade em "${store}": informado ${normalizedPayload.counts[store]}, encontrado ${normalizedPayload.data[store].length}.`);
          }
        }
      }
    } else if (normalizedPayload.counts && typeof normalizedPayload.counts === 'object' && !Array.isArray(normalizedPayload.counts)) {
      for (const store of requiredStores) {
        if (normalizedPayload.counts[store] !== undefined && normalizedPayload.counts[store] !== normalizedPayload.data[store].length) {
          errors.push(`Divergência de quantidade em "${store}": informado ${normalizedPayload.counts[store]}, encontrado ${normalizedPayload.data[store].length}.`);
        }
      }
    }

    if (errors.length > 0) {
      return { valid: false, compatibility: 'invalid', compatibilityMessage: errors[0], errors };
    }

    const validators = {
      clients: validateClient,
      projects: validateProject,
      workflow_stages: validateWorkflowStage,
      tasks: validateTask,
      pending_items: validatePending,
      audits: validateAudit,
      deliveries: validateDelivery,
      activity_logs: validateActivityLog
    };

    const idSets = {};
    for (const store of requiredStores) {
      const seen = new Set();
      idSets[store] = seen;
      const items = normalizedPayload.data[store];
      for (let i = 0; i < items.length; i += 1) {
        const rec = items[i];
        const check = validators[store](rec);
        if (!check.valid) {
          errors.push(`Registro inválido em "${store}" (posição ${i + 1}): ${check.errors.join(' ')}`);
          break;
        }
        if (seen.has(rec.id)) {
          errors.push(`ID duplicado "${rec.id}" encontrado na coleção "${store}".`);
          break;
        }
        if (store === 'projects' || store === 'workflow_stages') {
          const histErrors = validateHistoryArray(rec.history, `${store} "${rec.id}"`);
          if (histErrors.length > 0) {
            errors.push(histErrors[0]);
            break;
          }
        }
        seen.add(rec.id);
      }
    }

    if (errors.length > 0) {
      return { valid: false, compatibility: 'invalid', compatibilityMessage: errors[0], errors };
    }

    const clientIds = idSets.clients;
    const projectIds = idSets.projects;

    for (const proj of normalizedPayload.data.projects) {
      if (proj.clientId && !clientIds.has(proj.clientId)) {
        errors.push(`Projeto "${proj.id}" referencia cliente inexistente ("${proj.clientId}").`);
      }
    }

    const projectLinkedStores = ['workflow_stages', 'tasks', 'pending_items', 'audits', 'deliveries'];
    for (const store of projectLinkedStores) {
      for (const item of normalizedPayload.data[store]) {
        if (!projectIds.has(item.projectId)) {
          errors.push(`Registro "${item.id}" em "${store}" referencia projeto inexistente ("${item.projectId}").`);
          break;
        }
      }
    }

    // Integridade do fluxo de 8 etapas por projeto e ausência de ordens duplicadas
    const stagesByProject = new Map();
    for (const proj of normalizedPayload.data.projects) {
      stagesByProject.set(proj.id, new Set());
    }
    for (const st of normalizedPayload.data.workflow_stages) {
      const orderSet = stagesByProject.get(st.projectId);
      if (orderSet) {
        if (orderSet.has(st.order)) {
          errors.push(`Ordem de etapa duplicada (${st.order}) no projeto "${st.projectId}".`);
          break;
        }
        orderSet.add(st.order);
      }
    }
    if (errors.length === 0) {
      for (const [projId, orderSet] of stagesByProject.entries()) {
        if (orderSet.size !== 8) {
          errors.push(`Fluxo incompleto no projeto "${projId}": encontradas ${orderSet.size} de 8 etapas obrigatórias.`);
          break;
        }
      }
    }

    return {
      valid: errors.length === 0,
      compatibility: errors.length === 0 ? compat.status : 'invalid',
      compatibilityMessage: errors.length === 0 ? compat.message : errors[0],
      migratedPayload: errors.length === 0 ? normalizedPayload : null,
      errors
    };
  }

  const api = {
    CURRENT_BACKUP_VERSION,
    COMPATIBLE_PREVIOUS_VERSIONS,
    PROJECT_STATUSES,
    PRIORITIES,
    TASK_STATUSES,
    PENDING_CATEGORIES,
    PENDING_STATUSES,
    AUDIT_DECISIONS,
    DELIVERY_STATUSES,
    STAGE_STATUSES,
    STAGE_REVALIDATION_ELIGIBLE_STATUSES,
    WORKFLOW_STAGES,
    escapeHTML,
    generateId,
    isValidEmail,
    isValidDateString,
    isOverdue,
    compareSemver,
    SUPPORTED_MIGRATIONS,
    checkBackupCompatibility,
    validateProject,
    validateClient,
    validateTask,
    validatePending,
    validateAudit,
    validateDelivery,
    validateWorkflowStage,
    validateActivityLog,
    validateHistoryArray,
    validateStageCompletion,
    validateProjectCompletion,
    validateBackupPayload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TramaValidation = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
