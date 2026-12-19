(function () {
  'use strict';

  function showAlert(msg, type = 'error') {
    const el = document.getElementById('profile-alert');
    el.className = `alert alert-${type} show`;
    el.textContent = msg;
  }

  function populateProfile(user) {
    document.getElementById('prof-username').value = user.username;
    document.getElementById('prof-email').value = user.email;
    document.getElementById('prof-full-name').value = user.full_name || '';
    document.getElementById('prof-role').innerHTML = window.UI.renderRoleBadge(user.role);
    document.getElementById('prof-status').innerHTML = window.UI.renderStatusBadge(user.status);
    document.getElementById('prof-created').textContent = window.UI.formatDate(user.created_at);
    document.getElementById('prof-updated').textContent = window.UI.formatDate(user.updated_at);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.UI.requireSession({
      activeNav: 'profile',
      breadcrumbs: [{ label: 'Profile' }]
    });
    if (!user) return;

    populateProfile(user);

    const form = document.getElementById('profile-form');
    const saveBtn = document.getElementById('save-profile-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.UI.clearFormErrors(form);
      document.getElementById('profile-alert').className = 'alert';

      const payload = {
        full_name: form.full_name.value.trim(),
        currentPassword: form.currentPassword.value,
        newPassword: form.newPassword.value,
        confirmPassword: form.confirmPassword.value
      };

      const errors = {};
      if (!payload.full_name) errors.full_name = 'Full name is required.';
      if (payload.currentPassword || payload.newPassword || payload.confirmPassword) {
        if (!payload.currentPassword) errors.currentPassword = 'Enter your current password.';
        if (payload.newPassword.length < 8) errors.newPassword = 'New password must be at least 8 characters.';
        if (payload.newPassword !== payload.confirmPassword) errors.confirmPassword = 'Passwords do not match.';
      }
      if (Object.keys(errors).length > 0) {
        window.UI.setFormErrors(form, errors);
        return;
      }

      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
      try {
        const res = await window.API.put('/api/auth/profile', payload);
        populateProfile(res.data.user);
        form.currentPassword.value = '';
        form.newPassword.value = '';
        form.confirmPassword.value = '';
        showAlert('Profile updated successfully.', 'success');
        window.UI.showToast('Profile saved.', 'success');
      } catch (err) {
        showAlert(err.message || 'Could not update profile.', 'error');
        if (err.errors) window.UI.setFormErrors(form, err.errors);
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Changes';
      }
    });
  });
})();
