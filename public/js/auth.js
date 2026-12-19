(function () {
  'use strict';

  function showAlert(id, message, type = 'error') {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = `alert alert-${type} show`;
    el.textContent = message;
  }

  function hideAlert(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = 'alert';
    el.textContent = '';
  }

  function setLoading(btn, loading, label) {
    if (!btn) return;
    if (loading) {
      btn.dataset.originalText = btn.textContent;
      btn.textContent = label;
      btn.disabled = true;
    } else {
      btn.textContent = btn.dataset.originalText || btn.textContent;
      btn.disabled = false;
    }
  }

  function initLogin() {
    const form = document.getElementById('login-form');
    if (!form) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert('auth-alert');
      window.UI.clearFormErrors(form);

      const identifier = form.identifier.value.trim();
      const password = form.password.value;
      const rememberMe = Boolean(form.rememberMe && form.rememberMe.checked);

      const errors = {};
      if (!identifier) errors.identifier = 'Please enter your username or email.';
      if (!password) errors.password = 'Please enter your password.';
      if (Object.keys(errors).length > 0) {
        window.UI.setFormErrors(form, errors);
        return;
      }

      setLoading(submitBtn, true, 'Signing in...');
      try {
        const res = await window.API.post('/api/auth/login', { identifier, password, rememberMe });
        const user = res.data.user;
        window.location.href = user.role === 'ADMIN' ? '/dashboard' : '/videos';
      } catch (err) {
        showAlert('auth-alert', err.message || 'Invalid credentials.', 'error');
        setLoading(submitBtn, false);
      }
    });
  }

  function initRegister() {
    const form = document.getElementById('register-form');
    if (!form) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert('auth-alert');
      window.UI.clearFormErrors(form);

      const username = form.username.value.trim();
      const email = form.email.value.trim();
      const full_name = form.full_name ? form.full_name.value.trim() : '';
      const password = form.password.value;
      const confirmPassword = form.confirmPassword.value;

      const errors = {};
      if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
        errors.username = '3–30 characters: letters, numbers, or underscores only.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        errors.email = 'Please enter a valid email address.';
      }
      if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters long.';
      }
      if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }
      if (Object.keys(errors).length > 0) {
        window.UI.setFormErrors(form, errors);
        return;
      }

      setLoading(submitBtn, true, 'Creating account...');
      try {
        await window.API.post('/api/auth/register', { username, email, full_name, password, confirmPassword });
        showAlert('auth-alert', 'Account created! Redirecting to login...', 'success');
        form.reset();
        setTimeout(() => {
          window.location.href = '/login';
        }, 1200);
      } catch (err) {
        showAlert('auth-alert', err.message || 'Could not create account.', 'error');
        if (err.errors) window.UI.setFormErrors(form, err.errors);
        setLoading(submitBtn, false);
      }
    });
  }

  function initForgotPassword() {
    const form = document.getElementById('forgot-form');
    if (!form) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert('auth-alert');
      window.UI.clearFormErrors(form);

      const email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        window.UI.setFormErrors(form, { email: 'Please enter a valid email address.' });
        return;
      }

      setLoading(submitBtn, true, 'Sending...');
      try {
        const res = await window.API.post('/api/auth/forgot-password', { email });
        showAlert(
          'auth-alert',
          res.message || 'If an account with that email exists, a reset link has been generated.',
          'success'
        );
        form.reset();
      } catch (err) {
        showAlert('auth-alert', err.message || 'Failed to process request.', 'error');
        if (err.errors) window.UI.setFormErrors(form, err.errors);
      } finally {
        setLoading(submitBtn, false);
      }
    });
  }

  function initResetPassword() {
    const form = document.getElementById('reset-form');
    if (!form) return;

    const params = new URLSearchParams(window.location.search);
    const token = params.get('token') || '';
    const submitBtn = form.querySelector('button[type="submit"]');

    if (!token) {
      showAlert('auth-alert', 'Missing reset token. Please request a new password reset link.', 'error');
      submitBtn.disabled = true;
      return;
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert('auth-alert');
      window.UI.clearFormErrors(form);

      const password = form.password.value;
      const confirmPassword = form.confirmPassword.value;
      const errors = {};
      if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters long.';
      }
      if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }
      if (Object.keys(errors).length > 0) {
        window.UI.setFormErrors(form, errors);
        return;
      }

      setLoading(submitBtn, true, 'Updating password...');
      try {
        const res = await window.API.post('/api/auth/reset-password', { token, password, confirmPassword });
        showAlert('auth-alert', res.message || 'Password updated! Redirecting to login...', 'success');
        form.reset();
        setTimeout(() => {
          window.location.href = '/login';
        }, 1400);
      } catch (err) {
        showAlert('auth-alert', err.message || 'Could not reset password.', 'error');
        if (err.errors) window.UI.setFormErrors(form, err.errors);
        setLoading(submitBtn, false);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    window.API.ensureCsrfToken().catch(() => {});
    initLogin();
    initRegister();
    initForgotPassword();
    initResetPassword();
  });
})();
