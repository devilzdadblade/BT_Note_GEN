/* BT Notes Gen - local-only EIN tracking module.
   Load this script after the existing Notes Gen script, just before </body>.
   No network calls. Does not collect customer details, free-text notes, or service IDs.
   For a controlled pilot with synthetic cases only until BT approval.
*/
(function () {
  'use strict';
  const KEY = 'bt_notes_ein_tracking_v1';
  const MAX = 300;
  const ALLOWED = new Set(['agent-id','product','fault-type','outcome']);
  let current = null;
  let noteGenerated = false;
  let timer = null;
  const byId = id => document.getElementById(id);
  const val = id => String(byId(id)?.value || '').trim();
  const now = () => new Date().toISOString();
  const id = () => (globalThis.crypto?.randomUUID?.() || 'call-' + Date.now() + '-' + Math.random().toString(36).slice(2));
  const safe = text => String(text || '').trim().slice(0, 100);
  const read = () => { try { const x = JSON.parse(sessionStorage.getItem(KEY) || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
  const write = data => { try { sessionStorage.setItem(KEY, JSON.stringify(data.slice(-MAX))); return true; } catch { return false; } };
  function ein() {
    // The existing UI hides the input after saving; use its saved display as fallback.
    return safe(val('agent-id') || byId('agent-id-display')?.textContent);
  }
  function stage() {
    const visible = document.querySelector('.step-section.visible');
    const step = Number(visible?.dataset.step || 1);
    return ({1:'Customer Validation',2:'Call Handling',3:'Troubleshooting',4:'Resolution'})[step] || 'Customer Validation';
  }
  function selectedText(containerId) {
    const root = byId(containerId);
    return root ? Array.from(root.querySelectorAll('.active')).map(el => safe(el.textContent)).filter(Boolean).slice(0, 30) : [];
  }
  function snapshot() {
    const advisor = ein();
    if (!advisor) return null;
    if (!current || current.advisor !== advisor) current = { session: id(), advisor, started: now() };
    const checks = [...selectedText('guided-flow'), ...selectedText('additional-actions')];
    return {
      Title: 'Call ' + current.session,
      Advisor_ID: current.advisor,
      Session_ID: current.session,
      Call_Start: current.started,
      Product: safe(val('product')),
      Fault_Type: safe(val('fault-type')),
      Current_Stage: stage(),
      Troubleshooting_Status: checks.length ? 'Selected checks (' + checks.length + ')' : 'Not Started',
      SME_Help_Required: 'No',
      Call_Outcome: safe(val('outcome')),
      Last_Updated: now(),
      // Local-only metadata. Badge selection does NOT prove a check was completed.
      Selected_Checks: checks,
      Status: 'In Progress',
      Notes_Generated: noteGenerated ? 'Yes' : 'No'
    };
  }
  function record() {
    const item = snapshot(); if (!item) return;
    const items = read();
    const index = items.findIndex(x => x.Session_ID === item.Session_ID);
    if (index >= 0) items[index] = { ...items[index], ...item, Status: items[index].Status === 'Completed' ? 'Completed' : 'In Progress' };
    else items.push(item);
    if (write(items)) document.dispatchEvent(new CustomEvent('bt-tracker-updated', {detail: {sessionId: item.Session_ID}}));
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(record, 400); }
  function complete() {
    record(); const items = read();
    const x = items.find(x => x.Session_ID === current?.session);
    if (x) { x.Status = 'Completed'; x.Last_Updated = now(); write(items); }
    current = null; noteGenerated = false;
  }
  function exportJSON() {
    const blob = new Blob([JSON.stringify(read(), null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = 'BT_Notes_Gen_Local_Tracker.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  document.addEventListener('change', e => { if (ALLOWED.has(e.target?.id)) schedule(); });
  document.addEventListener('click', e => {
    const target = e.target.closest('button,.badge,.badge-option,.badge-choice');
    if (!target) return;
    const action = target.getAttribute('onclick') || '';
    if (/^clearAll\s*\(/.test(action)) { current = null; noteGenerated = false; return; }
    if (/^generateNote\s*\(/.test(action)) { setTimeout(() => { noteGenerated = Boolean(byId('output-card')?.classList.contains('visible')); schedule(); }, 100); return; }
    if (/^(saveAgentId|editAgentId|removeAgentId|selectBadge|nextStep|nextOrGenerate|prevStep|handleProductChange|handleFaultTypeChange)/.test(action) || target.closest('#product-badges,#fault-type-badges,#guided-flow,#additional-actions,#outcome-badges,.step-controls')) schedule();
  });
  // Completion is explicit, never inferred from selecting an outcome or generating notes.
  const finish = document.createElement('button');
  finish.type = 'button'; finish.textContent = 'Finish Tracked Call';
  finish.title = 'Mark the current locally tracked session as completed';
  finish.style.cssText = 'background:#fff;color:#5514b4;border:1px solid #b9a1df;padding:7px 10px;border-radius:8px;cursor:pointer';
  (document.querySelector('.topbar-right') || document.body).prepend(finish);
  finish.addEventListener('click', () => {
    if (!current) { alert('No active tracked call.'); return; }
    complete();
    finish.textContent = 'Call Finished';
    setTimeout(() => { finish.textContent = 'Finish Tracked Call'; }, 2000);
    document.dispatchEvent(new Event('bt-tracker-updated'));
  });
  // Local diagnostic API; intentionally no upload endpoint or credentials.
  window.BTNotesLocalTracker = Object.freeze({getRecords: () => read().map(x => ({...x})), exportJSON, resetCurrentCall: complete, clearLocalRecords: () => sessionStorage.removeItem(KEY)});
})();
