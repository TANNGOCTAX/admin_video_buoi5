(function () {
  'use strict';

  const MAX_THUMB_BYTES = 5 * 1024 * 1024;
  const MAX_VIDEO_BYTES = 500 * 1024 * 1024;

  let editVideoId = null;
  let removeThumbnailFlag = false;
  let objectPreviewUrl = null;

  function detectEditId() {
    const match = window.location.pathname.match(/^\/videos\/(\d+)\/edit\/?$/);
    return match ? Number(match[1]) : null;
  }

  function showAlert(msg) {
    const el = document.getElementById('form-alert');
    el.textContent = msg;
    el.classList.add('show');
  }

  function hideAlert() {
    const el = document.getElementById('form-alert');
    el.classList.remove('show');
    el.textContent = '';
  }

  function setPreview(src) {
    const img = document.getElementById('thumb-preview-img');
    const placeholder = document.getElementById('thumb-preview-placeholder');
    const clearBtn = document.getElementById('clear-thumb-btn');

    if (src) {
      img.src = src;
      img.hidden = false;
      placeholder.hidden = true;
      clearBtn.hidden = false;
    } else {
      img.removeAttribute('src');
      img.hidden = true;
      placeholder.hidden = false;
      clearBtn.hidden = true;
    }
  }

  async function loadCategories() {
    const select = document.getElementById('category_id');
    const res = await window.API.get('/api/categories');
    (res.data.items || []).forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = String(cat.id);
      opt.textContent = cat.name;
      select.appendChild(opt);
    });
  }

  async function loadExistingVideo(id) {
    const res = await window.API.get(`/api/videos/${id}`);
    const v = res.data.video;
    const form = document.getElementById('video-form');

    form.title.value = v.title || '';
    form.description.value = v.description || '';
    form.category_id.value = v.category_id ? String(v.category_id) : '';
    form.status.value = v.status || 'DRAFT';
    form.duration_seconds.value = v.duration_seconds != null ? String(v.duration_seconds) : '';

    if (v.thumbnail_path) {
      setPreview(v.thumbnail_path);
      if (/^https?:\/\//i.test(v.thumbnail_path)) {
        form.thumbnail_url.value = v.thumbnail_path;
      }
    }

    const infoEl = document.getElementById('current-video-info');
    if (v.file_path) {
      infoEl.innerHTML = `<div class="file-info-chip">Current file: <strong>${window.UI.escapeHtml(v.file_path.split('/').pop())}</strong> (${window.UI.formatBytes(v.file_size)})</div>`;
    } else if (v.file_size > 0) {
      infoEl.innerHTML = `<div class="file-info-chip">Tracked metadata size: ${window.UI.formatBytes(v.file_size)} (no uploaded file)</div>`;
    }
  }

  function wireFilePreviews() {
    const thumbFile = document.getElementById('thumbnail-file');
    const thumbUrl = document.getElementById('thumbnail_url');
    const videoFile = document.getElementById('video-file');
    const clearBtn = document.getElementById('clear-thumb-btn');
    const previewImg = document.getElementById('thumb-preview-img');

    previewImg.addEventListener('error', () => {
      previewImg.hidden = true;
      document.getElementById('thumb-preview-placeholder').hidden = false;
    });

    thumbFile.addEventListener('change', () => {
      if (objectPreviewUrl) {
        URL.revokeObjectURL(objectPreviewUrl);
        objectPreviewUrl = null;
      }
      const file = thumbFile.files[0];
      if (!file) return;
      if (file.size > MAX_THUMB_BYTES) {
        window.UI.showToast('Thumbnail image must be 5 MB or smaller.', 'error');
        thumbFile.value = '';
        return;
      }
      removeThumbnailFlag = false;
      thumbUrl.value = '';
      objectPreviewUrl = URL.createObjectURL(file);
      setPreview(objectPreviewUrl);
    });

    thumbUrl.addEventListener('input', () => {
      if (thumbFile.files.length > 0) return;
      const val = thumbUrl.value.trim();
      if (/^https?:\/\/.+/i.test(val) || val.startsWith('/assets/') || val.startsWith('/uploads/')) {
        removeThumbnailFlag = false;
        setPreview(val);
      } else if (!val) {
        setPreview('');
      }
    });

    clearBtn.addEventListener('click', () => {
      if (objectPreviewUrl) {
        URL.revokeObjectURL(objectPreviewUrl);
        objectPreviewUrl = null;
      }
      thumbFile.value = '';
      thumbUrl.value = '';
      removeThumbnailFlag = true;
      setPreview('');
    });

    videoFile.addEventListener('change', () => {
      const file = videoFile.files[0];
      if (!file) return;
      if (file.size > MAX_VIDEO_BYTES) {
        window.UI.showToast('Video file exceeds the 500 MB limit.', 'error');
        videoFile.value = '';
      }
    });
  }

  function wireSubmit() {
    const form = document.getElementById('video-form');
    const saveBtn = document.getElementById('save-video-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();
      window.UI.clearFormErrors(form);

      const title = form.title.value.trim();
      const durationRaw = form.duration_seconds.value.trim();
      const thumbUrl = form.thumbnail_url.value.trim();
      const errors = {};

      if (!title) errors.title = 'Title is required.';
      if (title.length > 200) errors.title = 'Title must be at most 200 characters.';
      if (durationRaw !== '' && (!/^\d+$/.test(durationRaw) || Number(durationRaw) < 0)) {
        errors.duration_seconds = 'Duration must be a non-negative integer.';
      }
      if (
        thumbUrl &&
        form.thumbnail.files.length === 0 &&
        !/^https?:\/\/.+/i.test(thumbUrl) &&
        !thumbUrl.startsWith('/assets/') &&
        !thumbUrl.startsWith('/uploads/')
      ) {
        errors.thumbnail_url = 'Enter a valid http(s) URL.';
      }

      if (Object.keys(errors).length > 0) {
        window.UI.setFormErrors(form, errors);
        return;
      }

      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', form.description.value.trim());
      formData.append('category_id', form.category_id.value);
      formData.append('status', form.status.value);
      formData.append('duration_seconds', durationRaw);

      if (form.thumbnail.files[0]) {
        formData.append('thumbnail', form.thumbnail.files[0]);
      } else if (thumbUrl) {
        formData.append('thumbnail_url', thumbUrl);
      } else if (removeThumbnailFlag && editVideoId) {
        formData.append('remove_thumbnail', 'true');
      }

      if (form.video.files[0]) {
        formData.append('video', form.video.files[0]);
      }

      saveBtn.disabled = true;
      const prevLabel = saveBtn.textContent;
      saveBtn.textContent = editVideoId ? 'Updating...' : 'Uploading...';

      try {
        if (editVideoId) {
          await window.API.put(`/api/videos/${editVideoId}`, formData);
          window.UI.showToast('Video updated successfully.', 'success');
        } else {
          await window.API.post('/api/videos', formData);
          window.UI.showToast('Video created successfully.', 'success');
        }
        setTimeout(() => {
          window.location.href = '/videos';
        }, 450);
      } catch (err) {
        showAlert(err.message || 'Failed to save video.');
        if (err.errors) window.UI.setFormErrors(form, err.errors);
        saveBtn.disabled = false;
        saveBtn.textContent = prevLabel;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    editVideoId = detectEditId();
    const breadcrumbs = [
      { label: 'Videos', href: '/videos' },
      { label: editVideoId ? 'Edit Video' : 'Add Video' }
    ];

    const user = await window.UI.requireSession({
      adminOnly: true,
      activeNav: 'videos',
      breadcrumbs
    });
    if (!user) return;

    if (editVideoId) {
      document.title = 'Edit Video — Video Admin';
      document.getElementById('form-page-title').textContent = 'Edit Video';
      document.getElementById('form-page-subtitle').textContent = 'Update video details or replace uploaded media files.';
      document.getElementById('save-video-btn').textContent = 'Update Video';
    }

    wireFilePreviews();
    wireSubmit();

    try {
      await loadCategories();
      if (editVideoId) {
        await loadExistingVideo(editVideoId);
      }
    } catch (err) {
      showAlert(err.message || 'Failed to load video data.');
    }
  });
})();
