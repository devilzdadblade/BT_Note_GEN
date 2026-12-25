/* BT Notes Gen EIN tracker, local-only. No network calls or customer identifiers.
   Load after the main Notes Gen inline script and before the SME Dashboard script. */
(function () {
  'use strict';
  const KEY = 'bt_notes_ein_tracking_v1';
  let active = null, timer = null, noteGenerated = false;
  const el = id => document.getElementById(id);
  const value = id => String(el(id)?.value || '').trim();
  const stamp = () => new Date().toISOString();
  const uid = () => globalThis.crypto?.randomUUID?.() || ('call-' + Date.now() + '-' + Math.random().toString(36).slice(2));
  const trim = v => String(v || '').trim().slice(0, 120);
  const load = () => { try { const a = JSON.parse(sessionStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  const save = a => { try { sessionStorage.setItem(KEY, JSON.stringify(a.slice(-300))); return true; } catch { return false; } };
  const emit = () => document.dispatchEvent(new Event('bt-tracker-updated'));
  const ein = () => trim(sessionStorage.getItem('agentId') || value('agent-id') || el('agent-id-display')?.textContent);
  const stage = () => ({1:'Customer Validation',2:'Call Handling',3:'Troubleshooting',4:'Resolution'})[Number(document.querySelector('.step-section.visible')?.dataset.step || 1)] || 'Customer Validation';
  function checks(id) {
    return Array.from(el(id)?.querySelectorAll('.active') || []).map(x => trim(x.textContent)).filter(Boolean).slice(0, 30);
  }
  function snapshot() {
    const advisor = ein();
    if (!advisor) return null;
    if (!active || active.ein !== advisor) active = {ein:advisor, session:uid(), start:stamp()};
    const selected = [...checks('guided-flow'), ...checks('additional-actions')];
    return {
      Title:'Call ' + active.session, Advisor_ID:advisor, Session_ID:active.session,
      Call_Start:active.start, Product:trim(value('product')), Fault_Type:trim(value('fault-type')),
      Current_Stage:stage(), Troubleshooting_Status:selected.length ? 'Selected checks (' + selected.length + ')' : 'Not Started',
      SME_Help_Required:'No', Call_Outcome:trim(value('outcome')), Last_Updated:stamp(),
      Selected_Checks:selected, Status:'In Progress', Notes_Generated:noteGenerated ? 'Yes' : 'No'
    };
  }
  function record() {
    const item = snapshot(); if (!item) return;
    const all = load(); const i = all.findIndex(x => x.Session_ID === item.Session_ID);
    if (i >= 0) all[i] = {...all[i], ...item, Status:all[i].Status === 'Completed' ? 'Completed' : 'In Progress'};
    else all.push(item);
    if (save(all)) emit();
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(record, 350); }
  function complete() {
    if (!active) return;
    clearTimeout(timer);
    noteGenerated = true;
    record();
    const all = load(); const item = all.find(x => x.Session_ID === active.session);
    if (item) { item.Status = 'Completed'; item.Notes_Generated = 'Yes'; item.Last_Updated = stamp(); save(all); emit(); }
    active = null; noteGenerated = false;
  }
  function exportJSON() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(load(),null,2)],{type:'application/json'}));
    const a = document.createElement('a'); a.href=url; a.download='BT_Notes_Gen_Local_Tracker.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  // Capture BEFORE the inline onclick handler generates the note.
  let before = null;
  const isGenerate = node => /^generateNote\s*\(/.test(node?.getAttribute?.('onclick') || '');
  document.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!isGenerate(button)) return;
    before = { text:el('note-output')?.textContent || '', visible:!!el('output-card')?.classList.contains('visible') };
  }, true);
  // Bubble phase executes AFTER Notes Gen's inline onclick handler.
  document.addEventListener('click', e => {
    const target = e.target.closest('button,.badge,.badge-option,.badge-choice');
    if (!target) return;
    const action = target.getAttribute('onclick') || '';
    if (isGenerate(target)) {
      const previous = before; before = null;
      const text = el('note-output')?.textContent.trim() || '';
      const visible = !!el('output-card')?.classList.contains('visible');
      // If validation failed, the generated output will not be newly shown or changed.
      if (visible && text && previous && (!previous.visible || previous.text !== text)) complete();
      return;
    }
    if (/^clearAll\s*\(/.test(action)) {
      // The existing Clear Form asks for confirmation. Only reset if it actually cleared.
      setTimeout(() => { if (!value('service-id') && !value('mandatory-cust-name') && !value('product')) { active = null; noteGenerated = false; clearTimeout(timer); } }, 0);
      return;
    }
    if (/^(saveAgentId|editAgentId|removeAgentId|selectBadge|nextStep|nextOrGenerate|prevStep|handleProductChange|handleFaultTypeChange)/.test(action)
      || target.closest('#product-badges,#fault-type-badges,#guided-flow,#additional-actions,#outcome-badges,.step-controls')) schedule();
  });
  document.addEventListener('change', e => { if (['agent-id','product','fault-type','outcome'].includes(e.target?.id)) schedule(); });
  window.BTNotesLocalTracker = Object.freeze({getRecords:()=>load().map(x=>({...x})),exportJSON,
    resetCurrentCall:()=>{active=null;noteGenerated=false;clearTimeout(timer);},clearLocalRecords:()=>{sessionStorage.removeItem(KEY);emit();}});
})();
