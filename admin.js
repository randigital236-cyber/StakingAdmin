// ============================================================
// ADMIN PANEL - RND STAKING (v14)
// ============================================================
// v13 -> v14:
//  ✅ 2 admin emails (admin@rndstaking.com + randigital236@gmail.com), same as Firebase rules
//  ✅ Amounts show correct currency (USDT / RND) + wallet name (Deposit / Referral / RND) - no more "$" everywhere
//  ✅ NEW tabs: Swaps (kis wallet se kis wallet me) and Transfers (kisne kisko)
//  ✅ Firebase download kam: unused listeners removed, global transactions sirf last 50, tables 100-100 rows me
//  ✅ Bug fixes: tx.uid override, string-number crashes, withdrawal sync (permission-denied me beech me ruk jata tha),
//     admin adjustment currency (RND wallet ko USDT likh deta tha), debounce re-render
//  ✅ Withdraw approve/reject, wallet adjustment, top search, design: same as before
// ============================================================

import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";
import { getDatabase, ref, get, update, set, onValue, runTransaction, query, orderByChild, equalTo, limitToLast } from "firebase/database";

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

// ✅ Firebase rules me bhi yahi 2 email admin hain
const ADMIN_EMAILS = ['admin@rndstaking.com', 'randigital236@gmail.com'];
const isAdminEmail = (e) => ADMIN_EMAILS.includes(String(e || '').toLowerCase());
const BUMPER = 'bumper_referral_offer_2026';
const PAGE = 100; // table me ek baar me kitni rows

// ============================================================
// STATE
// ============================================================
let currentTab = 'dashboard';
let allUsers = {};
let allTransactions = [];
let allPackages = [];
let allSettings = { rate: 1.00 };
let isDataLoaded = false;
let dataListeners = {};
let activityFeed = [];
let seenActivityIds = new Set();
let previousSnapshot = { users: new Set(), packages: new Set(), transactions: new Set(), initialized: false };
let mobileAdjustUser = null;
let adjustSearchTimeout = null, topSearchTimeout = null, renderTimer = null;
const tabSearch = {}, tabLimit = {};
// ✅ Extra data sources (sirf latest records, limit ke saath) - jahan bhi naya transaction save ho, panel me dikhe
let globalTx = {}, rootW = {}, rootT = {}, rootD = {};
const srcInfo = {};
const EXT_LIMIT = 200;

function tsOf(t) {
    for (const k of ['timestamp', 'createdAt', 'date', 'time', 'requestedAt']) {
        const v = t[k];
        if (v === undefined || v === null || v === '') continue;
        if (typeof v === 'number') return v;
        const n = Number(v); if (isFinite(n) && n > 0) return n;
        const p = Date.parse(v); if (!isNaN(p)) return p;
    }
    return 0;
}

// ============================================================
// HELPERS
// ============================================================
function escapeHtml(t) { if (t === null || t === undefined) return ''; const d = document.createElement('div'); d.textContent = String(t); return d.innerHTML; }
function escapeAttr(t) { if (t === null || t === undefined) return ''; return String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
const fmtN = (v, cur) => num(v).toFixed(cur === 'RND' ? 4 : 2);
const fmtDate = (ts) => escapeHtml(new Date(num(ts)).toLocaleString('en-IN'));
const isRealUser = (u) => u && u.role !== 'admin' && !isAdminEmail(u.email);

const WALLET_LABELS = { depositWallet: 'Deposit Wallet', referralWallet: 'Referral Wallet', rndWallet: 'RND Wallet' };
const wl = (k) => k ? (WALLET_LABELS[k] || String(k)) : '';
const isSwapType = (t) => /swap|convert|exchange/i.test(String(t || ''));
const isTransferType = (t) => /^transfer/i.test(String(t || ''));
const DEBIT_TYPES = ['withdrawal', 'admin_debit', 'direct_offer_withdrawal', 'transfer_sent', 'package'];

function txWallet(tx) {
    return tx.walletType || tx.wallet || tx.toWallet || tx.fromWallet || tx.deductedFromWallet || tx.refundedToWallet || '';
}

// ✅ Sahi currency: RND wallet / release = RND, baaki USDT (ya tx me jo likha ho)
function txCurrency(tx) {
    const t = String(tx.type || '');
    if (txWallet(tx) === 'rndWallet') return 'RND';
    if (/release|package_completed/i.test(t)) return 'RND';
    const c = tx.currency || tx.token || tx.asset || tx.coin;
    if (c) { const u = String(c).toUpperCase(); return (u === 'USD' || u === 'USDT') ? 'USDT' : u; }
    return 'USDT';
}

function swapParts(tx) {
    const fromW = tx.fromWallet || tx.sourceWallet || '';
    const toW = tx.toWallet || tx.targetWallet || tx.destinationWallet || '';
    const guess = (w, d) => String(w === 'rndWallet' ? 'RND' : (w ? 'USDT' : d));
    const fromCur = String(tx.fromCurrency || tx.fromToken || guess(fromW, 'USDT')).toUpperCase();
    const toCur = String(tx.toCurrency || tx.toToken || guess(toW, 'RND')).toUpperCase();
    const fromAmt = tx.fromAmount ?? tx.usdtAmount ?? tx.amount ?? 0;
    const toAmt = tx.toAmount ?? tx.rndAmount ?? tx.receivedAmount ?? tx.outputAmount ?? 0;
    return { fromW, toW, fromCur, toCur, fromAmt, toAmt };
}

function amountCell(tx) {
    const t = String(tx.type || '');
    if (isSwapType(t)) {
        const s = swapParts(tx);
        return `<strong style="color:#a78bfa;">${fmtN(s.fromAmt, s.fromCur)} ${escapeHtml(s.fromCur)} → ${fmtN(s.toAmt, s.toCur)} ${escapeHtml(s.toCur)}</strong>` +
            ((s.fromW || s.toW) ? `<br><small style="color:#8899bb;">${escapeHtml(wl(s.fromW) || '?')} → ${escapeHtml(wl(s.toW) || '?')}</small>` : '');
    }
    const cur = txCurrency(tx);
    const debit = DEBIT_TYPES.includes(t);
    const w = wl(txWallet(tx));
    return `<strong style="color:${debit ? '#f87171' : '#2ecc71'};">${debit ? '-' : '+'}${fmtN(tx.amount, cur)} ${escapeHtml(cur)}</strong>` +
        (w ? `<br><small style="color:#8899bb;">${escapeHtml(w)}</small>` : '');
}

function amountText(tx) {
    if (isSwapType(tx.type)) { const s = swapParts(tx); return `${fmtN(s.fromAmt, s.fromCur)} ${s.fromCur} → ${fmtN(s.toAmt, s.toCur)} ${s.toCur}`; }
    const cur = txCurrency(tx);
    return `${fmtN(tx.amount, cur)} ${cur}`;
}

const statusOf = (s) => String(s || 'pending').toLowerCase();
const isDone = (s) => ['approved', 'completed', 'success', 'paid'].includes(s);
function statusBadge(s) {
    s = statusOf(s);
    if (s === 'pending') return '<span class="badge-pending">⏳ Pending</span>';
    if (isDone(s)) return '<span class="badge-approved">✅ Done</span>';
    return '<span class="badge-rejected">❌ Rejected</span>';
}

function showToast(message, type = 'success') {
    const c = document.getElementById('toastContainer'); if (!c) return;
    const toast = document.createElement('div');
    toast.className = `toast-custom ${type}`;
    const icon = type === 'success' ? 'bi-check-circle-fill text-success' : type === 'error' ? 'bi-exclamation-triangle-fill text-danger' : type === 'warning' ? 'bi-exclamation-triangle-fill text-warning' : 'bi-info-circle-fill text-info';
    toast.innerHTML = `<i class="bi ${icon}"></i><span class="toast-msg">${escapeHtml(message)}</span>`;
    c.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(100%)'; setTimeout(() => toast.remove(), 300); }, 5000);
}

window.copyAddress = function (address, label = 'Address', btn) {
    if (!address || address === 'N/A') { showToast('❌ No address to copy!', 'error'); return; }
    const clean = String(address).trim();
    const done = () => {
        if (btn) { const o = btn.innerHTML; btn.classList.add('copied'); btn.innerHTML = '<i class="bi bi-check-lg"></i> Copied!'; setTimeout(() => { btn.classList.remove('copied'); btn.innerHTML = o; }, 2000); }
        showToast(`✅ ${label} copied`, 'success');
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(clean).then(done).catch(() => { fallbackCopy(clean); done(); });
    else { fallbackCopy(clean); done(); }
};
function fallbackCopy(text) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { }
    document.body.removeChild(ta);
}

function relativeTime(ts) {
    if (!ts) return 'N/A';
    const d = Math.floor((Date.now() - ts) / 1000);
    if (d < 5) return 'Just now'; if (d < 60) return `${d} sec ago`; if (d < 3600) return `${Math.floor(d / 60)} min ago`;
    if (d < 86400) return `${Math.floor(d / 3600)} hr ago`; if (d < 2592000) return `${Math.floor(d / 86400)} days ago`;
    if (d < 31536000) return `${Math.floor(d / 2592000)} months ago`; return `${Math.floor(d / 31536000)} years ago`;
}

function getSponsorInfo(c, ownerMap) {
    const sUid = c.sponsorUid || c.referredByUid || null;
    if (sUid && ownerMap[sUid]) { const s = ownerMap[sUid]; return { uid: sUid, name: s.name || s.username || 'Unknown', username: s.username || 'N/A' }; }
    const legacy = c.referredBy || c.sponsor || null;
    if (legacy) {
        for (const oUid in ownerMap) {
            const o = ownerMap[oUid];
            if (String(legacy) === String(o.referralCode || '') || String(legacy) === String(o.username || '') || String(legacy) === String(oUid))
                return { uid: oUid, name: o.name || o.username || 'Unknown', username: o.username || 'N/A' };
        }
        return { uid: null, name: String(legacy), username: String(legacy) };
    }
    return null;
}

// Render ko debounce karo (live updates par bar-bar poora DOM na bane)
function safeRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
        const a = document.activeElement, box = document.getElementById('adminContent');
        if (a && ['INPUT', 'SELECT', 'TEXTAREA'].includes(a.tagName) && box && box.contains(a)) return;
        renderDashboard();
    }, 400);
}

