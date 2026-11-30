/* ============================================================
   KASUN SAMARASINGHE — main.js
   ============================================================ */

const WA = '94773108277';
const selected = new Set();   // services section selection
const popSelected = new Set(); // quote popup selection

/* ── SERVICE-SPECIFIC FIELD DEFINITIONS ── */
const SERVICE_FIELDS = {
  'BIM Architectural Modeling': [
    { id: 'buildingType', label: 'Building Type', type: 'select', opts: ['Residential','Commercial / Office','Mixed-Use','Industrial','Institutional','Other'] },
    { id: 'numFloors',    label: 'Number of Floors', type: 'select', opts: ['1 storey','2 storeys','3 storeys','4–6 storeys','7–12 storeys','13+ storeys'] },
    { id: 'gfa',         label: 'Approx. Floor Area', type: 'select', opts: ['< 200 m²','200–500 m²','500–1,000 m²','1,000–5,000 m²','5,000+ m²'] },
    { id: 'lod',         label: 'Level of Detail (LOD)', type: 'select', opts: ['LOD 200 – Schematic','LOD 300 – Developed','LOD 350 – Construction','LOD 400 – Fabrication','Not sure'] },
    { id: 'drawings',    label: 'Existing CAD / drawings?', type: 'select', opts: ['Yes — full set','Yes — partial / sketches','No — starting from scratch'] },
    { id: 'output',      label: 'Output format needed', type: 'select', opts: ['Revit (.rvt) file','IFC export','PDF sheets + Revit','All formats','Not sure'] },
    { id: 'details',     label: 'Additional notes', type: 'textarea', ph: 'Coordination needs, specific rooms or features, timeline, special requirements…' },
  ],
  'BIM Structural Modeling': [
    { id: 'structSystem',  label: 'Structural System', type: 'select', opts: ['Reinforced Concrete','Steel Frame','Timber Frame','Masonry','Mixed / Composite','Not sure'] },
    { id: 'numFloors',     label: 'Number of Floors', type: 'select', opts: ['1 storey','2 storeys','3 storeys','4–6 storeys','7–12 storeys','13+ storeys'] },
    { id: 'gfa',           label: 'Approx. Floor Area', type: 'select', opts: ['< 200 m²','200–500 m²','500–1,000 m²','1,000–5,000 m²','5,000+ m²'] },
    { id: 'lod',           label: 'Level of Detail (LOD)', type: 'select', opts: ['LOD 300','LOD 350 – Construction','LOD 400 – Fabrication','Not sure'] },
    { id: 'structDrawings',label: 'Structural drawings available?', type: 'select', opts: ['Yes — full set','Yes — partial','No — model from scratch'] },
    { id: 'coordination',  label: 'Multi-discipline coordination?', type: 'select', opts: ['Arch + Struct + MEP','Arch + Struct only','Structural standalone','Not sure'] },
    { id: 'details',       label: 'Additional notes', type: 'textarea', ph: 'Connection details, foundation type, specific elements, output format, timeline…' },
  ],
  'BIM MEP Modeling': [
    { id: 'mepDisciplines', label: 'Disciplines Required', type: 'select', opts: ['HVAC only','Electrical only','Plumbing / Drainage only','HVAC + Plumbing','All — HVAC + Electrical + Plumbing','Not sure'] },
    { id: 'buildingType',   label: 'Building Type', type: 'select', opts: ['Residential','Commercial / Office','Retail / Hospitality','Industrial / Warehouse','Healthcare','Other'] },
    { id: 'numFloors',      label: 'Number of Floors', type: 'select', opts: ['1 storey','2 storeys','3 storeys','4–6 storeys','7–12 storeys','13+ storeys'] },
    { id: 'gfa',            label: 'Approx. Floor Area', type: 'select', opts: ['< 200 m²','200–500 m²','500–1,000 m²','1,000–5,000 m²','5,000+ m²'] },
    { id: 'mepDrawings',    label: 'Design schematics available?', type: 'select', opts: ['Yes — full schematics','Yes — partial','No drawings — design needed'] },
    { id: 'details',        label: 'Additional notes', type: 'textarea', ph: 'LOD required, coordination with structural/arch model, special systems (fire suppression etc.), timeline…' },
  ],
  'Navisworks Clash Detection & Resolution': [
    { id: 'modelFormat',    label: 'Model File Format(s)', type: 'select', opts: ['Revit (.rvt)','IFC','AutoCAD (.dwg)','Mixed formats','Not sure'] },
    { id: 'numDisciplines', label: 'Disciplines to Federate', type: 'select', opts: ['2 (e.g. Arch + Struct)','3 (Arch + Struct + MEP)','4 or more','Not sure'] },
    { id: 'clashScope',     label: 'Scope Required', type: 'select', opts: ['Clash detection report only','Resolution coordination only','Full: detection + report + resolution','Not sure'] },
    { id: 'reportFormat',   label: 'Preferred Report Format', type: 'select', opts: ['Navisworks NWD file','Excel spreadsheet','PDF report','All formats'] },
    { id: 'details',        label: 'Additional notes', type: 'textarea', ph: 'Model size, number of elements, clash tolerance settings, number of rounds expected, timeline…' },
  ],
  'BIM Coordination': [
    { id: 'numDisciplines', label: 'Number of Disciplines', type: 'select', opts: ['2 disciplines','3 disciplines','4 or more','Not sure'] },
    { id: 'platform',       label: 'Coordination Platform', type: 'select', opts: ['Autodesk BIM 360 / ACC','Revit Server','Shared cloud folder','Not yet decided'] },
    { id: 'existingModels', label: 'Existing BIM models?', type: 'select', opts: ['Yes — all disciplines ready','Yes — some disciplines','No — starting fresh'] },
    { id: 'duration',       label: 'Project Duration', type: 'select', opts: ['< 1 month','1–3 months','3–6 months','6–12 months','12+ months'] },
    { id: 'details',        label: 'Additional notes', type: 'textarea', ph: 'Team size, coordination meeting cadence, deliverables, clash tolerance, standards required…' },
  ],
  'Structural Design using SAP2000 & SpaceGass': [
    { id: 'material',    label: 'Structural Material', type: 'select', opts: ['Reinforced Concrete','Structural Steel','Timber','Masonry','Mixed / Composite','Not sure'] },
    { id: 'projectType', label: 'Project Type', type: 'select', opts: ['Residential','Commercial / Office','Industrial / Warehouse','Bridge / Infrastructure','Retaining Wall / Geo','Other'] },
    { id: 'numFloors',   label: 'Number of Floors', type: 'select', opts: ['1 storey','2 storeys','3 storeys','4–6 storeys','7–12 storeys','13+ storeys'] },
    { id: 'designCode',  label: 'Design Code', type: 'select', opts: ['Eurocodes (EC)','Australian Standards (AS)','British Standards (BS)','ACI / AISC (US)','Multiple / Other'] },
    { id: 'loadTypes',   label: 'Load Cases to Include', type: 'select', opts: ['Dead + Live only','Dead + Live + Wind','Dead + Live + Wind + Seismic','Full load combination study','Not sure'] },
    { id: 'elements',    label: 'Elements to Design', type: 'select', opts: ['Beams only','Columns only','Slabs + Beams + Columns','Full frame + Foundations','Foundations only','All elements'] },
    { id: 'details',     label: 'Additional notes', type: 'textarea', ph: 'Approx. dimensions, site conditions, soil type, special loads (crane, dynamic), output format, timeline…' },
  ],
  'Eurocode Structural Design': [
    { id: 'ecCode',        label: 'Eurocode / Material', type: 'select', opts: ['EC2 — Reinforced Concrete','EC3 — Structural Steel','EC4 — Composite','EC5 — Timber','EC6 — Masonry','EC7 — Geotechnical','Multiple Eurocodes'] },
    { id: 'nationalAnnex', label: 'National Annex', type: 'select', opts: ['UK National Annex','Irish (I.S. EN)','Belgian NA','German NA','No specific NA (generic EN)','Not sure'] },
    { id: 'projectType',   label: 'Project Type', type: 'select', opts: ['Residential','Commercial / Office','Industrial','Infrastructure','Other'] },
    { id: 'numFloors',     label: 'Number of Floors', type: 'select', opts: ['1 storey','2 storeys','3 storeys','4–6 storeys','7–12 storeys','13+ storeys'] },
    { id: 'analysisNeeded',label: 'Analysis included?', type: 'select', opts: ['Design only (I have analysis results)','Full: analysis + design package','Not sure'] },
    { id: 'details',       label: 'Additional notes', type: 'textarea', ph: 'Specific Eurocodes (EC8 seismic, EC1 loads etc.), special conditions, deliverables, timeline…' },
  ],
  'Australian Standards Design': [
    { id: 'asCode',     label: 'Standard / Material', type: 'select', opts: ['AS 3600 — Concrete','AS 4100 — Steel','AS 1720 — Timber','AS 2870 — Footings & Slabs','AS 4600 — Cold-formed Steel','Multiple AS standards'] },
    { id: 'nccClass',   label: 'NCC Building Class', type: 'select', opts: ['Class 1a/1b — Detached dwelling','Class 2 — Apartment building','Class 3–5 — Commercial / Office','Class 6–9 — Industrial / Public','Not sure'] },
    { id: 'state',      label: 'Project State / Location', type: 'select', opts: ['NSW','VIC','QLD','WA','SA','TAS','ACT','NT','Outside Australia'] },
    { id: 'windRegion', label: 'Wind Region (AS 1170.2)', type: 'select', opts: ['Region A (general)','Region B','Region C','Region D (cyclonic)','Not sure'] },
    { id: 'numFloors',  label: 'Number of Floors', type: 'select', opts: ['1 storey','2 storeys','3 storeys','4–6 storeys','7–12 storeys','13+ storeys'] },
    { id: 'details',    label: 'Additional notes', type: 'textarea', ph: 'Soil classification, council requirements, site wind/snow data, special loads, timeline…' },
  ],
  'Structural Consultation': [
    { id: 'consultType', label: 'What do you need?', type: 'select', opts: ['Design review','Second opinion','Scheme / concept advice','Calculation check','Site issue (cracks, deflection…)','Other'] },
    { id: 'material',    label: 'Structural Material', type: 'select', opts: ['Reinforced Concrete','Structural Steel','Timber','Masonry','Mixed / Composite','Not sure'] },
    { id: 'docs',        label: 'Documents available', type: 'select', opts: ['Drawings + calculations','Drawings only','Photos / site notes','Nothing yet'] },
    { id: 'details',     label: 'Your question', type: 'textarea', ph: 'Describe the structure and what you would like reviewed or advised on…' },
  ],
  'EC2 & EC3 Lectures and Tutoring': [
    { id: 'ecTopic',  label: 'Topic', type: 'select', opts: ['EC2 — Concrete design','EC3 — Steel design','Both EC2 and EC3','Loads & combinations (EN 1990/1991)','Exam preparation'] },
    { id: 'level',    label: 'Your level', type: 'select', opts: ['Undergraduate student','Postgraduate student','Graduate engineer','Practising engineer'] },
    { id: 'format',   label: 'Format', type: 'select', opts: ['One-to-one','Small group (2–5)','Group lecture (6+)'] },
    { id: 'sessions', label: 'Sessions needed', type: 'select', opts: ['1 session','2–4 sessions','5–10 sessions','Ongoing','Not sure'] },
    { id: 'details',  label: 'Additional notes', type: 'textarea', ph: 'Your course or module, the topics you find hard, exam dates, preferred times…' },
  ],
  'EC2 Reinforced Concrete Design Lectures': [
    { id: 'ec2Topic', label: 'Topic', type: 'select', opts: ['Full EC2 course','Beams — bending & shear','Slabs, flat slabs & punching shear','Columns & slenderness','Deflection & crack control (SLS)','Detailing, anchorage & laps','Foundations & retaining walls','Exam preparation'] },
    { id: 'level',    label: 'Your level', type: 'select', opts: ['Undergraduate student','Postgraduate student','Graduate engineer','Practising engineer'] },
    { id: 'format',   label: 'Format', type: 'select', opts: ['One-to-one','Small group (2–5)','Group lecture (6+)'] },
    { id: 'sessions', label: 'Sessions needed', type: 'select', opts: ['1 session','2–4 sessions','5–10 sessions','Ongoing','Not sure'] },
    { id: 'details',  label: 'Additional notes', type: 'textarea', ph: 'Your course or module, National Annex, the topics you find hard, exam dates, preferred times…' },
  ],
  'Prestressed Concrete Design Lectures': [
    { id: 'psTopic',  label: 'Topic', type: 'select', opts: ['Full prestressed course','Principles & stress limits','Magnel diagram & tendon profile','Prestress losses','SLS stress checks & deflection','ULS flexure & shear','Anchorage & end zones','Exam preparation'] },
    { id: 'level',    label: 'Your level', type: 'select', opts: ['Undergraduate student','Postgraduate student','Graduate engineer','Practising engineer'] },
    { id: 'format',   label: 'Format', type: 'select', opts: ['One-to-one','Small group (2–5)','Group lecture (6+)'] },
    { id: 'sessions', label: 'Sessions needed', type: 'select', opts: ['1 session','2–4 sessions','5–10 sessions','Ongoing','Not sure'] },
    { id: 'details',  label: 'Additional notes', type: 'textarea', ph: 'Your course or module, pre- or post-tensioning focus, exam dates, preferred times…' },
  ],
  'EC3 Steel Design Lectures': [
    { id: 'ec3Topic', label: 'Topic', type: 'select', opts: ['Full EC3 course','Section classification & resistance','Beams & lateral-torsional buckling','Columns & flexural buckling','Beam-columns (combined actions)','Connections (EN 1993-1-8)','Portal frames & stability','Exam preparation'] },
    { id: 'level',    label: 'Your level', type: 'select', opts: ['Undergraduate student','Postgraduate student','Graduate engineer','Practising engineer'] },
    { id: 'format',   label: 'Format', type: 'select', opts: ['One-to-one','Small group (2–5)','Group lecture (6+)'] },
    { id: 'sessions', label: 'Sessions needed', type: 'select', opts: ['1 session','2–4 sessions','5–10 sessions','Ongoing','Not sure'] },
    { id: 'details',  label: 'Additional notes', type: 'textarea', ph: 'Your course or module, National Annex, the topics you find hard, exam dates, preferred times…' },
  ],
  'Structural Design & Drawing Review': [
    { id: 'reviewType', label: 'Review needed', type: 'select', opts: ['Design + drawing review','Structural design / calculation review','Structural drawing review','Shop drawing review','Peer review for submission','Not sure'] },
    { id: 'material',   label: 'Structural Material', type: 'select', opts: ['Reinforced Concrete','Structural Steel','Prestressed Concrete','Timber','Masonry','Mixed / Composite'] },
    { id: 'designCode', label: 'Design Code', type: 'select', opts: ['Eurocodes (EC)','Australian Standards (AS)','British Standards (BS)','ACI / AISC (US)','Other / not sure'] },
    { id: 'sheets',     label: 'Number of drawings', type: 'select', opts: ['1–5 sheets','6–15 sheets','16–40 sheets','40+ sheets','Calculations only'] },
    { id: 'turnaround', label: 'Turnaround', type: 'select', opts: ['Urgent (2–3 days)','Within 1 week','1–2 weeks','Flexible'] },
    { id: 'details',    label: 'Additional notes', type: 'textarea', ph: 'Type of structure, what the review is for (permit, tender, site issue), concerns you already have…' },
  ],
  'Structural Design Drawings': [
    { id: 'drawingType', label: 'Drawings needed', type: 'select', opts: ['Full structural drawing set','GA / framing plans','Foundation drawings','RC detailing + bar bending schedules','Steel framing & connection details','Retaining wall / special details'] },
    { id: 'material',    label: 'Structural Material', type: 'select', opts: ['Reinforced Concrete','Structural Steel','Timber','Masonry','Mixed / Composite'] },
    { id: 'inputs',      label: 'What you can send', type: 'select', opts: ['Calculations + sketches','Marked-up drawings','Architectural drawings only (design needed)','Revit / AutoCAD model','Not sure'] },
    { id: 'software',    label: 'Output format', type: 'select', opts: ['AutoCAD (.dwg) + PDF','Revit (.rvt) + PDF','PDF only','Not sure'] },
    { id: 'sheets',      label: 'Approx. number of sheets', type: 'select', opts: ['1–5 sheets','6–15 sheets','16–40 sheets','40+ sheets','Not sure'] },
    { id: 'details',     label: 'Additional notes', type: 'textarea', ph: 'Type of building, number of floors, CAD standard / title block, deadline…' },
  ],
  'SAP2000 Structural Design Tutoring': [
    { id: 'sapLevel', label: 'SAP2000 experience', type: 'select', opts: ['Never used it','Beginner','Intermediate','Advanced'] },
    { id: 'goal',     label: 'Main goal', type: 'select', opts: ['Learn SAP2000 from scratch','Final-year project / thesis model','Use SAP2000 at work','Check my model and results','Other'] },
    { id: 'format',   label: 'Format', type: 'select', opts: ['One-to-one','Small group (2–5)','Group workshop (6+)'] },
    { id: 'sessions', label: 'Sessions needed', type: 'select', opts: ['1 session','2–4 sessions','5–10 sessions','Ongoing','Not sure'] },
    { id: 'details',  label: 'Additional notes', type: 'textarea', ph: 'The structure you want to model, deadlines, preferred times…' },
  ],
  'Other / Custom Inquiry': [
    { id: 'budget',   label: 'Approximate Budget (USD)', type: 'select', opts: ['< $100','$100–$300','$300–$500','$500–$1,000','$1,000–$5,000','$5,000+','Not sure / flexible'] },
    { id: 'timeline', label: 'Required Turnaround', type: 'select', opts: ['< 1 week (rush)','1–2 weeks','2–4 weeks','1–2 months','Flexible'] },
    { id: 'details',  label: 'Describe your requirement', type: 'textarea', ph: 'Scope, software preferences, standards, deliverables, any other details…' },
  ],
};

