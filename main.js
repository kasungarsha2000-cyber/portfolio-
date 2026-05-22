/* ============================================================
   KASUN SAMARASINGHE — main.js
   ============================================================ */

const WA = '94710176775';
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
      <label class="${labelClass}">Project Details</label>
      <textarea class="${inputClass} sel-ta" id="dyn_details" rows="2" placeholder="Describe your project — scope, location, timeline, requirements…"></textarea>
    </div>`;
    return;
  }
  if (services.length > 1) {
    const svcList = services.join(', ');
    container.innerHTML = `<div class="dyn-grid">
      <div class="dyn-field">
        <label class="${labelClass}">Timeline / Deadline</label>
        <select class="${inputClass}" id="dyn_timeline">
          <option value="">Select…</option>
          <option>ASAP / Rush job</option><option>Within 1 week</option>
          <option>1–2 weeks</option><option>2–4 weeks</option>
          <option>1–3 months</option><option>Flexible</option>
        </select>
      </div>
      <div class="dyn-field">
        <label class="${labelClass}">Approx. Total Budget (USD)</label>
        <select class="${inputClass}" id="dyn_budget">
          <option value="">Select…</option>
          <option>< $500</option><option>$500–$1,000</option>
          <option>$1,000–$3,000</option><option>$3,000–$10,000</option>
          <option>$10,000+</option><option>Not sure / flexible</option>
        </select>
      </div>
      <div class="dyn-field dyn-field-full">
        <label class="${labelClass}">Project Scope &amp; Requirements</label>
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
  document.getElementById('cfOtherWrap').style.display = btn.classList.contains('on') ? 'block' : 'none';
}

function sendContactForm() {
  const name = (document.getElementById('cfName').value || '').trim();
  const email = (document.getElementById('cfEmail').value || '').trim();
  const company = (document.getElementById('cfCompany').value || '').trim();
  const msg_tx = (document.getElementById('cfMsg').value || '').trim();
  const other = (document.getElementById('cfOther')?.value || '').trim();
  const picked = [...document.querySelectorAll('.cfp-btn.on')].map(b => b.textContent.trim());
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

/* ── FAQ ACCORDION ── */
function toggleFaq(item) {
  const wasOpen = item.classList.contains('open');
  document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
  if (!wasOpen) item.classList.add('open');
}

/* ── MOBILE NAV ── */
const hamburger = document.getElementById('hamburger');
const mobileNav = document.getElementById('mobileNav');
if (hamburger) {
  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    mobileNav?.classList.toggle('open');
  });
}
function closeMobile() {
  hamburger?.classList.remove('open');
  mobileNav?.classList.remove('open');
}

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
function openQuotePopup(svc) {
  popSelected.clear();
  document.querySelectorAll('.pop-btn').forEach(b => b.classList.remove('on'));
  if (svc) {
    popSelected.add(svc);
    document.querySelectorAll('.pop-btn[data-service]').forEach(b => {
      if (b.dataset.service === svc) b.classList.add('on');
    });
  }
  const dynDiv = document.getElementById('popDynFields');
  if (dynDiv) renderDynFields(dynDiv, svc ? [svc] : [], 'popup-input', 'popup-label');
  const qp = document.getElementById('quotePopup');
  if (qp) qp.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeQuotePopup() {
  const qp = document.getElementById('quotePopup');
  if (qp) qp.classList.remove('open');
  document.body.style.overflow = '';
}

function closePopupOutside(e) {
  const qp = document.getElementById('quotePopup');
  if (qp && e.target === qp) closeQuotePopup();
}

function popSvcToggle(btn, svc) {
  btn.classList.toggle('on');
  const isOn = btn.classList.contains('on');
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
  { src: 'images/project1.png', caption: 'BIM Residential Building — Overview' },
  { src: 'images/project2.png', caption: 'Ground Floor Plan' },
  { src: 'images/project3.png', caption: 'Front Elevation View' },
  { src: 'images/project4.png', caption: 'Side Elevation View' },
  { src: 'images/project5.png', caption: '3D Perspective View' },
  { src: 'images/project6.png', caption: 'Section View' },
  { src: 'images/project7.png', caption: 'Interior Layout' },
  { src: 'images/project8.png', caption: 'Roof Plan' },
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
