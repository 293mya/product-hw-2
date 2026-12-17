(function () {
  function showAiPage() {
    const app = document.querySelector('#app');
    if (!app || !location.hash.includes('ai') && !document.querySelector('[data-route="ai"].active')) return;
    app.innerHTML = `<div class="eyebrow">Tripwise · AI tools</div><h1>AI route analysis</h1><p class="lead">A quick logistics estimate for the route you build.</p><section id="ai-difficulty"><h2>✨ What AI checks</h2><p>Transfers, journey duration and airport changes. It returns a difficulty score and practical preparation tips.</p><p class="hint">This is not visa, legal or immigration advice. Always confirm official entry requirements.</p><div class="actions"><button class="button primary" data-route="search">Build a route</button></div></section>`;
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-route="ai"]');
    if (!button) return;
    event.preventDefault();
    history.replaceState(null, '', '#ai');
    queueMicrotask(showAiPage);
  });
  if (location.hash === '#ai') queueMicrotask(showAiPage);
})();
