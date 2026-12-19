(function () {
  'use strict';
  window.API.get('/api/auth/me')
    .then((res) => { window.location.replace(res.data.user.role === 'ADMIN' ? '/dashboard' : '/videos'); })
    .catch(() => { window.location.replace('/login'); });
})();
