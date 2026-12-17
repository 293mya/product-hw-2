(() => {
  if (typeof cloudTrips === 'function') { const previousTrips = cloudTrips; cloudTrips = function () { return previousTrips().replace('>Open</button>', '>More details</button>'); }; }
  if (typeof detail === 'function') { const previousDetail = detail; detail = function () { return previousDetail().replaceAll('https://taxi.yandex.com/', 'https://bolt.eu/en/cities/').replaceAll('Taxi ·', 'Bolt ·'); }; }
})();