/* ── RENDER DYNAMIC FIELDS ── */
function renderDynFields(container, services, inputClass, labelClass) {
  container.innerHTML = '';
  if (!services || services.length === 0) {
    container.innerHTML = `<div class="dyn-field dyn-field-full">
      <label class="${labelClass}" for="dyn_details">Project Details</label>
      <textarea class="${inputClass} sel-ta" id="dyn_details" rows="2" placeholder="Describe your project — scope, location, timeline, requirements…"></textarea>
    </div>`;
    return;
  }
  if (services.length > 1) {
    const svcList = services.join(', ');
    container.innerHTML = `<div class="dyn-grid">
      <div class="dyn-field">
        <label class="${labelClass}" for="dyn_timeline">Timeline / Deadline</label>
        <select class="${inputClass}" id="dyn_timeline">
          <option value="">Select…</option>
          <option>ASAP / Rush job</option><option>Within 1 week</option>
          <option>1–2 weeks</option><option>2–4 weeks</option>
          <option>1–3 months</option><option>Flexible</option>
        </select>
      </div>
      <div class="dyn-field">
        <label class="${labelClass}" for="dyn_budget">Approx. Total Budget (USD)</label>
        <select class="${inputClass}" id="dyn_budget">
          <option value="">Select…</option>
          <option>< $500</option><option>$500–$1,000</option>
          <option>$1,000–$3,000</option><option>$3,000–$10,000</option>
          <option>$10,000+</option><option>Not sure / flexible</option>
        </select>
      </div>
      <div class="dyn-field dyn-field-full">
        <label class="${labelClass}" for="dyn_details">Project Scope &amp; Requirements</label>
        <textarea class="${inputClass} sel-ta" id="dyn_details" rows="2" placeholder="Services selected: ${svcList}. Please describe your overall project — scale, location, and any requirements per service…"></textarea>
      </div>
    </div>`;
    return;
  }
  const svc = services[0];
  const fields = SERVICE_FIELDS[svc] || [{ id: 'details', label: 'Project Details', type: 'textarea', ph: 'Describe your project…' }];
  const grid = document.createElement('div');
  grid.className = 'dyn-grid';
  fields.forEach(f => {
    const wrap = document.createElement('div');
    wrap.className = 'dyn-field' + (f.type === 'textarea' ? ' dyn-field-full' : '');
    const lbl = document.createElement('label');
    lbl.className = labelClass;
    lbl.textContent = f.label;
    lbl.htmlFor = 'dyn_' + f.id;
    wrap.appendChild(lbl);
    if (f.type === 'select') {
      const sel = document.createElement('select');
      sel.className = inputClass;
      sel.id = 'dyn_' + f.id;
      sel.innerHTML = '<option value="">Select…</option>' + f.opts.map(o => `<option>${o}</option>`).join('');
      wrap.appendChild(sel);
    } else {
      const ta = document.createElement('textarea');
      ta.className = inputClass + ' sel-ta';
      ta.id = 'dyn_' + f.id;
      ta.rows = 2;
      ta.placeholder = f.ph || '';
      wrap.appendChild(ta);
    }
    grid.appendChild(wrap);
  });
  container.appendChild(grid);
}

