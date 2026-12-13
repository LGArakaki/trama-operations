(function (root) {
  'use strict';

  const DB_NAME = 'trama_operations_db';
  const DB_VERSION = 1;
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

      try {
        const req = callback(store, tx);
        if (req && typeof req === 'object' && 'onsuccess' in req) {
          req.onsuccess = () => {
            reqResult = req.result;
          };
          req.onerror = () => {
            reject(req.error || new Error(`Erro na operação em ${storeName}.`));
          };
        }
      } catch (err) {
        reject(err);
        return;
      }

      tx.oncomplete = () => resolve(reqResult);
      tx.onerror = () => reject(tx.error || new Error(`Falha na transação de ${storeName}.`));
      tx.onabort = () => reject(tx.error || new Error(`Transação abortada em ${storeName}.`));
    });
  }

  function getAll(storeName) {
    return withStore(storeName, 'readonly', (store) => store.getAll());
  }

  function getById(storeName, id) {
    return withStore(storeName, 'readonly', (store) => store.get(id));
  }

  async function addUnique(storeName, record) {
    const existing = await getById(storeName, record.id);
    if (existing) {
      throw new Error(`Já existe um registro com o ID "${record.id}".`);
    }
    return withStore(storeName, 'readwrite', (store) => store.add(record));
  }

  function putRecord(storeName, record) {
    return withStore(storeName, 'readwrite', (store) => store.put(record));
  }

  function deleteRecord(storeName, id) {
    return withStore(storeName, 'readwrite', (store) => store.delete(id));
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
    const data = {};
    for (const storeName of STORES) {
      if (storeName === 'meta') continue;
      data[storeName] = (await getAll(storeName)) || [];
    }
    return {
      app: 'TRAMA_OPERATIONS',
      schemaVersion: '1.0.0',
      dbVersion: DB_VERSION,
      exportedAt: new Date().toISOString(),
      data
    };
  }

  async function replaceAllData(payloadData) {
    const db = await openDatabase();
    const targetStores = STORES.filter((s) => s !== 'meta');

    return new Promise((resolve, reject) => {
      const tx = db.transaction(targetStores, 'readwrite');

      for (const storeName of targetStores) {
        const store = tx.objectStore(storeName);
        store.clear();
        const items = Array.isArray(payloadData[storeName]) ? payloadData[storeName] : [];
        for (const item of items) {
          store.put(item);
        }
      }

      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Erro ao restaurar backup no IndexedDB.'));
      tx.onabort = () => reject(tx.error || new Error('Restauração de backup abortada.'));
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
    STORES,
    openDatabase,
    getAll,
    getById,
    getByIndex,
    addUnique,
    putRecord,
    deleteRecord,
    logActivity,
    exportAllData,
    replaceAllData,
    clearAllOperationalData
  };
})(window);
