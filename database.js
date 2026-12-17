(function (root) {
  'use strict';

  const DB_NAME = root.TRAMA_DB_NAME || 'trama_operations_db';
  const DB_VERSION = root.TRAMA_DB_VERSION || 1;
  const APP_VERSION = root.TRAMA_VERSION || '1.0.6';
  const STORES = [
    'projects',
    'clients',
    'workflow_stages',
    'tasks',
    'pending_items',
    'audits',
    'deliveries',
    'activity_logs',
    'meta'
  ];

  let dbInstance = null;

  function openDatabase() {
    if (dbInstance) {
      return Promise.resolve(dbInstance);
    }

    return new Promise((resolve, reject) => {
      if (!('indexedDB' in root)) {
        reject(new Error('IndexedDB não suportado neste navegador.'));
        return;
      }

      const request = root.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains('projects')) {
          const store = db.createObjectStore('projects', { keyPath: 'id' });
          store.createIndex('status', 'status', { unique: false });
          store.createIndex('clientId', 'clientId', { unique: false });
          store.createIndex('deadline', 'deadline', { unique: false });
        }

        if (!db.objectStoreNames.contains('clients')) {
          const store = db.createObjectStore('clients', { keyPath: 'id' });
          store.createIndex('name', 'name', { unique: false });
        }

        if (!db.objectStoreNames.contains('workflow_stages')) {
          const store = db.createObjectStore('workflow_stages', { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
          store.createIndex('status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains('tasks')) {
          const store = db.createObjectStore('tasks', { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
          store.createIndex('status', 'status', { unique: false });
          store.createIndex('deadline', 'deadline', { unique: false });
        }

        if (!db.objectStoreNames.contains('pending_items')) {
          const store = db.createObjectStore('pending_items', { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
          store.createIndex('status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains('audits')) {
          const store = db.createObjectStore('audits', { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
          store.createIndex('decision', 'decision', { unique: false });
        }

        if (!db.objectStoreNames.contains('deliveries')) {
          const store = db.createObjectStore('deliveries', { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
          store.createIndex('status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains('activity_logs')) {
          const store = db.createObjectStore('activity_logs', { keyPath: 'id' });
          store.createIndex('entityId', 'entityId', { unique: false });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      };

      request.onsuccess = (event) => {
        dbInstance = event.target.result;
        dbInstance.onversionchange = () => {
          dbInstance.close();
          dbInstance = null;
        };
        resolve(dbInstance);
      };

      request.onerror = () => {
        reject(request.error || new Error('Falha ao abrir banco IndexedDB.'));
      };
    });
  }

  async function withStore(storeName, mode, callback) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let reqResult;
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      try {
        const req = callback(store, tx);
        if (req && typeof req === 'object' && 'onsuccess' in req) {
          req.onsuccess = () => {
            reqResult = req.result;
          };
          req.onerror = (event) => {
            const err = req.error;
            if (err && err.name === 'ConstraintError') {
              event.preventDefault();
              fail(new Error(`Já existe um registro com este ID em "${storeName}".`));
            } else {
              fail(err || new Error(`Erro na operação em ${storeName}.`));
            }
          };
        }
      } catch (err) {
        fail(err);
        return;
      }

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(reqResult);
        }
      };
      tx.onerror = () => fail(tx.error || new Error(`Falha na transação de ${storeName}.`));
      tx.onabort = () => fail(tx.error || new Error(`Transação abortada em ${storeName}.`));
    });
  }

  function getAll(storeName) {
    return withStore(storeName, 'readonly', (store) => store.getAll());
  }

  function getById(storeName, id) {
    return withStore(storeName, 'readonly', (store) => store.get(id));
  }

  async function getByIndex(storeName, indexName, value) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function assertProjectExists(projectId) {
    if (!projectId || !String(projectId).trim()) {
      throw new Error('Projeto associado é obrigatório.');
    }
    const project = await getById('projects', projectId);
    if (!project) {
      throw new Error(`Projeto associado ("${projectId}") não existe no sistema.`);
    }
    return project;
  }

  async function assertClientExists(clientId) {
    if (!clientId || !String(clientId).trim()) {
      return null;
    }
    const client = await getById('clients', clientId);
    if (!client) {
      throw new Error(`Cliente associado ("${clientId}") não existe no sistema.`);
    }
    return client;
  }

  async function assertProjectCanComplete(project) {
    const [stages, pendings, audits, deliveries] = await Promise.all([
      getByIndex('workflow_stages', 'projectId', project.id),
      getByIndex('pending_items', 'projectId', project.id),
      getByIndex('audits', 'projectId', project.id),
      getByIndex('deliveries', 'projectId', project.id)
    ]);
    const check = root.TramaValidation.validateProjectCompletion(project, stages, pendings, audits, deliveries);
    if (!check.valid) {
      throw new Error(`Conclusão bloqueada: ${check.errors.join(' ')}`);
    }
  }

  async function assertWorkflowStageCanComplete(stageRecord) {
    const [allStages, audits, pendings, deliveries] = await Promise.all([
      getByIndex('workflow_stages', 'projectId', stageRecord.projectId),
      getByIndex('audits', 'projectId', stageRecord.projectId),
      getByIndex('pending_items', 'projectId', stageRecord.projectId),
      getByIndex('deliveries', 'projectId', stageRecord.projectId)
    ]);
    const check = root.TramaValidation.validateStageCompletion(
      stageRecord,
      allStages,
      audits,
      pendings,
      deliveries
    );
    if (!check.valid) {
      throw new Error(`Conclusão da etapa bloqueada: ${check.errors.join(' ')}`);
    }
  }

  async function verifyRelationshipIntegrity(storeName, record) {
    if (storeName === 'projects') {
      if (record.clientId) {
        await assertClientExists(record.clientId);
      }
      if (record.status === 'Concluído') {
        await assertProjectCanComplete(record);
      }
    }
    if (['tasks', 'pending_items', 'audits', 'deliveries', 'workflow_stages'].includes(storeName)) {
      await assertProjectExists(record.projectId);
    }
    if (storeName === 'workflow_stages') {
      const stageCheck = root.TramaValidation.validateWorkflowStage(record);
      if (!stageCheck.valid) {
        throw new Error(`Etapa inválida: ${stageCheck.errors.join(' ')}`);
      }
      if (record.status === 'concluida') {
        await assertWorkflowStageCanComplete(record);
      }
    }
  }

  async function getProjectDependencies(projectId) {
    const [stages, tasks, pendings, audits, deliveries] = await Promise.all([
      getByIndex('workflow_stages', 'projectId', projectId),
      getByIndex('tasks', 'projectId', projectId),
      getByIndex('pending_items', 'projectId', projectId),
      getByIndex('audits', 'projectId', projectId),
      getByIndex('deliveries', 'projectId', projectId)
    ]);

    const counts = {
      workflow_stages: stages.length,
      tasks: tasks.length,
      pending_items: pendings.length,
      audits: audits.length,
      deliveries: deliveries.length
    };
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    return { total, counts };
  }

  function buildActivityEntry(entityType, entityId, action, details) {
    return {
      id: `LOG-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      entityType,
      entityId,
      action,
      details,
      timestamp: new Date().toISOString()
    };
  }

  async function deleteProjectSafely(projectId, activityMeta = null) {
    const project = await getById('projects', projectId);
    if (!project) {
      throw new Error('Projeto não encontrado.');
    }
    const deps = await getProjectDependencies(projectId);
    if (deps.total > 0) {
      const parts = [];
      if (deps.counts.workflow_stages > 0) parts.push(`${deps.counts.workflow_stages} etapa(s) de fluxo`);
      if (deps.counts.tasks > 0) parts.push(`${deps.counts.tasks} tarefa(s)`);
      if (deps.counts.pending_items > 0) parts.push(`${deps.counts.pending_items} pendência(s)`);
      if (deps.counts.audits > 0) parts.push(`${deps.counts.audits} auditoria(s)`);
      if (deps.counts.deliveries > 0) parts.push(`${deps.counts.deliveries} entrega(s)`);
      throw new Error(
        `Exclusão bloqueada: o projeto possui registros associados (${parts.join(', ')}). Utilize a opção Arquivar para preservar a rastreabilidade.`
      );
    }
    if (activityMeta) {
      return deleteRecordWithLog('projects', projectId, activityMeta);
    }
    return deleteRecord('projects', projectId);
  }

  async function addUnique(storeName, record) {
    if (!record || !record.id || !String(record.id).trim()) {
      throw new Error('Registro inválido: ID único é obrigatório.');
    }
    await verifyRelationshipIntegrity(storeName, record);

    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      const req = store.add(record);
      req.onerror = (event) => {
        const err = req.error;
        if (err && err.name === 'ConstraintError') {
          event.preventDefault();
          try { tx.abort(); } catch (_) { /* ignore */ }
          fail(new Error(`Já existe um registro com o ID "${record.id}".`));
        } else {
          fail(err || new Error(`Erro ao gravar registro em "${storeName}".`));
        }
      };

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(record.id);
        }
      };
      tx.onerror = () => {
        if (tx.error && tx.error.name === 'ConstraintError') {
          fail(new Error(`Já existe um registro com o ID "${record.id}".`));
        } else {
          fail(tx.error || new Error(`Falha na transação de "${storeName}".`));
        }
      };
      tx.onabort = () => {
        if (!settled) {
          fail(tx.error || new Error(`Gravação cancelada em "${storeName}".`));
        }
      };
    });
  }

  async function putRecord(storeName, record) {
    await verifyRelationshipIntegrity(storeName, record);
    return withStore(storeName, 'readwrite', (store) => store.put(record));
  }

  async function putWorkflowStagesAtomic(records, activityMeta = null) {
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('Nenhuma etapa informada para atualização atômica.');
    }

    for (const rec of records) {
      await verifyRelationshipIntegrity('workflow_stages', rec);
    }

    const db = await openDatabase();
    const storeNames = activityMeta ? ['workflow_stages', 'activity_logs'] : ['workflow_stages'];

    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, 'readwrite');
      const stageStore = tx.objectStore('workflow_stages');
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      try {
        for (const rec of records) {
          stageStore.put(rec);
        }
        if (activityMeta) {
          const logStore = tx.objectStore('activity_logs');
          logStore.put({
            id: `LOG-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
            entityType: activityMeta.entityType || 'workflow',
            entityId: activityMeta.entityId,
            action: activityMeta.action,
            details: activityMeta.details,
            timestamp: new Date().toISOString()
          });
        }
      } catch (err) {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(err);
        return;
      }

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(true);
        }
      };
      tx.onerror = () => {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(tx.error || new Error('Falha na atualização atômica das etapas. Alterações revertidas.'));
      };
      tx.onabort = () => {
        fail(tx.error || new Error('Atualização atômica das etapas abortada. Nenhuma alteração foi persistida.'));
      };
    });
  }

  function deleteRecord(storeName, id) {
    return withStore(storeName, 'readwrite', (store) => store.delete(id));
  }

  async function addUniqueWithLog(storeName, record, activityMeta) {
    if (!record || !record.id || !String(record.id).trim()) {
      throw new Error('Registro inválido: ID único é obrigatório.');
    }
    await verifyRelationshipIntegrity(storeName, record);

    const db = await openDatabase();
    const storeNames = storeName === 'activity_logs' ? ['activity_logs'] : [storeName, 'activity_logs'];
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, 'readwrite');
      const store = tx.objectStore(storeName);
      const logStore = tx.objectStore('activity_logs');
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      const req = store.add(record);
      req.onerror = (event) => {
        const err = req.error;
        if (err && err.name === 'ConstraintError') {
          event.preventDefault();
          try { tx.abort(); } catch (_) { /* ignore */ }
          fail(new Error(`Já existe um registro com o ID "${record.id}".`));
        } else {
          try { tx.abort(); } catch (_) { /* ignore */ }
          fail(err || new Error(`Erro ao gravar registro em "${storeName}".`));
        }
      };

      try {
        if (activityMeta) {
          logStore.put(buildActivityEntry(
            activityMeta.entityType,
            activityMeta.entityId,
            activityMeta.action,
            activityMeta.details
          ));
        }
      } catch (err) {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(err);
        return;
      }

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(record.id);
        }
      };
      tx.onerror = () => {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(tx.error || new Error(`Falha na transação de "${storeName}".`));
      };
      tx.onabort = () => {
        fail(tx.error || new Error(`Gravação cancelada em "${storeName}".`));
      };
    });
  }

  async function putRecordWithLog(storeName, record, activityMeta) {
    await verifyRelationshipIntegrity(storeName, record);
    const db = await openDatabase();
    const storeNames = storeName === 'activity_logs' ? ['activity_logs'] : [storeName, 'activity_logs'];

    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, 'readwrite');
      const store = tx.objectStore(storeName);
      const logStore = tx.objectStore('activity_logs');
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      try {
        store.put(record);
        if (activityMeta) {
          logStore.put(buildActivityEntry(
            activityMeta.entityType,
            activityMeta.entityId,
            activityMeta.action,
            activityMeta.details
          ));
        }
      } catch (err) {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(err);
        return;
      }

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(record.id || true);
        }
      };
      tx.onerror = () => {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(tx.error || new Error(`Falha ao gravar em "${storeName}".`));
      };
      tx.onabort = () => fail(tx.error || new Error(`Transação abortada em "${storeName}".`));
    });
  }

  async function deleteRecordWithLog(storeName, id, activityMeta) {
    const db = await openDatabase();
    const storeNames = storeName === 'activity_logs' ? ['activity_logs'] : [storeName, 'activity_logs'];

    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, 'readwrite');
      const store = tx.objectStore(storeName);
      const logStore = tx.objectStore('activity_logs');
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      try {
        store.delete(id);
        if (activityMeta) {
          logStore.put(buildActivityEntry(
            activityMeta.entityType,
            activityMeta.entityId,
            activityMeta.action,
            activityMeta.details
          ));
        }
      } catch (err) {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(err);
        return;
      }

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(true);
        }
      };
      tx.onerror = () => {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(tx.error || new Error(`Falha ao excluir em "${storeName}".`));
      };
      tx.onabort = () => fail(tx.error || new Error(`Exclusão abortada em "${storeName}".`));
    });
  }

  async function createProjectWithWorkflowAtomic(projectRecord, stageRecords, activityMeta) {
    if (!projectRecord || !projectRecord.id) {
      throw new Error('Projeto inválido.');
    }
    if (projectRecord.clientId) {
      await assertClientExists(projectRecord.clientId);
    }
    if (projectRecord.status === 'Concluído') {
      throw new Error('Novo projeto não pode ser criado diretamente como Concluído.');
    }

    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['projects', 'workflow_stages', 'activity_logs'], 'readwrite');
      const projectStore = tx.objectStore('projects');
      const stageStore = tx.objectStore('workflow_stages');
      const logStore = tx.objectStore('activity_logs');
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      const req = projectStore.add(projectRecord);
      req.onerror = (event) => {
        const err = req.error;
        if (err && err.name === 'ConstraintError') {
          event.preventDefault();
          try { tx.abort(); } catch (_) { /* ignore */ }
          fail(new Error(`Já existe um projeto com o ID "${projectRecord.id}".`));
        } else {
          try { tx.abort(); } catch (_) { /* ignore */ }
          fail(err || new Error('Erro ao criar projeto.'));
        }
      };

      try {
        for (const st of stageRecords) {
          stageStore.put(st);
        }
        if (activityMeta) {
          logStore.put(buildActivityEntry(
            activityMeta.entityType || 'project',
            activityMeta.entityId || projectRecord.id,
            activityMeta.action,
            activityMeta.details
          ));
        }
      } catch (err) {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(err);
        return;
      }

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(projectRecord.id);
        }
      };
      tx.onerror = () => {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(tx.error || new Error('Falha ao criar projeto e etapas. Operação revertida.'));
      };
      tx.onabort = () => fail(tx.error || new Error('Criação de projeto abortada. Nenhuma alteração foi persistida.'));
    });
  }

  async function logActivity(entityType, entityId, action, details) {
    const entry = {
      id: `LOG-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      entityType,
      entityId,
      action,
      details,
      timestamp: new Date().toISOString()
    };
    return putRecord('activity_logs', entry);
  }

  async function exportAllData() {
    const db = await openDatabase();
    const targetStores = STORES.filter((s) => s !== 'meta');

    return new Promise((resolve, reject) => {
      const tx = db.transaction(targetStores, 'readonly');
      const data = {};
      const counts = {};
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      try {
        for (const storeName of targetStores) {
          const store = tx.objectStore(storeName);
          const req = store.getAll();
          req.onsuccess = () => {
            const items = req.result || [];
            data[storeName] = items;
            counts[storeName] = items.length;
          };
          req.onerror = () => {
            fail(req.error || new Error(`Falha ao exportar coleção "${storeName}".`));
          };
        }
      } catch (err) {
        fail(err);
        return;
      }

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve({
            app: 'TRAMA_OPERATIONS',
            appVersion: APP_VERSION,
            schemaVersion: APP_VERSION,
            dbName: DB_NAME,
            dbVersion: DB_VERSION,
            exportedAt: new Date().toISOString(),
            counts,
            data
          });
        }
      };
      tx.onerror = () => fail(tx.error || new Error('Falha na transação de exportação do backup.'));
      tx.onabort = () => fail(tx.error || new Error('Exportação de backup abortada.'));
    });
  }

  async function savePreRestoreSnapshot(snapshot) {
    return putRecord('meta', {
      key: 'last_pre_restore_backup',
      savedAt: new Date().toISOString(),
      snapshot
    });
  }

  async function getPreRestoreSnapshot() {
    const record = await getById('meta', 'last_pre_restore_backup');
    return record ? record.snapshot : null;
  }

  async function replaceAllData(payloadData, activityMeta = null) {
    const db = await openDatabase();
    const targetStores = STORES.filter((s) => s !== 'meta');

    return new Promise((resolve, reject) => {
      const tx = db.transaction(targetStores, 'readwrite');
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      try {
        for (const storeName of targetStores) {
          const store = tx.objectStore(storeName);
          store.clear();
          const items = Array.isArray(payloadData[storeName]) ? payloadData[storeName] : [];
          for (const item of items) {
            store.add(item);
          }
        }
        if (activityMeta) {
          tx.objectStore('activity_logs').put(buildActivityEntry(
            activityMeta.entityType || 'system',
            activityMeta.entityId || 'restore',
            activityMeta.action,
            activityMeta.details
          ));
        }
      } catch (err) {
        try { tx.abort(); } catch (_) { /* ignore */ }
        fail(err);
        return;
      }

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(true);
        }
      };
      tx.onerror = () => fail(tx.error || new Error('Erro ao restaurar backup no IndexedDB. Transação revertida.'));
      tx.onabort = () => fail(tx.error || new Error('Restauração de backup abortada. Nenhum dado foi alterado.'));
    });
  }

  async function clearAllOperationalData() {
    const db = await openDatabase();
    const targetStores = STORES.filter((s) => s !== 'meta');
    return new Promise((resolve, reject) => {
      const tx = db.transaction(targetStores, 'readwrite');
      for (const storeName of targetStores) {
        tx.objectStore(storeName).clear();
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  root.TramaDB = {
    DB_NAME,
    DB_VERSION,
    APP_VERSION,
    STORES,
    openDatabase,
    getAll,
    getById,
    getByIndex,
    assertProjectExists,
    assertClientExists,
    assertProjectCanComplete,
    assertWorkflowStageCanComplete,
    verifyRelationshipIntegrity,
    getProjectDependencies,
    deleteProjectSafely,
    addUnique,
    addUniqueWithLog,
    putRecord,
    putRecordWithLog,
    putWorkflowStagesAtomic,
    deleteRecord,
    deleteRecordWithLog,
    createProjectWithWorkflowAtomic,
    logActivity,
    exportAllData,
    savePreRestoreSnapshot,
    getPreRestoreSnapshot,
    replaceAllData,
    clearAllOperationalData
  };
})(window);