/* ── COLLECT DYNAMIC FIELD VALUES ── */
function collectDynFields(container) {
  const parts = [];
  container.querySelectorAll('[id^="dyn_"]').forEach(el => {
    const val = el.value.trim();
    if (!val) return;
    const lbl = el.closest('.dyn-field')?.querySelector('label')?.textContent || el.id.replace('dyn_', '');
    parts.push(`${lbl}: ${val}`);
  });
  return parts.join('\n');
}

/* ── SERVICE CARD SELECT ── */
function toggleSvc(card) {
  const svc = card.dataset.service;
  card.classList.toggle('selected');
  selected.has(svc) ? selected.delete(svc) : selected.add(svc);
  updateSelPanel();
}

function toggleSvcOther(card) {
  const svc = card.dataset.service;
  card.classList.toggle('selected');
  const wrap = document.getElementById('otherWrap');
  const isOn = card.classList.contains('selected');
  wrap.classList.toggle('show', isOn);
  isOn ? selected.add(svc) : selected.delete(svc);
  if (isOn) setTimeout(() => document.getElementById('otherText').focus(), 80);
  updateSelPanel();
}

function updateSelPanel() {
  const panel = document.getElementById('selPanel');
  document.getElementById('selCount').textContent = selected.size;
  const tagsEl = document.getElementById('selTags');
  tagsEl.innerHTML = '';
  selected.forEach(s => {
    const t = document.createElement('span');
    t.className = 'sel-tag';
    t.textContent = s;
    tagsEl.appendChild(t);
  });
  const dynDiv = document.getElementById('selDynFields');
  if (dynDiv) renderDynFields(dynDiv, [...selected], 'sel-input', 'sel-label');
  panel.classList.toggle('show', selected.size > 0);
  if (selected.size > 0) setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 350);
}