// ============================================================
// AUTH
// ============================================================
document.getElementById('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const email = document.getElementById('adminEmail').value.trim();
    const password = document.getElementById('adminPasswordInput').value;
    const btn = document.getElementById('loginBtn'), errorDiv = document.getElementById('loginError');
    btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Logging in...';
    errorDiv.style.display = 'none';
    try { await signInWithEmailAndPassword(auth, email, password); }
    catch (error) {
        errorDiv.style.display = 'block'; errorDiv.textContent = '❌ ' + error.message;
        btn.disabled = false; btn.innerHTML = '<i class="bi bi-shield-lock me-2"></i>Login';
        showToast('❌ Login failed: ' + error.message, 'error');
    }
});
document.getElementById('logoutBtn').addEventListener('click', async function () {
    try { await signOut(auth); } catch (error) { showToast('❌ Logout error: ' + error.message, 'error'); }
});

onAuthStateChanged(auth, (user) => {
    if (user && !isAdminEmail(user.email)) { signOut(auth); showToast('❌ Unauthorized access!', 'error'); return; }
    if (user) {
        document.getElementById('passwordScreen').style.display = 'none';
        document.getElementById('mainNav').style.display = 'flex';
        document.getElementById('adminContent').style.display = 'block';
        document.getElementById('userEmail').textContent = user.email;
        document.getElementById('dbStatus').className = 'db-status loading';
        document.getElementById('dbStatus').innerHTML = '<i class="bi bi-database"></i> Authenticated';
        showToast('✅ Welcome Admin!', 'success');
        loadAdminPanel();
    } else {
        document.getElementById('passwordScreen').style.display = 'flex';
        document.getElementById('mainNav').style.display = 'none';
        document.getElementById('adminContent').style.display = 'none';
        document.getElementById('adminPasswordInput').value = '';
        document.getElementById('loginBtn').disabled = false;
        document.getElementById('loginBtn').innerHTML = '<i class="bi bi-shield-lock me-2"></i>Login';
        for (const k in dataListeners) if (dataListeners[k]) dataListeners[k]();
        dataListeners = {};
        allUsers = {}; allTransactions = []; allPackages = [];
        activityFeed = []; seenActivityIds.clear();
        previousSnapshot = { users: new Set(), packages: new Set(), transactions: new Set(), initialized: false };
        isDataLoaded = false; mobileAdjustUser = null;
    }
});

// ============================================================
// WITHDRAWAL - SAFE STATUS UPDATE (logic same as v13)
// ============================================================
async function updateWithdrawalStatusAtomic(uid, withdrawalId, newStatus, remark = '') {
    if (!withdrawalId) return { success: false, error: 'Missing withdrawalId' };
    if (!['approved', 'rejected'].includes(newStatus)) return { success: false, error: 'Invalid target status' };
    if (!uid) return await updateWithdrawalViaRecords('', withdrawalId, newStatus, remark);
    const userRef = ref(db, 'users/' + uid);
    const now = Date.now();
    try {
        const result = await runTransaction(userRef, (currentData) => {
            if (!currentData) return currentData;
            const transactions = currentData.transactions || {};
            let key = null, tx = null;
            for (const k in transactions) {
                const t = transactions[k];
                if (t && t.type === 'withdrawal' && t.withdrawalId === withdrawalId) { key = k; tx = { ...t }; break; }
            }
            if (!key || !tx) return;
            if (String(tx.status || 'pending').toLowerCase() !== 'pending') return;
            tx.status = newStatus; tx.updatedAt = now;
            if (remark) tx.remark = remark;
            if (newStatus === 'rejected' && tx.deducted === true && tx.deductedAmount) {
                const wallet = tx.deductedFromWallet || 'depositWallet';
                const amt = Number(tx.deductedAmount) || 0;
                if (amt > 0 && isFinite(amt)) {
                    currentData[wallet] = Math.round((Number(currentData[wallet] || 0) + amt) * 1e8) / 1e8;
                    tx.refunded = true; tx.refundedAt = now; tx.refundedAmount = amt; tx.refundedToWallet = wallet;
                }
            }
            tx.processedAt = now; tx.processedBy = 'admin'; tx.isFinalized = true;
            transactions[key] = tx;
            return { ...currentData, transactions };
        });
        if (result.committed) { await syncWithdrawalAcrossLocations(withdrawalId, newStatus, remark); return { success: true }; }
        const snap = await get(userRef);
        const txs = snap.exists() ? (snap.val().transactions || {}) : {};
        const found = Object.values(txs).find(t => t && t.type === 'withdrawal' && t.withdrawalId === withdrawalId);
        if (found) return { success: false, error: `Already processed (current status: ${found.status})` };
        // user ke andar record nahi => withdrawals / transactions node wale record se process karo
        return await updateWithdrawalViaRecords(uid, withdrawalId, newStatus, remark);
    } catch (err) {
        console.error('Withdrawal status update error:', err);
        return { success: false, error: err.message || 'Transaction failed' };
    }
}

// ✅ Jab withdrawal record users/<uid>/transactions me na ho (sirf withdrawals / transactions node me ho)
async function updateWithdrawalViaRecords(uid, wid, newStatus, remark) {
    const found = [];
    for (const path of ['withdrawals', 'transactions']) {
        try {
            const s = await get(query(ref(db, path), orderByChild('withdrawalId'), equalTo(wid)));
            s.forEach(c => { found.push({ path: path + '/' + c.key, ref: c.ref }); });
        } catch (e) { console.warn('find record:', path, e.message); }
    }
    try {
        const s = await get(ref(db, 'withdrawals/' + wid));
        if (s.exists() && !found.some(f => f.path === 'withdrawals/' + wid)) found.push({ path: 'withdrawals/' + wid, ref: s.ref });
    } catch (e) { }
    if (!found.length) return { success: false, error: 'Withdrawal not found' };
    const primary = found.find(f => f.path.startsWith('withdrawals/')) || found[0];
    const now = Date.now();
    let info = null;
    const res = await runTransaction(primary.ref, (cur) => {
        if (!cur) return cur;
        if (String(cur.status || 'pending').toLowerCase() !== 'pending') return;
        info = { deducted: cur.deducted === true, amt: Number(cur.deductedAmount) || 0, wallet: cur.deductedFromWallet || 'depositWallet', uid: cur.uid || cur.userId || uid };
        const next = { ...cur, status: newStatus, updatedAt: now, processedAt: now, processedBy: 'admin', isFinalized: true };
        if (remark) next.remark = remark;
        return next;
    });
    if (!res.committed || !info) return { success: false, error: 'Already processed (ya record badal gaya)' };

    let note = '';
    if (newStatus === 'rejected') {
        if (info.deducted && !info.uid) { await update(primary.ref, { status: 'pending', isFinalized: null, processedAt: null, processedBy: null }).catch(() => { }); return { success: false, error: 'User UID record me nahi mila, withdrawal pending hi rakha gaya' }; }
        if (info.deducted && info.amt > 0 && isFinite(info.amt)) {
            try {
                const r2 = await runTransaction(ref(db, `users/${info.uid}/${info.wallet}`), (b) => Math.round((Number(b || 0) + info.amt) * 1e8) / 1e8);
                if (!r2.committed) throw new Error('refund not committed');
                await update(primary.ref, { refunded: true, refundedAt: now, refundedAmount: info.amt, refundedToWallet: info.wallet });
            } catch (e) {
                // refund fail => withdrawal wapas pending (retry ho sake)
                await update(primary.ref, { status: 'pending', isFinalized: null, processedAt: null, processedBy: null }).catch(() => { });
                return { success: false, error: 'Refund fail hua, withdrawal pending hi rakha gaya: ' + e.message };
            }
        } else {
            note = '⚠️ Rejected, par refund ki detail record me nahi mili - Users tab se manual credit karein.';
        }
    }
    await syncWithdrawalAcrossLocations(wid, newStatus, remark);
    return { success: true, note };
}

// ✅ Pehle poore nodes download hote the; ab indexed query (sirf wahi 1 record). Ek jagah fail ho to doosri nahi rukti.
async function syncWithdrawalAcrossLocations(withdrawalId, newStatus, remark) {
    const now = Date.now();
    for (const path of ['withdrawals', 'transactions']) {
        try {
            const snap = await get(query(ref(db, path), orderByChild('withdrawalId'), equalTo(withdrawalId)));
            if (!snap.exists()) continue;
            const up = {};
            snap.forEach(c => { up[c.key + '/status'] = newStatus; up[c.key + '/updatedAt'] = now; if (remark) up[c.key + '/remark'] = remark; });
            await update(ref(db, path), up);
        } catch (err) { console.warn('Sync warning (non-critical):', path, err.message); }
    }
}

// ============================================================
// ADMIN ADJUSTMENT
// ============================================================
async function processAdminAdjustment(uid, walletType, amount, type, description, remark = '') {
    if (!uid) return { success: false, error: 'Missing user' };
    if (!['depositWallet', 'referralWallet', 'rndWallet'].includes(walletType)) return { success: false, error: 'Invalid wallet type' };
    if (!['credit', 'debit'].includes(type)) return { success: false, error: 'Invalid type' };
    const numAmount = Number(amount);
    if (!isFinite(numAmount) || numAmount <= 0) return { success: false, error: 'Amount must be a positive finite number' };
    const cleanAmount = Math.round(numAmount * 1e8) / 1e8;
    const userRef = ref(db, 'users/' + uid);
    const now = Date.now();
    const txId = 'tx_adj_' + now + '_' + Math.random().toString(36).substr(2, 8);
    const currency = walletType === 'rndWallet' ? 'RND' : 'USDT'; // ✅ pehle hamesha USDT likhta tha
    try {
        let audit = null;
        const result = await runTransaction(userRef, (cur) => {
            if (!cur) return cur;
            const bal = Number(cur[walletType] || 0), clean = isFinite(bal) ? bal : 0;
            const nb = Math.round((type === 'credit' ? clean + cleanAmount : clean - cleanAmount) * 1e8) / 1e8;
            if (nb < 0) return;
            audit = {
                txId, type: type === 'credit' ? 'admin_credit' : 'admin_debit', walletType, amount: cleanAmount,
                oldBalance: clean, newBalance: nb, currency, timestamp: now, date: new Date().toDateString(),
                status: 'completed', description: description || (type === 'credit' ? 'Admin Credit' : 'Admin Debit'),
                remark, performedBy: 'admin', source: 'admin_panel'
            };
            const transactions = cur.transactions || {};
            transactions[txId] = audit;
            return { ...cur, [walletType]: nb, transactions };
        });
        if (!result.committed) {
            const snap = await get(userRef);
            if (!snap.exists()) return { success: false, error: 'User not found' };
            const bal = Number(snap.val()[walletType] || 0);
            if (type === 'debit' && bal < cleanAmount) return { success: false, error: `Insufficient balance. Available: ${bal.toFixed(2)} ${currency}` };
            return { success: false, error: 'Transaction not committed' };
        }
        try { await update(ref(db, `admin/audit_log/${txId}`), audit); } catch (e) { console.warn('Audit log write failed (non-critical):', e.message); }
        return { success: true, txId, newBalance: audit?.newBalance };
    } catch (error) { console.error('Admin adjustment error:', error); return { success: false, error: error.message }; }
}

