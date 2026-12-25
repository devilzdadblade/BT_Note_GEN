/* BT Notes Gen SME Dashboard: local prototype only.
   Load after BT_Notes_Gen_EIN_Tracker.js. No network, no customer details.
   A UI toggle is NOT authorization; do not deploy as an SME access control.
*/
(() => {
  'use strict';
  const style = document.createElement('style');
  style.textContent = `
  #bt-sme-open{background:#fff;color:#5514b4;border:1px solid #d7c7f1;padding:7px 12px;border-radius:9px;font-weight:700;cursor:pointer}
  #bt-sme-modal[hidden]{display:none!important}#bt-sme-modal{position:fixed;inset:0;z-index:9999;background:rgba(9,6,24,.76);display:flex;align-items:center;justify-content:center;padding:14px}
  #bt-sme-panel{background:#f8f5ff;color:#23143c;border-radius:16px;width:min(1120px,100%);max-height:90vh;overflow:auto;padding:22px;font:14px system-ui,Arial,sans-serif;box-shadow:0 20px 60px #0005}
  #bt-sme-panel *{box-sizing:border-box}#bt-sme-panel h2{margin:0;color:#5514b4;font-size:23px}#bt-sme-panel p{line-height:1.5}
  #bt-sme-panel button{cursor:pointer;border:1px solid #b9a1df;background:white;color:#431087;border-radius:8px;padding:8px 12px;font-weight:650}
  #bt-sme-panel button:focus-visible,#bt-sme-open:focus-visible{outline:3px solid #e60050;outline-offset:2px}
  .bt-sme-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.bt-sme-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .bt-sme-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0}
  .bt-sme-stat{background:white;border:1px solid #ddd1f2;border-radius:10px;padding:13px}.bt-sme-stat strong{display:block;font-size:25px;color:#5514b4}
  #bt-sme-panel .bt-sme-scroll{overflow:auto;border:1px solid #ddd1f2;border-radius:10px;background:white}
  #bt-sme-panel table{width:100%;border-collapse:collapse;min-width:790px;font-size:13px}
  #bt-sme-panel th,#bt-sme-panel td{text-align:left;padding:11px 10px;border-bottom:1px solid #eee7f8;vertical-align:top}
  #bt-sme-panel th{background:#eee6fa;color:#39106d;position:sticky;top:0}
  #bt-sme-panel select{padding:8px;border-radius:8px;border:1px solid #b9a1df;background:white;color:#23143c}
  #bt-sme-panel .bt-sme-muted{color:#594c6e;font-size:12px}
  @media(prefers-color-scheme:dark){#bt-sme-panel{background:#21182f;color:#f7f2ff}#bt-sme-panel h2{color:#d5baff}.bt-sme-stat,#bt-sme-panel .bt-sme-scroll{background:#30233e;border-color:#514060}#bt-sme-panel th{background:#48305f;color:white}#bt-sme-panel td{border-color:#514060}#bt-sme-panel .bt-sme-muted{color:#d5c6e6}}
  `;
  document.head.appendChild(style);
  const open = document.createElement('button'); open.id='bt-sme-open';open.type='button';open.textContent='SME Dashboard (Local)';
  const top = document.querySelector('.topbar-right');
  if(top) top.prepend(open); else {open.style.margin='10px';document.body.prepend(open);}
  const modal = document.createElement('div');modal.id='bt-sme-modal';modal.hidden=true;
  modal.innerHTML = `<section id="bt-sme-panel" role="dialog" aria-modal="true" aria-labelledby="bt-sme-title">
    <div class="bt-sme-head"><div><h2 id="bt-sme-title">SME Call Flow Dashboard</h2><p class="bt-sme-muted">Local prototype. Only sessions captured in this browser tab are shown. No SharePoint sync.</p></div>
    <div class="bt-sme-tools"><button type="button" id="bt-sme-refresh">Refresh</button><button type="button" id="bt-sme-export">Export JSON</button><button type="button" id="bt-sme-close">Close</button></div></div>
    <div class="bt-sme-stats" id="bt-sme-stats" aria-live="polite"></div>
    <div class="bt-sme-tools" style="margin-bottom:12px"><label for="bt-sme-filter">Call status</label><select id="bt-sme-filter"><option value="all">All</option><option value="In Progress">In Progress</option><option value="Completed">Completed</option></select><span class="bt-sme-muted" id="bt-sme-update"></span></div>
    <div class="bt-sme-scroll"><table><thead><tr><th>Advisor EIN</th><th>Session</th><th>Product</th><th>Fault type</th><th>Stage</th><th>Checks selected</th><th>Outcome</th><th>Notes</th><th>Status</th><th>Updated</th></tr></thead><tbody id="bt-sme-rows"></tbody></table></div>
    <p class="bt-sme-muted">Selected troubleshooting badges are not proof of completed checks. EIN is an identifier, not authenticated identity. Never use this view as access control.</p>
  </section>`;
  document.body.appendChild(modal);
  const $ = id => document.getElementById(id);
  const text = (parent,tag,value) => {const el=document.createElement(tag);el.textContent=String(value ?? '');parent.appendChild(el);return el;};
  const records = () => {
    try {return window.BTNotesLocalTracker?.getRecords?.() || [];} catch {return [];}
  };
  const fmt = date => {const d=new Date(date);return Number.isNaN(d.getTime())?'Unknown':d.toLocaleString('en-GB');};
  function render(){
    const all=records(), filter=$('bt-sme-filter').value;
    const items=all.filter(x=>filter==='all'||x.Status===filter).sort((a,b)=>String(b.Last_Updated||'').localeCompare(String(a.Last_Updated||'')));
    const unique=new Set(all.map(x=>x.Advisor_ID).filter(Boolean));
    const stats=$('bt-sme-stats');stats.replaceChildren();
    [['Recorded calls',all.length],['Unique EINs',unique.size],['In-progress calls',all.filter(x=>x.Status!=='Completed').length],['Completed',all.filter(x=>x.Status==='Completed').length]].forEach(([label,n])=>{
      const card=document.createElement('div');card.className='bt-sme-stat';text(card,'span',label);text(card,'strong',n);stats.appendChild(card);
    });
    const body=$('bt-sme-rows');body.replaceChildren();
    if(!items.length){const tr=document.createElement('tr'),td=text(tr,'td','No local records match this filter.');td.colSpan=10;body.appendChild(tr);}
    for(const x of items.slice(0,300)){
      const tr=document.createElement('tr');
      [x.Advisor_ID,x.Session_ID,x.Product||'Not selected',x.Fault_Type||'Not selected',x.Current_Stage,(Array.isArray(x.Selected_Checks)&&x.Selected_Checks.length ? x.Selected_Checks.join('; ') : 'None selected'),x.Call_Outcome||'Pending',x.Notes_Generated||'No',x.Status||'In Progress',fmt(x.Last_Updated)].forEach(v=>text(tr,'td',v));
      body.appendChild(tr);
    }
    $('bt-sme-update').textContent='Refreshed '+new Date().toLocaleTimeString('en-GB');
  }
  const close=()=>{modal.hidden=true;open.focus();};
  open.addEventListener('click',()=>{modal.hidden=false;render();$('bt-sme-close').focus();});
  $('bt-sme-close').addEventListener('click',close);
  $('bt-sme-refresh').addEventListener('click',render);
  $('bt-sme-filter').addEventListener('change',render);
  $('bt-sme-export').addEventListener('click',()=>window.BTNotesLocalTracker?.exportJSON?.());
  modal.addEventListener('click',e=>{if(e.target===modal)close();});
  document.addEventListener('keydown',e=>{if(!modal.hidden&&e.key==='Escape')close();});
  document.addEventListener('bt-tracker-updated',()=>{if(!modal.hidden)render();});
  setInterval(()=>{if(!modal.hidden)render();},5000);
})();
