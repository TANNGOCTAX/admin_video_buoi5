(function () {
  'use strict';

  let currentAdmin = null;
  let searchTimer = null;
  let state = { page: 1, limit: 20, search: '', role: '' };

  function showError(msg) {
    const el = document.getElementById('permissions-alert');
    if (!el) return;
    if (!msg) {
      el.classList.remove('show');
      el.textContent = '';
      return;
    }
    el.textContent = msg;
    el.classList.add('show');
  }

  async function loadRoleSummary() {
    try {
      const [allRes, adminRes, userRes] = await Promise.all([
        window.API.get('/api/users?page=1&limit=1'),
        window.API.get('/api/users?page=1&limit=1&role=ADMIN'),
        window.API.get('/api/users?page=1&limit=1&role=USER')
      ]);
      document.getElementById('perm-total-count').textContent = window.UI.formatNumber(allRes.data.pagination.total);
      document.getElementById('perm-admin-count').textContent = window.UI.formatNumber(adminRes.data.pagination.total);
      document.getElementById('perm-user-count').textContent = window.UI.formatNumber(userRes.data.pagination.total);
    } catch {
      // Non-fatal
    }
  }

  async function loadUsers() {
    const tbody = document.getElementById('permissions-tbody');
    const paginationEl = document.getElementById('permissions-pagination');
    showError('');

    const params = new URLSearchParams({
      page: String(state.page),
      limit: String(state.limit)
    });
    if (state.search) params.set('search', state.search);
    if (state.role) params.set('role', state.role);

    try {
      const res = await window.API.get(`/api/users?${params.toString()}`);
      const items = res.data.items || [];
      const pagination = res.data.pagination;

      if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6"><div class="state-box"><h3>Không tìm thấy tài khoản</h3><p>Hãy thử từ khóa hoặc bộ lọc khác.</p></div></td></tr>';
        window.UI.renderPagination(paginationEl, pagination, () => {});
        return;
      }

      tbody.innerHTML = items.map((u) => {
        const isSelf = currentAdmin && u.id === currentAdmin.id;
        return `
          <tr>
            <td class="text-muted nowrap">#${u.id}</td>
            <td>
              <div style="font-weight:600;">${window.UI.escapeHtml(u.full_name || u.username)}${isSelf ? ' <span class="text-muted" style="font-weight:400;">(Bạn)</span>' : ''}</div>
              <div class="video-meta-text">@${window.UI.escapeHtml(u.username)}</div>
            </td>
            <td class="text-muted">${window.UI.escapeHtml(u.email)}</td>
            <td>${window.UI.renderRoleBadge(u.role)}</td>
            <td>${window.UI.renderStatusBadge(u.status)}</td>
            <td class="nowrap">
              ${isSelf
                ? '<span class="text-muted" style="font-size:12px;">Không thể tự đổi quyền của chính mình</span>'
                : `
                  <div class="table-actions">
                    <select class="form-control" style="width:auto;min-width:110px;padding:6px 10px;" data-role-select="${u.id}" aria-label="Chọn vai trò cho ${window.UI.escapeHtml(u.username)}">
                      <option value="USER" ${u.role === 'USER' ? 'selected' : ''}>USER</option>
                      <option value="ADMIN" ${u.role === 'ADMIN' ? 'selected' : ''}>ADMIN</option>
                    </select>
                    <button type="button" class="btn btn-primary btn-sm" data-apply-id="${u.id}" disabled>Áp dụng</button>
                  </div>
                `}
            </td>
          </tr>
        `;
      }).join('');

      const userMap = new Map(items.map((u) => [u.id, u]));

      tbody.querySelectorAll('[data-role-select]').forEach((select) => {
        const id = Number(select.dataset.roleSelect);
        const user = userMap.get(id);
        const btn = tbody.querySelector(`[data-apply-id="${id}"]`);
        select.addEventListener('change', () => {
          if (btn && user) {
            btn.disabled = select.value === user.role;
          }
        });
      });

      tbody.querySelectorAll('[data-apply-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.applyId);
          const user = userMap.get(id);
          const select = tbody.querySelector(`[data-role-select="${id}"]`);
          if (!user || !select) return;

          const newRole = select.value;
          if (newRole === user.role) return;

          const confirmed = await window.UI.confirmModal({
            title: 'Xác nhận phân quyền',
            message: `Bạn có chắc muốn đổi vai trò của tài khoản "@${user.username}" từ ${user.role} sang ${newRole}?`,
            confirmText: 'Xác nhận',
            cancelText: 'Hủy',
            danger: false
          });
          if (!confirmed) return;

          btn.disabled = true;
          btn.textContent = 'Đang lưu...';
          try {
            await window.API.put(`/api/users/${id}`, { role: newRole });
            window.UI.showToast(`Đã cập nhật quyền @${user.username} thành ${newRole}.`, 'success');
            await Promise.all([loadUsers(), loadRoleSummary()]);
          } catch (err) {
            window.UI.showToast(err.message || 'Không thể cập nhật quyền.', 'error');
            btn.disabled = false;
            btn.textContent = 'Áp dụng';
          }
        });
      });

      window.UI.renderPagination(paginationEl, pagination, (newPage) => {
        state.page = newPage;
        loadUsers();
      });
    } catch (err) {
      showError(err.message || 'Không thể tải danh sách tài khoản.');
      tbody.innerHTML = '<tr><td colspan="6" class="state-box">Không thể tải dữ liệu.</td></tr>';
    }
  }

  function wireEvents() {
    const searchInput = document.getElementById('perm-search-input');
    const roleFilter = document.getElementById('perm-role-filter');

    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = searchInput.value.trim();
        state.page = 1;
        loadUsers();
      }, 260);
    });

    roleFilter.addEventListener('change', () => {
      state.role = roleFilter.value;
      state.page = 1;
      loadUsers();
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    currentAdmin = await window.UI.requireSession({
      adminOnly: true,
      activeNav: 'permissions',
      breadcrumbs: [{ label: 'Phân Quyền' }]
    });
    if (!currentAdmin) return;

    wireEvents();
    await Promise.all([loadRoleSummary(), loadUsers()]);
  });
})();