// ============================================================
// REALTIME LISTENERS  (✅ sirf zaroori data)
// ============================================================
function setupRealtimeListeners() {
    for (const k in dataListeners) if (dataListeners[k]) dataListeners[k]();
    dataListeners = {};

    // users: sab tabs ka base data (yahi sabse bada node hai)
    dataListeners.users = onValue(ref(db, 'users'), (snap) => {
        const nu = snap.exists() ? snap.val() : {};
        detectActivityFromUsers(nu);
        allUsers = nu;
        srcInfo.users = { ok: true };
        rebuildTransactions();
        if (isDataLoaded) safeRender();
    }, (e) => { srcInfo.users = { ok: false, error: e.message }; console.error('Users listener error:', e); showToast('⚠️ Error loading users: ' + e.message, 'error'); });

    // baaki sources: sirf latest records (limit) - kam download, par naya data kahin bhi save ho to dikh jaye
    const watch = (name, q, setter) => {
        dataListeners[name] = onValue(q, (snap) => {
            setter(snap.exists() ? snap.val() : {});
            srcInfo[name] = { ok: true };
            rebuildTransactions();
            if (isDataLoaded) safeRender();
        }, (e) => { srcInfo[name] = { ok: false, error: e.message }; console.error(name + ' listener error:', e); showToast(`⚠️ ${name} load error: ${e.message}`, 'error'); });
    };
    watch('transactions', query(ref(db, 'transactions'), orderByChild('timestamp'), limitToLast(EXT_LIMIT)), (v) => { globalTx = v; });
    watch('withdrawals', query(ref(db, 'withdrawals'), limitToLast(EXT_LIMIT)), (v) => { rootW = v; });
    watch('transfers', query(ref(db, 'transfers'), limitToLast(EXT_LIMIT)), (v) => { rootT = v; });
    watch('deposits', query(ref(db, 'deposits'), orderByChild('timestamp'), limitToLast(EXT_LIMIT)), (v) => { rootD = v; });

    dataListeners.settings = onValue(ref(db, 'settings'), (snap) => {
        allSettings = snap.exists() ? snap.val() : { rate: 1.00 };
        if (isDataLoaded) {
            const ri = document.getElementById('rndRate'), rd = document.getElementById('currentRateDisplay');
            if (ri && allSettings.rate) { ri.value = allSettings.rate; if (rd) rd.textContent = allSettings.rate; }
            safeRender();
        }
    });

    document.getElementById('dbStatus').className = 'db-status connected';
    document.getElementById('dbStatus').innerHTML = '<i class="bi bi-database"></i> Connected';
}

function txKeys(t, uid) {
    const k = [];
    if (t.withdrawalId) k.push('w:' + t.withdrawalId);
    k.push(`${uid}|${t.txId || t.id}`);
    k.push(`${uid}|${t.type}|${num(t.amount)}|${t.timestamp}`);
    return k;
}

// Sab sources ko milakar ek list (duplicate hata kar). users ke andar wala record pehle, baaki sirf jo wahan na ho.
function rebuildTransactions() {
    const out = [], seen = new Set();
    allPackages = [];
    for (const uid in allUsers) {
        const user = allUsers[uid];
        if (!isRealUser(user)) continue;
        const txs = user.transactions || {};
        // id/uid/user spread ke BAAD set hote hain (tx ke andar uid field ho to galat user nahi banta)
        for (const id in txs) {
            const t = { ...txs[id], id, uid, user, _src: 'user' };
            t.timestamp = tsOf(t);
            txKeys(t, uid).forEach(k => seen.add(k));
            out.push(t);
        }
        const pkgs = user.packages || {};
        for (const id in pkgs) allPackages.push({ ...pkgs[id], id, uid, user });
    }
    const addExt = (map, src, defType) => {
        for (const key in map) {
            const r = map[key];
            if (!r || typeof r !== 'object') continue;
            const uid = r.uid || r.userId || r.userUid || r.fromUid || r.senderUid || '';
            if (allUsers[uid] && !isRealUser(allUsers[uid])) continue;
            const t = { ...r, id: key, uid, user: allUsers[uid] || null, _src: src, _key: key };
            if (!t.type && defType) t.type = defType;
            t.timestamp = tsOf(t);
            const keys = txKeys(t, uid);
            if (keys.some(k => seen.has(k))) continue;
            keys.forEach(k => seen.add(k));
            out.push(t);
        }
    };
    addExt(rootW, 'withdrawals', 'withdrawal');
    addExt(globalTx, 'transactions', '');
    addExt(rootT, 'transfers', 'transfer_sent');
    addExt(rootD, 'deposits', 'deposit');
    out.sort((a, b) => num(b.timestamp) - num(a.timestamp));
    allTransactions = out;
    allPackages.sort((a, b) => num(b.timestamp) - num(a.timestamp));

    // jo records sirf extra sources me hain unki live-activity entry
    for (const t of out) {
        if (t._src === 'user') continue;
        const k = `gx_${t._src}_${t._key}`;
        if (previousSnapshot.transactions.has(k)) continue;
        previousSnapshot.transactions.add(k);
        if (previousSnapshot.initialized) processTransactionForActivity(t, t.user || { name: 'Unknown' }, t.uid || 'x', t._key);
    }
}

function diagHtml() {
    const maps = { transactions: globalTx, withdrawals: rootW, transfers: rootT, deposits: rootD };
    const embedded = allTransactions.filter(t => t._src === 'user');
    const newest = (arr) => arr.reduce((m, t) => Math.max(m, num(t.timestamp)), 0);
    const chip = (label, count, latest, info) => {
        const bad = info && info.ok === false;
        const col = bad ? '#f87171' : '#2ecc71';
        return `<span style="display:inline-block;margin:2px 6px 2px 0;padding:3px 10px;border-radius:12px;font-size:0.72rem;background:rgba(255,255,255,0.04);border:1px solid ${col}55;color:${col};">${escapeHtml(label)}: ${bad ? 'ERROR ' + escapeHtml(info.error || '') : count + ' · ' + (latest ? escapeHtml(relativeTime(latest)) : '—')}</span>`;
    };
    let html = chip('users/transactions', embedded.length, newest(embedded), srcInfo.users);
    let extNewest = 0;
    for (const n in maps) {
        const arr = Object.values(maps[n]).map(v => ({ timestamp: v && typeof v === 'object' ? tsOf(v) : 0 }));
        const nw = newest(arr); extNewest = Math.max(extNewest, nw);
        html += chip(n, arr.length, nw, srcInfo[n]);
    }
    const warn = (extNewest - newest(embedded) > 3600000)
        ? '<div style="color:#fbbf24;font-size:0.75rem;margin-top:4px;">⚠️ Users ke andar naye transactions save nahi ho rahe, isliye baaki sources se dikha rahe hain.</div>' : '';
    return `<div class="card-glass mb-3" style="padding:0.8rem 1rem;"><div style="font-size:0.72rem;color:#8899bb;margin-bottom:4px;">📡 Data sources (count · latest entry)</div>${html}${warn}</div>`;
}

// ============================================================
// ACTIVITY
// ============================================================
function pushActivity(a) {
    if (seenActivityIds.has(a.id)) return;
    seenActivityIds.add(a.id);
    activityFeed.unshift(a);
    if (activityFeed.length > 300) activityFeed.splice(300).forEach(x => seenActivityIds.delete(x.id));
}
const nameOf = (u) => escapeHtml((u && (u.name || u.username)) || 'Unknown');

function detectActivityFromUsers(newUsers) {
    for (const uid in newUsers) {
        const u = newUsers[uid];
        if (!isRealUser(u)) continue;
        const userKey = `user_${uid}`;
        if (!previousSnapshot.users.has(userKey)) {
            previousSnapshot.users.add(userKey);
            if (previousSnapshot.initialized) {
                const sponsor = getSponsorInfo(u, newUsers);
                pushActivity({ id: userKey, type: 'user', icon: 'bi-person-plus-fill', title: 'New User Registered',
                    desc: `<strong>${nameOf(u)}</strong> joined the platform` + (sponsor ? ` · Referred by <strong style="color:#60a5fa;">${escapeHtml(sponsor.name)}</strong>` : ''),
                    user: u, sponsor, uid, timestamp: u.createdAt || u.joinedAt || Date.now(), status: 'completed' });
            }
        }
        const pkgs = u.packages || {};
        for (const pkgId in pkgs) {
            const pkg = pkgs[pkgId], pkgKey = `pkg_${uid}_${pkgId}`;
            if (!previousSnapshot.packages.has(pkgKey)) {
                previousSnapshot.packages.add(pkgKey);
                if (previousSnapshot.initialized) {
                    pushActivity({ id: pkgKey, type: 'package', icon: 'bi-box-seam-fill', title: 'Package Purchased',
                        desc: `<strong>${nameOf(u)}</strong> purchased ${escapeHtml(pkg.planName || 'a package')}`,
                        user: u, uid, amountText: `${fmtN(pkg.usdtAmount, 'USDT')} USDT`, amountType: 'credit', refId: pkgId,
                        timestamp: pkg.purchaseDate || pkg.createdAt || Date.now(), status: pkg.status || 'active' });
                }
            }
        }
        const txs = u.transactions || {};
        for (const txId in txs) {
            const txKey = `tx_${uid}_${txId}`;
            if (!previousSnapshot.transactions.has(txKey)) {
                previousSnapshot.transactions.add(txKey);
                if (previousSnapshot.initialized) processTransactionForActivity(txs[txId], u, uid, txId);
            }
        }
    }
}

