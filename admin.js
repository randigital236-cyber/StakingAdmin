// ============================================================
// ADMIN.JS — v17 — RND Staking Admin Panel
// ------------------------------------------------------------
// v17 (fix for the separate admin site, e.g. GitHub Pages /StakingAdmin):
//   - NO imports from the main site any more (v16 imported rank-config.js,
//     which is not on the admin site → 404 → the whole admin stopped).
//   - Needs only: index admin.html (or index.html) + admin.css + admin.js.
//   - All users are loaded ONCE automatically after login (not live), so
//     pending withdrawals from users' records and "Recent transactions"
//     show without pressing anything (switch in Settings).
// ------------------------------------------------------------
// WHAT CHANGED (vs v15):
//   [COST]  No more live download of the WHOLE database on every admin
//           open (v15 listened to users + withdrawals + deposits +
//           transactions + campaign_rewards in full).
//           Now:  Withdrawals  → newest 150 records, live (+ "Load older")
//                 Users        → search (UID / email / referral code /
//                                 username), one user loaded at a time
//                 Deposits     → loaded when the tab is opened
//                 Full report  → ONE download of all users, only when
//                                 you press the button (totals, user list,
//                                 CSV, and a check for old pending
//                                 withdrawals that are not in the list)
//   [MONEY] Approve: small transaction on the single withdrawal record
//           (old records fall back to the v15 method).
//           Reject + refund: the SAME tested v15 code (refund of the full
//           deducted amount to the same wallet, never twice).
//           Balance adjust: the SAME v15 code (never below zero) — the
//           currency of RND adjustments is now saved as RND (v15 saved USDT).
//   [NEW]   Optional payment TX hash on approve (saved on the record),
//           Ban / Unban user, stuck-deposit list, withdrawal requests that
//           need review, rank shown in user view.
//   [SAFE]  Every value from the database is escaped before display.
//   Same Firebase project, same paths, same admin e-mails.
// ============================================================
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";
import {
    getDatabase, ref, get, update, set, onValue, runTransaction, query, orderByChild, orderByKey,
    equalTo, limitToLast, limitToFirst, endBefore
} from "firebase/database";

// Rank by Team Business (same table as the user site)
const RANK_LEVELS = [
    { rank: 'Member', minBusiness: 0, icon: '👤' },
    { rank: 'Executive', minBusiness: 3000, icon: '📈' },
    { rank: 'Senior Executive', minBusiness: 10000, icon: '⭐' },
    { rank: 'Manager', minBusiness: 25000, icon: '👔' },
    { rank: 'Senior Manager', minBusiness: 50000, icon: '🏆' },
    { rank: 'Diamond', minBusiness: 100000, icon: '💎' }
];
function rankByBusiness(tb) {
    const b = Number(tb) || 0;
    let cur = RANK_LEVELS[0];
    for (const l of RANK_LEVELS) if (b >= l.minBusiness) cur = l;
    return cur;
}
const AUTOLOAD_KEY = 'rnd_admin_autoload';
const autoLoadOn = () => { try { return localStorage.getItem(AUTOLOAD_KEY) !== 'off'; } catch { return true; } };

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

const ADMIN_EMAILS = ['admin@rndstaking.com', 'randigital236@gmail.com'];
const isAdminEmail = (e) => ADMIN_EMAILS.includes(String(e || '').trim().toLowerCase());
const VALID_WALLETS = ['depositWallet', 'referralWallet', 'rndWallet', 'swapWallet'];
const WALLET_LABEL = { depositWallet: 'Deposit Wallet', referralWallet: 'Referral Wallet', rndWallet: 'RND Wallet', swapWallet: 'Swap Wallet' };
const WD_PAGE = 150;
const STUCK_DEPOSIT_MS = 10 * 60 * 1000;

// ============================================================
// State
// ============================================================
const S = {
    tab: 'overview',
    wd: new Map(),            // key -> record (global withdrawals node)
    wdOldestKey: null,
    wdReady: false,
    wdFilter: 'pending',
    wdSearch: '',
    userPending: [],          // ALL pending withdrawals found inside users (full report)
    users: {},                // uid -> small profile cache
    deposits: null,           // array (usedTransactions)
    depFilter: 'all',
    depSearch: '',
    report: null,             // full report
    txs: [],                  // recent transactions of all users (from report)
    txFilter: 'all',
    txSearch: '',
    repSearch: '',
    repPage: 0,
    rate: null,
    user: null,               // opened user { uid, data }
    unsubs: [],
    busy: false
};

// ============================================================
// Helpers
// ============================================================
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const r8 = (n) => Math.round(num(n) * 1e8) / 1e8;
const fmtUsd = (v) => '$' + num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtN = (v, d = 2) => num(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtTime = (t) => t ? new Date(num(t) || t).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const isHash = (h) => /^0x[a-fA-F0-9]{64}$/.test(String(h || ''));
const KEY_SAFE = /^[A-Za-z0-9_-]{1,128}$/;
const statusOf = (r) => String((r && r.status) || 'pending').toLowerCase();
const wdUid = (r) => r.uid || r.userId || '';
const wdAddr = (r) => String(r.walletAddress || r.wallet || r.address || r.toAddress || r.withdrawAddress || r.bep20Address || '');

function toast(message, type = 'success') {
    const c = $('toastContainer');
    if (!c) return;
    const t = document.createElement('div');
    t.className = `toast-custom ${type === 'error' ? 'error' : 'success'}`;
    const i = document.createElement('i');
    i.className = 'bi ' + (type === 'error' ? 'bi-exclamation-triangle-fill text-danger' : type === 'info' ? 'bi-bell-fill text-success' : 'bi-check-circle-fill text-success');
    const s = document.createElement('span');
    s.className = 'toast-msg';
    s.textContent = message;
    t.append(i, s);
    while (c.children.length >= 4) c.firstElementChild.remove();
    c.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 6000);
}

async function copy(text, label = 'Copied') {
    try { await navigator.clipboard.writeText(String(text)); toast(`${label} copied`); }
    catch {
        const ta = document.createElement('textarea');
        ta.value = String(text); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); toast(`${label} copied`); } catch { toast('Copy failed', 'error'); }
        ta.remove();
    }
}

function badge(status) {
    const s = String(status || 'pending').toLowerCase();
    const cls = s === 'pending' || s === 'claimed' || s === 'processing' ? 'warn'
        : ['approved', 'completed', 'success', 'paid', 'admin_received', 'active'].includes(s) ? 'ok'
        : s === 'needs_review' ? 'bad' : 'bad';
    return `<span class="ad-badge ${cls}">${esc(s.replace(/_/g, ' '))}</span>`;
}

// Modal (confirm / prompt) — returns a Promise
function dialog({ title, html = '', input = null, okText = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
        const m = $('adModal');
        $('adModalTitle').textContent = title;
        $('adModalBody').innerHTML = html;
        const inp = $('adModalInput');
        const wrap = $('adModalInputWrap');
        if (input) {
            wrap.hidden = false;
            $('adModalInputLabel').textContent = input.label || '';
            inp.value = input.value || '';
            inp.placeholder = input.placeholder || '';
        } else wrap.hidden = true;
        const ok = $('adModalOk');
        ok.textContent = okText;
        ok.className = danger ? 'btn-danger-ad' : 'btn-primary-custom';
        m.classList.add('active');
        if (input) setTimeout(() => inp.focus(), 100);
        const done = (val) => {
            m.classList.remove('active');
            ok.onclick = null; $('adModalCancel').onclick = null; $('adModalX').onclick = null;
            resolve(val);
        };
        ok.onclick = () => done(input ? { ok: true, value: inp.value.trim() } : true);
        $('adModalCancel').onclick = () => done(input ? { ok: false } : false);
        $('adModalX').onclick = () => done(input ? { ok: false } : false);
    });
}

// Small profile cache (name / email / username / code)
const fetching = new Set();
async function ensureUsers(uids) {
    const need = [...new Set(uids)].filter((u) => u && KEY_SAFE.test(u) && !S.users[u] && !fetching.has(u));
    if (!need.length) return;
    need.forEach((u) => fetching.add(u));
    for (let i = 0; i < need.length; i += 10) {
        const part = need.slice(i, i + 10);
        await Promise.all(part.map(async (uid) => {
            try {
                const f = ['name', 'username', 'email', 'referralCode', 'banned'];
                const snaps = await Promise.all(f.map((k) => get(ref(db, `users/${uid}/${k}`))));
                const o = {};
                f.forEach((k, j) => { o[k] = snaps[j].val(); });
                S.users[uid] = o;
            } catch { S.users[uid] = {}; }
            finally { fetching.delete(uid); }
        }));
    }
    renderTab();
}
const uName = (uid, fb = '') => { const u = S.users[uid] || {}; return u.name || u.username || fb || (uid ? uid.slice(0, 10) + '…' : 'Unknown'); };

