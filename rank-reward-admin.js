// ============================================================
// RANK REWARD ADMIN — v5 (12 Dec 2026, READ-ONLY)
// v5: own-package condition REMOVED (same as server v3.2+ and user page):
//     a rank needs only Team Business. Rewards held by the earning limit
//     are listed with paid / on-hold amounts; the checker shows "On Hold".
// ----- older notes -----
// RANK REWARD ADMIN — v3 (2026 redesign, READ-ONLY)
// ============================================================
// - Uses the SAME rank config as the user page (rank-config.js):
//   Team Business + minimum Package Investment.
// - Firebase cost: the old page kept a LIVE listener on the whole
//   "users" node (every user's full record). Now it reads only
//   rankRewards + 3 small fields for each rewarded user.
// - NEW: Eligibility checker — enter a User ID or email to see Team
//   Business, Package Investment and the status of every rank.
// - Redirect when logged out now goes to the admin login page
//   ("index admin.html"), not the public home page.
// - Read-only: this page never writes to the database.
//
// v4 (6 Dec 2026): SELF-CONTAINED for the admin site on GitHub Pages.
//   rank-config.js is not on that site, so the import failed and the page
//   stayed on "Loading rank rewards...". The rank rules are copied below.
//   NOTE: if you ever change a rank in rank-config.js (user site),
//   change the same numbers in RANK_LEVELS below too.
// ============================================================

import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signOut } from "firebase/auth";
import { getDatabase, ref, get, query, orderByChild, equalTo, limitToFirst } from "firebase/database";

const firebaseConfig = {
    apiKey: "AIzaSyAz-TLmOhiy-_vHHmIjW8gyIOqTR_PT9o0",
    authDomain: "rnd2-70080.firebaseapp.com",
    databaseURL: "https://rnd2-70080-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "rnd2-70080",
    storageBucket: "rnd2-70080.firebasestorage.app",
    messagingSenderId: "468625887938",
    appId: "1:468625887938:web:5cb4ddbcf31b6fc0a4615b",
    measurementId: "G-ELVJD5NQKB"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// ============================================================
// RANK CONFIG — same numbers as rank-config.js on the user site
// ============================================================
const RANK_LEVELS = [
    { key: 'member',          rank: 'Member',           minBusiness: 0,      minPackage: 0,   reward: 0,    icon: '👤', order: 0 },
    { key: 'executive',       rank: 'Executive',        minBusiness: 3000,   minPackage: 0, reward: 100,  icon: '📈', order: 1 },
    { key: 'seniorExecutive', rank: 'Senior Executive', minBusiness: 10000,  minPackage: 0, reward: 200,  icon: '⭐', order: 2 },
    { key: 'manager',         rank: 'Manager',          minBusiness: 25000,  minPackage: 0, reward: 500,  icon: '👔', order: 3 },
    { key: 'seniorManager',   rank: 'Senior Manager',   minBusiness: 50000,  minPackage: 0, reward: 1000, icon: '🏆', order: 4 },
    { key: 'diamond',         rank: 'Diamond',          minBusiness: 100000, minPackage: 0, reward: 2500, icon: '💎', order: 5 }
];

// Package statuses that count as a real, verified purchase
const QUALIFYING_PACKAGE_STATUSES = ['active', 'completed'];

// Sum of the user's own qualifying package purchases (each package counted once)
function calcPackageInvestment(packages) {
    let total = 0;
    let count = 0;
    for (const p of Object.values(packages || {})) {
        if (!p || typeof p !== 'object') continue;
        const status = String(p.status || '').toLowerCase();
        if (!QUALIFYING_PACKAGE_STATUSES.includes(status)) continue;   // failed / refunded / cancelled not counted
        if (p.refunded === true) continue;
        const amt = Number(p.totalAmount ?? p.usdtAmount);
        if (!Number.isFinite(amt) || amt <= 0) continue;
        total += amt;
        count++;
    }
    return { total: Math.round(total * 100) / 100, count };
}

// Rank title shown on dashboard = Team Business only (unchanged behaviour)
function rankByBusiness(teamBusiness) {
    const b = Number(teamBusiness) || 0;
    let cur = RANK_LEVELS[0];
    for (const l of RANK_LEVELS) if (b >= l.minBusiness) cur = l;
    return cur;
}

// Full status of one rank for a user
function rankStatus(level, teamBusiness, packageInvestment, completed) {
    const tb = Number(teamBusiness) || 0;
    const pi = Number(packageInvestment) || 0;
    const businessOk = tb >= level.minBusiness;
    const packageOk = pi >= level.minPackage;
    const businessLeft = Math.max(0, level.minBusiness - tb);
    const packageLeft = Math.max(0, Math.round((level.minPackage - pi) * 100) / 100);
    let state;
    if (completed) state = 'achieved';
    else if (businessOk && packageOk) state = 'eligible';
    else if (businessOk && !packageOk) state = 'package_pending';
    else if (!businessOk && packageOk) state = 'business_pending';
    else state = 'both_pending';
    return { businessOk, packageOk, businessLeft, packageLeft, state };
}

const STATE_LABELS = {
    achieved: 'Reward Credited',
    held: 'On Hold',
    eligible: 'Eligible for Reward',
    package_pending: 'Package Requirement Pending',
    business_pending: 'Team Business Pending',
    both_pending: 'Business & Package Pending'
};

const ADMIN_EMAILS = ['admin@rndstaking.com', 'randigital236@gmail.com'];
const MAIN_ADMIN_PAGE = encodeURI('index admin.html');
const PAGE_SIZE = 25;
const TIMEZONE = 'Asia/Kolkata';
const RANK_BY_KEY = Object.fromEntries(RANK_LEVELS.map((l) => [l.key, l]));

let allClaims = [];
let filtered = [];
let shown = PAGE_SIZE;
let started = false;

// ============================================================
// HELPERS
// ============================================================
const $ = (id) => document.getElementById(id);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money0 = (v) => '$' + num(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
function formatDate(ts) {
    if (!ts) return 'N/A';
    return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TIMEZONE }).format(new Date(num(ts)));
}
function showToast(message, type = 'success') {
    const c = $('toastContainer');
    if (!c) return;
    const t = document.createElement('div');
    t.className = `toast-custom ${type === 'success' ? 'success' : type === 'warning' ? 'warning' : 'error'}`;
    const i = document.createElement('i');
    i.className = 'bi ' + (type === 'success' ? 'bi-check-circle-fill text-success' : 'bi-exclamation-triangle-fill ' + (type === 'warning' ? 'text-warning' : 'text-danger'));
    const m = document.createElement('span');
    m.className = 'toast-msg';
    m.textContent = message;
    t.append(i, m);
    c.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 4500);
}
async function readSmall(path) {
    const s = await get(ref(db, path));
    return s.exists() ? s.val() : null;
}
async function runPool(items, limit, worker) {
    const out = new Array(items.length);
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (i < items.length) { const idx = i++; out[idx] = await worker(items[idx]); }
    }));
    return out;
}