const ACT = {
    deposit: ['bi-arrow-down-circle-fill', 'Deposit Made', 'credit', 'deposit'],
    withdrawal: ['bi-arrow-up-circle-fill', 'Withdrawal Requested', 'debit', 'withdrawal'],
    admin_credit: ['bi-plus-circle-fill', 'Admin Credit', 'credit', 'admin'],
    admin_debit: ['bi-dash-circle-fill', 'Admin Debit', 'debit', 'admin'],
    direct_offer_withdrawal: ['bi-gift-fill', 'Direct Offer Withdrawal', 'debit', 'direct-offer'],
    package: ['bi-box-seam-fill', 'Package Purchase', 'debit', 'package'],
    package_completed: ['bi-check-circle-fill', 'Package Completed', 'credit', 'reward'],
    referral_bonus: ['bi-gift-fill', 'Referral Bonus', 'credit', 'reward'],
    referral_commission: ['bi-people-fill', 'Referral Commission', 'credit', 'reward'],
    level_commission: ['bi-people-fill', 'Team Commission', 'credit', 'reward'],
    team_commission: ['bi-people-fill', 'Team Commission', 'credit', 'reward'],
    direct_commission: ['bi-people-fill', 'Direct Referral Commission', 'credit', 'reward'],
    daily_release: ['bi-clock-history', 'Daily Release', 'credit', 'release']
};

function processTransactionForActivity(tx, user, uid, txId) {
    if (!tx) return;
    const type0 = String(tx.type || '');
    let icon = 'bi-receipt', title = 'Transaction', amountType = null, type = 'reward';
    let desc = `<strong>${nameOf(user)}</strong> — ${escapeHtml(type0 || 'tx')}`;

    if (isSwapType(type0)) {
        const s = swapParts(tx);
        icon = 'bi-arrow-left-right'; title = 'Swap'; type = 'admin'; amountType = 'credit';
        desc = `<strong>${nameOf(user)}</strong> swapped ${escapeHtml(s.fromCur)} → ${escapeHtml(s.toCur)}` + ((s.fromW || s.toW) ? ` · ${escapeHtml(wl(s.fromW) || '?')} → ${escapeHtml(wl(s.toW) || '?')}` : '');
    } else if (isTransferType(type0)) {
        if (/received|in$/i.test(type0)) return; // sender ki entry hi kaafi hai (duplicate se bachne ke liye)
        const o = counterparty(tx, true);
        icon = 'bi-send-fill'; title = 'Transfer'; type = 'deposit'; amountType = 'debit';
        desc = `<strong>${nameOf(user)}</strong> sent to <strong style="color:#60a5fa;">${escapeHtml(o.name)}</strong>` + (wl(txWallet(tx)) ? ` · ${escapeHtml(wl(txWallet(tx)))}` : '');
    } else if (ACT[type0] || /release/i.test(type0)) {
        [icon, title, amountType, type] = ACT[type0] || ACT.daily_release;
        if (/commission|bonus/.test(type0)) {
            const from = tx.fromName || tx.fromUsername || tx.fromUid || 'a user';
            const lvl = tx.level || tx.referralLevel;
            desc = `<strong>${nameOf(user)}</strong> received ${escapeHtml(title.toLowerCase())} from <strong style="color:#fbbf24;">${escapeHtml(String(from))}</strong>${lvl ? ` (L${escapeHtml(String(lvl))})` : ''}`;
        } else if (/release/i.test(type0)) {
            desc = `<strong>${nameOf(user)}</strong> received daily release${tx.day ? ` · Day ${escapeHtml(String(tx.day))}` : ''}`;
            if (statusOf(tx.status) === 'pending' || /pending/i.test(type0)) title = 'Pending Release';
        }
    }
    pushActivity({ id: `tx_${uid}_${txId}`, type, icon, title, desc, user, uid, amountText: amountText(tx), amountType,
        refId: tx.withdrawalId || txId, timestamp: tx.timestamp || Date.now(), status: tx.status || 'completed' });
}

// ============================================================
// LOAD PANEL
// ============================================================
async function loadAdminPanel() {
    try {
        setupRealtimeListeners();
        await new Promise((resolve) => {
            let attempts = 0;
            const check = () => {
                attempts++;
                if (Object.keys(allUsers).length > 0 || attempts > 15) { isDataLoaded = true; previousSnapshot.initialized = true; resolve(); }
                else setTimeout(check, 500);
            };
            check();
        });
        renderDashboard();
    } catch (error) {
        console.error('Error loading admin:', error);
        document.getElementById('adminContent').innerHTML = `<div class="text-center py-5"><i class="bi bi-exclamation-triangle text-danger fs-1 d-block mb-3"></i><h4>Error Loading Panel</h4><p class="text-muted">${escapeHtml(error.message || 'Please check your connection.')}</p><button class="btn btn-primary-custom mt-3" onclick="location.reload()">Refresh</button></div>`;
    }
}

function computeStats() {
    let totalUsers = 0, dep = 0, rnd = 0, locked = 0, refs = 0, refW = 0;
    for (const k in allUsers) {
        const u = allUsers[k];
        if (!isRealUser(u)) continue;
        totalUsers++; rnd += num(u.rndWallet); locked += num(u.lockedRND); dep += num(u.depositWallet); refs += num(u.totalReferrals); refW += num(u.referralWallet);
    }
    return { totalUsers, totalDepositWallet: dep, totalRNDWallet: rnd, totalLockedRND: locked, totalReferrals: refs, totalReferralWallet: refW };
}

function countByType() {
    const c = { pw: 0, pd: 0, swaps: 0, transfers: 0 };
    for (const tx of allTransactions) {
        const s = statusOf(tx.status);
        if (tx.type === 'withdrawal' && s === 'pending') c.pw++;
        if (tx.type === 'deposit' && s === 'pending') c.pd++;
        if (isSwapType(tx.type)) c.swaps++;
        if (isTransferType(tx.type) && !/received|in$/i.test(tx.type)) c.transfers++;
    }
    return c;
}

// ============================================================
// RENDER DASHBOARD
// ============================================================
function renderDashboard() {
    const stats = computeStats(), rate = allSettings.rate || 1.00, cnt = countByType();
    const tab = (id, icon, label, badge) => `<li class="nav-item"><a class="nav-link ${currentTab === id ? 'active' : ''}" onclick="switchTab('${id}')"><i class="bi ${icon}"></i> ${label}${badge || ''}</a></li>`;
    const dep = allTransactions.filter(t => t.type === 'deposit');
    const depSum = dep.filter(t => statusOf(t.status) !== 'rejected').reduce((s, t) => s + num(t.amount), 0);

    document.getElementById('adminContent').innerHTML = `
        <div class="row g-4">
            <div class="col-12">
                <div class="user-search-section">
                    <div class="section-title"><i class="bi bi-search"></i> Search User
                        <span class="text-muted small" style="font-weight:400;font-size:0.75rem;margin-left:auto;">Name, Username, Email ya UID se</span></div>
                    <div class="user-search-input-wrap"><i class="bi bi-search search-icon"></i>
                        <input type="text" id="userSearchInput" placeholder="Type user name, username, email or UID..." oninput="handleTopSearch(this.value)"></div>
                    <div class="search-results-list" id="userSearchResults"></div>
                </div>
            </div>
            <div class="col-12">
                <div class="d-flex flex-wrap justify-content-between align-items-center">
                    <h4 class="fw-bold"><i class="bi bi-shield-lock text-success me-2"></i>Admin Dashboard</h4>
                    <span class="text-muted small">${escapeHtml(new Date().toLocaleString('en-IN'))}</span>
                </div><hr class="border-secondary">
            </div>
            <div class="col-12">
                <div class="quick-nav-section"><span class="quick-nav-label"><i class="bi bi-lightning-charge-fill"></i> Quick Access:</span>
                    <a href="rank-reward-admin.html" class="btn-rank-reward"><i class="bi bi-trophy-fill"></i> Rank Reward</a>
                    <a href="direct-offer-admin.html" class="btn-direct-offer"><i class="bi bi-gift-fill"></i> Direct Offer</a></div>
            </div>
            <div class="col-12"><div class="row g-3">
                <div class="col-md-2 col-4"><div class="stat-card"><div class="stat-icon green"><i class="bi bi-people"></i></div><div class="stat-number">${stats.totalUsers}</div><div class="stat-label">Total Users</div></div></div>
                <div class="col-md-2 col-4"><div class="stat-card"><div class="stat-icon blue"><i class="bi bi-arrow-down-circle"></i></div><div class="stat-number">${dep.length}</div><div class="stat-label">Total Deposits</div></div></div>
                <div class="col-md-2 col-4"><div class="stat-card"><div class="stat-icon orange"><i class="bi bi-arrow-up-circle"></i></div><div class="stat-number">${allTransactions.filter(t => t.type === 'withdrawal').length}</div><div class="stat-label">Withdrawals</div></div></div>
                <div class="col-md-3 col-6"><div class="stat-card"><div class="stat-icon purple"><i class="bi bi-cash-stack"></i></div><div class="stat-number">${depSum.toFixed(2)}</div><div class="stat-label">Total Deposited (USDT)</div></div></div>
                <div class="col-md-3 col-6"><div class="stat-card"><div class="stat-icon" style="background:rgba(251,191,36,0.12);color:#fbbf24;"><i class="bi bi-currency-dollar"></i></div><div class="stat-number" style="color:#fbbf24;">${escapeHtml(String(rate))}</div><div class="stat-label">RND Rate (USDT)</div></div></div>
            </div></div>
            <div class="col-12"><div class="row g-3">
                <div class="col-md-3 col-6"><div class="stat-card"><div class="stat-icon" style="background:rgba(46,204,113,0.12);color:#2ecc71;"><i class="bi bi-wallet2"></i></div><div class="stat-number" style="color:#2ecc71;">${stats.totalDepositWallet.toFixed(2)}</div><div class="stat-label">Deposit Wallet (USDT)</div></div></div>
                <div class="col-md-3 col-6"><div class="stat-card"><div class="stat-icon" style="background:rgba(244,114,182,0.12);color:#f472b6;"><i class="bi bi-people-fill"></i></div><div class="stat-number" style="color:#f472b6;">${stats.totalReferralWallet.toFixed(2)}</div><div class="stat-label">Referral Wallet (USDT)</div></div></div>
                <div class="col-md-3 col-6"><div class="stat-card"><div class="stat-icon" style="background:rgba(96,165,250,0.12);color:#60a5fa;"><i class="bi bi-coin"></i></div><div class="stat-number" style="color:#60a5fa;">${stats.totalRNDWallet.toFixed(2)}</div><div class="stat-label">RND Wallet (RND)</div></div></div>
                <div class="col-md-3 col-6"><div class="stat-card"><div class="stat-icon" style="background:rgba(167,139,250,0.12);color:#a78bfa;"><i class="bi bi-lock"></i></div><div class="stat-number" style="color:#a78bfa;">${stats.totalLockedRND.toFixed(2)}</div><div class="stat-label">Locked RND</div></div></div>
            </div></div>
            <div class="col-12">
                <ul class="nav nav-tabs-custom" style="border-bottom:1px solid rgba(46,204,113,0.1);margin-bottom:20px;flex-wrap:wrap;">
                    ${tab('dashboard', 'bi-speedometer2', 'Dashboard')}
                    ${tab('activity', 'bi-activity', 'Live Activity', activityFeed.length ? `<span class="tab-count-badge">${activityFeed.length}</span>` : '')}
                    ${tab('withdrawals', 'bi-arrow-up-circle', 'Withdrawals', cnt.pw ? `<span class="tab-count-badge pending">${cnt.pw}</span>` : '')}
                    ${tab('deposits', 'bi-arrow-down-circle', 'Deposits', cnt.pd ? `<span class="tab-count-badge pending">${cnt.pd}</span>` : '')}
                    ${tab('swaps', 'bi-arrow-left-right', 'Swaps', cnt.swaps ? `<span class="tab-count-badge">${cnt.swaps}</span>` : '')}
                    ${tab('transfers', 'bi-send', 'Transfers', cnt.transfers ? `<span class="tab-count-badge">${cnt.transfers}</span>` : '')}
                    ${tab('users', 'bi-people', `Users (${stats.totalUsers})`)}
                    ${tab('packages', 'bi-box-seam', `Packages (${allPackages.length})`)}
                    ${tab('settings', 'bi-gear', 'Settings')}
                </ul>
            </div>
            <div class="col-12">${renderCurrentTab()}</div>
        </div>`;

    setTimeout(() => {
        const sf = document.getElementById('settingsForm');
        if (sf) sf.addEventListener('submit', async (e) => { e.preventDefault(); await saveSettings(); });
        const af = document.getElementById('adminAdjustForm');
        if (af) af.onsubmit = window.handleAdminAdjustment;
    }, 300);
}

