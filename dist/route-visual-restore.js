/* Restored route cards and itinerary visual language, while preserving the current planning logic. */
const oldPrice = i => i === 0 ? 230 : 151;
const oldModeIcon = type => ({taxi:'🚕', flight:'✈️', bus:'🚌', transfer:'↔'})[type] || '•';
const oldMode = type => `<span class="old-mode ${type}">${oldModeIcon(type)}</span>`;
const oldTicket = (href, price) => `<div class="old-ticket"><span><b>€${price}</b><small>View fares</small></span><a target="_blank" rel="noopener" href="${href}">Buy ↗</a></div>`;

results = function(){
  const a=c(S.q.a), b=c(S.q.b);
  return shell(`${a[2]} ${a[0]} → ${b[2]} ${b[0]}`, `${S.q.d} · ${S.q.n} traveller${S.q.n>1?'s':''} · calculated from the demo transport graph`, `<div class="old-route-list">${rs().map((r,i)=>`<article class="old-route-card ${i===0?'recommended':''}"><div class="old-route-chain">${r.icons.split('→').map((x,n)=>`${oldMode(x.includes('🚌')?'bus':x.includes('✈')?'flight':'taxi')}${n<r.icons.split('→').length-1?'<i>→</i>':''}`).join('')}</div>${i===0?'<span class="old-tag">Recommended</span>':''}<div class="old-route-bottom"><div><b>${time(r.mins)}</b><span>${i===0?Math.max(1,r.tr||1):r.tr||1} transfer${(i===0?Math.max(1,r.tr||1):r.tr||1)===1?'':'s'}</span></div><div class="old-route-price">€${oldPrice(i)}</div><button class="old-more" data-a="detail" data-i="${i}">More details →</button></div></article>`).join('')}</div>`);
};

function oldJourneyRow(timeValue, type, title, meta, price, buyLink, canChange, segment){
  return `<article class="old-journey-row ${type}"><time>${timeValue}</time><div class="old-track">${oldMode(type)}</div><div class="old-journey-main"><b>${title}</b><span>${meta}</span><div class="old-journey-actions"><strong>€${price}</strong>${oldTicket(buyLink, price)}</div>${canChange?`<button class="old-change" data-a="old-change" data-segment="${segment}" aria-expanded="${S.oldChanging===segment}">Change transport ${S.oldChanging===segment?'⌃':'⌄'}</button>`:''}</div></article>`;
}
function oldTransfer(timeValue, airport){
  const open=S.oldConnection;
  return `<button class="old-transfer" data-a="old-connection"><time>${timeValue}</time><div class="old-transfer-track">↔</div><div><b>Transfer</b><small>1h 55m at ${airport} · connection details ${open?'⌃':'⌄'}</small>${open?`<p>Follow international-transfer signs. Keep your boarding pass; no checked baggage collection is needed in this demo.</p>`:''}</div></button>`;
}
function oldChangePanel(segment, r, totalBase){
  const isFlight=(S.oldPending||'flight')==='flight';
  const target=segment==='first'?`${c(S.q.a)[3]} → connection airport`:`Connection airport → ${c(S.q.b)[3]}`;
  const price=isFlight?totalBase:totalBase-29;
  const duration=isFlight?time(r.mins):time(r.mins+1740);
  return `<div class="old-change-panel"><b>Change transport · ${target}</b><button class="old-choice ${!isFlight?'selected':''}" data-a="old-select" data-mode="bus">○ 🚌 Bus <span>€69 · 34h · €29 less · 29h 10m longer</span></button><button class="old-choice ${isFlight?'selected':''}" data-a="old-select" data-mode="flight">○ ✈️ Flight <span>€98 · 2h 10m · current</span></button><small>Preview: ${duration} · €${price} · 1 transfer</small><div><button class="button" data-a="old-cancel">Cancel</button><button class="button primary" data-a="old-apply">Apply changes</button></div></div>`;
}

detail = function(){
  const r=rs()[S.i], a=c(S.q.a), b=c(S.q.b), price=oldPrice(S.i), flightMinutes=Math.max(80, Math.round(r.f/2));
  const hub='Connection airport';
  const firstType=S.oldApplied==='bus'?'bus':'flight';
  const currentPrice=S.oldApplied==='bus'?price-29:price;
  const currentDuration=S.oldApplied==='bus'?r.mins+1740:r.mins;
  return shell(`${a[2]} ${a[0]} → ${b[2]} ${b[0]}`, 'Door-to-door itinerary', `<section class="old-summary"><div><b>€${currentPrice}</b><span>Total cost</span></div><div><b>${time(currentDuration)}</b><span>Total duration</span></div><div><b>1</b><span>Connection</span></div></section><section class="old-itinerary">${oldJourneyRow('08:10','taxi',`${a[0]} address → ${a[3]}`,`Taxi · ${a[4]} min`,a[5],'https://taxi.yandex.com/',false,'')}${oldJourneyRow('08:42',firstType,`${a[3]} → ${hub}`,`${firstType==='bus'?'Bus · 34h':'Flight · '+time(flightMinutes)}`,firstType==='bus'?69:105,firstType==='bus'?'https://www.busbud.com/':link(a[3],b[3]),true,'first')}${S.oldChanging==='first'?oldChangePanel('first',r,price):''}${oldTransfer('11:47',hub)}${oldJourneyRow('13:42','flight',`${hub} → ${b[3]}`,`Flight · ${time(Math.max(70,r.f-flightMinutes))}`,98,link(a[3],b[3]),true,'second')}${S.oldChanging==='second'?oldChangePanel('second',r,price):''}<button class="old-visa" data-a="old-visa"><b>🛂 Before arrival in ${b[1]} <em>${S.oldVisa?'⌃':'⌄'}</em></b><span>Confirm visa / entry requirements, passport validity and travel insurance before this segment.</span></button>${S.oldVisa?`<div class="old-visa-detail"><b>Entry and transit check</b><p>Requirements depend on your documents. Check the official source before travel; this demo guidance was last reviewed today.</p><a target="_blank" href="https://www.iatatravelcentre.com/">Check official rules ↗</a></div>`:''}${oldJourneyRow('16:05','taxi',`${b[3]} → ${b[0]} destination`, `Taxi · ${b[4]} min`,b[5],'https://taxi.yandex.com/',false,'')}</section>`);
};

document.addEventListener('click', event => {
  const button=event.target.closest('[data-a]');
  if(!button) return;
  const action=button.dataset.a;
  if(action==='old-change'){ event.preventDefault(); const segment=button.dataset.segment; S.oldChanging=S.oldChanging===segment?null:segment; if(S.oldChanging)S.oldPending=S.oldApplied||'flight'; render(); }
  if(action==='old-select'){ event.preventDefault(); S.oldPending=button.dataset.mode; render(); }
  if(action==='old-cancel'){ event.preventDefault(); S.oldChanging=null; render(); }
  if(action==='old-apply'){ event.preventDefault(); S.oldApplied=S.oldPending; S.oldChanging=null; render(); }
  if(action==='old-connection'){ event.preventDefault(); S.oldConnection=!S.oldConnection; render(); }
  if(action==='old-visa'){ event.preventDefault(); S.oldVisa=!S.oldVisa; render(); }
});
