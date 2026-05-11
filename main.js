/* ============================================================
   KASUN SAMARASINGHE — main.js (Oliver Scott Style)
   ============================================================ */

const WA = '94710176775';
const selected = new Set();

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
    panel.classList.toggle('show', selected.size > 0);
    if (selected.size > 0) setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 350);
}

function sendQuote(e) {
    e.preventDefault();
    if (selected.size === 0) { alert('Please select at least one service.'); return; }
    const name = (document.getElementById('selName').value || '').trim();
    const company = (document.getElementById('selCompany').value || '').trim();
    const details = (document.getElementById('selDetails').value || '').trim();
    const custom = (document.getElementById('otherText')?.value || '').trim();
    const svcs = [...selected].join('\n- ');
    let msg = `Hello Kasun,\n\nMy name is ${name || 'a potential client'}`;
    if (company) msg += `, from ${company}`;
    msg += `.\n\nI'm interested in:\n- ${svcs}`;
    if (custom) msg += `\n\nCustom details:\n${custom}`;
    if (details) msg += `\n\nProject details:\n${details}`;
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
hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    mobileNav.classList.toggle('open');
});
function closeMobile() {
    hamburger.classList.remove('open');
    mobileNav.classList.remove('open');
}

/* ── NAV: dark over hero → white after scrolling past hero ── */
const mainNav = document.getElementById('mainNav');
function updateNav() {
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
            const pct = bar.dataset.pct || '0';
            bar.style.width = pct + '%';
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
        setTimeout(() => {
            card.style.opacity = '1';
            card.style.transform = 'none';
        }, 300 + i * 60);
    });

    /* Hero content fade in */
    const heroEl = document.querySelector('.hero-left');
    if (heroEl) {
        heroEl.style.opacity = '0';
        heroEl.style.transform = 'translateY(24px)';
        heroEl.style.transition = 'opacity .7s ease, transform .7s ease';
        setTimeout(() => {
            heroEl.style.opacity = '1';
            heroEl.style.transform = 'none';
        }, 100);
    }
});

/* ── QUOTE POPUP ── */
function openQuotePopup() {
    document.getElementById('quotePopup').classList.add('open');
    document.body.style.overflow = 'hidden';
}
function closeQuotePopup() {
    document.getElementById('quotePopup').classList.remove('open');
    document.body.style.overflow = '';
}
function closePopupOutside(e) {
    if (e.target === document.getElementById('quotePopup')) closeQuotePopup();
}
function togglePopOther(btn) {
    btn.classList.toggle('on');
    document.getElementById('popOtherWrap').style.display = btn.classList.contains('on') ? 'block' : 'none';
}
function sendPopupQuote() {
    const name = (document.getElementById('popName').value || '').trim();
    const company = (document.getElementById('popCompany').value || '').trim();
    const msg = (document.getElementById('popMsg').value || '').trim();
    const other = (document.getElementById('popOther')?.value || '').trim();
    const picked = [...document.querySelectorAll('.pop-btn.on')].map(b => b.textContent.trim()).filter(t => !t.includes('Other'));
    const svcs = picked.length > 0 ? picked.join('\n- ') : 'General Inquiry';

    let waMsg = `Hello Kasun,\n\nMy name is ${name || 'a potential client'}`;
    if (company) waMsg += `, from ${company}`;
    waMsg += `.\n\nI'm interested in:\n- ${svcs}`;
    if (other) waMsg += `\n\nCustom requirement:\n${other}`;
    if (msg) waMsg += `\n\nProject details:\n${msg}`;
    waMsg += `\n\nLooking forward to your response!`;

    window.open(`https://wa.me/94710176775?text=${encodeURIComponent(waMsg)}`, '_blank');
    closeQuotePopup();
}
/* Close popup on Escape */
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeQuotePopup(); });

/* ── LIGHTBOX ── */
const lbImages = [
    { src: 'images/project1.png', caption: 'BIM Residential Building — Overview' },
    { src: 'images/project2.png', caption: 'Architectural Detail' },
    { src: 'images/project3.png', caption: 'Floor Plan View' },
    { src: 'images/project4.png', caption: 'Elevation View' },
    { src: 'images/project5.png', caption: '3D Section' },
    { src: 'images/project6.png', caption: 'Structural Elements' },
    { src: 'images/project7.png', caption: 'Interior Layout' },
    { src: 'images/project8.png', caption: 'Roof Plan' },
];
let lbCurrent = 0;

function openLightbox(index) {
    lbCurrent = index;
    showLbImage();
    document.getElementById('lightbox').classList.add('open');
    document.body.style.overflow = 'hidden';
}
function closeLightbox() {
    document.getElementById('lightbox').classList.remove('open');
    document.body.style.overflow = '';
}
function showLbImage() {
    const lb = lbImages[lbCurrent];
    const img = document.getElementById('lbImg');
    const cap = document.getElementById('lbCaption');
    img.src = lb.src;
    img.alt = lb.caption;
    cap.textContent = `${lb.caption}  (${lbCurrent + 1} / ${lbImages.length})`;
}
function lbNav(e, dir) {
    e.stopPropagation();
    lbCurrent = (lbCurrent + dir + lbImages.length) % lbImages.length;
    showLbImage();
}
/* Keyboard nav for lightbox */
document.addEventListener('keydown', e => {
    const lb = document.getElementById('lightbox');
    if (!lb.classList.contains('open')) return;
    if (e.key === 'ArrowRight') lbNav(e, 1);
    if (e.key === 'ArrowLeft') lbNav(e, -1);
    if (e.key === 'Escape') closeLightbox();
});