function renderCurrentTab() {
    switch (currentTab) {
        case 'dashboard': return renderDashboardTab();
        case 'activity': return renderActivityTab();
        case 'users': return renderUsersTab();
        case 'settings': return renderSettingsTab();
        default: return listCard(currentTab);
    }
}

// ============================================================
// GENERIC LIST (search + "Show more" => kam DOM, kam load)
// ============================================================
const LIST_META = {
    withdrawals: ['Withdrawals', 'bi-arrow-up-circle'], deposits: ['Deposits', 'bi-arrow-down-circle'],
    swaps: ['Swaps', 'bi-arrow-left-right'], transfers: ['Transfers', 'bi-send'],
    users: ['All Users', 'bi-people'], packages: ['All Packages', 'bi-box-seam']
};
const limitOf = (t) => tabLimit[t] || PAGE;
function refreshTable(tab) { const w = document.getElementById('tblWrap'); if (w) w.innerHTML = builders[tab](); }
window.tabSearchInput = function (tab, v) { tabSearch[tab] = String(v || '').trim().toLowerCase(); tabLimit[tab] = PAGE; refreshTable(tab); };
window.showMore = function (tab) { tabLimit[tab] = limitOf(tab) + PAGE; refreshTable(tab); };
const moreBtn = (tab, total, shown) => total > shown ? `<div class="text-center mt-3"><button class="btn btn-sm" style="background:rgba(46,204,113,0.12);color:#2ecc71;border:1px solid rgba(46,204,113,0.25);" onclick="showMore('${tab}')">Show more (${total - shown} left)</button></div>` : '';
const matches = (tab, blob) => { const q = tabSearch[tab]; return !q || String(blob).toLowerCase().includes(q); };
const userBlob = (u, uid) => `${u?.name || ''} ${u?.username || ''} ${u?.email || ''} ${uid || ''}`;
const userCell = (u) => `<strong>${escapeHtml((u && u.name) || 'Unknown')}</strong><br><small style="color:#556688;">@${escapeHtml((u && u.username) || 'N/A')}</small>`;

function listCard(tab) {
    const [title, icon] = LIST_META[tab] || [tab, 'bi-list'];
    return `<div class="card-glass">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div class="card-title" style="margin-bottom:0;"><i class="bi ${icon} text-success me-2"></i>${escapeHtml(title)}</div>
            <input type="text" class="search-box" placeholder="Search user, amount, id..." value="${escapeAttr(tabSearch[tab] || '')}" oninput="tabSearchInput('${tab}', this.value)">
        </div><div id="tblWrap">${builders[tab]()}</div></div>`;
}

const emptyBox = (msg) => `<div class="no-data"><i class="bi bi-inbox"></i><p>${escapeHtml(msg)}</p></div>`;
const tableWrap = (head, rows, tab, total, shown) => `<div class="small text-muted mb-2">${total} records</div><div class="table-responsive"><table class="table table-custom"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${moreBtn(tab, total, shown)}`;
const rawBtn = (uid, id) => `<button class="btn btn-sm" style="background:rgba(96,165,250,0.12);color:#60a5fa;border:1px solid rgba(96,165,250,0.2);" title="All fields" onclick="showTxRaw('${escapeAttr(uid)}','${escapeAttr(id)}')"><i class="bi bi-braces"></i></button>`;

window.showTxRaw = function (uid, id) {
    const tx = allUsers[uid]?.transactions?.[id];
    alert(tx ? `Transaction ${id}\nUser: ${allUsers[uid]?.name || ''} (${uid})\n\n${JSON.stringify(tx, null, 2)}` : 'Not found');
};

// counterparty (transfer me doosra bandaa)
function whoIs(uid, ...names) {
    const u = uid ? allUsers[uid] : null;
    if (u) return { name: u.name || u.username || 'Unknown', username: u.username || '', uid };
    const nm = names.find(Boolean);
    return { name: nm ? String(nm) : 'Unknown', username: '', uid: uid || '' };
}
function counterparty(tx, sent) {
    return sent
        ? whoIs(tx.toUid || tx.receiverUid || tx.recipientUid || tx.toUserId, tx.toName || tx.toUsername || tx.receiverName || tx.recipientName || tx.recipientUsername || tx.to)
        : whoIs(tx.fromUid || tx.senderUid || tx.fromUserId, tx.fromName || tx.fromUsername || tx.senderName || tx.from);
}

