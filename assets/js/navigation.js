'use strict';
(() => {
  const current = window.location.pathname.split('/').pop();
  document.querySelectorAll('.page-tabs a').forEach(link => {
    const target = link.getAttribute('href').split('/').pop();
    if (target === current) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    }
  });
})();
