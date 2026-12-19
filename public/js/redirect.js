(function () {
  'use strict';
  window.API.get('/api/auth/me')
    .then((res) => {
      const user = res.data.user;
      window.location.replace(user.role === 'ADMIN' ? '/dashboard' : '/videos');
    })
    .catch(() => {
      window.location.replace('/login');
    });
})();