const builders = {
    withdrawals() {
        const seen = new Set(), all = [];
        for (const tx of allTransactions) {
            if (tx.type !== 'withdrawal' && tx.type !== 'direct_offer_withdrawal') continue;
            const wid = tx.withdrawalId || tx.id;
            if (seen.has(wid)) continue; seen.add(wid);
            all.push({ ...tx, withdrawalId: wid });
        }
        const list = all.filter(w => matches('withdrawals', `${userBlob(w.user, w.uid)} ${w.walletAddress || w.wallet || ''} ${w.withdrawalId} ${w.amount}`));
        if (!list.length) return emptyBox('No withdrawals found.');
        const shown = list.slice(0, limitOf('withdrawals'));
        const rows = shown.map((w, i) => {
            const status = statusOf(w.status), isDO = w.type === 'direct_offer_withdrawal';
            const addr = w.walletAddress || w.wallet || '';
            const addrHtml = addr ? `<div class="wallet-cell"><span class="addr" title="${escapeAttr(addr)}">${escapeHtml(addr)}</span><button class="btn-copy" data-addr="${escapeAttr(addr)}" onclick="event.stopPropagation(); copyAddress(this.dataset.addr,'Wallet', this)"><i class="bi bi-clipboard"></i></button></div>` : '<span style="color:#556688;font-size:0.75rem;">No address</span>';
            const cur = txCurrency(w);
            return `<tr><td>${i + 1}</td><td>${userCell(w.user)}</td>
                <td>${isDO ? '<span style="color:#f59e0b;font-size:0.75rem;"><i class="bi bi-gift"></i> Direct Offer</span>' : '<span style="color:#2ecc71;font-size:0.75rem;">Regular</span>'}</td>
                <td><strong style="color:#fbbf24;">${fmtN(w.amount, cur)} ${escapeHtml(cur)}</strong>${wl(w.deductedFromWallet) ? `<br><small style="color:#8899bb;">${escapeHtml(wl(w.deductedFromWallet))}</small>` : ''}</td>
                <td>${addrHtml}</td><td style="font-size:0.8rem;color:#8899bb;">${fmtDate(w.timestamp)}</td><td>${statusBadge(status)}</td>
                <td>${status === 'pending' && !isDO ? `<button class="btn btn-success-custom btn-sm me-1" data-uid="${escapeAttr(w.uid)}" data-wid="${escapeAttr(w.withdrawalId || '')}" onclick="approveWithdrawal(this.dataset.uid, this.dataset.wid)"><i class="bi bi-check-lg"></i></button><button class="btn btn-danger-custom btn-sm" data-uid="${escapeAttr(w.uid)}" data-wid="${escapeAttr(w.withdrawalId || '')}" onclick="rejectWithdrawal(this.dataset.uid, this.dataset.wid)"><i class="bi bi-x-lg"></i></button>` : isDO ? '<span style="color:#f59e0b;font-size:0.7rem;">Manage in Direct Offer page</span>' : '<span style="color:#34d399;font-size:0.75rem;">✓ Done</span>'}</td></tr>`;
        }).join('');
        return tableWrap('<th>#</th><th>User</th><th>Type</th><th>Amount</th><th>Wallet Address</th><th>Date</th><th>Status</th><th>Action</th>', rows, 'withdrawals', list.length, shown.length);
    },
    deposits() {
        const list = allTransactions.filter(t => t.type === 'deposit' && matches('deposits', `${userBlob(t.user, t.uid)} ${t.amount} ${t.txHash || ''}`));
        if (!list.length) return emptyBox('No deposits found.');
        const shown = list.slice(0, limitOf('deposits'));
        const rows = shown.map((d, i) => `<tr><td>${i + 1}</td><td>${userCell(d.user)}</td>
            <td><strong style="color:#2ecc71;">+${fmtN(d.amount, 'USDT')} ${escapeHtml(txCurrency(d))}</strong><br><small style="color:#8899bb;">${escapeHtml(wl(txWallet(d)) || 'Deposit Wallet')}</small></td>
            <td style="font-size:0.8rem;color:#8899bb;">${escapeHtml(d.description || 'Deposit')}${d.txHash ? `<br><small>TX: ${escapeHtml(String(d.txHash).substring(0, 15))}...</small>` : ''}</td>
            <td style="font-size:0.8rem;color:#8899bb;">${fmtDate(d.timestamp)}</td><td>${statusBadge(d.status)}</td></tr>`).join('');
        return tableWrap('<th>#</th><th>User</th><th>Amount</th><th>Details</th><th>Date</th><th>Status</th>', rows, 'deposits', list.length, shown.length);
    },
    swaps() {
        const list = allTransactions.filter(t => isSwapType(t.type) && matches('swaps', `${userBlob(t.user, t.uid)} ${t.amount} ${t.id}`));
        if (!list.length) return emptyBox('No swaps found.');
        const shown = list.slice(0, limitOf('swaps'));
        const rows = shown.map((t, i) => {
            const s = swapParts(t);
            return `<tr><td>${i + 1}</td><td>${userCell(t.user)}</td>
                <td><span style="color:#f87171;">${escapeHtml(wl(s.fromW) || '—')}</span><br><strong>-${fmtN(s.fromAmt, s.fromCur)} ${escapeHtml(s.fromCur)}</strong></td>
                <td><span style="color:#2ecc71;">${escapeHtml(wl(s.toW) || '—')}</span><br><strong>+${fmtN(s.toAmt, s.toCur)} ${escapeHtml(s.toCur)}</strong></td>
                <td style="font-size:0.8rem;color:#8899bb;">${t.rate ? escapeHtml(String(t.rate)) : '—'}</td>
                <td style="font-size:0.8rem;color:#8899bb;">${fmtDate(t.timestamp)}</td><td>${statusBadge(t.status || 'completed')}</td><td>${rawBtn(t.uid, t.id)}</td></tr>`;
        }).join('');
        return tableWrap('<th>#</th><th>User</th><th>From (Kaha se)</th><th>To (Kaha me)</th><th>Rate</th><th>Date</th><th>Status</th><th></th>', rows, 'swaps', list.length, shown.length);
    },
    transfers() {
        // sent entries pehle; received tabhi jab uska sent-wala match na mile
        const rows0 = [], seen = new Set();
        const add = (tx, sent) => {
            const me = whoIs(tx.uid), o = counterparty(tx, sent);
            const sender = sent ? me : o, receiver = sent ? o : me;
            const key = tx.transferId || tx.requestId || tx.refId || `${sender.uid || sender.name}|${receiver.uid || receiver.name}|${tx.amount}|${Math.round(num(tx.timestamp) / 5000)}`;
            if (seen.has(key)) return; seen.add(key);
            rows0.push({ tx, sender, receiver });
        };
        const tl = allTransactions.filter(t => isTransferType(t.type));
        tl.filter(t => !/received|in$/i.test(t.type)).forEach(t => add(t, true));
        tl.filter(t => /received|in$/i.test(t.type)).forEach(t => add(t, false));
        const list = rows0.filter(r => matches('transfers', `${r.sender.name} ${r.sender.username} ${r.receiver.name} ${r.receiver.username} ${r.sender.uid} ${r.receiver.uid} ${r.tx.amount}`))
            .sort((a, b) => num(b.tx.timestamp) - num(a.tx.timestamp));
        if (!list.length) return emptyBox('No transfers found.');
        const shown = list.slice(0, limitOf('transfers'));
        const person = (p) => `<strong>${escapeHtml(p.name)}</strong>${p.username ? `<br><small style="color:#556688;">@${escapeHtml(p.username)}</small>` : ''}`;
        const rows = shown.map(({ tx, sender, receiver }, i) => {
            const cur = txCurrency(tx);
            return `<tr><td>${i + 1}</td><td>${person(sender)}</td><td style="color:#60a5fa;"><i class="bi bi-arrow-right"></i></td><td>${person(receiver)}</td>
                <td><strong style="color:#fbbf24;">${fmtN(tx.amount, cur)} ${escapeHtml(cur)}</strong>${wl(txWallet(tx)) ? `<br><small style="color:#8899bb;">${escapeHtml(wl(txWallet(tx)))}</small>` : ''}${tx.fee ? `<br><small style="color:#8899bb;">fee ${escapeHtml(String(tx.fee))}</small>` : ''}</td>
                <td style="font-size:0.8rem;color:#8899bb;">${fmtDate(tx.timestamp)}</td><td>${statusBadge(tx.status || 'completed')}</td><td>${rawBtn(tx.uid, tx.id)}</td></tr>`;
        }).join('');
        return tableWrap('<th>#</th><th>Sender</th><th></th><th>Receiver</th><th>Amount</th><th>Date</th><th>Status</th><th></th>', rows, 'transfers', list.length, shown.length);
    },
    users() {
        const keys = Object.keys(allUsers).filter(k => isRealUser(allUsers[k]) && matches('users', userBlob(allUsers[k], k)));
        if (!keys.length) return emptyBox('No users found.');
        const shown = keys.slice(0, limitOf('users'));
        const rows = shown.map((key, i) => {
            const u = allUsers[key], sp = getSponsorInfo(u, allUsers);
            return `<tr><td>${i + 1}</td><td>${userCell(u)}</td><td style="font-size:0.85rem;">${escapeHtml(u.email || 'N/A')}</td>
                <td><strong style="color:#2ecc71;">${fmtN(u.depositWallet, 'USDT')}</strong></td>
                <td><strong style="color:#f472b6;">${fmtN(u.referralWallet, 'USDT')}</strong></td>
                <td><strong style="color:#60a5fa;">${fmtN(u.rndWallet, 'RND')}</strong></td>
                <td><strong style="color:#a78bfa;">${fmtN(u.lockedRND, 'USDT')}</strong></td><td>${num(u.totalReferrals)}</td>
                <td>${sp ? `<span style="color:#60a5fa;font-size:0.78rem;"><i class="bi bi-person-check"></i> ${escapeHtml(sp.name)}</span>` : '<span style="color:#556688;font-size:0.78rem;">Direct</span>'}</td>
                <td><button type="button" class="btn btn-sm me-1" style="background:rgba(96,165,250,0.15);border-color:rgba(96,165,250,0.2);color:#60a5fa;" onclick="selectUserForAdjustment('${escapeAttr(key)}')" title="Select for Adjustment"><i class="bi bi-pencil-square"></i></button>
                <button type="button" class="btn btn-sm" style="background:rgba(46,204,113,0.15);border-color:rgba(46,204,113,0.2);color:#2ecc71;" onclick="viewUserDetails('${escapeAttr(key)}')" title="View Details"><i class="bi bi-eye"></i></button></td></tr>`;
        }).join('');
        return tableWrap('<th>#</th><th>User</th><th>Email</th><th>Deposit (USDT)</th><th>Referral (USDT)</th><th>RND</th><th>Locked RND</th><th>Refs</th><th>Referred By</th><th>Action</th>', rows, 'users', keys.length, shown.length);
    },
    packages() {
        const list = allPackages.filter(p => matches('packages', `${userBlob(p.user, p.uid)} ${p.planName || ''}`));
        if (!list.length) return emptyBox('No packages found.');
        const shown = list.slice(0, limitOf('packages'));
        const rows = shown.map((p, i) => {
            const st = statusOf(p.status || 'active'), rel = num(p.releasedRND), locked = Math.max(0, num(p.totalRND) - rel);
            return `<tr><td>${i + 1}</td><td>${userCell(p.user)}</td><td style="color:#fbbf24;">${escapeHtml(p.planName || 'Package')}</td>
                <td><strong style="color:#2ecc71;">${fmtN(p.usdtAmount, 'USDT')} USDT</strong></td><td><strong style="color:#60a5fa;">${fmtN(p.totalRND, 'USDT')} RND</strong></td>
                <td style="color:#34d399;">${rel.toFixed(2)} RND</td><td style="color:#a78bfa;">${locked.toFixed(2)} RND</td>
                <td><span class="${st === 'active' ? 'badge-active' : 'badge-completed'}">${st === 'active' ? '🟢 Active' : '🔵 ' + escapeHtml(st)}</span></td></tr>`;
        }).join('');
        return tableWrap('<th>#</th><th>User</th><th>Plan</th><th>Amount</th><th>Total RND</th><th>Released</th><th>Locked</th><th>Status</th>', rows, 'packages', list.length, shown.length);
    }
};

