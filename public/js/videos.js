(function () {
  'use strict';

  const FALLBACK_THUMB = '/assets/placeholders/thumb-1.svg';

  let currentUser = null;
  let state = {
    page: 1,
    limit: 10,
    search: '',
    categoryId: '',
    status: '',
    sort: 'created_at',
    order: 'desc'
  };
  let searchTimer = null;

  function isAdmin() {
    return currentUser && currentUser.role === 'ADMIN';
  }

  function setError(msg) {
    const el = document.getElementById('videos-alert');
    if (!el) return;
    if (!msg) {
      el.classList.remove('show');
      el.textContent = '';
      return;
    }
    el.textContent = msg;
    el.classList.add('show');
  }

  function safeThumb(src) {
    if (!src) return FALLBACK_THUMB;
    if (src.startsWith('/uploads/') || src.startsWith('/assets/') || /^https?:\/\//i.test(src)) {
      return src;
    }
    return FALLBACK_THUMB;
  }

  async function loadCategories() {
    const select = document.getElementById('category-filter');
    try {
      const res = await window.API.get('/api/categories');
      const items = res.data.items || [];
      items.forEach((cat) => {
        const opt = document.createElement('option');
        opt.value = String(cat.id);
        opt.textContent = cat.name;
        select.appendChild(opt);
      });
    } catch {
      // Non-fatal
    }
  }

  async function loadVideos() {
    const tbody = document.getElementById('videos-tbody');
    const paginationEl = document.getElementById('videos-pagination');
    setError('');

    tbody.innerHTML = '<tr><td colspan="8" class="state-box">Loading videos...</td></tr>';

    const params = new URLSearchParams({
      page: String(state.page),
      limit: String(state.limit),
      sort: state.sort,
      order: state.order
    });
    if (state.search) params.set('search', state.search);
    if (state.categoryId) params.set('categoryId', state.categoryId);
    if (isAdmin() && state.status) params.set('status', state.status);

    try {
      const res = await window.API.get(`/api/videos?${params.toString()}`);
      const items = res.data.items || [];
      const pagination = res.data.pagination;

      if (items.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="8">
              <div class="state-box">
                <h3>No videos found</h3>
                <p>${state.search || state.categoryId || state.status
                  ? 'Try adjusting your search or filter criteria.'
                  : isAdmin()
                    ? 'Get started by adding your first video.'
                    : 'No published videos are available right now.'}</p>
                ${isAdmin() && !state.search && !state.categoryId && !state.status
                  ? '<a href="/videos/create" class="btn btn-primary btn-sm">Add Video</a>'
                  : ''}
              </div>
            </td>
          </tr>
        `;
        window.UI.renderPagination(paginationEl, pagination, () => {});
        return;
      }

      tbody.innerHTML = items.map((v) => {
        const thumb = window.UI.escapeHtml(safeThumb(v.thumbnail_path));
        const actions = isAdmin()
          ? `
            <div class="table-actions">
              <button type="button" class="btn btn-ghost btn-sm" data-view-id="${v.id}">View</button>
              <a href="/videos/${v.id}/edit" class="btn btn-secondary btn-sm">Edit</a>
              <button type="button" class="btn btn-danger-outline btn-sm" data-delete-id="${v.id}" data-delete-title="${window.UI.escapeHtml(v.title)}">Delete</button>
            </div>
          `
          : `
            <div class="table-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-view-id="${v.id}">View Details</button>
            </div>
          `;

        return `
          <tr>
            <td class="text-muted nowrap">#${v.id}</td>
            <td>
              <img src="${thumb}" alt="Thumbnail for ${window.UI.escapeHtml(v.title)}" class="video-thumb" loading="lazy">
            </td>
            <td class="video-title-cell">
              <div class="video-title-text">${window.UI.escapeHtml(v.title)}</div>
              <div class="video-meta-text">
                ${window.UI.formatDuration(v.duration_seconds)}
                ${v.file_size > 0 ? ` • ${window.UI.formatBytes(v.file_size)}` : ''}
                ${!v.file_path ? ' • Metadata only' : ''}
              </div>
            </td>
            <td class="nowrap">${window.UI.escapeHtml(v.category_name || 'Uncategorized')}</td>
            <td>${window.UI.renderStatusBadge(v.status)}</td>
            <td class="text-right nowrap"><strong>${window.UI.formatNumber(v.views)}</strong></td>
            <td class="nowrap text-muted">${window.UI.formatDate(v.created_at)}</td>
            <td class="nowrap">${actions}</td>
          </tr>
        `;
      }).join('');

      // Attach broken image fallback without inline handlers (CSP safe)
      tbody.querySelectorAll('img.video-thumb').forEach((img) => {
        img.addEventListener('error', () => {
          if (img.src !== window.location.origin + FALLBACK_THUMB) {
            img.src = FALLBACK_THUMB;
          }
        }, { once: true });
      });

      tbody.querySelectorAll('[data-view-id]').forEach((btn) => {
        btn.addEventListener('click', () => openDetailModal(Number(btn.dataset.viewId)));
      });

      tbody.querySelectorAll('[data-delete-id]').forEach((btn) => {
        btn.addEventListener('click', () => handleDelete(Number(btn.dataset.deleteId), btn.dataset.deleteTitle));
      });

      window.UI.renderPagination(paginationEl, pagination, (newPage) => {
        state.page = newPage;
        loadVideos();
      });
    } catch (err) {
      setError(err.message || 'Failed to load videos.');
      tbody.innerHTML = '<tr><td colspan="8" class="state-box">Unable to load videos. Please try again.</td></tr>';
    }
  }

  async function handleDelete(id, title) {
    const confirmed = await window.UI.confirmModal({
      title: 'Delete Video',
      message: `Are you sure you want to delete "${title}"? It will be removed from the dashboard and video list.`,
      confirmText: 'Delete Video',
      danger: true
    });
    if (!confirmed) return;

    try {
      await window.API.del(`/api/videos/${id}`);
      window.UI.showToast('Video deleted successfully.', 'success');
      if (document.querySelectorAll('#videos-tbody tr').length === 1 && state.page > 1) {
        state.page -= 1;
      }
      loadVideos();
    } catch (err) {
      window.UI.showToast(err.message || 'Failed to delete video.', 'error');
    }
  }

  function closeDetailModal() {
    const modal = document.getElementById('video-detail-modal');
    const body = document.getElementById('detail-modal-body');
    const videoEl = body.querySelector('video');
    if (videoEl) videoEl.pause();
    modal.classList.remove('open');
  }

  async function openDetailModal(id) {
    const modal = document.getElementById('video-detail-modal');
    const titleEl = document.getElementById('detail-modal-title');
    const bodyEl = document.getElementById('detail-modal-body');

    titleEl.textContent = 'Loading...';
    bodyEl.innerHTML = '<p class="text-muted">Loading video details...</p>';
    modal.classList.add('open');

    try {
      const res = await window.API.get(`/api/videos/${id}`);
      const v = res.data.video;
      titleEl.textContent = v.title;

      // Record a view (server deduplicates per session within 10 minutes)
      let displayViews = v.views;
      try {
        const viewRes = await window.API.post(`/api/videos/${id}/view`, {});
        if (viewRes.data && typeof viewRes.data.views === 'number') {
          displayViews = viewRes.data.views;
        }
      } catch {
        // Non-fatal
      }

      const mediaHtml = v.file_path
        ? `<video class="video-player" controls poster="${window.UI.escapeHtml(safeThumb(v.thumbnail_path))}">
             <source src="${window.UI.escapeHtml(v.file_path)}">
             Your browser does not support video playback.
           </video>`
        : `<img src="${window.UI.escapeHtml(safeThumb(v.thumbnail_path))}" alt="${window.UI.escapeHtml(v.title)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;border:1px solid var(--border);">
           <p class="form-hint" style="margin-top:8px;">No uploaded video file is attached to this entry (metadata/demo record).</p>`;

      bodyEl.innerHTML = `
        ${mediaHtml}
        <div style="margin-top:16px;">
          <p style="white-space:pre-line;color:var(--text-primary);">${window.UI.escapeHtml(v.description || 'No description provided.')}</p>
        </div>
        <div class="detail-meta-grid">
          <div>
            <div class="detail-meta-label">Category</div>
            <div class="detail-meta-value">${window.UI.escapeHtml(v.category_name || 'Uncategorized')}</div>
          </div>
          <div>
            <div class="detail-meta-label">Views</div>
            <div class="detail-meta-value">${window.UI.formatNumber(displayViews)}</div>
          </div>
          <div>
            <div class="detail-meta-label">Duration</div>
            <div class="detail-meta-value">${window.UI.formatDuration(v.duration_seconds)}</div>
          </div>
          <div>
            <div class="detail-meta-label">Status</div>
            <div class="detail-meta-value">${window.UI.renderStatusBadge(v.status)}</div>
          </div>
          <div>
            <div class="detail-meta-label">File Size</div>
            <div class="detail-meta-value">${window.UI.formatBytes(v.file_size)}</div>
          </div>
          <div>
            <div class="detail-meta-label">Created</div>
            <div class="detail-meta-value">${window.UI.formatDate(v.created_at)}</div>
          </div>
        </div>
      `;

      // Refresh row count subtly if view changed
      if (displayViews !== v.views) {
        loadVideos();
      }
    } catch (err) {
      titleEl.textContent = 'Error';
      bodyEl.innerHTML = `<p class="text-muted">${window.UI.escapeHtml(err.message || 'Unable to load video.')}</p>`;
    }
  }

  function wireControls() {
    const searchInput = document.getElementById('search-input');
    const categoryFilter = document.getElementById('category-filter');
    const statusFilter = document.getElementById('status-filter');
    const sortSelect = document.getElementById('sort-select');

    // Sync initial query params (e.g. from Dashboard "View all" link)
    const params = new URLSearchParams(window.location.search);
    if (params.get('sort') && params.get('order')) {
      state.sort = params.get('sort');
      state.order = params.get('order');
      const val = `${state.sort}:${state.order}`;
      if ([...sortSelect.options].some((o) => o.value === val)) {
        sortSelect.value = val;
      }
    }

    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = searchInput.value.trim();
        state.page = 1;
        loadVideos();
      }, 280);
    });

    categoryFilter.addEventListener('change', () => {
      state.categoryId = categoryFilter.value;
      state.page = 1;
      loadVideos();
    });

    statusFilter.addEventListener('change', () => {
      state.status = statusFilter.value;
      state.page = 1;
      loadVideos();
    });

    sortSelect.addEventListener('change', () => {
      const [sort, order] = sortSelect.value.split(':');
      state.sort = sort || 'created_at';
      state.order = order || 'desc';
      state.page = 1;
      loadVideos();
    });

    document.getElementById('detail-modal-close').addEventListener('click', closeDetailModal);
    document.getElementById('detail-modal-done').addEventListener('click', closeDetailModal);
    document.getElementById('video-detail-modal').addEventListener('click', (e) => {
      if (e.target.id === 'video-detail-modal') closeDetailModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDetailModal();
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    currentUser = await window.UI.requireSession({
      activeNav: 'videos',
      breadcrumbs: [{ label: 'Videos' }]
    });
    if (!currentUser) return;

    if (isAdmin()) {
      document.getElementById('add-video-btn').hidden = false;
      document.getElementById('status-filter').hidden = false;
    } else {
      document.getElementById('videos-subtitle').textContent = 'Browse published videos in the library.';
    }

    wireControls();
    await loadCategories();
    await loadVideos();
  });
})();
