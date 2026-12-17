(function () {
  const placeholder = '<section id="ai-difficulty" aria-live="polite"><h2>✨ AI complexity</h2><p>Calculating route complexity…</p></section>';
  if (typeof results === 'function') { const previousResults = results; results = function () { return previousResults() + placeholder; }; }
  if (typeof detail === 'function') { const previousDetail = detail; detail = function () { return previousDetail() + placeholder; }; }
  let panel;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  let key = '', pending = false;
  async function assess() {
    const result = document.querySelector('.old-route-list, .old-itinerary, .route-list, .itinerary'); if (!result) { panel?.remove(); key = ''; return; }
    panel = document.querySelector('#ai-difficulty') || panel || document.createElement('section');
    panel.id = 'ai-difficulty'; panel.setAttribute('aria-live', 'polite');
    if (!panel.parentElement) result.after(panel);
    if (typeof S === 'undefined' || typeof rs !== 'function') { panel.innerHTML = '<h2>✨ AI complexity</h2><p>AI assessment will appear here when the route is ready.</p>'; return; }
    const route = rs()[S.i] || rs()[0], from = c(S.q.a), to = c(S.q.b);
    const input = { from: `${from[0]}, ${from[1]}`, to: `${to[0]}, ${to[1]}`, date: S.q.d, transfers: route.tr, totalMinutes: route.mins - from[4] + from[S.t === 'taxi' ? 4 : 6], segments: [S.t === 'taxi' ? 'Taxi to airport' : 'Airport bus to airport', 'Flight', 'Taxi to destination'], countries: [from[1], to[1]], documents: S.doc?.cit ? [`Citizenship: ${S.doc.cit}`] : [] };
    const nextKey = JSON.stringify(input); if (pending || nextKey === key) return; key = nextKey; pending = true;
    panel.innerHTML = '<h2>✨ AI complexity</h2><p>Calculating route complexity…</p>';
    try { const response = await fetch('/api/route-difficulty', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: nextKey }); const data = await response.json(); if (!response.ok) throw Error(data.error || 'AI is unavailable'); panel.innerHTML = `<h2>✨ AI complexity: ${escape(data.difficulty)} · ${escape(data.score)}/10</h2><p>${escape(data.reason)}</p>${data.tips?.length ? `<ul>${data.tips.map(tip => `<li>${escape(tip)}</li>`).join('')}</ul>` : ''}<p class="hint">AI logistics estimate · not visa advice or live availability</p>`; }
    catch (error) { panel.innerHTML = `<h2>✨ AI complexity</h2><p>${escape(error.message)}</p><button class="button" id="ai-retry">Try again</button>`; }
    finally { pending = false; }
  }
  new MutationObserver(() => queueMicrotask(assess)).observe(document.querySelector('#app'), { childList: true });
  document.addEventListener('click', event => { if (event.target.closest('#ai-retry')) { key = ''; assess(); } });
  assess();
})();