function sendQuote(e) {
  e.preventDefault();
  if (selected.size === 0) { alert('Please select at least one service.'); return; }
  const name = (document.getElementById('selName').value || '').trim();
  const company = (document.getElementById('selCompany').value || '').trim();
  const dynDiv = document.getElementById('selDynFields');
  const dynDetails = dynDiv ? collectDynFields(dynDiv) : '';
  const custom = (document.getElementById('otherText')?.value || '').trim();
  const svcs = [...selected].join('\n- ');

  let msg = `Hello Kasun,\n\nMy name is ${name || 'a potential client'}`;
  if (company) msg += `, from ${company}`;
  msg += `.\n\nI'm interested in:\n- ${svcs}`;
  if (custom) msg += `\n\nCustom details:\n${custom}`;
  if (dynDetails) msg += `\n\nProject Details:\n${dynDetails}`;
  msg += `\n\nLooking forward to your response!`;
  window.open(`https://wa.me/${WA}?text=${encodeURIComponent(msg)}`, '_blank');
}

/* ── CONTACT FORM ── */
function toggleCFOther(btn) {
  btn.classList.toggle('on');
  btn.setAttribute('aria-pressed', btn.classList.contains('on') ? 'true' : 'false');
  document.getElementById('cfOtherWrap').style.display = btn.classList.contains('on') ? 'block' : 'none';
}

/* Contact-form service buttons act as toggle buttons */
function cfToggle(btn) {
  btn.classList.toggle('on');
  btn.setAttribute('aria-pressed', btn.classList.contains('on') ? 'true' : 'false');
}