// ============================================================
// LOAD CLAIMS (rankRewards + small user fields)
// ============================================================
async function loadData() {
    $('loadingContainer').style.display = 'flex';
    $('contentContainer').style.display = 'none';

    const rr = (await readSmall('rankRewards')) || {};
    const uids = Object.keys(rr);
    const users = {};
    await runPool(uids, 10, async (uid) => {
        const [name, email, teamBusiness] = await Promise.all([
            readSmall(`users/${uid}/name`), readSmall(`users/${uid}/email`), readSmall(`users/${uid}/teamBusiness`)
        ]);
        users[uid] = { name: name || 'Unknown', email: email || 'N/A', teamBusiness: num(teamBusiness) };
    });

    const claims = [];
    for (const uid of uids) {
        const list = rr[uid];
        if (!list || typeof list !== 'object') continue;
        for (const [key, c] of Object.entries(list)) {
            const cst = String((c && c.status) || '').toLowerCase();
            if (!c || typeof c !== 'object' || (cst !== 'completed' && cst !== 'held')) continue;
            const lvl = RANK_BY_KEY[key] || {};
            const u = users[uid] || {};
            claims.push({
                uid, rankKey: key,
                rank: c.rank || lvl.rank || key,
                icon: lvl.icon || '🏆',
                order: lvl.order || 0,
                reward: num(c.rewardAmount) || lvl.reward || 0,
                held: cst === 'held', paidAmount: num(c.paidAmount), heldAmount: num(c.heldAmount),
                teamBusinessAtReward: num(c.teamBusinessAtReward),
                packageAtReward: c.packageInvestmentAtReward,
                currentTeamBusiness: u.teamBusiness,
                creditedAt: num(c.creditedAt),
                transactionId: c.transactionId || c.txId || '',
                source: c.source || '',
                userName: u.name, userEmail: u.email
            });
        }
    }
    claims.sort((a, b) => (b.order - a.order) || (b.creditedAt - a.creditedAt));
    allClaims = claims;

    renderConfig();
    renderSummary();
    applyFilters();
    $('loadingContainer').style.display = 'none';
    $('contentContainer').style.display = 'block';
}

