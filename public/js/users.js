(function () {
  'use strict';

  let currentAdmin = null;
  let editingUser = null;
  let searchTimer = null;
  let state = { page: 1, limit: 10, search: '', role: '', status: '' };

  function showError(msg) {
    const el = document.getElementById('users-alert');
    if (!msg) {
      el.classList.remove('show');
      el.textContent = '';
      return;
    }
    el.textContent = msg;
    el.classList.add('show');
  }

  function openEditModal(user) {
    editingUser = user;
    const modal = document.getElementById('user-modal');
    const form = document.getElementById('user-form');
    const isSelf = currentAdmin && user.id === currentAdmin.id;

    window.UI.clearFormErrors(form);
    document.getElementById('user-modal-subtitle').textContent = `Username: @${user.username} (ID #${user.id})`;
    form.full_name.value = user.full_name || '';
    form.email.value = user.email || '';
    form.role.value = user.role || 'USER';
    form.status.value = user.status || 'ACTIVE';
    form.role.disabled = isSelf;
    form.status.disabled = isSelf;
    document.getElementById('self-edit-note').hidden = !isSelf;

    modal.classList.add('open');
  }

  function closeEditModal() {
    document.getElementById('user-modal').classList.remove('open');
    editingUser = null;
  }

  async function loadUsers() {
    const tbody = document.getElementById('users-tbody');
    const paginationEl = document.getElementById('users-pagination');
    showError('');

    const params = new URLSearchParams({
      page: String(state.page),
      limit: String(state.limit)
    });
    if (state.search) params.set('search', state.search);
    if (state.role) params.set('role', state.role);
    if (state.status) params.set('status', state.status);

    try {
      const res = await window.API.get(`/api/users?${params.toString()}`);
      const items = res.data.items || [];
      const pagination = res.data.pagination;

      if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7"><div class="state-box"><h3>No users found</h3><p>Try adjusting your search or filter options.</p></div></td></tr>';
        window.UI.renderPagination(paginationEl, pagination, () => {});
        return;
      }

      tbody.innerHTML = items.map((u) => {
        const isSelf = currentAdmin && u.id === currentAdmin.id;
        return `
          <tr>
            <td class="text-muted nowrap">#${u.id}</td>
            <td>
              <div style="font-weight:600;">${window.UI.escapeHtml(u.full_name || u.username)}${isSelf ? ' <span class="text-muted" style="font-weight:400;">(You)</span>' : ''}</div>
              <div class="video-meta-text">@${window.UI.escapeHtml(u.username)}</div>
            </td>
            <td class="text-muted">${window.UI.escapeHtml(u.email)}</td>
            <td>${window.UI.renderRoleBadge(u.role)}</td>
            <td>${window.UI.renderStatusBadge(u.status)}</td>
            <td class="text-muted nowrap">${window.UI.formatDate(u.created_at)}</td>
            <td class="nowrap">
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${u.id}">Edit</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-disable-id="${u.id}" data-username="${window.UI.escapeHtml(u.username)}" ${isSelf || u.status === 'INACTIVE' ? 'disabled' : ''}>Deactivate</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      const map = new Map(items.map((u) => [u.id, u]));
      tbody.querySelectorAll('[data-edit-id]').forEach((btn) => {
        btn.addEventListener('click', () => openEditModal(map.get(Number(btn.dataset.editId))));
      });
      tbody.querySelectorAll('[data-disable-id]').forEach((btn) => {
        btn.addEventListener('click', () => handleDeactivate(Number(btn.dataset.disableId), btn.dataset.username));
      });

      window.UI.renderPagination(paginationEl, pagination, (newPage) => {
        state.page = newPage;
        loadUsers();
      });
    } catch (err) {
      showError(err.message || 'Failed to load users.');
      tbody.innerHTML = '<tr><td colspan="7" class="state-box">Unable to load users.</td></tr>';
    }
  }

  async function handleDeactivate(id, username) {
    const confirmed = await window.UI.confirmModal({
      title: 'Deactivate User',
      message: `Deactivate account "@${username}"? They will no longer be able to sign in until reactivated.`,
      confirmText: 'Deactivate',
      danger: true
    });
    if (!confirmed) return;

    try {
      await window.API.del(`/api/users/${id}`);
      window.UI.showToast('User account deactivated.', 'success');
      loadUsers();
    } catch (err) {
      window.UI.showToast(err.message || 'Could not deactivate user.', 'error');
    }
  }

  function wireEvents() {
    const searchInput = document.getElementById('user-search-input');
    const roleFilter = document.getElementById('user-role-filter');
    const statusFilter = document.getElementById('user-status-filter');

    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = searchInput.value.trim();
        state.page = 1;
        loadUsers();
      }, 280);
    });

    roleFilter.addEventListener('change', () => {
      state.role = roleFilter.value;
      state.page = 1;
      loadUsers();
    });

    statusFilter.addEventListener('change', () => {
      state.status = statusFilter.value;
      state.page = 1;
      loadUsers();
    });

    document.getElementById('user-modal-close').addEventListener('click', closeEditModal);
    document.getElementById('user-modal-cancel').addEventListener('click', closeEditModal);
    document.getElementById('user-modal').addEventListener('click', (e) => {
      if (e.target.id === 'user-modal') closeEditModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeEditModal();
    });

    const form = document.getElementById('user-form');
    const saveBtn = document.getElementById('user-save-btn');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!editingUser) return;
      window.UI.clearFormErrors(form);

      const payload = {
        full_name: form.full_name.value.trim(),
        email: form.email.value.trim(),
        role: editingUser.id === currentAdmin.id ? editingUser.role : form.role.value,
        status: editingUser.id === currentAdmin.id ? editingUser.status : form.status.value
      };

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
        window.UI.setFormErrors(form, { email: 'Please enter a valid email address.' });
        return;
      }

      if (payload.role !== editingUser.role || payload.status !== editingUser.status) {
        const confirmed = await window.UI.confirmModal({
          title: 'Confirm Account Change',
          message: `Update "@${editingUser.username}" to role ${payload.role} and status ${payload.status}?`,
          confirmText: 'Confirm Update',
          danger: payload.status !== 'ACTIVE'
        });
        if (!confirmed) return;
      }

      saveBtn.disabled = true;
      try {
        await window.API.put(`/api/users/${editingUser.id}`, payload);
        window.UI.showToast('User updated successfully.', 'success');
        closeEditModal();
        loadUsers();
      } catch (err) {
        if (err.errors) window.UI.setFormErrors(form, err.errors);
        window.UI.showToast(err.message || 'Could not update user.', 'error');
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    currentAdmin = await window.UI.requireSession({
      adminOnly: true,
      activeNav: 'users',
      breadcrumbs: [{ label: 'Users' }]
    });
    if (!currentAdmin) return;
    wireEvents();
    await loadUsers();
  });
})();