/* Show / clear an inline error under a contact-form field */
function cfSetError(input, msg) {
  if (!input) return;
  const field = input.closest('.cf-field') || input.parentElement;
  let err = field.querySelector('.cf-error');
  if (!msg) {
    input.removeAttribute('aria-invalid');
    if (err) err.remove();
    return;
  }
  if (!err) {
    err = document.createElement('div');
    err.className = 'cf-error';
    err.id = input.id + 'Err';
    err.setAttribute('role', 'alert');
    field.appendChild(err);
  }
  err.textContent = msg;
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', err.id);
}

function sendContactForm() {
  const nameEl = document.getElementById('cfName');
  const emailEl = document.getElementById('cfEmail');
  const name = (nameEl.value || '').trim();
  const email = (emailEl.value || '').trim();
  const nameErr = name ? '' : 'Please enter your name.';
  const emailErr = !email ? 'Please enter your email address.'
    : (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Please enter a valid email address.');
  cfSetError(nameEl, nameErr);
  cfSetError(emailEl, emailErr);
  if (nameErr || emailErr) {
    (nameErr ? nameEl : emailEl).focus();
    return;
  }
  const company = (document.getElementById('cfCompany').value || '').trim();
  const msg_tx = (document.getElementById('cfMsg').value || '').trim();
  const other = (document.getElementById('cfOther')?.value || '').trim();
  const picked = [...document.querySelectorAll('.cfp-btn.on')].map(b => b.textContent.replace(/\s+/g, ' ').trim());
  const svcs = picked.length > 0 ? picked.join(', ') : 'General Inquiry';

  let msg = `Hello Kasun,\n\nMy name is ${name || 'a potential client'}`;
  if (email) msg += ` (${email})`;
  if (company) msg += `, from ${company}`;
  msg += `.\n\nI'm interested in: ${svcs}`;
  if (other) msg += `\nCustom: ${other}`;
  if (msg_tx) msg += `\n\nMessage:\n${msg_tx}`;
  msg += `\n\nLooking forward to your response!`;
  window.open(`https://wa.me/${WA}?text=${encodeURIComponent(msg)}`, '_blank');
}

/* ── EMAIL BUTTON (home page contact section) ──
   The address lives in two data attributes and is joined only on click,
   so it never appears as text on the page. Phones open their own mail
   app; computers open Gmail's compose window in a new tab. */
function emailTargets(u, d, isPhone) {
  const addr = u + '@' + d;
  const subject = 'Website%20enquiry';
  return isPhone
    ? 'mailto:' + addr + '?subject=' + subject
    : 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(addr) + '&su=' + subject;
}

function openEmail(el) {
  const isPhone = (navigator.userAgentData && navigator.userAgentData.mobile) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const url = emailTargets(el.dataset.u, el.dataset.d, isPhone);
  if (isPhone) location.href = url;
  else window.open(url, '_blank', 'noopener');
}

/* ── FAQ ACCORDION ── */
function toggleFaq(item) {
  const wasOpen = item.classList.contains('open');
  document.querySelectorAll('.faq-item').forEach(i => {
    i.classList.remove('open');
    i.querySelector('.faq-q')?.setAttribute('aria-expanded', 'false');
  });
  if (!wasOpen) {
    item.classList.add('open');
    item.querySelector('.faq-q')?.setAttribute('aria-expanded', 'true');
  }
}
// FAQ questions work with the keyboard as well as the mouse
document.querySelectorAll('.faq-item .faq-q').forEach(q => {
  q.setAttribute('role', 'button');
  q.setAttribute('tabindex', '0');
  q.setAttribute('aria-expanded', 'false');
  q.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleFaq(q.closest('.faq-item')); }
  });
});
// Links inside an answer should not collapse the answer
document.querySelectorAll('.faq-item .faq-a a').forEach(a => a.addEventListener('click', e => e.stopPropagation()));

/* ── MOBILE NAV: slide-in drawer + backdrop ── */
const hamburger = document.getElementById('hamburger');
const mobileNav = document.getElementById('mobileNav');

// Inject backdrop element once so we don't need to touch every page's HTML
let mobileBackdrop = document.querySelector('.mobile-nav-backdrop');
if (!mobileBackdrop && mobileNav) {
  mobileBackdrop = document.createElement('div');
  mobileBackdrop.className = 'mobile-nav-backdrop';
  document.body.appendChild(mobileBackdrop);
  mobileBackdrop.addEventListener('click', closeMobile);
}

function openMobile() {
  hamburger?.classList.add('open');
  hamburger?.setAttribute('aria-expanded', 'true');
  hamburger?.setAttribute('aria-label', 'Close menu');
  mobileNav?.classList.add('open');
  mobileBackdrop?.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeMobile() {
  if (!mobileNav?.classList.contains('open')) return;
  hamburger?.classList.remove('open');
  hamburger?.setAttribute('aria-expanded', 'false');
  hamburger?.setAttribute('aria-label', 'Open menu');
  mobileNav?.classList.remove('open');
  mobileBackdrop?.classList.remove('open');
  document.body.style.overflow = '';
}
if (hamburger) {
  hamburger.addEventListener('click', () => {
    if (mobileNav?.classList.contains('open')) closeMobile();
    else openMobile();
  });
}
// Escape key closes the drawer
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mobileNav?.classList.contains('open')) closeMobile();
});
// Any link inside the drawer closes it on click
mobileNav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setTimeout(closeMobile, 60)));

/* ── NAV: dark over hero → white after scrolling past hero ── */
const mainNav = document.getElementById('mainNav');
function updateNav() {
  if (!mainNav) return;
  const heroHeight = document.querySelector('.dark-hero')?.offsetHeight || window.innerHeight;
  const past = window.scrollY > heroHeight - 80;
  mainNav.classList.toggle('scrolled-light', past);
  mainNav.classList.toggle('scrolled', window.scrollY > 50);
  if (window.scrollY > 10) closeMobile();
}
window.addEventListener('scroll', updateNav, { passive: true });
updateNav();

/* ── SCROLL REVEAL ── */
const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('visible');
    io.unobserve(e.target);
  });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

/* ── SKILL BARS ── */
const barObserver = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.querySelectorAll('.tool-bar').forEach(bar => {
      bar.style.width = (bar.dataset.pct || '0') + '%';
    });
    barObserver.unobserve(e.target);
  });
}, { threshold: 0.3 });
const toolsSection = document.getElementById('tools');
if (toolsSection) barObserver.observe(toolsSection);