// ============================================================
// TOP SEARCH
// ============================================================
window.handleTopSearch = function (query) {
    const box = document.getElementById('userSearchResults'); if (!box) return;
    const q = String(query || '').trim().toLowerCase();
    if (!q) { box.innerHTML = ''; return; }
    clearTimeout(topSearchTimeout);
    topSearchTimeout = setTimeout(() => {
        const matched = [];
        for (const uid in allUsers) {
            const u = allUsers[uid]; if (!isRealUser(u)) continue;
            if (`${u.name || ''} ${u.username || ''} ${u.email || ''} ${uid} ${u.referralCode || ''}`.toLowerCase().includes(q)) { matched.push({ uid, u }); if (matched.length >= 20) break; }
        }
        if (!matched.length) { box.innerHTML = `<div class="no-data" style="padding:20px;"><i class="bi bi-person-x" style="font-size:2rem;"></i><p style="font-size:0.85rem;">No user found for "${escapeHtml(query)}"</p></div>`; return; }
        box.innerHTML = matched.map(({ uid, u }) => {
            const sp = getSponsorInfo(u, allUsers), initial = (u.name || u.username || 'U').charAt(0).toUpperCase();
            const ref = sp ? `<div class="referred-by"><i class="bi bi-arrow-return-right"></i> Referred by <strong>${escapeHtml(sp.name)}</strong> (@${escapeHtml(sp.username)})</div>` : `<div class="referred-by" style="color:#556688;"><i class="bi bi-dash-circle"></i> No referrer</div>`;
            return `<div class="search-result-item" onclick="viewUserDetails('${escapeAttr(uid)}'); document.getElementById('userSearchResults').innerHTML=''; document.getElementById('userSearchInput').value='';">
                <div class="avatar-sm">${escapeHtml(initial)}</div><div class="info"><div class="name">${escapeHtml(u.name || 'Unknown')} <span style="color:#8899bb;font-weight:400;">@${escapeHtml(u.username || 'N/A')}</span></div>
                <div class="meta">${escapeHtml(u.email || 'No email')} · ${escapeHtml(uid.substring(0, 14))}...</div>${ref}</div><div class="arrow"><i class="bi bi-chevron-right"></i></div></div>`;
        }).join('');
    }, 200);
};

// ============================================================
// DASHBOARD + ACTIVITY TABS
// ============================================================
function renderDashboardTab() {
    const recent = allTransactions.slice(0, 30);
    if (!recent.length) return diagHtml() + `<div class="card-glass"><div class="card-title"><i class="bi bi-clock-history text-success me-2"></i>Recent Transactions</div>${emptyBox('No recent activity')}</div>`;
    return diagHtml() + `<div class="card-glass"><div class="card-title"><i class="bi bi-clock-history text-success me-2"></i>Recent Transactions</div>
        <div class="table-responsive"><table class="table table-custom"><thead><tr><th>Type</th><th>User</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>
        ${recent.map(t => `<tr><td><i class="bi ${getTypeIcon(t.type)}" style="color:${DEBIT_TYPES.includes(t.type) ? '#f87171' : '#2ecc71'};"></i> ${escapeHtml(getTypeLabel(t.type))}</td>
            <td><strong>${escapeHtml(t.user?.name || 'Unknown')}</strong></td><td>${amountCell(t)}</td><td>${statusBadge(t.status)}</td>
            <td style="font-size:0.8rem;color:#8899bb;">${fmtDate(t.timestamp)}</td></tr>`).join('')}
        </tbody></table></div></div>`;
}

function renderActivityTab() {
    if (!activityFeed.length) return `<div class="card-glass"><div class="card-title"><i class="bi bi-activity text-success me-2"></i>Live Activity</div><div class="no-data"><i class="bi bi-hourglass-split"></i><p>Waiting for activity...</p><p style="font-size:0.8rem;color:#556688;">Naye events yahan turant dikhenge.</p></div></div>`;
    return `<div class="card-glass"><div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
        <div class="card-title" style="margin-bottom:0;"><i class="bi bi-activity text-success me-2"></i>Live Activity <span class="tab-count-badge">${activityFeed.length}</span></div>
        <button class="btn btn-sm" style="background:rgba(239,68,68,0.1);color:#f87171;border:1px solid rgba(239,68,68,0.2);border-radius:8px;" onclick="clearActivityFeed()"><i class="bi bi-trash"></i> Clear Feed</button></div>
        <div class="activity-feed">${activityFeed.slice(0, 100).map(renderActivityCard).join('')}</div></div>`;
}

function renderActivityCard(a) {
    const amountHtml = a.amountText ? `<span class="activity-amount ${a.amountType || 'credit'}">${a.amountType === 'debit' ? '-' : '+'}${escapeHtml(a.amountText)}</span>` : '';
    return `<div class="activity-card type-${escapeAttr(a.type)}"><div class="activity-icon type-${escapeAttr(a.type)}"><i class="bi ${escapeAttr(a.icon)}"></i></div>
        <div class="activity-content"><div class="activity-title">${escapeHtml(a.title)} ${getStatusBadge(a.status)}</div><div class="activity-desc">${a.desc}</div>
        <div class="activity-meta"><span class="rel-time"><i class="bi bi-clock"></i> ${escapeHtml(relativeTime(a.timestamp))}</span><span class="abs-time">${fmtDate(a.timestamp)}</span>
        ${a.refId ? `<span class="ref-id">${escapeHtml(String(a.refId).substring(0, 20))}</span>` : ''}${amountHtml}</div></div></div>`;
}

function getStatusBadge(status) {
    if (!status) return '';
    const s = String(status).toLowerCase();
    if (s === 'pending') return '<span class="activity-status-badge badge-pending">Pending</span>';
    if (['approved', 'completed', 'success', 'paid', 'active'].includes(s)) return `<span class="activity-status-badge badge-approved">${escapeHtml(s)}</span>`;
    if (['rejected', 'failed', 'cancelled'].includes(s)) return `<span class="activity-status-badge badge-rejected">${escapeHtml(s)}</span>`;
    return `<span class="activity-status-badge badge-completed">${escapeHtml(s)}</span>`;
}

window.clearActivityFeed = function () { activityFeed = []; seenActivityIds.clear(); renderDashboard(); showToast('✅ Activity feed cleared', 'success'); };

window.approveWithdrawal = async function (uid, wid) {
    if (!confirm('✅ Approve this withdrawal?')) return;
    const r = await updateWithdrawalStatusAtomic(uid, wid, 'approved');
    if (r.success) { showToast(r.note || '✅ Approved!', r.note ? 'warning' : 'success'); setTimeout(renderDashboard, 500); } else showToast('❌ ' + (r.error || 'Failed'), 'error');
};
window.rejectWithdrawal = async function (uid, wid) {
    const remark = prompt('❌ Reason for rejection (optional):');
    if (remark === null) return;
    const r = await updateWithdrawalStatusAtomic(uid, wid, 'rejected', remark);
    if (r.success) { showToast(r.note || '❌ Rejected + refund wapas wallet me', r.note ? 'warning' : 'success'); setTimeout(renderDashboard, 500); } else showToast('❌ ' + (r.error || 'Failed'), 'error');
};

// ============================================================
// USERS TAB (adjustment form + list)
// ============================================================
function renderUsersTab() {
    const sel = mobileAdjustUser ? allUsers[mobileAdjustUser] : null;
    return `
        <div class="card-glass mb-4" style="background:rgba(96,165,250,0.05);border-color:rgba(96,165,250,0.2);">
            <div class="card-title" style="color:#60a5fa;border-bottom-color:rgba(96,165,250,0.2);"><i class="bi bi-wallet2"></i> Quick Wallet Adjustment (Credit / Debit)</div>
            <div class="mb-3 position-relative"><label class="form-label text-muted small">Search User (Name, Username, Email or UID)</label>
                <div class="position-relative"><i class="bi bi-search position-absolute" style="left:15px;top:12px;color:#556688;"></i>
                <input type="text" id="adjustSearchInput" class="form-control form-control-custom" style="padding-left:40px;" placeholder="Type to search..." oninput="handleAdjustSearch(this.value)" autocomplete="off"></div>
                <div id="adjustSearchResults" class="position-absolute w-100 mt-1 shadow-lg" style="z-index:9999; max-height:250px; overflow-y:auto; background:#0f172a; border:1px solid rgba(96,165,250,0.5); border-radius:8px; display:none;"></div></div>
            ${sel ? `<div class="mb-3 p-3 rounded" style="background:rgba(96,165,250,0.1); border:1px solid rgba(96,165,250,0.3);"><div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                <div><div class="fw-bold" style="color:#fff;font-size:1.1rem;">${escapeHtml(sel.name || 'Unknown')} <span class="text-muted">@${escapeHtml(sel.username || 'N/A')}</span></div><div class="small" style="color:#60a5fa;">UID: ${escapeHtml(mobileAdjustUser)}</div></div>
                <div class="text-end small"><span style="color:#2ecc71;">Deposit: ${fmtN(sel.depositWallet, 'USDT')} USDT</span><br><span style="color:#f472b6;">Referral: ${fmtN(sel.referralWallet, 'USDT')} USDT</span><br><span style="color:#60a5fa;">RND: ${fmtN(sel.rndWallet, 'RND')} RND</span></div></div></div>` : ''}
            <form id="adminAdjustForm" class="row g-2 align-items-end" onsubmit="handleAdminAdjustment(event)">
                <input type="hidden" id="adminUserSelect" value="${sel ? escapeAttr(mobileAdjustUser) : ''}">
                <div class="col-md-3"><label class="form-label">Select Wallet</label><select id="adminWalletSelect" class="form-control form-control-custom">
                    <option value="depositWallet">Deposit Wallet (USDT)</option><option value="referralWallet">Referral Wallet (USDT)</option><option value="rndWallet">RND Wallet (RND)</option></select></div>
                <div class="col-md-2"><label class="form-label">Action</label><select id="adminAdjustType" class="form-control form-control-custom"><option value="credit">➕ Credit (Add)</option><option value="debit">➖ Debit (Remove)</option></select></div>
                <div class="col-md-2"><label class="form-label">Amount</label><input type="number" id="adminAdjustAmount" class="form-control form-control-custom" placeholder="0.00" step="0.01" min="0.01" required></div>
                <div class="col-md-3"><label class="form-label">Remark / Reason</label><input type="text" id="adminAdjustDesc" class="form-control form-control-custom" placeholder="e.g. Bonus, Correction"></div>
                <div class="col-md-2"><button type="submit" class="btn btn-warning-custom w-100" ${!sel ? 'disabled' : ''} id="adjustSubmitBtn"><i class="bi bi-shield-check"></i> Apply</button></div>
            </form>
        </div>
        ${listCard('users')}`;
}

