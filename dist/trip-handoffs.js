(() => {
  if (typeof cloudTrips === 'function') {
    const previousTrips = cloudTrips;
    cloudTrips = function () {
      if (!U) return previousTrips();
      const rows = cloudRows.map((r, i) => `<article class="route-card saved-route-card"><div><h2>${safe(c(r.route.q.a)[0])} → ${safe(c(r.route.q.b)[0])}</h2><p>${safe(r.route.q.d)}</p></div><div class="saved-route-actions"><button class="button primary" data-account="open" data-i="${i}">More details</button><button class="button" data-account="edit" data-i="${i}">Edit</button><button class="button danger" data-account="delete" data-i="${i}">Delete</button></div></article>`).join('');
      return shell('My trips', 'Your private saved routes.', `${cloudError ? `<p>${safe(cloudError)}</p>` : ''}${rows || '<p>No saved routes yet.</p>'}`, false);
    };
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-account="edit"]');
      if (!button || !U) return;
      const row = cloudRows[Number(button.dataset.i)];
      if (!row) return;
      S.q = { ...row.route.q };
      S.i = row.route.i || 0;
      S.t = row.route.t || 'taxi';
      go('search');
    });
  }
  if (typeof detail === 'function') {
    const previousDetail = detail;
    const places = { Brasília: 'Setor Hoteleiro Norte, Brasília', 'Buenos Aires': 'Plaza de Mayo, Buenos Aires', 'New Delhi': 'Connaught Place, New Delhi' };
    detail = function () {
      const from = c(S.q.a)[0], to = c(S.q.b)[0];
      return previousDetail().replaceAll('https://taxi.yandex.com/', 'https://bolt.eu/en/cities/').replaceAll('Taxi ·', 'Bolt ·').replace(`${from} address`, places[from]).replace(`${to} destination`, places[to]);
    };
  }
})();
