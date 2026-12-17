(() => {
  const sources = { Brazil: { label: 'Brazilian Government — visa requirements', url: 'https://www.gov.br/pt-br/servicos/obter-visto-para-viajar-ao-brasil' }, Argentina: { label: 'Argentina.gob.ar — visas for foreign visitors', url: 'https://www.argentina.gob.ar/tema/extranjeros' }, India: { label: 'Government of India — Indian Visa Online', url: 'https://indianvisaonline.gov.in/' } };
  const mount = () => { if (typeof S === 'undefined' || S.v !== 'details' || document.querySelector('#official-visa-source')) return; const source = sources[c(S.q.b)?.[1]], target = document.querySelector('.old-visa, .visa-panel'); if (source && target) target.insertAdjacentHTML('afterend', `<p id="official-visa-source" class="official-visa-source">Official visa information: <a target="_blank" rel="noopener" href="${source.url}">${source.label} ↗</a></p>`); };
  new MutationObserver(mount).observe(document.querySelector('#app'), { childList: true, subtree: true }); mount();
})();