async function writeAuditLog(record) {
    try {
        const id = record.txId || ('log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8));
        await update(ref(db, `admin/audit_log/${id}`), { ...record, loggedAt: Date.now(), loggedBy: auth.currentUser?.email || 'admin' });
    } catch (e) { console.warn('Audit log write failed (non-critical):', e); }
}

// ============================================================
// 💰 WITHDRAWAL — v15 tested logic (reject + refund, legacy approve)
// ============================================================
async function updateWithdrawalStatusAtomic(uid, withdrawalId, newStatus, remark = '') {
    if (!uid || !withdrawalId) return { success: false, error: 'Missing uid or withdrawalId' };
    if (!['approved', 'rejected'].includes(newStatus)) return { success: false, error: 'Invalid target status' };
    const userRef = ref(db, 'users/' + uid);
    const now = Date.now();
    let refundInfo = null;
    try {
        const result = await runTransaction(userRef, (currentData) => {
            refundInfo = null;
            if (!currentData) return currentData;
            const transactions = currentData.transactions || {};
            let targetTxKey = null, targetTx = null;
            for (const key in transactions) {
                const tx = transactions[key];
                if (tx && tx.type === 'withdrawal' && tx.withdrawalId === withdrawalId) { targetTxKey = key; targetTx = { ...tx }; break; }
            }
            if (!targetTxKey || !targetTx) return;
            if (String(targetTx.status || 'pending').toLowerCase() !== 'pending') return;
            targetTx.status = newStatus;
            targetTx.updatedAt = now;
            if (remark) targetTx.remark = remark;
            if (newStatus === 'rejected') {
                const alreadyRefunded = targetTx.refunded === true;
                const notDeducted = targetTx.deducted === false;
                if (!alreadyRefunded && !notDeducted) {
                    const deductedAmt = Number(targetTx.deductedAmount);
                    const refundAmount = (isFinite(deductedAmt) && deductedAmt > 0) ? deductedAmt : (Number(targetTx.amount) || 0);
                    const candidates = [targetTx.deductedFromWallet, targetTx.walletType, targetTx.sourceWallet, targetTx.fromWallet];
                    const fallbackWallet = String(targetTx.currency || '').toUpperCase() === 'RND' ? 'rndWallet' : 'referralWallet';
                    const refundWallet = candidates.find((w) => VALID_WALLETS.includes(w)) || fallbackWallet;
                    if (refundAmount > 0 && isFinite(refundAmount)) {
                        const cur = Number(currentData[refundWallet] || 0);
                        const newBal = Math.round(((isFinite(cur) ? cur : 0) + refundAmount) * 1e8) / 1e8;
                        currentData[refundWallet] = newBal;
                        targetTx.refunded = true;
                        targetTx.refundedAt = now;
                        targetTx.refundedAmount = refundAmount;
                        targetTx.refundedToWallet = refundWallet;
                        refundInfo = { amount: refundAmount, wallet: refundWallet, newBalance: newBal };
                    }
                }
            }
            targetTx.processedAt = now;
            targetTx.processedBy = 'admin';
            targetTx.isFinalized = true;
            transactions[targetTxKey] = targetTx;
            return { ...currentData, transactions };
        });
        if (result.committed) {
            writeAuditLog({ type: 'withdrawal_' + newStatus, uid, withdrawalId, status: newStatus, remark: remark || '', refund: refundInfo || null, timestamp: now });
            return { success: true, refund: refundInfo };
        }
        const snap = await get(userRef);
        if (!snap.exists()) return { success: false, error: 'User data not found' };
        const txs = snap.val().transactions || {};
        const found = Object.values(txs).find((t) => t && t.type === 'withdrawal' && t.withdrawalId === withdrawalId);
        return { success: false, error: found ? `Already processed (current status: ${found.status})` : 'Withdrawal not found' };
    } catch (err) {
        console.error('Withdrawal status update error:', err);
        return { success: false, error: err.message || 'Transaction failed' };
    }
}

// v16: approve without downloading the whole user (new records: key = withdrawalId)
async function approveFast(uid, withdrawalId, remark, payHash) {
    const txRef = ref(db, `users/${uid}/transactions/${withdrawalId}`);
    const snap = await get(txRef);
    const v = snap.val();
    if (!v || v.type !== 'withdrawal' || v.withdrawalId !== withdrawalId) return null;   // not a new-style record
    const now = Date.now();
    const res = await runTransaction(txRef, (cur) => {
        if (!cur) return cur;
        if (String(cur.status || 'pending').toLowerCase() !== 'pending') return;
        const next = { ...cur, status: 'approved', updatedAt: now, processedAt: now, processedBy: 'admin', isFinalized: true };
        if (remark) next.remark = remark;
        if (payHash) next.paymentTxHash = payHash;
        return next;
    });
    if (res.committed) {
        writeAuditLog({ type: 'withdrawal_approved', uid, withdrawalId, status: 'approved', remark: remark || '', paymentTxHash: payHash || null, timestamp: now });
        return { success: true };
    }
    const after = (await get(ref(db, `users/${uid}/transactions/${withdrawalId}/status`))).val();
    return { success: false, error: `Already processed (current status: ${after})` };
}

async function syncWithdrawalAcrossLocations(withdrawalId, newStatus, remark, extra = {}) {
    const now = Date.now();
    const syncPath = async (path) => {
        try {
            const snap = await get(query(ref(db, path), orderByChild('withdrawalId'), equalTo(withdrawalId)));
            if (!snap.exists()) return;
            const data = snap.val();
            await Promise.all(Object.keys(data).map((key) => update(ref(db, `${path}/${key}`), {
                status: newStatus, updatedAt: now, remark: remark || data[key].remark || '', ...extra
            })));
        } catch (err) { console.warn(`Sync warning for "${path}" (non-critical):`, err); }
    };
    await Promise.all([syncPath('withdrawals'), syncPath('transactions')]);
}

// Update local copies right away (report data is not live)
function markDone(rec, status) {
    S.userPending = S.userPending.filter((r) => r.withdrawalId !== rec.withdrawalId);
    for (const t of S.txs) if (t.type === 'withdrawal' && t.withdrawalId === rec.withdrawalId) t.status = status;
    updateBadges();
}

async function doApprove(rec) {
    if (S.busy) return;
    const uid = wdUid(rec);
    const pay = payInfo(rec);
    const r = await dialog({
        title: 'Approve withdrawal',
        html: `<div class="dl-row"><span>User</span><b>${esc(uName(uid))}</b></div>
               <div class="dl-row"><span>Amount to pay</span><b class="c-green">${esc(pay.text)}</b></div>
               <div class="dl-row col"><span>Address</span><code>${esc(wdAddr(rec) || '—')}</code></div>
               <p class="dl-note">Send the payment first, then paste the BscScan TX hash (optional, shown to admins).</p>`,
        input: { label: 'Payment TX hash (optional)', placeholder: '0x…' },
        okText: 'Approve'
    });
    if (!r || !r.ok) return;
    const payHash = r.value;
    if (payHash && !isHash(payHash)) return toast('TX hash looks wrong (0x + 64 characters).', 'error');
    S.busy = true;
    try {
        let res = await approveFast(uid, rec.withdrawalId, '', payHash);
        if (res === null) res = await updateWithdrawalStatusAtomic(uid, rec.withdrawalId, 'approved');
        if (res.success) {
            await syncWithdrawalAcrossLocations(rec.withdrawalId, 'approved', '', payHash ? { paymentTxHash: payHash } : {});
            markDone(rec, 'approved');
            toast('Withdrawal approved');
        } else toast(res.error || 'Failed', 'error');
    } catch (e) { toast(e.message || 'Failed', 'error'); }
    finally { S.busy = false; renderTab(); }
}

async function doReject(rec) {
    if (S.busy) return;
    const uid = wdUid(rec);
    const r = await dialog({
        title: 'Reject withdrawal',
        html: `<p class="dl-note">The full deducted amount (${esc(fmtN(rec.deductedAmount ?? rec.amount, rec.currency === 'RND' ? 4 : 2))} ${esc(rec.currency || 'USDT')}) goes back to the user's ${esc(WALLET_LABEL[rec.deductedFromWallet || rec.walletType] || 'wallet')}. It is never refunded twice.</p>`,
        input: { label: 'Reason (shown to user, optional)', placeholder: 'e.g. Wrong address' },
        okText: 'Reject & Refund', danger: true
    });
    if (!r || !r.ok) return;
    S.busy = true;
    try {
        const res = await updateWithdrawalStatusAtomic(uid, rec.withdrawalId, 'rejected', r.value);
        if (res.success) {
            await syncWithdrawalAcrossLocations(rec.withdrawalId, 'rejected', r.value);
            markDone(rec, 'rejected');
            toast(res.refund ? `Rejected — ${res.refund.amount} refunded to ${WALLET_LABEL[res.refund.wallet] || res.refund.wallet}` : 'Rejected (no refund: deduction not found)', res.refund ? 'success' : 'error');
        } else toast(res.error || 'Failed', 'error');
    } catch (e) { toast(e.message || 'Failed', 'error'); }
    finally { S.busy = false; renderTab(); }
}

// ============================================================
// 🔧 BALANCE ADJUSTMENT — v15 tested logic (+ correct currency)
// ============================================================
async function processAdminAdjustment(uid, walletType, amount, type, description, remark = '') {
    if (!uid) return { success: false, error: 'Missing user' };
    if (!VALID_WALLETS.includes(walletType)) return { success: false, error: 'Invalid wallet type' };
    if (!['credit', 'debit'].includes(type)) return { success: false, error: 'Invalid type' };
    const numAmount = Number(amount);
    if (!isFinite(numAmount) || numAmount <= 0) return { success: false, error: 'Amount must be a positive number' };
    const cleanAmount = Math.round(numAmount * 1e8) / 1e8;
    const userRef = ref(db, 'users/' + uid);
    const now = Date.now();
    const txId = 'tx_adj_' + now + '_' + Math.random().toString(36).slice(2, 10);
    try {
        let auditRecord = null;
        const result = await runTransaction(userRef, (currentData) => {
            if (!currentData) return currentData;
            const cur = Number(currentData[walletType] || 0);
            const clean = isFinite(cur) ? cur : 0;
            const newBalance = Math.round((type === 'credit' ? clean + cleanAmount : clean - cleanAmount) * 1e8) / 1e8;
            if (newBalance < 0) return;
            auditRecord = {
                txId, type: type === 'credit' ? 'admin_credit' : 'admin_debit', walletType, amount: cleanAmount,
                oldBalance: clean, newBalance, currency: walletType === 'rndWallet' ? 'RND' : 'USDT',
                timestamp: now, date: new Date().toDateString(), status: 'completed',
                description: description || (type === 'credit' ? 'Admin Credit' : 'Admin Debit'),
                remark, performedBy: 'admin', source: 'admin_panel'
            };
            const transactions = currentData.transactions || {};
            transactions[txId] = auditRecord;
            return { ...currentData, [walletType]: newBalance, transactions };
        });
        if (!result.committed) {
            const bal = num((await get(ref(db, `users/${uid}/${walletType}`))).val());
            if (type === 'debit' && bal < cleanAmount) return { success: false, error: `Insufficient balance. Available: ${bal}` };
            return { success: false, error: 'Not saved (user not found or changed). Try again.' };
        }
        writeAuditLog({ ...auditRecord, uid });
        return { success: true, txId, newBalance: auditRecord?.newBalance };
    } catch (error) {
        console.error('Admin adjustment error:', error);
        return { success: false, error: error.message };
    }
}

// ============================================================
// Withdrawals data (global node, newest first)
// ============================================================
let wdFirstLoad = true;
function startWithdrawals() {
    const q = query(ref(db, 'withdrawals'), orderByKey(), limitToLast(WD_PAGE));
    S.unsubs.push(onValue(q, (snap) => {
        const seenBefore = new Set(S.wd.keys());
        let newPending = 0;
        if (wdFirstLoad && snap.size !== undefined && snap.size < WD_PAGE) S.wdNoOlder = true;
        let cnt = 0;
        snap.forEach((c) => {
            cnt++;
            const v = c.val();
            if (!v || typeof v !== 'object') return;
            if (!wdFirstLoad && !seenBefore.has(c.key) && statusOf(v) === 'pending') newPending++;
            S.wd.set(c.key, { key: c.key, ...v });
            if (!S.wdOldestKey || c.key < S.wdOldestKey) S.wdOldestKey = c.key;
        });
        if (wdFirstLoad && cnt < WD_PAGE) S.wdNoOlder = true;
        if (newPending) toast(`${newPending} new withdrawal request${newPending > 1 ? 's' : ''}`, 'info');
        wdFirstLoad = false;
        S.wdReady = true;
        ensureUsers([...S.wd.values()].map(wdUid));
        updateBadges();
        renderTab();
    }, (err) => { console.error(err); toast('Could not read withdrawals: ' + err.message, 'error'); }));
}

async function loadOlderWithdrawals() {
    if (!S.wdOldestKey) return;
    const btn = $('wdOlderBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Loading…'; }
    try {
        const snap = await get(query(ref(db, 'withdrawals'), orderByKey(), endBefore(S.wdOldestKey), limitToLast(WD_PAGE)));
        let n = 0;
        snap.forEach((c) => {
            const v = c.val();
            if (!v || typeof v !== 'object') return;
            n++;
            S.wd.set(c.key, { key: c.key, ...v });
            if (c.key < S.wdOldestKey) S.wdOldestKey = c.key;
        });
        if (n < WD_PAGE) S.wdNoOlder = true;
        if (!n) toast('No older withdrawals');
        ensureUsers([...S.wd.values()].map(wdUid));
    } catch (e) { toast(e.message, 'error'); }
    renderTab();
}

function payInfo(r) {
    const cur = String(r.currency || 'USDT').toUpperCase();
    const dp = cur === 'RND' ? 4 : 2;
    const hasFee = r.netAmount !== undefined && r.netAmount !== null && r.netAmount !== '';
    const pay = hasFee ? num(r.netAmount) : num(r.amount);
    return { cur, dp, hasFee, pay, req: num(r.requestedAmount ?? r.amount), text: `${fmtN(pay, dp)} ${cur}` };
}

// Pending withdrawals that exist in users' records but are NOT in the loaded withdrawals list
function legacyPending() {
    const ids = new Set([...S.wd.values()].map((r) => r.withdrawalId));
    return S.userPending.filter((r) => !ids.has(r.withdrawalId));
}

function pendingStats() {
    let count = 0, usdt = 0, rnd = 0;
    for (const r of [...S.wd.values(), ...legacyPending()]) {
        if (statusOf(r) !== 'pending') continue;
        count++;
        const p = payInfo(r);
        if (p.cur === 'RND') rnd += p.pay; else usdt += p.pay;
    }
    return { count, usdt, rnd };
}

function updateBadges() {
    const p = pendingStats();
    const b = $('navWdBadge');
    if (b) { b.textContent = p.count; b.hidden = !p.count; }
    document.title = (p.count ? `(${p.count}) ` : '') + 'Admin Panel - RND Staking';
}

// ============================================================
// Deposits (usedTransactions, loaded on demand)
// ============================================================
async function loadDeposits() {
    S.deposits = 'loading';
    renderTab();
    try {
        const snap = await get(ref(db, 'usedTransactions'));
        const list = [];
        snap.forEach((c) => {
            const v = c.val();
            if (!v || typeof v !== 'object') return;
            list.push({ hash: c.key, ...v });
        });
        list.sort((a, b) => num(b.completedAt || b.timestamp) - num(a.completedAt || a.timestamp));
        S.deposits = list;
        ensureUsers(list.slice(0, 300).map((d) => d.uid));
    } catch (e) {
        S.deposits = null;
        toast('Could not load deposits: ' + e.message, 'error');
    }
    renderTab();
}

// ============================================================
// Full report (ONE download of all users, on request)
// ============================================================
async function loadFullReport(silent = false) {
    if (S.report === 'loading') return;
    if (!silent) {
        const ok = await dialog({
            title: 'Reload all data?',
            html: '<p class="dl-note">Downloads ALL users once (not live): totals, user list, recent transactions and older pending withdrawals.</p>',
            okText: 'Reload'
        });
        if (!ok) return;
    }
    S.report = 'loading';
    renderTab();
    try {
        const snap = await get(ref(db, 'users'));
        const all = snap.val() || {};
        const t = { users: 0, banned: 0, depositWallet: 0, referralWallet: 0, swapWallet: 0, rndWallet: 0, lockedRND: 0, totalStake: 0, activePkgs: 0, pkgs: 0 };
        const rows = [];
        const legacy = [];
        const txs = [];
        for (const [uid, u] of Object.entries(all)) {
            if (!u || typeof u !== 'object' || u.role === 'admin') continue;
            t.users++;
            const banned = u.banned === true || u.banned === 'true';
            if (banned) t.banned++;
            for (const w of VALID_WALLETS) t[w] += num(u[w]);
            t.lockedRND += num(u.lockedRND);
            t.totalStake += num(u.totalStake);
            for (const p of Object.values(u.packages || {})) {
                if (!p) continue;
                t.pkgs++;
                if (String(p.status || '').toLowerCase() === 'active') t.activePkgs++;
            }
            for (const [k, tx] of Object.entries(u.transactions || {})) {
                if (tx && typeof tx === 'object') txs.push({ k, uid, ...tx });
                if (tx && tx.type === 'withdrawal' && statusOf(tx) === 'pending' && tx.withdrawalId) {
                    legacy.push({ key: 'legacy_' + k, uid, legacy: true, ...tx });
                }
            }
            S.users[uid] = { name: u.name, username: u.username, email: u.email, referralCode: u.referralCode, banned: u.banned };
            rows.push({
                uid, name: u.name || '', email: u.email || '', code: u.referralCode || '', banned,
                depositWallet: num(u.depositWallet), referralWallet: num(u.referralWallet), swapWallet: num(u.swapWallet),
                rndWallet: num(u.rndWallet), totalStake: num(u.totalStake), teamBusiness: num(u.teamBusiness),
                createdAt: num(u.createdAt), referredBy: u.referredBy || ''
            });
        }
        rows.sort((a, b) => b.createdAt - a.createdAt);
        S.userPending = legacy;
        txs.sort((a, b) => num(b.timestamp) - num(a.timestamp));
        S.txs = txs.slice(0, 2000);
        S.report = { at: Date.now(), totals: t, rows };
        S.repPage = 0;
        updateBadges();
        const older = legacyPending().length;
        if (older && S.wdReady) toast(`${older} older pending withdrawal(s) found — see Withdrawals`, 'info');
    } catch (e) {
        S.report = null;
        toast('Could not load all users: ' + e.message, 'error');
    }
    renderTab();
}

function exportCsv() {
    if (!S.report || S.report === 'loading') return;
    const head = ['uid', 'name', 'email', 'referralCode', 'referredBy', 'banned', 'depositWallet', 'referralWallet', 'swapWallet', 'rndWallet', 'totalStake', 'teamBusiness', 'createdAt'];
    const cell = (v) => {
        let s = String(v ?? '');
        if (/^[=+\-@]/.test(s)) s = "'" + s;                 // block spreadsheet formulas
        return '"' + s.replace(/"/g, '""') + '"';
    };
    const lines = [head.join(',')].concat(S.report.rows.map((r) => [r.uid, r.name, r.email, r.code, r.referredBy, r.banned, r.depositWallet, r.referralWallet, r.swapWallet, r.rndWallet, r.totalStake, r.teamBusiness, r.createdAt ? new Date(r.createdAt).toISOString() : ''].map(cell).join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rnd-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ============================================================
// Users — search + single user view
// ============================================================
async function searchUsers(q) {
    q = String(q || '').trim();
    const box = $('userResults');
    if (!q) { box.innerHTML = ''; return; }
    if (q.length > 128) return;
    box.innerHTML = '<div class="ad-empty"><span class="spinner-border spinner-border-sm"></span> Searching…</div>';
    const found = new Map();
    try {
        if (KEY_SAFE.test(q)) {
            const n = await get(ref(db, `users/${q}/email`));
            const n2 = await get(ref(db, `users/${q}/name`));
            if (n.exists() || n2.exists()) found.set(q, { name: n2.val(), email: n.val() });
        }
        const tries = [];
        if (q.includes('@')) tries.push(['email', q], ['email', q.toLowerCase()]);
        else tries.push(['referralCode', q], ['referralCode', q.toUpperCase()], ['username', q], ['username', q.toLowerCase()]);
        const seen = new Set();
        for (const [f, v] of tries) {
            const k = f + '|' + v;
            if (seen.has(k)) continue;
            seen.add(k);
            const snap = await get(query(ref(db, 'users'), orderByChild(f), equalTo(v), limitToFirst(5)));
            snap.forEach((c) => { const u = c.val() || {}; found.set(c.key, { name: u.name, email: u.email, code: u.referralCode, banned: u.banned }); });
        }
        if (S.report && S.report !== 'loading') {
            const ql = q.toLowerCase();
            S.report.rows.filter((r) => r.name.toLowerCase().includes(ql)).slice(0, 10)
                .forEach((r) => found.set(r.uid, { name: r.name, email: r.email, code: r.code, banned: r.banned }));
        }
    } catch (e) { box.innerHTML = `<div class="ad-empty">Search failed: ${esc(e.message)}</div>`; return; }
    if (!found.size) { box.innerHTML = '<div class="ad-empty">No user found. Search by full User ID, email, referral code or username (name search works after "Full report").</div>'; return; }
    box.innerHTML = [...found.entries()].map(([uid, u]) => `
        <button type="button" class="ad-user-row" data-open-user="${esc(uid)}">
            <span class="av">${esc((String(u.name || 'U').trim().charAt(0) || 'U').toUpperCase())}</span>
            <span class="meta"><b>${esc(u.name || 'Unknown')}${u.banned === true || u.banned === 'true' ? ' <em class="ad-badge bad">banned</em>' : ''}</b><small>${esc(u.email || '')} · ${esc(uid)}</small></span>
            <i class="bi bi-chevron-right"></i>
        </button>`).join('');
}

async function openUser(uid) {
    if (!KEY_SAFE.test(uid)) return;
    S.tab = 'users';
    S.user = { uid, data: 'loading' };
    renderTab();
    try {
        const snap = await get(ref(db, `users/${uid}`));
        if (!snap.exists()) { S.user = null; toast('User not found', 'error'); renderTab(); return; }
        S.user = { uid, data: snap.val() };
        const d = S.user.data;
        S.users[uid] = { name: d.name, username: d.username, email: d.email, referralCode: d.referralCode, banned: d.banned };
    } catch (e) { S.user = null; toast(e.message, 'error'); }
    renderTab();
}

async function toggleBan() {
    if (!S.user || S.user.data === 'loading') return;
    const { uid, data } = S.user;
    const banned = data.banned === true || data.banned === 'true';
    const ok = await dialog({
        title: banned ? 'Unban user?' : 'Ban user?',
        html: `<p class="dl-note">${banned ? 'The user can log in and use the site again.' : 'The user is logged out and cannot log in, transfer, withdraw or use offers. Balances are NOT changed.'}</p>`,
        okText: banned ? 'Unban' : 'Ban user', danger: !banned
    });
    if (!ok) return;
    try {
        await update(ref(db, `users/${uid}`), { banned: !banned, bannedAt: !banned ? Date.now() : null, bannedBy: !banned ? (auth.currentUser?.email || 'admin') : null });
        writeAuditLog({ type: banned ? 'user_unban' : 'user_ban', uid, timestamp: Date.now() });
        toast(banned ? 'User unbanned' : 'User banned');
        openUser(uid);
    } catch (e) { toast(e.message, 'error'); }
}

async function submitAdjust(e) {
    e.preventDefault();
    if (!S.user || S.busy) return;
    const wallet = $('adjWallet').value;
    const type = $('adjType').value;
    const amount = parseFloat($('adjAmount').value);
    const note = $('adjNote').value.trim().slice(0, 200);
    if (!(amount > 0)) return toast('Enter a valid amount', 'error');
    if (note.length < 3) return toast('Please write a reason (saved in the record)', 'error');
    const cur = wallet === 'rndWallet' ? 'RND' : 'USDT';
    const ok = await dialog({
        title: type === 'credit' ? 'Credit balance?' : 'Debit balance?',
        html: `<div class="dl-row"><span>User</span><b>${esc(uName(S.user.uid))}</b></div><div class="dl-row"><span>Wallet</span><b>${esc(WALLET_LABEL[wallet])}</b></div><div class="dl-row"><span>${type === 'credit' ? 'Add' : 'Remove'}</span><b class="${type === 'credit' ? 'c-green' : 'c-red'}">${esc(fmtN(amount, cur === 'RND' ? 4 : 2))} ${cur}</b></div><div class="dl-row col"><span>Reason</span><code>${esc(note)}</code></div>`,
        okText: type === 'credit' ? 'Credit' : 'Debit', danger: type === 'debit'
    });
    if (!ok) return;
    S.busy = true;
    const btn = $('adjBtn');
    btn.disabled = true;
    try {
        const res = await processAdminAdjustment(S.user.uid, wallet, amount, type, note, note);
        if (res.success) { toast(`Done. New ${WALLET_LABEL[wallet]} balance: ${res.newBalance}`); $('adjAmount').value = ''; $('adjNote').value = ''; openUser(S.user.uid); }
        else toast(res.error || 'Failed', 'error');
    } finally { S.busy = false; btn.disabled = false; }
}

// ============================================================
// RENDER
// ============================================================
function renderTab() {
    document.querySelectorAll('.ad-nav [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === S.tab));
    const root = $('adContent');
    if (!root) return;
    const keep = captureInputs();
    if (S.tab === 'overview') root.innerHTML = viewOverview();
    else if (S.tab === 'withdrawals') root.innerHTML = viewWithdrawals();
    else if (S.tab === 'deposits') root.innerHTML = viewDeposits();
    else if (S.tab === 'users') root.innerHTML = viewUsers();
    else if (S.tab === 'report') root.innerHTML = viewReport();
    else if (S.tab === 'transactions') root.innerHTML = viewTransactions();
    else if (S.tab === 'settings') root.innerHTML = viewSettings();
    restoreInputs(keep);
    $('adTitle').textContent = { overview: 'Overview', withdrawals: 'Withdrawals', deposits: 'Deposits', users: 'Users', report: 'Full Report', transactions: 'Recent Transactions', settings: 'Settings' }[S.tab];
}

// keep typed text / focus while live data re-renders
function captureInputs() {
    const st = { v: {}, f: null, s: null };
    document.querySelectorAll('#adContent input[id], #adContent select[id], #adContent textarea[id]').forEach((el) => { st.v[el.id] = el.value; });
    const a = document.activeElement;
    if (a && a.id && $('adContent')?.contains(a)) { st.f = a.id; try { st.s = [a.selectionStart, a.selectionEnd]; } catch { /* number input */ } }
    return st;
}
function restoreInputs(st) {
    for (const id in st.v) { const el = $(id); if (el && el.value !== st.v[id]) el.value = st.v[id]; }
    if (st.f) { const el = $(st.f); if (el) { el.focus(); try { if (st.s) el.setSelectionRange(st.s[0], st.s[1]); } catch { /* ignore */ } } }
}

function stat(label, value, sub = '', cls = '') {
    return `<div class="ad-stat ${cls}"><span>${label}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
}

function viewOverview() {
    const p = pendingStats();
    const latest = [...S.wd.values()].sort((a, b) => (a.key < b.key ? 1 : -1)).slice(0, 8);
    const pendingList = [...legacyPending(), ...[...S.wd.values()].filter((r) => statusOf(r) === 'pending').sort((a, b) => (a.key < b.key ? 1 : -1))];
    const rep = S.report && S.report !== 'loading' ? S.report : null;
    return `
    <section class="ad-stats">
        ${stat('Pending withdrawals', S.wdReady ? p.count : '…', p.count ? `To pay: ${fmtUsd(p.usdt)}${p.rnd ? ` + ${fmtN(p.rnd, 4)} RND` : ''}` : 'Nothing waiting', p.count ? 'warn' : '')}
        ${stat('RND rate', S.rate ? '$' + esc(S.rate) : '—', 'settings/rate (swap fallback)')}
        ${stat('Total users', rep ? rep.totals.users.toLocaleString() : '—', rep ? `Report ${esc(fmtTime(rep.at))}` : 'Load full report')}
        ${stat('Total stake', rep ? fmtUsd(rep.totals.totalStake) : '—', rep ? `${rep.totals.activePkgs} active packages` : '')}
    </section>
    ${S.report === 'loading' ? '<div class="ad-loading-bar"><span class="spinner-border spinner-border-sm"></span> Loading all users (recent transactions, older pending withdrawals)…</div>' : ''}
    ${pendingList.length ? `<section class="card-glass">
        <div class="section-head"><h2><i class="bi bi-hourglass-split"></i>Pending withdrawals (${pendingList.length})</h2><button type="button" class="ad-link" data-tab-go="withdrawals">Open all</button></div>
        <div class="ad-wd-list">${pendingList.slice(0, 5).map(wdCard).join('')}</div>
    </section>` : ''}
    <section class="ad-grid2">
        <div class="card-glass">
            <div class="section-head"><h2><i class="bi bi-clock-history"></i>Recent transactions</h2><button type="button" class="ad-link" data-tab-go="transactions">Open all</button></div>
            ${S.txs.length ? S.txs.slice(0, 12).map(txMini).join('') : S.report === 'loading' ? '<div class="ad-empty"><span class="spinner-border spinner-border-sm"></span> Loading…</div>' : latest.length ? latest.map((r) => `<div class="ad-mini"><div><b>${esc(uName(wdUid(r)))}</b><small>Withdrawal · ${esc(fmtTime(r.timestamp))}</small></div><div class="r"><b>${esc(payInfo(r).text)}</b>${badge(statusOf(r))}</div></div>`).join('') : '<div class="ad-empty">No data yet. Press "Reload data".</div>'}
        </div>
        <div class="card-glass">
            <div class="section-head"><h2><i class="bi bi-lightning"></i>Quick actions</h2></div>
            <div class="ad-actions">
                <button type="button" class="ad-act" data-tab-go="users"><i class="bi bi-search"></i><span>Find a user</span></button>
                <button type="button" class="ad-act" data-tab-go="deposits"><i class="bi bi-arrow-down-circle"></i><span>Deposits</span></button>
                <button type="button" class="ad-act" data-tab-go="report"><i class="bi bi-clipboard-data"></i><span>Full report</span></button>
                <a class="ad-act" href="rank-reward-admin.html"><i class="bi bi-trophy"></i><span>Rank rewards</span></a>
                <a class="ad-act" href="direct-offer-admin.html"><i class="bi bi-gift"></i><span>Direct offer</span></a>
                <button type="button" class="ad-act" id="repLoadBtn2"><i class="bi bi-arrow-clockwise"></i><span>Reload data</span></button>
            </div>
            ${rep ? `<div class="ad-totals">
                <div><span>Deposit wallets</span><b>${fmtUsd(rep.totals.depositWallet)}</b></div>
                <div><span>Referral wallets</span><b>${fmtUsd(rep.totals.referralWallet)}</b></div>
                <div><span>Swap wallets</span><b>${fmtUsd(rep.totals.swapWallet)}</b></div>
                <div><span>RND wallets</span><b>${fmtN(rep.totals.rndWallet, 2)} RND</b></div>
                <div><span>Locked RND</span><b>${fmtN(rep.totals.lockedRND, 2)}</b></div>
                <div><span>Banned users</span><b>${rep.totals.banned}</b></div>
            </div>` : ''}
        </div>
    </section>`;
}

function viewWithdrawals() {
    const f = S.wdFilter;
    const q = S.wdSearch.toLowerCase();
    let list = [...legacyPending(), ...[...S.wd.values()].sort((a, b) => (a.key < b.key ? 1 : -1))];
    if (f !== 'all') list = list.filter((r) => (f === 'done' ? ['approved', 'success', 'paid', 'completed'].includes(statusOf(r)) : statusOf(r) === f));
    if (q) list = list.filter((r) => {
        const u = S.users[wdUid(r)] || {};
        return [wdUid(r), r.withdrawalId, wdAddr(r), u.name, u.email, u.username].join(' ').toLowerCase().includes(q);
    });
    const p = pendingStats();
    const counts = { pending: 0, done: 0, rejected: 0 };
    for (const r of [...S.wd.values(), ...legacyPending()]) {
        const s = statusOf(r);
        if (s === 'pending') counts.pending++; else if (s === 'rejected') counts.rejected++; else counts.done++;
    }
    return `
    <section class="ad-stats">
        ${stat('Pending', p.count, `To pay ${fmtUsd(p.usdt)}${p.rnd ? ' + ' + fmtN(p.rnd, 4) + ' RND' : ''}`, p.count ? 'warn' : '')}
        ${stat('Loaded records', S.wd.size, 'newest first')}
        ${stat('Older pending (report)', legacyPending().length, S.report ? 'from full report' : 'run Full report to check')}
    </section>
    <div class="card-glass">
        <div class="ad-toolbar">
            <div class="ad-chips">
                ${[['pending', 'Pending'], ['done', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']].map(([k, l]) => `<button type="button" class="${f === k ? 'active' : ''}" data-wd-filter="${k}">${l}${k !== 'all' ? ` <span>${counts[k]}</span>` : ''}</button>`).join('')}
            </div>
            <input type="search" id="wdSearch" class="form-control-custom ad-search" placeholder="Search name, email, UID, address…" value="${esc(S.wdSearch)}">
        </div>
        ${!S.wdReady ? '<div class="ad-empty"><span class="spinner-border spinner-border-sm"></span> Loading…</div>' : list.length ? `<div class="ad-wd-list">${list.map(wdCard).join('')}</div>` : '<div class="ad-empty">No withdrawals in this view.</div>'}
        ${S.wdOldestKey && !S.wdNoOlder ? '<div class="ad-more"><button type="button" class="btn-outline-custom" id="wdOlderBtn">Load older</button></div>' : ''}
    </div>`;
}

function wdCard(r) {
    const uid = wdUid(r);
    const u = S.users[uid] || {};
    const st = statusOf(r);
    const p = payInfo(r);
    const addr = wdAddr(r);
    const wallet = WALLET_LABEL[r.walletType || r.deductedFromWallet] || '';
    return `
    <article class="ad-wd ${st}">
        <div class="ad-wd-main">
            <div class="ad-wd-user">
                <button type="button" class="ad-name" data-open-user="${esc(uid)}">${esc(uName(uid))}</button>
                <small>${esc(u.email || '')}</small>
                <small class="mono">${esc(uid)}</small>
            </div>
            <div class="ad-wd-pay">
                <span class="lbl">AMOUNT TO PAY</span>
                <b>${esc(p.text)}</b>
                ${p.hasFee ? `<small>Requested ${esc(fmtN(p.req, p.dp))} · Fee${r.feePercentage != null && r.feePercentage !== '' ? ' ' + esc(r.feePercentage) + '%' : ''} (${esc(fmtN(r.feeAmount != null ? r.feeAmount : p.req - p.pay, p.dp))})</small>` : ''}
                ${wallet ? `<small class="c-blue">${esc(wallet)}</small>` : ''}
            </div>
        </div>
        <div class="ad-wd-addr">
            <code>${esc(addr || 'No address')}</code>
            ${addr ? `<button type="button" class="ad-icon" data-copy="${esc(addr)}" data-label="Address" title="Copy"><i class="bi bi-clipboard"></i></button><a class="ad-icon" href="https://bscscan.com/address/${encodeURIComponent(addr)}" target="_blank" rel="noopener noreferrer" title="BscScan"><i class="bi bi-box-arrow-up-right"></i></a>` : ''}
        </div>
        <div class="ad-wd-foot">
            <span class="time">${esc(fmtTime(r.timestamp))}${r.legacy ? ' · <em>older record (from report)</em>' : ''}</span>
            ${badge(st)}
            ${r.refunded ? `<span class="c-green small">↩ ${esc(fmtN(r.refundedAmount, p.dp))} refunded</span>` : ''}
            ${r.paymentTxHash ? `<a class="small" href="https://bscscan.com/tx/${encodeURIComponent(r.paymentTxHash)}" target="_blank" rel="noopener noreferrer">payment tx</a>` : ''}
            ${r.remark ? `<span class="small muted">“${esc(r.remark)}”</span>` : ''}
            ${st === 'pending' && uid && r.withdrawalId ? `<span class="btns"><button type="button" class="btn-ok-ad" data-wd-approve="${esc(r.key)}"><i class="bi bi-check-lg"></i> Approve</button><button type="button" class="btn-danger-ad" data-wd-reject="${esc(r.key)}"><i class="bi bi-x-lg"></i> Reject</button></span>` : ''}
        </div>
    </article>`;
}

const TX_IN = ['deposit', 'daily_release', 'referral_commission', 'level_commission', 'direct_commission', 'admin_credit', 'transfer_received', 'rank_reward', 'bonus', 'referral_bonus'];
const TX_ICON = { deposit: 'bi-arrow-down-circle', withdrawal: 'bi-arrow-up-circle', package: 'bi-box-seam', package_purchase: 'bi-box-seam', daily_release: 'bi-clock-history', referral_commission: 'bi-people', level_commission: 'bi-people', transfer_sent: 'bi-arrow-up-right', transfer_received: 'bi-arrow-down-left', swap: 'bi-arrow-left-right', admin_credit: 'bi-plus-circle', admin_debit: 'bi-dash-circle', rank_reward: 'bi-trophy' };
function txAmount(t) {
    const cur = String(t.currency || (t.type === 'daily_release' ? 'RND' : 'USDT')).toUpperCase();
    const a = t.amount ?? t.amountIn ?? t.usdtAmount ?? t.amountOut;
    return `${fmtN(a, cur === 'RND' ? 4 : 2)} ${cur}`;
}
function txMini(t) {
    const inn = TX_IN.includes(t.type);
    return `<div class="ad-mini"><div><b><button type="button" class="ad-name" data-open-user="${esc(t.uid)}">${esc(uName(t.uid))}</button></b><small>${esc(String(t.type || 'tx').replace(/_/g, ' '))} · ${esc(fmtTime(t.timestamp))}</small></div><div class="r"><b class="${inn ? 'amt-in' : 'amt-out'}">${inn ? '+' : '−'}${esc(txAmount(t))}</b>${badge(t.status || 'completed')}</div></div>`;
}

function viewTransactions() {
    if (S.report === 'loading') return '<div class="card-glass ad-empty"><span class="spinner-border spinner-border-sm"></span> Loading all transactions…</div>';
    if (!S.report) return `<div class="card-glass ad-center"><i class="bi bi-clock-history"></i><h3>Recent transactions</h3><p class="muted">Load all users once to see every user's latest transactions.</p><button type="button" class="btn-primary-custom" id="repLoadBtn"><i class="bi bi-download"></i> Load data</button></div>`;
    const types = [...new Set(S.txs.map((t) => t.type).filter(Boolean))].sort();
    const q = S.txSearch.toLowerCase();
    let list = S.txs;
    if (S.txFilter === 'pending') list = list.filter((t) => statusOf(t) === 'pending');
    else if (S.txFilter !== 'all') list = list.filter((t) => t.type === S.txFilter);
    if (q) list = list.filter((t) => { const u = S.users[t.uid] || {}; return [t.uid, u.name, u.email, t.type, t.description, t.txHash, t.withdrawalId].join(' ').toLowerCase().includes(q); });
    const shown = list.slice(0, 200);
    return `
    <div class="card-glass">
        <div class="ad-toolbar">
            <select id="txFilter" class="form-control-custom" style="max-width:240px;height:44px">
                <option value="all">All types</option><option value="pending">Only pending</option>
                ${types.map((t) => `<option value="${esc(t)}" ${S.txFilter === t ? 'selected' : ''}>${esc(t.replace(/_/g, ' '))}</option>`).join('')}
            </select>
            <input type="search" id="txSearch" class="form-control-custom ad-search" placeholder="Search name, email, UID, type, hash…" value="${esc(S.txSearch)}">
            <button type="button" class="btn-outline-custom" id="repLoadBtn"><i class="bi bi-arrow-clockwise"></i> Reload</button>
        </div>
        <p class="muted small">Data from ${esc(fmtTime(S.report.at))} (not live — press Reload for new). Showing ${shown.length} of ${list.length}.</p>
        <div class="ad-table-wrap"><table class="ad-table">
            <thead><tr><th>User</th><th>Type</th><th>Amount</th><th>Details</th><th>Time</th><th>Status</th></tr></thead>
            <tbody>${shown.map((t) => { const inn = TX_IN.includes(t.type); return `<tr>
                <td><button type="button" class="ad-name" data-open-user="${esc(t.uid)}">${esc(uName(t.uid))}</button><small>${esc((S.users[t.uid] || {}).email || '')}</small></td>
                <td><span class="ad-tx-type"><i class="bi ${TX_ICON[t.type] || 'bi-circle'}"></i>${esc(String(t.type || '').replace(/_/g, ' '))}</span></td>
                <td><b class="${inn ? 'amt-in' : 'amt-out'}">${inn ? '+' : '−'}${esc(txAmount(t))}</b></td>
                <td class="small">${esc(String(t.description || t.remark || '').slice(0, 110))}</td>
                <td class="small">${esc(fmtTime(t.timestamp))}</td>
                <td>${badge(t.status || 'completed')}</td></tr>`; }).join('') || '<tr><td colspan="6" class="ad-empty">No transactions</td></tr>'}</tbody>
        </table></div>
    </div>`;
}

function viewDeposits() {
    if (S.deposits === null) {
        return `<div class="card-glass ad-center"><i class="bi bi-arrow-down-circle"></i><h3>Deposits</h3><p class="muted">Verified on-chain deposits (usedTransactions). Loaded only when you ask.</p><button type="button" class="btn-primary-custom" id="depLoadBtn"><i class="bi bi-download"></i> Load deposits</button></div>`;
    }
    if (S.deposits === 'loading') return '<div class="card-glass ad-empty"><span class="spinner-border spinner-border-sm"></span> Loading deposits…</div>';
    const now = Date.now();
    const isStuck = (d) => String(d.status) !== 'completed' && now - num(d.timestamp) > STUCK_DEPOSIT_MS;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let total = 0, todayTotal = 0, stuck = 0;
    for (const d of S.deposits) {
        if (String(d.status) === 'completed') { total += num(d.amount); if (num(d.completedAt || d.timestamp) >= today.getTime()) todayTotal += num(d.amount); }
        if (isStuck(d)) stuck++;
    }
    const q = S.depSearch.toLowerCase();
    let list = S.deposits;
    if (S.depFilter === 'stuck') list = list.filter(isStuck);
    if (q) list = list.filter((d) => { const u = S.users[d.uid] || {}; return [d.hash, d.uid, u.name, u.email].join(' ').toLowerCase().includes(q); });
    const shown = list.slice(0, 300);
    return `
    <section class="ad-stats">
        ${stat('Deposited today', fmtUsd(todayTotal))}
        ${stat('All verified deposits', fmtUsd(total), `${S.deposits.length} records`)}
        ${stat('Stuck (not credited > 10 min)', stuck, stuck ? 'User page retries these automatically; check if they stay' : 'None', stuck ? 'warn' : '')}
    </section>
    <div class="card-glass">
        <div class="ad-toolbar">
            <div class="ad-chips"><button type="button" class="${S.depFilter === 'all' ? 'active' : ''}" data-dep-filter="all">All</button><button type="button" class="${S.depFilter === 'stuck' ? 'active' : ''}" data-dep-filter="stuck">Stuck <span>${stuck}</span></button></div>
            <input type="search" id="depSearch" class="form-control-custom ad-search" placeholder="Search name, UID, TX hash…" value="${esc(S.depSearch)}">
            <button type="button" class="btn-outline-custom" id="depLoadBtn"><i class="bi bi-arrow-clockwise"></i> Refresh</button>
        </div>
        <div class="ad-table-wrap"><table class="ad-table">
            <thead><tr><th>User</th><th>Amount</th><th>TX hash</th><th>Time</th><th>Status</th></tr></thead>
            <tbody>${shown.map((d) => `<tr>
                <td><button type="button" class="ad-name" data-open-user="${esc(d.uid)}">${esc(uName(d.uid))}</button><small class="mono">${esc(d.uid || '')}</small></td>
                <td><b class="c-green">${esc(fmtUsd(d.amount))}</b></td>
                <td><a class="mono small" href="https://bscscan.com/tx/${encodeURIComponent(d.hash)}" target="_blank" rel="noopener noreferrer">${esc(String(d.hash).slice(0, 14))}…</a></td>
                <td class="small">${esc(fmtTime(d.completedAt || d.timestamp))}</td>
                <td>${isStuck(d) ? '<span class="ad-badge bad">stuck</span>' : badge(d.status)}</td>
            </tr>`).join('') || '<tr><td colspan="5" class="ad-empty">No deposits</td></tr>'}</tbody>
        </table></div>
        ${list.length > shown.length ? `<p class="muted small">Showing newest 300 of ${list.length}. Use search to find older ones.</p>` : ''}
    </div>`;
}

function viewUsers() {
    const head = `
    <div class="card-glass">
        <form class="ad-toolbar" id="userSearchForm">
            <input type="search" id="userSearch" class="form-control-custom ad-search grow" placeholder="User ID, email, referral code or username" autocomplete="off">
            <button type="submit" class="btn-primary-custom"><i class="bi bi-search"></i> Search</button>
        </form>
        <div id="userResults"></div>
    </div>`;
    if (!S.user) return head;
    if (S.user.data === 'loading') return head + '<div class="card-glass ad-empty"><span class="spinner-border spinner-border-sm"></span> Loading user…</div>';
    const { uid, data: u } = S.user;
    const banned = u.banned === true || u.banned === 'true';
    const rank = rankByBusiness(u.teamBusiness);
    const ts = u.teamStructure || {};
    const pkgs = Object.entries(u.packages || {}).map(([k, p]) => ({ k, ...(p || {}) })).sort((a, b) => num(b.purchaseDate || b.timestamp) - num(a.purchaseDate || a.timestamp));
    const txs = Object.entries(u.transactions || {}).map(([k, t]) => ({ k, ...(t || {}) })).sort((a, b) => num(b.timestamp) - num(a.timestamp)).slice(0, 40);
    const review = Object.entries(u.withdrawalRequests || {}).filter(([, s]) => s && ['needs_review', 'processing'].includes(s.status));
    return head + `
    <section class="card-glass ad-user">
        <div class="ad-user-head">
            <span class="av big">${esc((String(u.name || 'U').trim().charAt(0) || 'U').toUpperCase())}</span>
            <div class="grow">
                <h3>${esc(u.name || 'Unknown')} ${banned ? '<span class="ad-badge bad">BANNED</span>' : ''}</h3>
                <div class="muted small">${esc(u.email || '')} · Joined ${esc(fmtTime(u.createdAt))}</div>
                <div class="ad-ids">
                    <span>UID <code>${esc(uid)}</code> <button type="button" class="ad-icon" data-copy="${esc(uid)}" data-label="UID"><i class="bi bi-clipboard"></i></button></span>
                    <span>Code <code>${esc(u.referralCode || '—')}</code></span>
                    <span>Sponsor <code>${esc(u.referredBy || '—')}</code></span>
                    <span>Rank <b>${esc(rank.icon)} ${esc(rank.rank)}</b></span>
                </div>
            </div>
            <button type="button" class="${banned ? 'btn-outline-custom' : 'btn-danger-ad'}" id="banBtn"><i class="bi ${banned ? 'bi-unlock' : 'bi-slash-circle'}"></i> ${banned ? 'Unban' : 'Ban user'}</button>
        </div>
        ${review.length ? `<div class="ad-alert"><i class="bi bi-exclamation-triangle"></i> ${review.length} withdrawal request(s) need review: ${review.map(([k, s]) => `${esc(s.amount)} ${esc(s.currency || '')} (${esc(s.status)})`).join(', ')}</div>` : ''}
        <div class="ad-stats in">
            ${stat('Deposit Wallet', fmtUsd(u.depositWallet))}
            ${stat('Referral Wallet', fmtUsd(u.referralWallet))}
            ${stat('Swap Wallet', fmtUsd(u.swapWallet))}
            ${stat('RND Wallet', fmtN(u.rndWallet, 4) + ' RND', `Locked ${fmtN(u.lockedRND, 2)}`)}
            ${stat('Total stake', fmtUsd(u.totalStake), `${pkgs.length} packages`)}
            ${stat('Team business', fmtUsd(u.teamBusiness), `Direct ${num(ts.level1)} · Team ${[1, 2, 3, 4, 5].reduce((a, n) => a + num(ts['level' + n]), 0)}`)}
        </div>
    </section>
    <section class="ad-grid2">
        <div class="card-glass">
            <div class="section-head"><h2><i class="bi bi-sliders"></i>Adjust balance</h2></div>
            <form id="adjForm" class="ad-form">
                <div class="ad-form-row">
                    <select id="adjWallet" class="form-control-custom">${VALID_WALLETS.map((w) => `<option value="${w}">${WALLET_LABEL[w]}</option>`).join('')}</select>
                    <select id="adjType" class="form-control-custom"><option value="credit">Credit (+)</option><option value="debit">Debit (−)</option></select>
                </div>
                <input type="number" id="adjAmount" class="form-control-custom" step="any" min="0" placeholder="Amount" inputmode="decimal">
                <input type="text" id="adjNote" class="form-control-custom" maxlength="200" placeholder="Reason (required, saved in user record)">
                <button type="submit" class="btn-primary-custom" id="adjBtn"><i class="bi bi-check2-circle"></i> Apply</button>
                <p class="muted small">Debit can never make a balance negative. Every change is saved in the user's transactions and the admin audit log.</p>
            </form>
        </div>
        <div class="card-glass">
            <div class="section-head"><h2><i class="bi bi-box-seam"></i>Packages (${pkgs.length})</h2></div>
            <div class="ad-scroll">${pkgs.length ? pkgs.map((p) => `<div class="ad-mini"><div><b>${esc(p.planName || 'Package')}</b><small>${esc(fmtTime(p.purchaseDate || p.timestamp))} · ${esc(p.paymentMethod || '')}</small></div><div class="r"><b>${fmtUsd(p.totalAmount ?? p.usdtAmount)}</b><small>${fmtN(p.releasedRND, 2)} / ${fmtN(p.totalRND, 2)} RND</small>${badge(p.status || 'active')}</div></div>`).join('') : '<div class="ad-empty">No packages</div>'}</div>
        </div>
    </section>
    <section class="card-glass">
        <div class="section-head"><h2><i class="bi bi-clock-history"></i>Latest transactions</h2></div>
        <div class="ad-table-wrap"><table class="ad-table">
            <thead><tr><th>Type</th><th>Amount</th><th>Details</th><th>Time</th><th>Status</th></tr></thead>
            <tbody>${txs.map((t) => `<tr><td>${esc(String(t.type || '').replace(/_/g, ' '))}</td><td><b>${esc(fmtN(t.amount ?? t.amountOut, String(t.currency).toUpperCase() === 'RND' ? 4 : 2))} ${esc(t.currency || '')}</b></td><td class="small">${esc(String(t.description || t.remark || '').slice(0, 120))}</td><td class="small">${esc(fmtTime(t.timestamp))}</td><td>${badge(t.status || 'completed')}</td></tr>`).join('') || '<tr><td colspan="5" class="ad-empty">No transactions</td></tr>'}</tbody>
        </table></div>
    </section>`;
}

function viewReport() {
    if (!S.report) {
        return `<div class="card-glass ad-center"><i class="bi bi-clipboard-data"></i><h3>Full report</h3><p class="muted">Totals of all wallets, the complete user list, CSV export and a check for older pending withdrawals. Downloads all users once.</p><button type="button" class="btn-primary-custom" id="repLoadBtn"><i class="bi bi-download"></i> Load full report</button></div>`;
    }
    if (S.report === 'loading') return '<div class="card-glass ad-empty"><span class="spinner-border spinner-border-sm"></span> Loading all users… this can take a moment.</div>';
    const { totals: t, rows, at } = S.report;
    const q = S.repSearch.toLowerCase();
    const list = q ? rows.filter((r) => [r.uid, r.name, r.email, r.code].join(' ').toLowerCase().includes(q)) : rows;
    const per = 50;
    const pages = Math.max(1, Math.ceil(list.length / per));
    S.repPage = Math.min(S.repPage, pages - 1);
    const page = list.slice(S.repPage * per, S.repPage * per + per);
    return `
    <section class="ad-stats">
        ${stat('Users', t.users.toLocaleString(), `${t.banned} banned`)}
        ${stat('Deposit wallets', fmtUsd(t.depositWallet))}
        ${stat('Referral wallets', fmtUsd(t.referralWallet))}
        ${stat('Swap wallets', fmtUsd(t.swapWallet))}
        ${stat('RND wallets', fmtN(t.rndWallet, 2) + ' RND', `Locked ${fmtN(t.lockedRND, 2)}`)}
        ${stat('Total stake', fmtUsd(t.totalStake), `${t.activePkgs} active / ${t.pkgs} packages`)}
    </section>
    <div class="card-glass">
        <div class="ad-toolbar">
            <input type="search" id="repSearch" class="form-control-custom ad-search grow" placeholder="Search name, email, UID, code…" value="${esc(S.repSearch)}">
            <button type="button" class="btn-outline-custom" id="repCsvBtn"><i class="bi bi-filetype-csv"></i> CSV</button>
            <button type="button" class="btn-outline-custom" id="repLoadBtn"><i class="bi bi-arrow-clockwise"></i> Reload</button>
        </div>
        <p class="muted small">Report from ${esc(fmtTime(at))} (not live). ${list.length} users.</p>
        <div class="ad-table-wrap"><table class="ad-table">
            <thead><tr><th>User</th><th>Deposit</th><th>Referral</th><th>Swap</th><th>RND</th><th>Stake</th><th>Joined</th></tr></thead>
            <tbody>${page.map((r) => `<tr><td><button type="button" class="ad-name" data-open-user="${esc(r.uid)}">${esc(r.name || 'Unknown')}</button>${r.banned ? ' <span class="ad-badge bad">banned</span>' : ''}<small>${esc(r.email)}</small></td><td>${fmtUsd(r.depositWallet)}</td><td>${fmtUsd(r.referralWallet)}</td><td>${fmtUsd(r.swapWallet)}</td><td>${fmtN(r.rndWallet, 2)}</td><td>${fmtUsd(r.totalStake)}</td><td class="small">${r.createdAt ? esc(new Date(r.createdAt).toLocaleDateString('en-IN')) : '—'}</td></tr>`).join('') || '<tr><td colspan="7" class="ad-empty">No users</td></tr>'}</tbody>
        </table></div>
        <div class="ad-pager"><button type="button" class="btn-outline-custom" data-rep-page="-1" ${S.repPage === 0 ? 'disabled' : ''}>Prev</button><span>Page ${S.repPage + 1} / ${pages}</span><button type="button" class="btn-outline-custom" data-rep-page="1" ${S.repPage >= pages - 1 ? 'disabled' : ''}>Next</button></div>
    </div>`;
}

function viewSettings() {
    return `
    <div class="card-glass ad-narrow">
        <div class="section-head"><h2><i class="bi bi-currency-exchange"></i>RND rate</h2></div>
        <p class="muted small">Used as the fallback price on Swap (when the live PancakeSwap price is not available) and for new package RND amounts where pages read it.</p>
        <form id="rateForm" class="ad-form">
            <label class="form-label" for="rateInput">1 RND = USD</label>
            <input type="number" id="rateInput" class="form-control-custom" step="0.0001" min="0.0001" value="${esc(S.rate ?? '')}" inputmode="decimal">
            <button type="submit" class="btn-primary-custom" id="rateBtn"><i class="bi bi-save"></i> Save rate</button>
            <p class="muted small">Current saved rate: <b>${S.rate ? '$' + esc(S.rate) : 'not set'}</b></p>
        </form>
    </div>
    <div class="card-glass ad-narrow">
        <div class="section-head"><h2><i class="bi bi-cloud-download"></i>Data loading</h2></div>
        <label class="ad-switch"><input type="checkbox" id="autoLoad" ${autoLoadOn() ? 'checked' : ''}> Load all users once after login (recent transactions, older pending withdrawals, totals)</label>
        <p class="muted small" style="margin-top:8px">ON = same information as the old admin, loaded one time (not kept live). OFF = cheaper; press "Reload data" when needed.</p>
    </div>`;
}

// ============================================================
// Events (one delegated handler)
// ============================================================
document.addEventListener('click', (e) => {
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.dataset.tab || t.dataset.tabGo) {
        e.preventDefault();
        S.tab = t.dataset.tab || t.dataset.tabGo;
        if (S.tab !== 'users') S.user = S.user && S.user.data !== 'loading' ? S.user : null;
        closeMenu();
        renderTab();
        window.scrollTo(0, 0);
        return;
    }
    if (t.dataset.openUser) { openUser(t.dataset.openUser); closeMenu(); return; }
    if (t.dataset.copy) { copy(t.dataset.copy, t.dataset.label || 'Text'); return; }
    if (t.dataset.wdFilter) { S.wdFilter = t.dataset.wdFilter; renderTab(); return; }
    if (t.dataset.depFilter) { S.depFilter = t.dataset.depFilter; renderTab(); return; }
    if (t.dataset.repPage) { S.repPage += Number(t.dataset.repPage); renderTab(); return; }
    if (t.dataset.wdApprove || t.dataset.wdReject) {
        const k = t.dataset.wdApprove || t.dataset.wdReject;
        const rec = S.wd.get(k) || legacyPending().find((r) => r.key === k);
        if (!rec) return;
        if (t.dataset.wdApprove) doApprove(rec); else doReject(rec);
        return;
    }
    if (t.id === 'wdOlderBtn') return loadOlderWithdrawals();
    if (t.id === 'depLoadBtn') return loadDeposits();
    if (t.id === 'repLoadBtn' || t.id === 'repLoadBtn2') return loadFullReport();
    if (t.id === 'repCsvBtn') return exportCsv();
    if (t.id === 'banBtn') return toggleBan();
});

document.addEventListener('input', (e) => {
    const id = e.target.id;
    if (id === 'wdSearch') { S.wdSearch = e.target.value; renderTab(); }
    else if (id === 'depSearch') { S.depSearch = e.target.value; renderTab(); }
    else if (id === 'repSearch') { S.repSearch = e.target.value; S.repPage = 0; renderTab(); }
    else if (id === 'txSearch') { S.txSearch = e.target.value; renderTab(); }
});

document.addEventListener('change', (e) => {
    if (e.target.id === 'txFilter') { S.txFilter = e.target.value; renderTab(); }
    else if (e.target.id === 'autoLoad') { try { localStorage.setItem(AUTOLOAD_KEY, e.target.checked ? 'on' : 'off'); } catch { /* ignore */ } toast(e.target.checked ? 'Auto-load ON' : 'Auto-load OFF'); }
});

document.addEventListener('submit', async (e) => {
    if (e.target.id === 'userSearchForm') { e.preventDefault(); searchUsers($('userSearch').value); }
    else if (e.target.id === 'adjForm') submitAdjust(e);
    else if (e.target.id === 'rateForm') {
        e.preventDefault();
        const rate = parseFloat($('rateInput').value);
        if (!(rate > 0) || !isFinite(rate)) return toast('Enter a valid rate', 'error');
        const ok = await dialog({ title: 'Change RND rate?', html: `<div class="dl-row"><span>New rate</span><b>1 RND = $${esc(rate)}</b></div>`, okText: 'Save' });
        if (!ok) return;
        try { await set(ref(db, 'settings/rate'), rate); writeAuditLog({ type: 'rate_change', rate, timestamp: Date.now() }); toast('Rate saved: $' + rate); }
        catch (err) { toast(err.message, 'error'); }
    }
});

// ============================================================
// Shell: mobile menu
// ============================================================
function closeMenu() { $('adSide')?.classList.remove('open'); $('adOverlay')?.classList.remove('active'); document.body.style.overflow = ''; }
$('adMenuBtn')?.addEventListener('click', () => { $('adSide').classList.add('open'); $('adOverlay').classList.add('active'); document.body.style.overflow = 'hidden'; });
$('adOverlay')?.addEventListener('click', closeMenu);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenu(); } });

// ============================================================
// AUTH
// ============================================================
$('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('adminEmail').value.trim().toLowerCase();
    const pass = $('adminPasswordInput').value;
    const err = $('loginError');
    const btn = $('loginBtn');
    err.textContent = '';
    if (!isAdminEmail(email)) { err.textContent = 'This email is not an admin.'; return; }
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Logging in…';
    try { await signInWithEmailAndPassword(auth, email, pass); }
    catch (error) {
        err.textContent = error.code === 'auth/too-many-requests' ? 'Too many attempts. Try later.' : 'Login failed. Check email / password.';
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-shield-lock"></i> Login';
    }
});
$('logoutBtn')?.addEventListener('click', async () => { try { await signOut(auth); } catch (e) { toast(e.message, 'error'); } });

function stopAll() {
    S.unsubs.forEach((u) => { try { u(); } catch { /* ignore */ } });
    S.unsubs = [];
}

onAuthStateChanged(auth, async (user) => {
    if (user && !isAdminEmail(user.email)) {
        let role = null;
        try { role = (await get(ref(db, `users/${user.uid}/role`))).val(); } catch { /* ignore */ }
        if (role !== 'admin') { await signOut(auth); toast('Unauthorized account', 'error'); return; }
    }
    if (user) {
        $('loginScreen').hidden = true;
        $('adApp').hidden = false;
        $('adEmail').textContent = user.email || user.uid;
        stopAll();
        S.wd.clear(); S.wdOldestKey = null; S.wdNoOlder = false; S.wdReady = false; wdFirstLoad = true;
        startWithdrawals();
        if (autoLoadOn() && !S.report) loadFullReport(true);
        S.unsubs.push(onValue(ref(db, 'settings/rate'), (s) => { S.rate = s.val(); if (S.tab === 'overview') renderTab(); }));
        S.unsubs.push(onValue(ref(db, '.info/connected'), (s) => {
            const el = $('liveIndicator');
            if (!el) return;
            const on = s.val() === true;
            el.classList.toggle('offline', !on);
            el.querySelector('.live-text').textContent = on ? 'Live' : 'Offline';
        }));
        renderTab();
    } else {
        stopAll();
        $('loginScreen').hidden = false;
        $('adApp').hidden = true;
        $('adminPasswordInput').value = '';
        $('loginBtn').disabled = false;
        $('loginBtn').innerHTML = '<i class="bi bi-shield-lock"></i> Login';
        Object.assign(S, { users: {}, deposits: null, report: null, user: null, userPending: [], txs: [] });
    }
});

window.addEventListener('pagehide', stopAll);