/* ── RELIABLE HASH SCROLL (handles cross-page anchor nav) ── */
(function () {
  function scrollToHash() {
    const hash = window.location.hash;
    if (!hash || hash === '#') return;
    const target = document.querySelector(hash);
    if (!target) return;
    const navH = (document.getElementById('mainNav') || { offsetHeight: 72 }).offsetHeight;
    const y = target.getBoundingClientRect().top + window.scrollY - navH - 10;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }
  // Fire on load (handles cross-page navigation with a hash)
  window.addEventListener('load', () => setTimeout(scrollToHash, 80));
  // Fire on same-page hash changes
  window.addEventListener('hashchange', scrollToHash);
})();

/* ── STAGGER SERVICE CARDS ON LOAD ── */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.svc-card').forEach((card, i) => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(24px)';
    card.style.transition = `opacity .5s ease ${i * 0.06}s, transform .5s ease ${i * 0.06}s, border-color .3s, box-shadow .3s`;
    setTimeout(() => { card.style.opacity = '1'; card.style.transform = 'none'; }, 300 + i * 60);
  });
});

/* ── QUOTE POPUP ── */
/* ── Auto-inject the quote popup on any page that doesn't have it ── */
function ensureQuotePopup() {
  if (document.getElementById('quotePopup')) return;
  const wa = `<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M11.975 0C5.375 0 0 5.373 0 11.975c0 2.11.548 4.09 1.503 5.82L0 24l6.335-1.493A11.932 11.932 0 0011.975 24c6.6 0 11.975-5.373 11.975-11.975C23.95 5.373 18.575 0 11.975 0zm0 21.818a9.84 9.84 0 01-5.022-1.379l-.36-.213-3.761.886.9-3.666-.233-.376A9.832 9.832 0 012.182 11.975c0-5.406 4.398-9.793 9.793-9.793 5.394 0 9.793 4.387 9.793 9.793 0 5.405-4.399 9.843-9.793 9.843z"/></svg>`;
  const services = [
    'BIM Architectural Modeling', 'BIM Structural Modeling', 'BIM MEP Modeling',
    'Navisworks Clash Detection & Resolution', 'BIM Coordination',
    'Structural Design using SAP2000 & SpaceGass', 'Eurocode Structural Design',
    'Australian Standards Design', 'Structural Design & Drawing Review',
    'Structural Design Drawings', 'Structural Consultation',
    'EC2 Reinforced Concrete Design Lectures', 'Prestressed Concrete Design Lectures',
    'EC3 Steel Design Lectures', 'EC2 & EC3 Lectures and Tutoring', 'SAP2000 Structural Design Tutoring'
  ];
  const SHORT = {
    'BIM Architectural Modeling': 'BIM Architectural',
    'BIM Structural Modeling': 'BIM Structural',
    'BIM MEP Modeling': 'BIM MEP',
    'Navisworks Clash Detection & Resolution': 'Clash Detection',
    'Structural Design using SAP2000 & SpaceGass': 'Structural Design',
    'Eurocode Structural Design': 'Eurocode Design',
    'Structural Design & Drawing Review': 'Design Review',
    'Structural Design Drawings': 'Structural Drawings',
    'Structural Consultation': 'Consultation',
    'EC2 Reinforced Concrete Design Lectures': 'EC2 RC Lectures',
    'Prestressed Concrete Design Lectures': 'Prestressed Lectures',
    'EC3 Steel Design Lectures': 'EC3 Steel Lectures',
    'EC2 & EC3 Lectures and Tutoring': 'EC2/EC3 Tutoring',
    'SAP2000 Structural Design Tutoring': 'SAP2000 Tutoring'
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const svcBtns = services.map(s =>
    `<button class="pop-btn" type="button" data-service="${esc(s)}" onclick="popSvcToggle(this,'${esc(s).replace(/'/g,"\\'")}')">${esc(SHORT[s] || s)}</button>`
  ).join('');
  const html = `
  <div class="popup-overlay" id="quotePopup" onclick="closePopupOutside(event)">
    <div class="popup-box">
      <button class="popup-close" onclick="closeQuotePopup()" aria-label="Close">&times;</button>
      <div class="popup-header">
        <div class="popup-icon">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
        <h3 class="popup-title">Request a Quote</h3>
        <p class="popup-sub">Fill in your details and I'll respond via WhatsApp within 24 hours.</p>
      </div>
      <div class="popup-body">
        <div class="popup-row">
          <div class="popup-field"><label class="popup-label" for="popName">Your Name</label><input type="text" id="popName" class="popup-input" placeholder="e.g. John Smith" autocomplete="name"></div>
          <div class="popup-field"><label class="popup-label" for="popCompany">Company / Project</label><input type="text" id="popCompany" class="popup-input" placeholder="e.g. ABC Construction Ltd." autocomplete="organization"></div>
        </div>
        <div class="popup-field">
          <div class="popup-label" id="popSvcLabel">Service(s) Required</div>
          <div class="popup-picker" role="group" aria-labelledby="popSvcLabel">
            ${svcBtns}
            <button class="pop-btn pop-other-btn" type="button" data-service="Other / Custom Inquiry" style="grid-column:span 2;text-align:center" onclick="popSvcToggle(this,'Other / Custom Inquiry')">Other / Custom</button>
          </div>
        </div>
        <div id="popDynFields"></div>
        <button class="popup-send-btn" onclick="sendPopupQuote()">${wa} Send via WhatsApp</button>
      </div>
    </div>
  </div>`;
  const wrap = document.createElement('div');
  wrap.innerHTML = html.trim();
  document.body.appendChild(wrap.firstChild);
}

function openQuotePopup(svc) {
  ensureQuotePopup();
  popSelected.clear();
  document.querySelectorAll('.pop-btn').forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
  if (svc) {
    popSelected.add(svc);
    document.querySelectorAll('.pop-btn[data-service]').forEach(b => {
      if (b.dataset.service === svc) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); }
    });
  }
  const dynDiv = document.getElementById('popDynFields');
  if (dynDiv) renderDynFields(dynDiv, svc ? [svc] : [], 'popup-input', 'popup-label');
  const qp = document.getElementById('quotePopup');
  if (qp) {
    qp.setAttribute('role', 'dialog');
    qp.setAttribute('aria-modal', 'true');
    qp.setAttribute('aria-label', 'Request a quote');
    popReturnFocus = document.activeElement;
    qp.classList.add('open');
    setTimeout(() => { const f = document.getElementById('popName'); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  document.body.style.overflow = 'hidden';
}

let popReturnFocus = null;
function closeQuotePopup() {
  const qp = document.getElementById('quotePopup');
  if (qp) qp.classList.remove('open');
  document.body.style.overflow = '';
  if (popReturnFocus && typeof popReturnFocus.focus === 'function') popReturnFocus.focus({ preventScroll: true });
  popReturnFocus = null;
}

function closePopupOutside(e) {
  const qp = document.getElementById('quotePopup');
  if (qp && e.target === qp) closeQuotePopup();
}

function popSvcToggle(btn, svc) {
  btn.classList.toggle('on');
  const isOn = btn.classList.contains('on');
  btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
  isOn ? popSelected.add(svc) : popSelected.delete(svc);
  const dynDiv = document.getElementById('popDynFields');
  if (dynDiv) renderDynFields(dynDiv, [...popSelected], 'popup-input', 'popup-label');
}

function sendPopupQuote() {
  const name = (document.getElementById('popName').value || '').trim();
  const company = (document.getElementById('popCompany').value || '').trim();
  const dynDiv = document.getElementById('popDynFields');
  const dynDetails = dynDiv ? collectDynFields(dynDiv) : '';
  const svcs = [...popSelected];
  const svcStr = svcs.length > 0 ? svcs.join('\n- ') : 'General Inquiry';

  let waMsg = `Hello Kasun,\n\nMy name is ${name || 'a potential client'}`;
  if (company) waMsg += `, from ${company}`;
  waMsg += `.\n\nService(s) required:\n- ${svcStr}`;
  if (dynDetails) waMsg += `\n\nProject Details:\n${dynDetails}`;
  waMsg += `\n\nLooking forward to your response!`;

  window.open(`https://wa.me/${WA}?text=${encodeURIComponent(waMsg)}`, '_blank');
  closeQuotePopup();
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const qp = document.getElementById('quotePopup');
    if (qp && qp.classList.contains('open')) {
      closeQuotePopup();
    }
  }
});