// ============================================================
// RENDER
// ============================================================
function renderConfig() {
    $('rankConfigGrid').innerHTML = RANK_LEVELS.filter((l) => l.reward > 0).map((l) => {
        const count = allClaims.filter((c) => c.rankKey === l.key).length;
        return `
          <button class="cfg-card" data-rank="${esc(l.key)}" type="button">
            <div class="cfg-top"><span class="cfg-ico">${esc(l.icon)}</span><b>${esc(l.rank)}</b><span class="cfg-count">${count}</span></div>
            <div class="cfg-row"><span>Team Business</span><b>${money0(l.minBusiness)}</b></div>
            <div class="cfg-row"><span>Reward</span><b class="gold">${money0(l.reward)}</b></div>
          </button>`;
    }).join('');
    $('rankConfigGrid').querySelectorAll('.cfg-card').forEach((b) => b.addEventListener('click', () => {
        $('rankFilter').value = b.dataset.rank;
        applyFilters();
        $('claimsCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    $('rankFilter').innerHTML = '<option value="">All ranks</option>' +
        RANK_LEVELS.filter((l) => l.reward > 0).map((l) => `<option value="${esc(l.key)}">${esc(l.icon)} ${esc(l.rank)}</option>`).join('');
}

function renderSummary() {
    const usersSet = new Set(allClaims.map((c) => c.uid));
    const total = allClaims.reduce((s, c) => s + (c.held ? c.paidAmount : c.reward), 0);   // paid only (held part not paid yet)
    const highest = allClaims.reduce((h, c) => (!h || c.order > h.order ? c : h), null);
    $('totalUsers').textContent = String(usersSet.size);
    $('totalReward').textContent = money0(total);
    $('totalClaims').textContent = String(allClaims.length);
    $('highestRank').textContent = highest ? `${highest.icon} ${highest.rank}` : '—';
}

function applyFilters() {
    const q = String($('searchInput').value || '').trim().toLowerCase();
    const rk = $('rankFilter').value;
    filtered = allClaims.filter((c) => (!rk || c.rankKey === rk) &&
        (!q || c.userName.toLowerCase().includes(q) || c.userEmail.toLowerCase().includes(q) || c.uid.toLowerCase().includes(q)));
    shown = PAGE_SIZE;
    renderTable();
}

function renderTable() {
    const rows = filtered.slice(0, shown);
    $('totalCountBadge').textContent = String(filtered.length);
    $('emptyState').style.display = filtered.length ? 'none' : 'block';
    $('claimsList').innerHTML = rows.map((c, i) => `
      <div class="claim-row">
        <div class="cr-num">${i + 1}</div>
        <div class="cr-user">
          <b>${esc(c.userName)}</b>
          <span>${esc(c.userEmail)}</span>
          <span class="mono" title="${esc(c.uid)}">${esc(c.uid)}</span>
        </div>
        <div class="cr-rank"><span class="rank-pill">${esc(c.icon)} ${esc(c.rank)}</span></div>
        <div class="cr-amt">${money0(c.reward)}<small>${c.held ? `paid ${money0(c.paidAmount)} • <b style="color:#fbbf24">on hold ${money0(c.heldAmount)}</b>` : 'reward'}</small></div>
        <div class="cr-tb">${money0(c.teamBusinessAtReward)}<small>business at reward • now ${money0(c.currentTeamBusiness)}</small>
</div>
        <div class="cr-date">${esc(formatDate(c.creditedAt))}<small class="mono">${esc(c.transactionId)}</small></div>
      </div>`).join('');
    const more = filtered.length - rows.length;
    $('loadMoreWrap').style.display = more > 0 ? 'flex' : 'none';
    $('loadMoreBtn').textContent = `Load more (${more} remaining)`;
}

// ============================================================
// ELIGIBILITY CHECKER (read-only)
// ============================================================
async function findUid(input) {
    const v = String(input || '').trim();
    if (!v) return null;
    if (v.includes('@')) {
        const s = await get(query(ref(db, 'users'), orderByChild('email'), equalTo(v.toLowerCase()), limitToFirst(1)));
        if (s.exists()) return Object.keys(s.val())[0];
        const s2 = await get(query(ref(db, 'users'), orderByChild('email'), equalTo(v), limitToFirst(1)));
        return s2.exists() ? Object.keys(s2.val())[0] : null;
    }
    if (/[.#$\[\]\/]/.test(v)) return null;
    const [a, b] = await Promise.all([readSmall(`users/${v}/uid`), readSmall(`users/${v}/name`)]);
    return (a !== null || b !== null) ? v : null;
}

async function checkUser() {
    const out = $('checkResult');
    const btn = $('checkBtn');
    btn.disabled = true;
    out.innerHTML = '<div class="muted-line"><span class="spinner-border spinner-border-sm"></span> Checking...</div>';
    try {
        const uid = await findUid($('checkInput').value);
        if (!uid) { out.innerHTML = '<div class="muted-line">No user found for this ID / email.</div>'; return; }
        const [name, email, tb, pkgs, rr] = await Promise.all([
            readSmall(`users/${uid}/name`), readSmall(`users/${uid}/email`), readSmall(`users/${uid}/teamBusiness`),
            readSmall(`users/${uid}/packages`), readSmall(`rankRewards/${uid}`)
        ]);
        const inv = calcPackageInvestment(pkgs || {});
        const rewards = rr || {};
        out.innerHTML = `
          <div class="chk-head">
            <div><b>${esc(name || 'Unknown')}</b><span>${esc(email || 'N/A')}</span><span class="mono">${esc(uid)}</span></div>
            <div class="chk-stats"><div><small>Team Business</small><b>${money0(tb)}</b></div><div><small>Own packages</small><b>${money0(inv.total)}</b><small>${inv.count} package(s) • not a rank condition</small></div></div>
          </div>
          <div class="chk-list">
            ${RANK_LEVELS.filter((l) => l.reward > 0).map((l) => {
                const done = !!(rewards[l.key] && rewards[l.key].status === 'completed');
                const held = !!(rewards[l.key] && rewards[l.key].status === 'held');
                const st = rankStatus(l, tb, inv.total, done);
                const state = held ? 'held' : st.state;
                return `
                  <div class="chk-row">
                    <span class="chk-rank">${esc(l.icon)} ${esc(l.rank)}</span>
                    <span class="chk-cond ${st.businessOk ? 'ok' : 'no'}">Business ${money0(Math.min(num(tb), l.minBusiness))}/${money0(l.minBusiness)}</span>
                    <span class="st-pill st-${state}">${esc(held ? `On Hold (paid ${money0(rewards[l.key].paidAmount)}, held ${money0(rewards[l.key].heldAmount)})` : STATE_LABELS[state])}</span>
                  </div>`;
            }).join('')}
          </div>
          <p class="muted-line">Eligible rewards are credited automatically when the user opens the Rank Reward page.</p>`;
    } catch (err) {
        console.error(err);
        out.innerHTML = `<div class="muted-line" style="color:var(--rnd-red)">Error: ${esc(err.message || err)}</div>`;
    } finally {
        btn.disabled = false;
    }
}

// ============================================================
// EVENTS + AUTH
// ============================================================
function setupEvents() {
    let t = null;
    $('searchInput').addEventListener('input', () => { clearTimeout(t); t = setTimeout(applyFilters, 200); });
    $('rankFilter').addEventListener('change', applyFilters);
    $('resetBtn').addEventListener('click', () => { $('searchInput').value = ''; $('rankFilter').value = ''; applyFilters(); });
    $('loadMoreBtn').addEventListener('click', () => { shown += PAGE_SIZE; renderTable(); });
    $('refreshBtn').addEventListener('click', () => loadData().catch((e) => showToast('Load failed: ' + e.message, 'error')));
    $('checkBtn').addEventListener('click', checkUser);
    $('checkInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); checkUser(); } });
    $('logoutBtn').addEventListener('click', async () => { try { await signOut(auth); } catch (_) { /* ignore */ } window.location.href = MAIN_ADMIN_PAGE; });
}

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        showToast('Not logged in — opening admin login...', 'warning');
        setTimeout(() => { window.location.href = MAIN_ADMIN_PAGE; }, 1500);
        return;
    }
    let isAdmin = ADMIN_EMAILS.includes(String(user.email || '').trim().toLowerCase());
    if (!isAdmin) {
        try { isAdmin = (await readSmall(`users/${user.uid}/role`)) === 'admin'; } catch (_) { isAdmin = false; }
    }
    if (!isAdmin) {
        showToast('Access denied — admin only', 'error');
        setTimeout(async () => { try { await signOut(auth); } catch (_) { /* ignore */ } window.location.href = MAIN_ADMIN_PAGE; }, 2000);
        return;
    }
    if (started) return;
    started = true;
    if ($('adminEmail')) $('adminEmail').textContent = user.email || '';
    setupEvents();
    try {
        await loadData();
    } catch (err) {
        console.error('Load error:', err);
        started = false;
        $('loadingContainer').innerHTML = `<div class="state-box"><i class="bi bi-exclamation-triangle" style="color:var(--rnd-red)"></i><h4>Could not load</h4><p>${esc(err.message || err)}</p><button class="btn-primary-custom" onclick="location.reload()">Retry</button></div>`;
    }
});
