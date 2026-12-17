(function (root) {
  'use strict';

  const ROUTES = {
    dashboard: { title: 'Dashboard', subtitle: 'Visão geral operacional da TRAMA', module: () => root.TramaDashboard },
    projects: { title: 'Projetos', subtitle: 'Cadastro, acompanhamento e arquivamento de projetos', module: () => root.TramaProjects },
    clients: { title: 'Clientes', subtitle: 'Base privada de clientes e contatos', module: () => root.TramaClients },
    workflow: { title: 'Fluxo Operacional', subtitle: 'As 8 etapas oficiais da TRAMA com regras de transição', module: () => root.TramaWorkflow },
    tasks: { title: 'Tarefas', subtitle: 'Execução operacional associada aos projetos', module: () => root.TramaTasks },
    pending: { title: 'Pendências', subtitle: 'Bloqueios, informações ausentes e dependências', module: () => root.TramaPending },
    audit: { title: 'Auditoria', subtitle: 'Verificações de qualidade e rastreabilidade', module: () => root.TramaAudit },
    deliveries: { title: 'Entregas', subtitle: 'Registro local de pacotes e arquivos entregues', module: () => root.TramaDeliveries },
    indicators: { title: 'Indicadores', subtitle: 'Métricas calculadas exclusivamente sobre dados reais', module: () => root.TramaIndicators },
    backup: { title: 'Backup e Sistema', subtitle: 'Exportação JSON, restauração validada e estado do PWA', module: () => root.TramaBackup }
  };

  let currentRoute = 'dashboard';
  let deferredInstallPrompt = null;

  function setSidebarOpen(isOpen) {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!sidebar || !backdrop) return;
    sidebar.classList.toggle('open', isOpen);
    backdrop.classList.toggle('hidden', !isOpen);
  }

  async function navigate(routeKey, params = {}) {
    const route = ROUTES[routeKey] || ROUTES.dashboard;
    currentRoute = ROUTES[routeKey] ? routeKey : 'dashboard';

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-route') === currentRoute);
    });

    document.getElementById('page-title').textContent = route.title;
    document.getElementById('page-subtitle').textContent = route.subtitle;

    setSidebarOpen(false);

    if (window.location.hash !== `#${currentRoute}`) {
      history.replaceState(null, '', `#${currentRoute}`);
    }

    const container = document.getElementById('app-content');
    const topbarActions = document.getElementById('topbar-actions');

    try {
      await route.module().render(container, topbarActions, navigate, params);
    } catch (err) {
      container.innerHTML = `
        <div class="notice-box notice-warning">
          Erro ao carregar o módulo <strong>${route.title}</strong>: ${root.TramaValidation.escapeHTML(err.message)}
        </div>
      `;
    }
  }

  function updateConnectionStatus() {
    const badge = document.getElementById('connection-badge');
    if (!badge) return;
    if (navigator.onLine) {
      badge.textContent = 'Online';
      badge.className = 'badge badge-success';
    } else {
      badge.textContent = 'Offline';
      badge.className = 'badge badge-warning';
    }
  }

  function setupServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js').then((reg) => {
      if (reg.waiting) {
        showUpdateBanner(reg.waiting);
      }
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(newWorker);
          }
        });
      });
    }).catch((err) => {
      console.warn('Falha ao registrar Service Worker:', err);
    });
  }

  function showUpdateBanner(worker) {
    const banner = document.getElementById('sw-update-banner');
    const reloadBtn = document.getElementById('sw-reload-btn');
    if (!banner || !reloadBtn) return;

    banner.classList.remove('hidden');
    reloadBtn.onclick = () => {
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
  }

  function setupInstallPrompt() {
    const installBtn = document.getElementById('pwa-install-btn');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBtn?.classList.remove('hidden');
    });

    installBtn?.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  async function bootstrap() {
    const versionEl = document.getElementById('app-version-label');
    if (versionEl) {
      versionEl.textContent = `v${root.TRAMA_VERSION || '1.0.6'}`;
    }

    await root.TramaDB.openDatabase();

    document.querySelectorAll('[data-route]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigate(el.getAttribute('data-route'));
      });
    });

    document.getElementById('sidebar-toggle-btn')?.addEventListener('click', () => setSidebarOpen(true));
    document.getElementById('sidebar-close-btn')?.addEventListener('click', () => setSidebarOpen(false));
    document.getElementById('sidebar-backdrop')?.addEventListener('click', () => setSidebarOpen(false));
    document.getElementById('modal-close-btn')?.addEventListener('click', root.TramaUI.closeModal);

    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);
    updateConnectionStatus();

    setupServiceWorker();
    setupInstallPrompt();

    const initialHash = window.location.hash.replace('#', '');
    await navigate(ROUTES[initialHash] ? initialHash : 'dashboard');
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