/* ── LIGHTBOX ── */
const lbImages = [
  { src: 'images/arch-view.webp', caption: '2-Storey Residential Residence — Architectural Exterior 3D Render' },
  { src: 'images/project1.webp', caption: '2-Storey Residential BIM Model — 3D Structural Overview (Autodesk Revit LOD 350)' },
  { src: 'images/project2.webp', caption: '2-Storey Residential BIM Model — Ground Floor Architectural Plan' },
  { src: 'images/project3.webp', caption: '2-Storey Residential BIM Model — Front Exterior Elevation' },
  { src: 'images/project4.webp', caption: '2-Storey Residential BIM Model — Side Architectural Elevation' },
  { src: 'images/project5.webp', caption: '2-Storey Residential BIM Model — 3D Perspective & Spatial View' },
  { src: 'images/project6.webp', caption: '2-Storey Residential BIM Model — Cross-Sectional Building View' },
  { src: 'images/project7.webp', caption: '2-Storey Residential BIM Model — Interior Architectural Layout' },
  { src: 'images/project8.webp', caption: '2-Storey Residential BIM Model — Structural Reinforcement Detail' }
];
let lbCurrent = 0;

function openLightbox(index) {
  lbCurrent = index;
  showLbImage();
  const lb = document.getElementById('lightbox');
  if (lb) lb.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeLightbox() {
  const lb = document.getElementById('lightbox');
  if (lb) lb.classList.remove('open');
  document.body.style.overflow = '';
}
function showLbImage() {
  if (lbImages.length === 0) return;
  const lb = lbImages[lbCurrent];
  const img = document.getElementById('lbImg');
  const cap = document.getElementById('lbCaption');
  if (img) {
    img.src = lb.src;
    img.alt = lb.caption;
  }
  if (cap) {
    cap.textContent = `${lb.caption}  (${lbCurrent + 1} / ${lbImages.length})`;
  }
}
function lbNav(e, dir) {
  e.stopPropagation();
  lbCurrent = (lbCurrent + dir + lbImages.length) % lbImages.length;
  showLbImage();
}
document.addEventListener('keydown', e => {
  const lb = document.getElementById('lightbox');
  if (!lb || !lb.classList.contains('open')) return;
  if (e.key === 'ArrowRight') lbNav(e, 1);
  if (e.key === 'ArrowLeft') lbNav(e, -1);
  if (e.key === 'Escape') closeLightbox();
});

/* ── ENDLESS AUTO-ROTATING & MANUAL BIM DRAWINGS CAROUSEL ── */
function initBimCarousel() {
  const viewport = document.getElementById('portCarouselViewport');
  const track = document.getElementById('portCarouselTrack');
  const prevBtn = document.getElementById('portCarouselPrev');
  const nextBtn = document.getElementById('portCarouselNext');

  if (!viewport || !track) return;

  // Clone every original slide once so the strip repeats seamlessly —
  // the scroll position silently wraps inside the doubled track and
  // the viewer never sees an empty slot or a hard jump-back.
  const originals = Array.from(track.children);
  if (!originals.length) return;
  const firstClone = originals[0].cloneNode(true);
  firstClone.setAttribute('aria-hidden', 'true');
  firstClone.setAttribute('tabindex', '-1');
  track.appendChild(firstClone);
  originals.slice(1).forEach(slide => {
    const clone = slide.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    clone.setAttribute('tabindex', '-1');
    track.appendChild(clone);
  });

  let autoTimer = null;
  let loopWidth = 0;
  const scrollStep = 296;
  const intervalMs = 3000;

  function measureLoop() {
    // Exact distance from the first original to its clone — one full lap
    loopWidth = firstClone.offsetLeft - originals[0].offsetLeft;
  }
  measureLoop();
  window.addEventListener('resize', measureLoop);
  window.addEventListener('load', measureLoop);

  // Instantly (invisibly) wrap the scroll offset back into the first copy
  function silentJump(left) {
    const prevBehavior = viewport.style.scrollBehavior;
    viewport.style.scrollBehavior = 'auto';
    viewport.scrollLeft = left;
    viewport.style.scrollBehavior = prevBehavior;
  }

  viewport.addEventListener('scroll', () => {
    if (loopWidth <= 0) measureLoop();
    if (loopWidth > 0 && viewport.scrollLeft >= loopWidth - 1) {
      silentJump(viewport.scrollLeft - loopWidth);
    }
  }, { passive: true });

  function advanceCarousel(dir) {
    if (loopWidth <= 0) measureLoop();
    if (dir < 0 && viewport.scrollLeft < scrollStep) {
      // Wrap forward into the cloned copy first so the backwards
      // scroll is always possible — endless in both directions.
      silentJump(viewport.scrollLeft + loopWidth);
    }
    viewport.scrollBy({ left: dir * scrollStep, behavior: 'smooth' });
  }

  function startAuto() {
    stopAuto();
    autoTimer = setInterval(() => advanceCarousel(1), intervalMs);
  }

  function stopAuto() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.preventDefault();
      stopAuto();
      advanceCarousel(-1);
      startAuto();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.preventDefault();
      stopAuto();
      advanceCarousel(1);
      startAuto();
    });
  }

  viewport.addEventListener('mouseenter', stopAuto);
  viewport.addEventListener('mouseleave', startAuto);
  viewport.addEventListener('touchstart', stopAuto, { passive: true });
  viewport.addEventListener('touchend', startAuto, { passive: true });

  startAuto();
}

