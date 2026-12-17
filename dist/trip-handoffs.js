(() => {
  if (typeof cloudTrips === 'function') { const previousTrips = cloudTrips; cloudTrips = function () { return previousTrips().replace('>Open</button>', '>More details</button>'); }; }
  if (typeof detail === 'function') {
    const previousDetail = detail;
    const places = { Brasília: 'Setor Hoteleiro Norte, Brasília', 'Buenos Aires': 'Plaza de Mayo, Buenos Aires', 'New Delhi': 'Connaught Place, New Delhi' };
    detail = function () {
      const from = c(S.q.a)[0], to = c(S.q.b)[0];
      return previousDetail().replaceAll('https://taxi.yandex.com/', 'https://bolt.eu/en/cities/').replaceAll('Taxi ·', 'Bolt ·').replace(`${from} address`, places[from]).replace(`${to} destination`, places[to]);
    };
  }
})();
