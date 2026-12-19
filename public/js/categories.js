(function () {
  'use strict';

  let editingId = null;
  let searchQuery = '';
  let searchTimer = null;

  function showError(msg) {
    const el = document.getElementById('categories-alert');
    if (!msg) {
      el.classList.remove('show');
      el.textContent = '';
      return;
    }
    el.textContent = msg;
    el.classList.add('show');
  }

  function openModal(category = null) {
    const modal = document.getElementById('category-modal');
    const title = document.getElementById('cat-modal-title');
    const form = document.getElementById('category-form');

    window.UI.clearFormErrors(form);
    if (category) {
      editingId = category.id;
      title.textContent = 'Edit Category';
      form.name.value = category.name || '';
      form.description.value = category.description || '';
    } else {
      editingId = null;
      title.textContent = 'Add Category';
      form.reset();
    }

    modal.classList.add('open');
    form.name.focus();
  }

  function closeModal() {
    document.getElementById('category-modal').classList.remove('open');
    editingId = null;
  }

  async function loadCategories() {
    const tbody = document.getElementById('categories-tbody');
    const countLabel = document.getElementById('cat-count-label');
    showError('');

    const params = searchQuery ? `?search=${encodeURIComponent(searchQuery)}` : '';
    try {
      const res = await window.API.get(`/api/categories${params}`);
      const items = res.data.items || [];
      countLabel.textContent = `${window.UI.formatNumber(items.length)} category(ies)`;

      if (items.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7">
              <div class="state-box">
                <h3>No categories found</h3>
                <p>${searchQuery ? 'Try a different search term.' : 'Create a category to start organizing your videos.'}</p>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      tbody.innerHTML = items.map((c) => `
        <tr>
          <td class="text-muted">#${c.id}</td>
          <td><strong>${window.UI.escapeHtml(c.name)}</strong></td>
          <td class="text-muted nowrap">${window.UI.escapeHtml(c.slug || '—')}</td>
          <td style="max-width:300px;" class="text-muted">${window.UI.escapeHtml(c.description || '—')}</td>
          <td class="text-right nowrap">${window.UI.formatNumber(c.video_count)}</td>
          <td class="text-muted nowrap">${window.UI.formatDate(c.updated_at)}</td>
          <td class="nowrap">
            <div class="table-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${c.id}">Edit</button>
              <button type="button" class="btn btn-danger-outline btn-sm" data-delete-id="${c.id}" data-delete-name="${window.UI.escapeHtml(c.name)}" data-video-count="${c.video_count}">Delete</button>
            </div>
          </td>
        </tr>
      `).join('');

      const map = new Map(items.map((c) => [c.id, c]));
      tbody.querySelectorAll('[data-edit-id]').forEach((btn) => {
        btn.addEventListener('click', () => openModal(map.get(Number(btn.dataset.editId))));
      });
      tbody.querySelectorAll('[data-delete-id]').forEach((btn) => {
        btn.addEventListener('click', () => handleDelete(
          Number(btn.dataset.deleteId),
          btn.dataset.deleteName,
          Number(btn.dataset.videoCount || 0)
        ));
      });
    } catch (err) {
      showError(err.message || 'Failed to load categories.');
      tbody.innerHTML = '<tr><td colspan="7" class="state-box">Unable to load categories.</td></tr>';
    }
  }

  async function handleDelete(id, name, videoCount) {
    if (videoCount > 0) {
      const detach = await window.UI.confirmModal({
        title: 'Category Is In Use',
        message: `"${name}" is assigned to ${videoCount} video(s). Do you want to unassign those videos (set to Uncategorized) and delete this category?`,
        confirmText: 'Detach & Delete',
        danger: true
      });
      if (!detach) return;

      try {
        await window.API.del(`/api/categories/${id}?detach=true`);
        window.UI.showToast('Category deleted and videos unassigned.', 'success');
        loadCategories();
      } catch (err) {
        window.UI.showToast(err.message || 'Could not delete category.', 'error');
      }
      return;
    }

    const confirmed = await window.UI.confirmModal({
      title: 'Delete Category',
      message: `Are you sure you want to delete "${name}"?`,
      confirmText: 'Delete Category',
      danger: true
    });
    if (!confirmed) return;

    try {
      await window.API.del(`/api/categories/${id}`);
      window.UI.showToast('Category deleted successfully.', 'success');
      loadCategories();
    } catch (err) {
      window.UI.showToast(err.message || 'Could not delete category.', 'error');
    }
  }

  function wireEvents() {
    document.getElementById('add-category-btn').addEventListener('click', () => openModal(null));
    document.getElementById('cat-modal-close').addEventListener('click', closeModal);
    document.getElementById('cat-modal-cancel').addEventListener('click', closeModal);
    document.getElementById('category-modal').addEventListener('click', (e) => {
      if (e.target.id === 'category-modal') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    const searchInput = document.getElementById('cat-search-input');
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        searchQuery = searchInput.value.trim();
        loadCategories();
      }, 260);
    });

    const form = document.getElementById('category-form');
    const saveBtn = document.getElementById('cat-save-btn');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.UI.clearFormErrors(form);

      const name = form.name.value.trim();
      const description = form.description.value.trim();
      if (!name) {
        window.UI.setFormErrors(form, { name: 'Category name is required.' });
        return;
      }

      saveBtn.disabled = true;
      try {
        if (editingId) {
          await window.API.put(`/api/categories/${editingId}`, { name, description });
          window.UI.showToast('Category updated successfully.', 'success');
        } else {
          await window.API.post('/api/categories', { name, description });
          window.UI.showToast('Category created successfully.', 'success');
        }
        closeModal();
        loadCategories();
      } catch (err) {
        if (err.errors) window.UI.setFormErrors(form, err.errors);
        window.UI.showToast(err.message || 'Could not save category.', 'error');
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.UI.requireSession({
      adminOnly: true,
      activeNav: 'categories',
      breadcrumbs: [{ label: 'Categories' }]
    });
    if (!user) return;
    wireEvents();
    await loadCategories();
  });
})();