/* Start the carousel only when its section is near the screen. Cloning the slides
   earlier makes the browser download every project image on page load. */
function initBimCarouselWhenNear() {
  const vp = document.getElementById('portCarouselViewport');
  if (!vp) return;
  if (!('IntersectionObserver' in window)) { initBimCarousel(); return; }
  const near = new IntersectionObserver((entries, obs) => {
    if (entries.some(e => e.isIntersecting)) { obs.disconnect(); initBimCarousel(); }
  }, { rootMargin: '800px 0px' });
  near.observe(vp);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBimCarouselWhenNear);
} else {
  initBimCarouselWhenNear();
}

/* ── FLOATING PROFILE BADGES: ORGANIC DRIFT + DRAG + ELASTIC SPRING RECOIL ── */
function initFloatTagPhysics() {
  const tags = document.querySelectorAll('.about-circle-wrap .float-tag');
  if (!tags.length) return;

  const STIFFNESS = 0.22; // spring pull toward the anchor point
  const DAMPING = 0.68;   // velocity decay — fast start, smooth settle

  const state = Array.from(tags).map((el, i) => {
    // Kill the CSS keyframe float so JS owns the transform entirely
    el.style.animation = 'none';
    return {
      el,
      x: 0, y: 0,             // current offset from CSS anchor position
      vx: 0, vy: 0,
      dragging: false,
      springing: true,         // ease gently into the drift orbit on load
      phase: Math.random() * Math.PI * 2,
      speed: 0.35 + Math.random() * 0.4,
      ampX: 5 + Math.random() * 6,
      ampY: 7 + Math.random() * 7,
      pointerId: null,
      startPointer: { x: 0, y: 0 },
      startOffset: { x: 0, y: 0 }
    };
  });

  function driftTarget(s, t) {
    return {
      x: Math.sin(t * s.speed + s.phase) * s.ampX,
      y: Math.cos(t * s.speed * 0.8 + s.phase * 1.3) * s.ampY
    };
  }

  // Only animate while the badges are on screen (saves battery and main-thread time)
  let visible = true;
  let rafId = null;
  const wrap = document.querySelector('.about-circle-wrap');
  if (wrap && 'IntersectionObserver' in window) {
    visible = false;
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible && rafId === null) rafId = requestAnimationFrame(loop);
    }, { rootMargin: '100px' }).observe(wrap);
  }
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function loop(now) {
    if (!visible) { rafId = null; return; }
    const t = now / 1000;
    state.forEach(s => {
      if (s.dragging) {
        // Position is driven directly by pointermove — nothing to do here
      } else if (s.springing) {
        // Elastic recoil: accelerate toward the drift orbit, dampen velocity
        const target = driftTarget(s, t);
        s.vx = (s.vx + (target.x - s.x) * STIFFNESS) * DAMPING;
        s.vy = (s.vy + (target.y - s.y) * STIFFNESS) * DAMPING;
        s.x += s.vx;
        s.y += s.vy;
        if (Math.abs(target.x - s.x) < 0.6 && Math.abs(target.y - s.y) < 0.6 &&
            Math.abs(s.vx) < 0.08 && Math.abs(s.vy) < 0.08) {
          s.springing = false; // settled — hand back to pure drift
        }
      } else {
        // Slow organic drift around the anchor
        const target = driftTarget(s, t);
        s.x = target.x;
        s.y = target.y;
      }
      s.el.style.transform = `translate(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px)`;
    });
    rafId = requestAnimationFrame(loop);
  }
  if (visible) rafId = requestAnimationFrame(loop);

  state.forEach(s => {
    s.el.addEventListener('pointerdown', e => {
      e.preventDefault();
      s.dragging = true;
      s.springing = false;
      s.pointerId = e.pointerId;
      s.startPointer = { x: e.clientX, y: e.clientY };
      s.startOffset = { x: s.x, y: s.y };
      s.vx = 0;
      s.vy = 0;
      try { s.el.setPointerCapture(e.pointerId); } catch (_) {}
      s.el.style.cursor = 'grabbing';
      s.el.style.zIndex = '30';
    });

    s.el.addEventListener('pointermove', e => {
      if (!s.dragging || e.pointerId !== s.pointerId) return;
      const nx = s.startOffset.x + (e.clientX - s.startPointer.x);
      const ny = s.startOffset.y + (e.clientY - s.startPointer.y);
      s.vx = nx - s.x; // record throw velocity for a lively release
      s.vy = ny - s.y;
      s.x = nx;
      s.y = ny;
    });

    function release(e) {
      if (!s.dragging || e.pointerId !== s.pointerId) return;
      s.dragging = false;
      s.springing = true; // elastic recoil back toward the drift orbit
      s.pointerId = null;
      s.el.style.cursor = 'grab';
      s.el.style.zIndex = '';
    }
    s.el.addEventListener('pointerup', release);
    s.el.addEventListener('pointercancel', release);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initFloatTagPhysics);
} else {
  initFloatTagPhysics();
}


