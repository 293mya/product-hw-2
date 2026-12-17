// Displays the server-side OpenRouter assessment for the currently selected route.
(function(){
  const output = document.createElement('section');
  output.id='ai-difficulty';
  const enc = x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let lastKey='',pending=false;
  async function assess(){
    if(typeof S==='undefined' || typeof rs!=='function')return;
    const target=document.querySelector('.itinerary');
    if(!target){output.remove();lastKey='';return;}
    target.after(output);
    const r=rs()[S.i]||rs()[0],a=c(S.q.a),b=c(S.q.b);
    const input={
      from:a[0]+', '+a[1], to:b[0]+', '+b[1], date:S.q.d,
      transfers:r.tr,totalMinutes:r.mins-a[4]+a[S.t==='taxi'?4:6],
      segments:[S.t==='taxi'?'Taxi to airport':'Airport bus to airport','Flight','Taxi to destination'],
      citizenship:S.doc.cit||''
    };
    const key=JSON.stringify(input);
    if(key===lastKey||pending)return;
    lastKey=key;pending=true;
    output.innerHTML='<h2>✨ AI route difficulty</h2><p>Evaluating travel complexity via OpenRouter…</p>';
    try{
      const response=await fetch('/api/route-difficulty',{method:'POST',headers:{'Content-Type':'application/json'},body:key});
      const data=await response.json();
      if(lastKey!==key)return;
      if(!response.ok)throw Error(data.error||'AI is unavailable');
      output.innerHTML='<h2>✨ AI route difficulty: '+enc(data.difficulty)+' ('+enc(data.score)+'/10)</h2><p>'+enc(data.reason)+'</p>'+(data.tips?.length?'<ul>'+data.tips.map(x=>'<li>'+enc(x)+'</li>').join('')+'</ul>':'')+'<p class="hint">AI logistics estimate · OpenRouter · not visa advice or live traffic data</p>';
    }catch(error){if(lastKey===key)output.innerHTML='<h2>✨ AI route difficulty</h2><p>'+enc(error.message)+'</p><button class="button" id="ai-retry">Try again</button>';}
    finally{pending=false;queueMicrotask(assess);}
  }
  const obs=new MutationObserver(()=>{if(document.querySelector('.itinerary')&&!pending){queueMicrotask(assess)}else if(!document.querySelector('.itinerary')){lastKey='';output.remove();}});
  obs.observe(document.querySelector('#app'),{childList:true});
  document.addEventListener('click',e=>{if(e.target.closest('#ai-retry')){lastKey='';assess();}});
  assess();
})();