window.handleAdjustSearch = function (query) {
    const box = document.getElementById('adjustSearchResults'); if (!box) return;
    const q = String(query || '').trim().toLowerCase();
    if (!q) { box.style.display = 'none'; box.innerHTML = ''; return; }
    clearTimeout(adjustSearchTimeout);
    adjustSearchTimeout = setTimeout(() => {
        const matched = [];
        for (const uid in allUsers) {
            const u = allUsers[uid]; if (!isRealUser(u)) continue;
            if (userBlob(u, uid).toLowerCase().includes(q)) { matched.push({ uid, u }); if (matched.length >= 10) break; }
        }
        box.style.display = 'block';
        if (!matched.length) { box.innerHTML = `<div class="p-3 text-center" style="color:#8899bb;"><i class="bi bi-person-x"></i> No user found for "${escapeHtml(query)}"</div>`; return; }
        box.innerHTML = matched.map(({ uid, u }) => `<div class="p-3 border-bottom" style="border-color:rgba(255,255,255,0.05) !important; cursor:pointer;" onmouseover="this.style.background='rgba(96,165,250,0.15)'" onmouseout="this.style.background='transparent'" onclick="selectUserForAdjustment('${escapeAttr(uid)}')">
            <div class="fw-bold" style="color:#fff;">${escapeHtml(u.name || 'Unknown')}</div><div class="small" style="color:#60a5fa;">@${escapeHtml(u.username || 'N/A')} · ${escapeHtml(uid.substring(0, 12))}...</div></div>`).join('');
    }, 200);
};

window.selectUserForAdjustment = function (uid) {
    mobileAdjustUser = uid;
    currentTab = 'users';
    renderDashboard();
    showToast('✅ User selected for adjustment', 'success');
};

window.handleAdminAdjustment = async function (e) {
    if (e) e.preventDefault();
    const uid = document.getElementById('adminUserSelect').value;
    const walletType = document.getElementById('adminWalletSelect').value;
    const type = document.getElementById('adminAdjustType').value;
    const amount = parseFloat(document.getElementById('adminAdjustAmount').value);
    const description = document.getElementById('adminAdjustDesc').value || (type === 'credit' ? 'Admin Credit' : 'Admin Debit');
    if (!uid) { showToast('❌ Please select a user first!', 'error'); return; }
    if (!amount || amount <= 0) { showToast('❌ Enter a valid amount!', 'error'); return; }
    const cur = walletType === 'rndWallet' ? 'RND' : 'USDT';
    if (!confirm(`⚠️ ${type.toUpperCase()} ${amount} ${cur} — ${wl(walletType)}\nUser: ${allUsers[uid]?.name || uid}\n\nContinue?`)) return;
    const btn = document.getElementById('adjustSubmitBtn'), orig = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing...';
    try {
        const r = await processAdminAdjustment(uid, walletType, amount, type, description);
        if (r.success) {
            showToast(`✅ ${type === 'credit' ? 'Credited' : 'Debited'} ${amount} ${cur}!`, 'success');
            mobileAdjustUser = null; setTimeout(renderDashboard, 500);
        } else { showToast('❌ Failed: ' + (r.error || 'Error'), 'error'); btn.disabled = false; btn.innerHTML = orig; }
    } catch (error) { showToast('❌ Error: ' + error.message, 'error'); btn.disabled = false; btn.innerHTML = orig; }
};

// ============================================================
// USER DETAILS (direct-offer data ab sirf is user ke liye, tabhi load hota hai)
// ============================================================
window.viewUserDetails = async function (userId) {
    const user = allUsers[userId];
    if (!user) { showToast('❌ User not found!', 'error'); return; }
    const txs = allTransactions.filter(t => t.uid === userId).length;
    const pkgs = allPackages.filter(p => p.uid === userId).length;
    const sp = getSponsorInfo(user, allUsers);
    let offer = 'N/A';
    try {
        const s = await get(ref(db, `${BUMPER}/rewards/${userId}`));
        if (s.exists()) { const r = s.val(); offer = `${r.status || 'N/A'}` + (r.requestedAmount ? ` · ${num(r.requestedAmount).toFixed(2)} USDT` : ''); }
        else offer = 'Not Participated';
    } catch (e) { offer = 'N/A'; }
    alert(`📊 User Details
━━━━━━━━━━━━━━━━━━━━━━
👤 Name: ${user.name || 'Unknown'}
📛 Username: ${user.username || 'N/A'}
📧 Email: ${user.email || 'N/A'}
🆔 UID: ${userId}
━━━━━━━━━━━━━━━━━━━━━━
👥 Referred By: ${sp ? `${sp.name} (@${sp.username})` : 'Direct Signup'}
━━━━━━━━━━━━━━━━━━━━━━
💰 Deposit Wallet: ${fmtN(user.depositWallet, 'USDT')} USDT
🎁 Referral Wallet: ${fmtN(user.referralWallet, 'USDT')} USDT
📊 RND Wallet: ${fmtN(user.rndWallet, 'RND')} RND
🔒 Locked RND: ${fmtN(user.lockedRND, 'RND')} RND
━━━━━━━━━━━━━━━━━━━━━━
📥 Transactions: ${txs}
📦 Packages: ${pkgs}
👥 Referrals: ${num(user.totalReferrals)}
🎁 Direct Offer: ${offer}`);
};

// ============================================================
// SETTINGS
// ============================================================
function renderSettingsTab() {
    const rate = allSettings.rate || 1.00, st = computeStats();
    return `<div class="card-glass"><div class="card-title"><i class="bi bi-gear text-success me-2"></i>Admin Settings</div>
        <form id="settingsForm"><div class="row g-3">
            <div class="col-md-6"><label class="form-label">RND Token Rate (USDT)</label><input type="number" id="rndRate" class="form-control form-control-custom" step="0.0001" value="${escapeAttr(rate)}" required>
                <small class="text-muted">Current rate: 1 RND = <span id="currentRateDisplay">${escapeHtml(String(rate))}</span> USDT</small></div>
            <div class="col-md-6 d-flex align-items-end"><button type="submit" class="btn-primary-custom" id="saveSettingsBtn"><i class="bi bi-save me-2"></i>Update Rate</button></div>
        </div></form><hr class="border-secondary">
        <div class="row g-3"><div class="col-md-6"><h6 class="text-muted">📊 Platform Stats</h6>
            <div class="info-row"><span class="label">Total Users</span><span class="value">${st.totalUsers}</span></div>
            <div class="info-row"><span class="label">Total Deposits</span><span class="value">${allTransactions.filter(t => t.type === 'deposit').length}</span></div>
            <div class="info-row"><span class="label">Total Withdrawals</span><span class="value">${allTransactions.filter(t => t.type === 'withdrawal').length}</span></div>
            <div class="info-row"><span class="label">Total Packages</span><span class="value">${allPackages.length}</span></div>
            <div class="info-row"><span class="label">Total Deposit Wallet</span><span class="value" style="color:#2ecc71;">${st.totalDepositWallet.toFixed(2)} USDT</span></div>
            <div class="info-row"><span class="label">Total Referral Wallet</span><span class="value" style="color:#f472b6;">${st.totalReferralWallet.toFixed(2)} USDT</span></div>
            <div class="info-row"><span class="label">Total RND Wallet</span><span class="value" style="color:#60a5fa;">${st.totalRNDWallet.toFixed(2)} RND</span></div>
            <div class="info-row"><span class="label">Total Locked RND</span><span class="value" style="color:#a78bfa;">${st.totalLockedRND.toFixed(2)} RND</span></div></div>
        <div class="col-md-6"><h6 class="text-muted">🔗 Quick Links</h6>
            <div class="info-row" style="padding:12px 0;align-items:center;"><span class="label"><i class="bi bi-trophy-fill" style="color:#fbbf24;"></i> Rank Reward</span><a href="rank-reward-admin.html" class="btn-rank-reward" style="padding:6px 14px;font-size:0.75rem;">Open →</a></div>
            <div class="info-row" style="padding:12px 0;align-items:center;"><span class="label"><i class="bi bi-gift-fill" style="color:#a78bfa;"></i> Direct Offer</span><a href="direct-offer-admin.html" class="btn-direct-offer" style="padding:6px 14px;font-size:0.75rem;">Open →</a></div></div></div></div>`;
}

window.switchTab = function (tab) { currentTab = tab; if (tab !== 'users') mobileAdjustUser = null; renderDashboard(); };

async function saveSettings() {
    const ri = document.getElementById('rndRate'); if (!ri) return;
    const rate = parseFloat(ri.value);
    if (!rate || rate <= 0) { showToast('❌ Enter a valid rate.', 'error'); return; }
    const btn = document.getElementById('saveSettingsBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...'; }
    try {
        await set(ref(db, 'settings/rate'), rate);
        const d = document.getElementById('currentRateDisplay'); if (d) d.textContent = rate;
        showToast('✅ Rate updated to ' + rate + ' USDT', 'success');
    } catch (error) { showToast('❌ Error: ' + error.message, 'error'); }
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-save me-2"></i>Update Rate'; }
}

// ============================================================
// TYPE HELPERS
// ============================================================
const TYPE_LABELS = { deposit: 'Deposit', withdrawal: 'Withdrawal', package: 'Package Purchase', transfer_sent: 'Transfer Sent', transfer_received: 'Transfer Received',
    referral_commission: 'Referral Commission', daily_release: 'Daily Release (RND)', admin_credit: 'Admin Credit', admin_debit: 'Admin Debit', bonus: 'Bonus Credit',
    package_completed: 'Package Completed', direct_offer_withdrawal: 'Direct Offer Withdrawal', level_commission: 'Level Commission', direct_commission: 'Direct Commission',
    team_commission: 'Team Commission', referral_bonus: 'Referral Bonus' };
const TYPE_ICONS = { deposit: 'bi-arrow-down-circle', withdrawal: 'bi-arrow-up-circle', package: 'bi-box-seam', transfer_sent: 'bi-arrow-up-right', transfer_received: 'bi-arrow-down-left',
    referral_commission: 'bi-people', daily_release: 'bi-clock-history', admin_credit: 'bi-plus-circle', admin_debit: 'bi-dash-circle', bonus: 'bi-gift', package_completed: 'bi-check-circle',
    direct_offer_withdrawal: 'bi-gift-fill', level_commission: 'bi-people-fill', direct_commission: 'bi-people-fill', team_commission: 'bi-diagram-3', referral_bonus: 'bi-gift-fill' };
function getTypeLabel(t) { return TYPE_LABELS[t] || (isSwapType(t) ? 'Swap' : String(t || 'Transaction').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())); }
function getTypeIcon(t) { return TYPE_ICONS[t] || (isSwapType(t) ? 'bi-arrow-left-right' : 'bi-circle'); }
