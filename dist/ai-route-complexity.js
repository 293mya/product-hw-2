(() => {
  const escapeHtml = value => String(value).replace(/[&<>'"]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' })[char]);
  const payload = () => {
    const route = rs()[S.i];
    const from = c(S.q.a), to = c(S.q.b);
    const mainMode = S.oldApplied === 'bus' ? 'bus' : 'flight';
    return {
      routeLabel: `${from[0]}, ${from[1]} to ${to[0]}, ${to[1]}`,
      originCountry: from[1],
      destinationCountry: to[1],
      durationMinutes: mainMode === 'bus' ? route.mins + 1740 : route.mins,
      transfers: 1,
      transports: ['taxi', mainMode, 'flight', 'taxi'],
      waitingMinutes: 115,
      borderCrossings: from[1] === to[1] ? 0 : 1,
      documents: {
        primaryCitizenship: S.doc.cit || 'not provided',
        passportValidUntil: S.doc.valid || 'not provided',
        secondCitizenship: S.doc.second || 'not provided',
        residencePermit: S.doc.res || 'not provided',
        requirements: 'Confirm passport validity, entry and transit requirements, and travel insurance before travel.'
      }
    };
  };
  const renderAssessment = assessment => `<div class="ai-result"><div class="ai-score"><b>${assessment.score}</b><span>/10</span></div><div><span class="ai-level">${escapeHtml(assessment.level)}</span><p>${escapeHtml(assessment.explanation)}</p></div><div class="ai-columns"><div><b>Key risks</b><ul>${assessment.risks.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div><div><b>Recommendations</b><ul>${assessment.recommendations.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div></div></div>`;
  const mount = () => {
    if (typeof S === 'undefined' || S.v !== 'details' || document.querySelector('#ai-complexity')) return;
    const itinerary = document.querySelector('.old-itinerary');
    if (!itinerary) return;
    itinerary.insertAdjacentHTML('afterend', `<section id="ai-complexity" class="ai-complexity"><div><span class="ai-kicker">AI Route Complexity</span><h2>How demanding is this route?</h2><p>Uses the selected countries, transport, transfers, duration and document requirements.</p></div><button class="button primary" data-ai-complexity="start">Assess route complexity</button><div class="ai-status" aria-live="polite"></div></section>`);
  };
  new MutationObserver(mount).observe(document.querySelector('#app'), { childList: true, subtree: true });
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-ai-complexity="start"]');
    if (!button) return;
    const panel = document.querySelector('#ai-complexity');
    const status = panel?.querySelector('.ai-status');
    const selected = payload();
    const fingerprint = JSON.stringify(selected);
    button.disabled = true;
    button.textContent = 'Assessing…';
    status.innerHTML = '<p class="ai-loading">Analysing the selected route with AI…</p>';
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 35_000);
    try {
      const response = await fetch('/api/route-complexity', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(selected), signal: controller.signal });
      const data = await response.json().catch(() => ({}));
      if (!document.body.contains(panel) || JSON.stringify(payload()) !== fingerprint) return;
      if (!response.ok || !data.assessment) throw new Error(data.error || 'Assessment failed.');
      status.innerHTML = renderAssessment(data.assessment);
      button.textContent = 'Assess again';
    } catch (error) {
      if (!document.body.contains(panel) || JSON.stringify(payload()) !== fingerprint) return;
      const message = error?.name === 'AbortError' ? 'AI assessment took too long. Please try again.' : error.message || 'AI assessment is temporarily unavailable. Please try again.';
      status.innerHTML = `<p class="ai-error">${escapeHtml(message)}</p>`;
      button.textContent = 'Try again';
    } finally {
      window.clearTimeout(timeout);
      button.disabled = false;
    }
  });
  mount();
})();
