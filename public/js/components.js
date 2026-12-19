(function (window) {
  'use strict';

  const ICONS = {
    play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-4v12l-6-4z"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>',
    logout: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    menu: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumber(n) {
    return new Intl.NumberFormat('en-US').format(Number(n || 0));
  }

  function formatBytes(bytes) {
    const num = Number(bytes || 0);
    if (num <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(num) / Math.log(1024)));
    const val = num / Math.pow(1024, i);
    return `${val >= 100 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
  }

  function formatDuration(seconds) {
    const s = Number(seconds);
    if (!Number.isFinite(s) || s < 0) return '—';
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = Math.floor(s % 60);
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function getInitials(user) {
    const source = (user && (user.full_name || user.username)) || 'U';
    return source
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'info') {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', 'status');

    const msgSpan = document.createElement('span');
    msgSpan.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.appendChild(msgSpan);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 4200);
  }

  function confirmModal({ title, message, confirmText = 'Delete', cancelText = 'Cancel', danger = true }) {
    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop open';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');

      backdrop.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h2 class="modal-title">${escapeHtml(title)}</h2>
            <button type="button" class="modal-close" aria-label="Close modal">${ICONS.close}</button>
          </div>
          <div class="modal-body">
            <p class="text-muted">${escapeHtml(message)}</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelText)}</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm">${escapeHtml(confirmText)}</button>
          </div>
        </div>
      `;

      const cleanup = (result) => {
        document.removeEventListener('keydown', onKey);
        backdrop.remove();
        resolve(result);
      };

      const onKey = (e) => {
        if (e.key === 'Escape') cleanup(false);
      };

      backdrop.querySelector('.modal-close').addEventListener('click', () => cleanup(false));
      backdrop.querySelector('[data-action="cancel"]').addEventListener('click', () => cleanup(false));
      backdrop.querySelector('[data-action="confirm"]').addEventListener('click', () => cleanup(true));
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup(false);
      });

      document.addEventListener('keydown', onKey);
      document.body.appendChild(backdrop);
      backdrop.querySelector('[data-action="confirm"]').focus();
    });
  }

  function clearFormErrors(form) {
    form.querySelectorAll('.form-error').forEach((el) => { el.textContent = ''; });
    form.querySelectorAll('.form-control.invalid').forEach((el) => el.classList.remove('invalid'));
  }

  function setFormErrors(form, errors) {
    if (!errors) return;
    Object.entries(errors).forEach(([field, msg]) => {
      const input = form.querySelector(`[name="${CSS.escape(field)}"]`);
      if (input) input.classList.add('invalid');
      const errEl = form.querySelector(`[data-error-for="${CSS.escape(field)}"]`);
      if (errEl) errEl.textContent = msg;
    });
  }

  function renderStatusBadge(status) {
    const s = String(status || '').toUpperCase();
    const clsMap = {
      PUBLISHED: 'badge-published',
      ACTIVE: 'badge-active',
      DRAFT: 'badge-draft',
      ARCHIVED: 'badge-archived',
      INACTIVE: 'badge-inactive',
      LOCKED: 'badge-locked'
    };
    const cls = clsMap[s] || 'badge-inactive';
    return `<span class="badge ${cls}">${escapeHtml(s)}</span>`;
  }

  function renderRoleBadge(role) {
    const r = String(role || 'USER').toUpperCase();
    const cls = r === 'ADMIN' ? 'badge-admin' : 'badge-user';
    return `<span class="badge badge-plain ${cls}">${escapeHtml(r)}</span>`;
  }

  function renderPagination(container, pagination, onPageChange) {
    if (!container) return;
    const { page, limit, total, totalPages } = pagination;
    if (total === 0) {
      container.innerHTML = '<span class="pagination-info">Showing 0 results</span>';
      return;
    }

    const start = (page - 1) * limit + 1;
    const end = Math.min(total, page * limit);

    const buttons = [];
    buttons.push(`<button type="button" class="page-btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">Prev</button>`);

    const startP = Math.max(1, page - 2);
    const endP = Math.min(totalPages, page + 2);
    for (let p = startP; p <= endP; p++) {
      buttons.push(`<button type="button" class="page-btn ${p === page ? 'active' : ''}" data-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${p}</button>`);
    }

    buttons.push(`<button type="button" class="page-btn" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="Next page">Next</button>`);

    container.innerHTML = `
      <span class="pagination-info">Showing <strong>${start}–${end}</strong> of <strong>${formatNumber(total)}</strong></span>
      <div class="pagination-controls">${buttons.join('')}</div>
    `;

    container.querySelectorAll('.page-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetPage = Number(btn.dataset.page);
        if (targetPage >= 1 && targetPage <= totalPages && targetPage !== page) {
          onPageChange(targetPage);
        }
      });
    });
  }

  function renderLayout({ user, activeNav, breadcrumbs = [] }) {
    const isAdmin = user.role === 'ADMIN';
    const initials = getInitials(user);

    const navItems = [];
    if (isAdmin) {
      navItems.push({ id: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: ICONS.dashboard });
    }
    navItems.push({ id: 'videos', label: 'Videos', href: '/videos', icon: ICONS.video });
    if (isAdmin) {
      navItems.push({ id: 'categories', label: 'Categories', href: '/categories', icon: ICONS.folder });
      navItems.push({ id: 'users', label: 'Users', href: '/users', icon: ICONS.users });
      navItems.push({ id: 'permissions', label: 'Phân Quyền', href: '/permissions', icon: ICONS.shield });
    }

    const sidebarEl = document.getElementById('app-sidebar');
    if (sidebarEl) {
      sidebarEl.innerHTML = `
        <a href="${isAdmin ? '/dashboard' : '/videos'}" class="sidebar-brand">
          <span class="brand-mark">${ICONS.play}</span>
          <span>Video Admin</span>
        </a>
        <nav class="sidebar-nav" aria-label="Primary navigation">
          <div class="nav-section-label">${isAdmin ? 'Management' : 'Browse'}</div>
          ${navItems.map((item) => `
            <a href="${item.href}" class="nav-link ${activeNav === item.id ? 'active' : ''}">
              ${item.icon}
              <span>${escapeHtml(item.label)}</span>
            </a>
          `).join('')}
          <div class="nav-section-label">Account</div>
          <a href="/profile" class="nav-link ${activeNav === 'profile' ? 'active' : ''}">
            ${ICONS.profile}
            <span>Profile</span>
          </a>
        </nav>
        <div class="sidebar-footer">
          <div class="sidebar-user">
            <span class="avatar">${escapeHtml(initials)}</span>
            <div class="sidebar-user-info">
              <div class="sidebar-user-name">${escapeHtml(user.full_name || user.username)}</div>
              <div class="sidebar-user-role">${escapeHtml(user.role)}</div>
            </div>
          </div>
        </div>
      `;
    }

    const topbarEl = document.getElementById('app-topbar');
    if (topbarEl) {
      const crumbsHtml = breadcrumbs.map((c, idx) => {
        const isLast = idx === breadcrumbs.length - 1;
        if (isLast || !c.href) {
          return `<span class="breadcrumb-current">${escapeHtml(c.label)}</span>`;
        }
        return `<a href="${c.href}">${escapeHtml(c.label)}</a><span aria-hidden="true">/</span>`;
      }).join('');

      topbarEl.innerHTML = `
        <div class="topbar-left">
          <button type="button" class="topbar-menu-btn" id="mobile-menu-btn" aria-label="Toggle navigation menu">
            ${ICONS.menu}
          </button>
          <nav class="breadcrumb" aria-label="Breadcrumb">${crumbsHtml}</nav>
        </div>
        <div class="topbar-right">
          <div class="account-menu">
            <button type="button" class="account-trigger" id="account-trigger" aria-expanded="false" aria-haspopup="menu">
              <span class="avatar">${escapeHtml(initials)}</span>
              <span class="account-name">${escapeHtml(user.username)}</span>
            </button>
            <div class="account-dropdown" id="account-dropdown" role="menu">
              <div class="dropdown-header">
                <strong>${escapeHtml(user.full_name || user.username)}</strong>
                <span>${escapeHtml(user.email)}</span>
              </div>
              <a href="/profile" class="dropdown-item" role="menuitem">Profile Settings</a>
              <button type="button" class="dropdown-item danger" id="logout-btn" role="menuitem">
                ${ICONS.logout}
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    // Wire mobile sidebar drawer
    const backdrop = document.getElementById('sidebar-backdrop');
    const menuBtn = document.getElementById('mobile-menu-btn');
    const toggleSidebar = (open) => {
      if (!sidebarEl || !backdrop) return;
      sidebarEl.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
    };
    if (menuBtn) menuBtn.addEventListener('click', () => toggleSidebar(!sidebarEl.classList.contains('open')));
    if (backdrop) backdrop.addEventListener('click', () => toggleSidebar(false));

    // Wire account dropdown
    const trigger = document.getElementById('account-trigger');
    const dropdown = document.getElementById('account-dropdown');
    if (trigger && dropdown) {
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = dropdown.classList.toggle('open');
        trigger.setAttribute('aria-expanded', String(isOpen));
      });
      document.addEventListener('click', () => {
        dropdown.classList.remove('open');
        trigger.setAttribute('aria-expanded', 'false');
      });
    }

    // Wire logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        try {
          await window.API.post('/api/auth/logout');
        } finally {
          window.location.href = '/login';
        }
      });
    }
  }

  async function requireSession({ adminOnly = false, activeNav = '', breadcrumbs = [] } = {}) {
    try {
      const res = await window.API.get('/api/auth/me');
      const user = res.data.user;
      if (adminOnly && user.role !== 'ADMIN') {
        window.location.href = '/profile';
        return null;
      }
      renderLayout({ user, activeNav, breadcrumbs });
      return user;
    } catch {
      window.location.href = '/login';
      return null;
    }
  }

  window.UI = {
    escapeHtml,
    formatNumber,
    formatBytes,
    formatDuration,
    formatDate,
    showToast,
    confirmModal,
    clearFormErrors,
    setFormErrors,
    renderStatusBadge,
    renderRoleBadge,
    renderPagination,
    requireSession
  };
})(window);
