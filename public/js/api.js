(function (window) {
  'use strict';

  let csrfToken = null;

  async function ensureCsrfToken() {
    if (csrfToken) return csrfToken;
    const res = await fetch('/api/auth/csrf', { credentials: 'same-origin' });
    if (res.ok) {
      const json = await res.json();
      if (json && json.data && json.data.csrfToken) {
        csrfToken = json.data.csrfToken;
      }
    }
    return csrfToken;
  }

  function setCsrfToken(token) {
    csrfToken = token || null;
  }

  async function request(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
    const headers = Object.assign({}, options.headers || {});

    if (isMutating) {
      const token = await ensureCsrfToken();
      if (token) {
        headers['X-CSRF-Token'] = token;
      }
    }

    const isFormData = options.body instanceof FormData;
    let body = options.body;
    if (body && !isFormData && typeof body === 'object') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    const response = await fetch(url, {
      method,
      headers,
      body,
      credentials: 'same-origin'
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = { success: false, message: 'Unexpected server response.' };
    }

    if (payload && payload.data && payload.data.csrfToken) {
      csrfToken = payload.data.csrfToken;
    }

    if (!response.ok || (payload && payload.success === false)) {
      const err = new Error((payload && payload.message) || `Request failed (${response.status})`);
      err.status = response.status;
      err.errors = (payload && payload.errors) || {};
      err.data = (payload && payload.data) || null;
      throw err;
    }

    return payload;
  }

  window.API = {
    get: (url) => request(url, { method: 'GET' }),
    post: (url, body) => request(url, { method: 'POST', body }),
    put: (url, body) => request(url, { method: 'PUT', body }),
    del: (url) => request(url, { method: 'DELETE' }),
    setCsrfToken,
    ensureCsrfToken
  };
})(window);
