// ============================================================
// ADMIN PANEL - RND STAKING (v16 — v15 design + fixes, 4 Dec 2026)
// ============================================================
// v31 (30 Dec 2026): Quick Access + Settings list also open Deposit Review
//   (deposit-review-admin.html) and Lifetime Offer Income. Nothing else changed.
// v32 (30 Dec 2026): + Bot Accounts (bot-accounts-admin.html).
// v33 (31 Dec 2026): admin login asks for the Google Authenticator code (2-step),
//   + Quick Access link to admin-2fa.html. Nothing else changed.
// v30 (22 Dec 2026): default referral levels = 10 (8/4/2/1/1/1/1/1/0.5/0.5),
//   same as server v3.9. "Use default" in Business Settings fills all 10.
//
// v29 (20 Dec 2026):
//   • Opening / reloading the panel always gets FRESH users from the
//     server (no 3-minute old copy), so a new member or package shows
//     at once after a page reload.
//   • Header shows the live status: "🟢 Live" or "🔴 Live OFF" (with the
//     reason, e.g. Rules v37 not published).
//
// v28 (20 Dec 2026):
//   • Your own member account (same e-mail as admin) is shown again in all
//     lists / transactions (v25 hid it by mistake).
//   • Recent Transactions: 50 rows + a detail line (transfer from → to,
//     referral level + from whom, swap RND in, withdrawal address).
//   • Daily releases also arrive live (server v3.7.1).
// v27 (20 Dec 2026) — LIVE UPDATES:
//   • Listens to adminFeed (newest 40 lines, tiny). Every new deposit,
//     withdrawal, transfer, swap, package, referral commission, rank reward,
//     royalty, fixed release and new registration appears at once in Recent
//     Transactions / Withdrawals / Live Activity — no refresh needed.
//   • Only that user's new transaction + balances are read (very light).
// v26 (20 Dec 2026) — ADMIN PIN + LOCKED SETTINGS:
//   • After e-mail + password the panel asks for the ADMIN PIN. The PIN is a
//     server secret (never in the database). Without it every admin function
//     refuses — no user list, no approve/reject, no settings, no Fixed release,
//     no e-mail change. 5 wrong PINs → admin locked 30 minutes.
//   • Settings (rate, commission, earning limit, withdrawal / Auto Pay) are
//     saved only through the server (adminSaveSettings) — the Rules block
//     direct writes.
//   • Auto Pay limit per account is max 50 USDT / 50 RND (fixed on the server).
// v25 (20 Dec 2026) — SECURITY:
//   • Admin CREDIT / DEBIT removed completely (no form, no code).
//   • Withdrawal approve / reject (+ refund) now done by the server function
//     adminWithdrawalAction — this browser can no longer change any balance
//     (the new Rules block it even for the admin login).
//   • Only ONE admin account: randigital236@gmail.com (admin@rndstaking.com and
//     "role: admin" removed). Users that still carry role "admin" are shown as a
//     warning on the dashboard.
//   • Auto logout after 20 minutes without activity.
// v24 (14 Dec 2026) — FAST LOADING:
//   The panel no longer downloads the whole "users" node in the browser
//   (it had grown → data took 10–15 minutes). The user list now comes from
//   the server function adminUsersLite (compressed, without old daily-release
//   lines). New / changed withdrawals still arrive live (last 25 only), and
//   every admin action reloads just that one user. "Refresh" button reloads all.
//   + New dashboard card: total Fixed Wallet RND.
// SAME design, same tabs, same buttons as v15. Fixes:
//   [COST]  v15 kept 6 live downloads open. v16 keeps only what the
//           screens use: users (1 live listener) + settings.
//           Removed full-node listeners: withdrawals, deposits,
//           transactions (global), campaign_rewards — nothing on screen
//           needed them (all data comes from users).
//           Listeners are never opened twice (v15 re-opened them on
//           every login event = full download again).
//   [MONEY] Swap Wallet supported: a rejected Swap Wallet withdrawal is
//           refunded to the Swap Wallet (v15 sent it to Referral Wallet).
//           Admin can view / credit / debit Swap Wallet.
//   [SHOW]  Withdrawals show "AMOUNT TO PAY" (net after fee) + requested
//           amount + fee %. RND amounts show "RND" (not "$").
//           New types named properly: Pending Release, Swap, Rank Reward,
//           Package Purchase, Transfer.
//   [FIX]   RND adjustments are saved with currency RND (v15 saved USDT).
//   Refund / approve / adjust logic is otherwise unchanged from v15.
//   v23 (12 Dec 2026): Fixed Wallet tab — "Old 6 Months Fixed" box: find the
//           6M Fixed packages bought before the Fixed Wallet (they still
//           auto-release on maturity day) and MOVE chosen ones to the Fixed
//           Wallet (Locked RND → Fixed Wallet, same RND) so they are released
//           by admin % like new ones. Server: adminFixedRelease listOld/moveOld (v3.3).
//   v22 (11 Dec 2026): 🔒 FIXED WALLET tab — every 6M/12M Fixed package (fixedIndex),
//           filters Ready / Waiting / Completed, search, select, release any %
//           (Fixed Wallet → RND Wallet) via function adminFixedRelease (v3.2),
//           release history, CSV. Members never see the schedule.
//   v21 (11 Dec 2026): ⚙️ BUSINESS SETTINGS (tab renamed from "2X Limit")
//           • Earning limit multiplier 1X–6X (settings/earningLimit/multiplier)
//           • Referral commission 1–10 levels, any % per level
//             (settings/commission/levels, default 8/4/2/1/1). Needs Functions v3.1.
//           • Labels show the chosen multiplier (3X, 5X …) instead of fixed "2X".
//   v20 (11 Dec 2026): 🎯 2X LIMIT tab — ON/OFF switch (settings/earningLimit)
//           and the member report (Cloud Function adminEarningsReport):
//           packages, 2X limit, referral + rank income, left / over,
//           lapsed income and BV; filter, search, CSV download.
//   v19 (8 Dec 2026): ⚡ AUTO PAY tab — hot wallet address + USDT/RND/BNB
//           balances (Cloud Function adminHotWallet, key stays on the server),
//           Auto Pay ON/OFF, per-user daily auto limit (default 50 USDT /
//           50 RND), company daily cap, RND / Referral / Swap withdrawal
//           open/closed, closed message → settings/withdrawal.
//           Withdrawals tab: "⚡ Auto paying" (processing — no buttons, so it
//           can never be paid twice), "⚡ Auto paid", and why a small one
//           went to the admin. Nothing else changed.
//   v18 (7 Dec 2026): ✉️ EMAIL CHANGE tab — admin can change a user's LOGIN
//           email (lost phone / closed email) through the Cloud Function
//           adminChangeEmail (server, Admin SDK). Optional: log the user out
//           on all devices + make a "set new password" link. Every change is
//           logged in admin/emailChanges. Nothing else changed.
//   v17 (5 Dec 2026): 💸 ONE-CLICK PAY for withdrawals — admin pays USDT /
//           RND (BEP-20, BSC) from his own MetaMask / Trust Wallet with one
//           click; tx hash saved; approved automatically after the BSC
//           receipt; locked so it can never be paid twice. Users never
//           connect a wallet. Old Approve / Reject buttons unchanged.
// ============================================================
// (v15 notes below)
// ============================================================
// Changes from v14 (v15):
//   - ✅ LIVE UPDATE: ab input me cursor hone par bhi screen live update hoti hai (typed text/filter safe rehta hai)
//   - ✅ New withdrawal aate hi toast + browser tab title me pending count
//   - ✅ Refund wallet fallback ab currency se (USDT->referralWallet, RND->rndWallet)
//   - ✅ Naye Rules ke 'admin' node me audit log (admin/audit_log) wapas chalu
// Changes from v13:
//   - ✅ NEW: Dono admin emails se login (admin@rndstaking.com + randigital236@gmail.com)
//   - ✅ FIXED: Withdrawal REJECT par balance wapas wallet me (Withdrawal page jaisa)
//   - ✅ FIXED: Rules me na hone wale paths (admin/withdrawals, admin/audit_log) hataye
//             -> permission_denied errors band, global "transactions" sync ab skip nahi hota
//   - ✅ FIXED: Settings/Adjust form listener turant attach (300ms delay hata diya)
//   - ✅ KEPT: Search UI, Activity feed, Security, Mobile, sab kuch same
//   - ✅ Firebase Rules me KOI change nahi chahiye
// ============================================================

import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, getMultiFactorResolver, TotpMultiFactorGenerator } from "firebase/auth";
import { getDatabase, ref, get, update, set, onValue, remove, runTransaction, push, query, orderByChild, equalTo, limitToLast } from "firebase/database";
import { getFunctions, httpsCallable } from "firebase/functions";

// 🔥 FIREBASE CONFIG (rnd2-70080)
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
const functions = getFunctions(app, 'asia-southeast1');

// v26: Admin PIN (kept only in this tab's memory) + wrapper for admin functions
let ADMIN_PIN = '';
function adminCall(name, opts) {
    const fn = httpsCallable(functions, name, opts);
    return async (data) => {
        try { return await fn({ ...(data || {}), pin: ADMIN_PIN }); }
        catch (e) {
            const c = String((e && e.code) || '');
            if (c.includes('permission-denied') && /PIN/i.test(String(e.message))) { ADMIN_PIN = ''; setTimeout(() => location.reload(), 2500); }
            throw e;
        }
    };
}
async function saveSettingServer(key, value) {
    const r = await adminCall('adminSaveSettings')({ key, value });
    const d = (r && r.data) || {};
    if (!d.ok) throw new Error(d.error || 'Not saved');
    return d.value;
}

// v25: only ONE admin account (same as Rules + Functions)
const ADMIN_EMAILS = ['randigital236@gmail.com'];
function isAdminEmail(email) {
  return ADMIN_EMAILS.includes(String(email || '').trim().toLowerCase());
}

const CAMPAIGN_ID = 'direct_offer_2026';
const VALID_WALLETS = ['depositWallet', 'referralWallet', 'rndWallet', 'swapWallet'];
const WALLET_LABELS = { depositWallet: 'Deposit Wallet', referralWallet: 'Referral Wallet', rndWallet: 'RND Wallet', swapWallet: 'Swap Wallet' };

// ============================================================
// GLOBAL STATE
// ============================================================
let currentTab = 'dashboard';
let allUsers = {};
let allTransactions = [];
let allPackages = [];
let allWithdrawals = {};
let allDeposits = {};
let allCampaignRewards = {};
let allSettings = { rate: 1.00 };
let isDataLoaded = false;
let dataListeners = {};

let activityFeed = [];
let seenActivityIds = new Set();

let previousSnapshot = {
    users: new Set(), packages: new Set(),
    transactions: new Set(), campaignRewards: new Set(),
    deposits: new Set(), initialized: false
};

// 🔥 LOCAL VARIABLES FOR MOBILE FRIENDLY SELECTION
let mobileAdjustUser = null;
// ✉️ Email change tool state (v18)
let emailTool = { uid: null, busy: false, result: null, error: '', logs: null, logsLoading: false };
let adjustSearchTimeout = null;
let topSearchTimeout = null;

// ============================================================
// XSS HELPERS
// ============================================================
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}
function escapeHtmlPlain(t) { return String(t == null ? '' : t); }
function escapeAttr(text) {
    if (text === null || text === undefined) return '';
    return String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Amount with the right unit: RND → "12.5000 RND", USDT → "$12.50"
function txCurrency(tx) {
    const c = String((tx && tx.currency) || '').toUpperCase();
    if (c) return c;
    return ['daily_release', 'pending_release', 'package_completed'].includes(tx && tx.type) ? 'RND' : 'USDT';
}
function fmtAmount(amount, currency) {
    const n = Number(amount) || 0;
    return String(currency).toUpperCase() === 'RND' ? `${n.toFixed(4)} RND` : `${n.toFixed(2)} USDT`;
}
// Which wallet a transaction came from / went to (shown under the amount)
function txWalletName(tx) {
    if (!tx) return '';
    const w = tx.deductedFromWallet || tx.walletType || tx.fromWallet || tx.sourceWallet || tx.toWallet || tx.wallet;
    if (WALLET_LABELS[w]) return WALLET_LABELS[w];
    switch (tx.type) {
        case 'deposit': case 'rank_reward': return 'Deposit Wallet';
        case 'referral_commission': case 'level_commission': case 'direct_commission': case 'team_commission': case 'referral_bonus': return 'Referral Wallet';
        case 'daily_release': case 'pending_release': case 'package_completed': return 'RND Wallet';
        case 'swap': return 'RND Wallet → Swap Wallet';
        case 'withdrawal': return String(tx.currency || '').toUpperCase() === 'RND' ? 'RND Wallet' : '';
        case 'package': case 'package_purchase': {
            const parts = [];
            if (Number(tx.depositWalletPaid) > 0) parts.push('Deposit');
            if (Number(tx.referralWalletPaid) > 0) parts.push('Referral');
            if (Number(tx.swapWalletPaid) > 0) parts.push('Swap');
            if (parts.length) return parts.join(' + ') + ' Wallet';
            return tx.paymentMethod ? String(tx.paymentMethod).replace(/_/g, ' + ') : '';
        }
        default: return '';
    }
}
function txDisplayAmount(tx) {
    if (tx.type === 'swap') return fmtAmount(tx.amountOut ?? tx.amount, 'USDT');
    return fmtAmount(tx.amount ?? tx.usdtAmount, txCurrency(tx));
}
const DEBIT_TYPES = ['withdrawal', 'admin_debit', 'direct_offer_withdrawal', 'package', 'package_purchase', 'transfer_sent'];

// ============================================================
// SAFE RENDER (Prevents input loss on live updates)
// ============================================================
let renderTimer = null;

function captureUiState() {
    const st = { values: {}, focusId: null, selStart: null, selEnd: null, scrollY: window.scrollY };
    const box = document.getElementById('adminContent');
    if (!box) return st;
    box.querySelectorAll('input[id], select[id], textarea[id]').forEach(el => {
        if (el.type === 'hidden') return;
        st.values[el.id] = (el.type === 'checkbox' || el.type === 'radio')
            ? { checked: el.checked } : { value: el.value };
    });
    const a = document.activeElement;
    if (a && a.id && box.contains(a)) {
        st.focusId = a.id;
        try { st.selStart = a.selectionStart; st.selEnd = a.selectionEnd; } catch (e) { /* ignore */ }
    }
    return st;
}

function restoreUiState(st) {
    for (const id in st.values) {
        const el = document.getElementById(id);
        if (!el) continue;
        const v = st.values[id];
        if ('checked' in v) el.checked = v.checked;
        else if (el.value !== v.value) el.value = v.value;
    }
    // Search/filter boxes: filter dobara lagao
    ['userSearchInput', 'tabSearchBox', 'adjustSearchInput'].forEach(id => {
        const el = document.getElementById(id);
        if (el && el.value) el.dispatchEvent(new Event('input'));
    });
    if (st.focusId) {
        const f = document.getElementById(st.focusId);
        if (f) {
            f.focus();
            try { if (st.selStart !== null) f.setSelectionRange(st.selStart, st.selEnd); } catch (e) { /* number input etc. */ }
        }
    }
    window.scrollTo(0, st.scrollY);
}

// Live update: ek saath aaye kai events ek hi render me merge (250ms), input value/focus safe
function safeRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
        const st = captureUiState();
        renderDashboard();
        restoreUiState(st);
    }, 250);
}

// ============================================================
// TOAST
// ============================================================
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast-custom ${type}`;
    const icon = type === 'success' ? 'bi-check-circle-fill text-success' :
                 type === 'error' ? 'bi-exclamation-triangle-fill text-danger' :
                 type === 'warning' ? 'bi-exclamation-triangle-fill text-warning' :
                 'bi-info-circle-fill text-info';
    toast.innerHTML = `<i class="bi ${icon}"></i><span class="toast-msg">${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

// ============================================================
// COPY ADDRESS
// ============================================================
window.copyAddress = function(address, label = 'Address', btnElement) {
    if (!address || address === 'N/A') {
        showToast('❌ No address to copy!', 'error');
        return;
    }
    const cleanAddress = String(address).trim();
    const doCopy = () => {
        if (btnElement) {
            const originalHtml = btnElement.innerHTML;
            btnElement.classList.add('copied');
            btnElement.innerHTML = '<i class="bi bi-check-lg"></i> Copied!';
            setTimeout(() => {
                btnElement.classList.remove('copied');
                btnElement.innerHTML = originalHtml;
            }, 2000);
        }
        showToast(`✅ ${label} copied`, 'success');
    };
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(cleanAddress).then(doCopy).catch(() => {
            fallbackCopy(cleanAddress);
            doCopy();
        });
    } else {
        fallbackCopy(cleanAddress);
        doCopy();
    }
};

function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { console.error('Copy failed:', e); }
    document.body.removeChild(ta);
}

// ============================================================
// RELATIVE TIME
// ============================================================
function relativeTime(timestamp) {
    if (!timestamp) return 'N/A';
    const diff = Math.floor((Date.now() - timestamp) / 1000);
    if (diff < 5) return 'Just now';
    if (diff < 60) return `${diff} sec ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)} days ago`;
    if (diff < 31536000) return `${Math.floor(diff / 2592000)} months ago`;
    return `${Math.floor(diff / 31536000)} years ago`;
}

// ============================================================
// REFERRAL HELPERS
// ============================================================
function getSponsorInfo(candidate, ownerMap) {
    const sponsorUid = candidate.sponsorUid || candidate.referredByUid || null;
    if (sponsorUid && ownerMap[sponsorUid]) {
        const s = ownerMap[sponsorUid];
        return { uid: sponsorUid, name: s.name || s.username || 'Unknown', username: s.username || 'N/A' };
    }
    const legacy = candidate.referredBy || candidate.sponsor || null;
    if (legacy) {
        for (const oUid in ownerMap) {
            const o = ownerMap[oUid];
            if (String(legacy) === String(o.referralCode || '') ||
                String(legacy) === String(o.username || '') ||
                String(legacy) === String(oUid)) {
                return { uid: oUid, name: o.name || o.username || 'Unknown', username: o.username || 'N/A' };
            }
        }
        return { uid: null, name: String(legacy), username: String(legacy) };
    }
    return null;
}

// ============================================================
// AUTH (Dono admin emails)
// ============================================================
document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const email = document.getElementById('adminEmail').value.trim().toLowerCase();
    const password = document.getElementById('adminPasswordInput').value;
    const btn = document.getElementById('loginBtn');
    const errorDiv = document.getElementById('loginError');
    errorDiv.style.display = 'none';

    // Pehle hi check: sirf 2 admin emails allowed
    if (!isAdminEmail(email)) {
        errorDiv.style.display = 'block';
        errorDiv.textContent = '❌ Ye email admin nahi hai.';
        showToast('❌ Unauthorized email!', 'error');
        return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Logging in...';
    try {
        try {
            await signInWithEmailAndPassword(auth, email, password);
        } catch (mfaErr) {
            // v33: Google Authenticator (2-step) — ask for the 6-digit code
            if (mfaErr.code !== 'auth/multi-factor-auth-required') throw mfaErr;
            const resolver = getMultiFactorResolver(auth, mfaErr);
            const hint = resolver.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
            if (!hint) throw mfaErr;
            for (let tries = 0; ; tries++) {
                const code = (prompt('🔐 Google Authenticator\n\nType the 6-digit code for "RND Admin":') || '').trim();
                if (!code) throw new Error('Login cancelled — Google Authenticator code needed.');
                try {
                    await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code));
                    break;
                } catch (codeErr) {
                    if (codeErr.code === 'auth/invalid-verification-code' && tries < 2) { alert('❌ Wrong code. Try the newest code from the app.'); continue; }
                    throw codeErr;
                }
            }
        }
    } catch (error) {
        errorDiv.style.display = 'block';
        errorDiv.textContent = '❌ ' + error.message;
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-shield-lock me-2"></i>Login';
        showToast('❌ Login failed: ' + error.message, 'error');
    }
});

window.logoutAdmin = async function () {
    ADMIN_PIN = '';
    try { await signOut(auth); } catch (error) { showToast('❌ Logout error: ' + error.message, 'error'); }
};
document.getElementById('logoutBtn').addEventListener('click', window.logoutAdmin);


// Audit log (naye Rules ke "admin" node me) — fail ho to main kaam par asar nahi
async function writeAuditLog(record) {
    try {
        const id = record.txId || ('log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6));
        await update(ref(db, `admin/audit_log/${id}`), { ...record, loggedAt: Date.now(), loggedBy: auth.currentUser?.email || 'admin' });
    } catch (e) {
        console.warn('Audit log write failed (non-critical):', e);
    }
}

// ============================================================
// 🔥 WITHDRAWAL — SAFE STATUS UPDATE (+ REFUND ON REJECT)
// ============================================================
// Reject par: user ka deducted amount wapas uske wallet me jata hai.
//  - Amount  : deductedAmount (agar nahi to withdrawal ka amount)
//  - Wallet  : deductedFromWallet / walletType / sourceWallet / fromWallet
//              (kuch na mile to currency se: RND -> rndWallet, baaki -> referralWallet)
//  - Agar tx me deducted === false likha ho to refund nahi hota
//  - Dobara refund kabhi nahi hota (refunded flag + pending-only check)
// ============================================================
const withdrawalActionFn = adminCall('adminWithdrawalAction', { timeout: 60000 });
// v25: approve / reject (+ refund) is done by the SERVER. This browser never
// changes a balance.
async function updateWithdrawalStatusAtomic(uid, withdrawalId, newStatus, remark = '', extra = null) {
    if (!['approved', 'rejected'].includes(newStatus)) return { success: false, error: 'Invalid target status' };
    const pay = extra && extra.payTxHash ? {
        payTxHash: extra.payTxHash, paidFrom: extra.paidFrom, paidTo: extra.paidTo, paidToken: extra.paidToken,
        paidAmount: extra.paidAmount, paidBlock: extra.paidBlock || undefined
    } : null;
    try {
        const res = await withdrawalActionFn({ uid, withdrawalId, action: newStatus === 'approved' ? 'approve' : 'reject', remark: remark || '', pay });
        const d = (res && res.data) || {};
        if (d.success) refreshUser(uid);
        return d.success ? { success: true, refund: d.refund || null } : { success: false, error: d.error || 'Failed' };
    } catch (err) {
        console.error('adminWithdrawalAction error:', err);
        const code = String((err && err.code) || '');
        if (code.includes('not-found') || code.includes('internal')) return { success: false, error: 'Function "adminWithdrawalAction" not reachable — please deploy rnd-functions (v3.5).' };
        return { success: false, error: (err && err.message) || 'Failed' };
    }
}

// Status ko baaki locations me sync (sirf jo Rules me allowed hain: withdrawals, transactions)
async function syncWithdrawalAcrossLocations(withdrawalId, newStatus, remark, extra = null) {
    const now = Date.now();

    const syncPath = async (path) => {
        try {
            const q = query(ref(db, path), orderByChild('withdrawalId'), equalTo(withdrawalId));
            const snap = await get(q);
            if (!snap.exists()) return;
            const data = snap.val();
            const jobs = [];
            for (const key in data) {
                jobs.push(update(ref(db, path + '/' + key), {
                    status: newStatus,
                    updatedAt: now,
                    remark: remark || data[key].remark || '',
                    ...(extra && extra.payTxHash ? { payTxHash: extra.payTxHash, paidAmount: extra.paidAmount, paidToken: extra.paidToken, paidAt: extra.paidAt } : {})
                }));
            }
            await Promise.all(jobs);
        } catch (err) {
            console.warn(`Sync warning for "${path}" (non-critical):`, err);
        }
    };

    // Dono independent — ek fail ho to dusra chalta rahega
    await Promise.all([syncPath('withdrawals'), syncPath('transactions')]);
}

// ============================================================
// 🔥 ADMIN ADJUSTMENT — SAFE WITH AUDIT (audit user ke transactions me save hota hai)
// ============================================================
// v25: admin credit / debit REMOVED (security). Kept only as a stub.
async function processAdminAdjustment() {
    return { success: false, error: 'Credit / Debit is disabled for security.' };
}

// ============================================================
// AUTH STATE
// ============================================================
onAuthStateChanged(auth, (user) => {
    if (user && !isAdminEmail(user.email)) {
        signOut(auth);
        showToast('❌ Unauthorized access!', 'error');
        return;
    }

    if (user) {
        document.getElementById('passwordScreen').style.display = 'none';
        document.getElementById('mainNav').style.display = 'flex';
        document.getElementById('adminContent').style.display = 'block';
        document.getElementById('userEmail').textContent = user.email;
        document.getElementById('dbStatus').className = 'db-status loading';
        document.getElementById('dbStatus').innerHTML = '<i class="bi bi-database"></i> Authenticated';
        askAdminPin();
    } else {
        document.getElementById('passwordScreen').style.display = 'flex';
        document.getElementById('mainNav').style.display = 'none';
        document.getElementById('adminContent').style.display = 'none';
        document.getElementById('adminPasswordInput').value = '';
        document.getElementById('adminPasswordInput').focus();
        document.getElementById('loginBtn').disabled = false;
        document.getElementById('loginBtn').innerHTML = '<i class="bi bi-shield-lock me-2"></i>Login';
        for (let key in dataListeners) if (typeof dataListeners[key] === 'function') dataListeners[key]();
        dataListeners = {};
        allUsers = {}; allTransactions = []; allPackages = [];
        allWithdrawals = {}; allDeposits = {};
        allCampaignRewards = {};
        activityFeed = []; seenActivityIds.clear();
        previousSnapshot = {
            users: new Set(), packages: new Set(),
            transactions: new Set(), campaignRewards: new Set(),
            deposits: new Set(), initialized: false
        };
        isDataLoaded = false;
        panelStarted = false;
        mobileAdjustUser = null;
    }
});


// v25: accounts that still carry role "admin" (no longer gives any power,
// but a hacker may have set it — check who they are)
function suspiciousRoleHtml() {
    const list = Object.entries(allUsers || {}).filter(([, u]) => u && u.role === 'admin' && !isAdminEmail(u.email));
    if (!list.length) return '';
    return `<div class="alert mb-3" style="background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.45);color:#fca5a5;">
        <b><i class="bi bi-exclamation-octagon"></i> ${list.length} account(s) have role "admin"</b> — this no longer gives admin power, but please check them:
        <div class="small mt-1">${list.slice(0, 20).map(([k, u]) => `${escapeHtml(u.name || '')} · ${escapeHtml(u.email || '')} · <span class="font-monospace">${escapeHtml(k)}</span>`).join('<br>')}</div></div>`;
}

// v25: every past admin credit / debit (to check what a hacker may have done)
function adjustHistoryHtml() {
    const list = (allTransactions || []).filter((t) => t && (t.type === 'admin_credit' || t.type === 'admin_debit'))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    if (!list.length) return '';
    const rows = list.slice(0, 200).map((t) => {
        const u = t.user || allUsers[t.uid] || {};
        const cur = t.walletType === 'rndWallet' || String(t.currency || '').toUpperCase() === 'RND' ? 'RND' : 'USDT';
        return `<tr><td>${escapeHtml(new Date(t.timestamp || 0).toLocaleString('en-IN'))}</td><td>${t.type === 'admin_credit' ? '<span class="text-success">CREDIT</span>' : '<span class="text-danger">DEBIT</span>'}</td>
            <td>${escapeHtml(fmtAmount(t.amount || 0, cur))}</td><td>${escapeHtml(WALLET_LABELS[t.walletType] || t.walletType || '')}</td>
            <td>${escapeHtml(u.name || '')}<br><small class="text-muted">${escapeHtml(u.email || '')} · ${escapeHtml(t.uid || '')}</small></td><td><small>${escapeHtml(t.description || '')}</small></td></tr>`;
    }).join('');
    return `<details class="card-glass mb-3" style="border-color:rgba(251,191,36,.4);"><summary style="cursor:pointer;color:#fbbf24;font-weight:700;">
        <i class="bi bi-clipboard-data"></i> Old admin Credit / Debit history (${list.length}) — check for anything you did not do</summary>
        <div class="table-responsive mt-2"><table class="table table-custom"><thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Wallet</th><th>User</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}

// ============================================================
// v26: ADMIN PIN SCREEN (after e-mail + password)
// ============================================================
const adminUnlockFn = httpsCallable(functions, 'adminUnlock', { timeout: 30000 });
function askAdminPin(msg) {
    const ac = document.getElementById('adminContent');
    if (!ac) return;
    ac.innerHTML = `<div class="d-flex justify-content-center py-5"><form id="pinForm" class="card-glass" style="max-width:380px;width:100%;text-align:center;">
        <div style="font-size:2.4rem;color:#2ecc71;"><i class="bi bi-shield-lock-fill"></i></div>
        <h5 class="fw-bold mt-2">Admin PIN</h5>
        <p class="text-muted small">Second lock for the admin panel. Without the PIN nothing can be seen or changed.</p>
        <input id="pinInput" type="password" class="form-control form-control-custom text-center mb-3" autocomplete="off" placeholder="Enter Admin PIN" style="font-size:1.2rem;letter-spacing:4px;">
        <div id="pinMsg" class="small mb-2" style="color:#f87171;min-height:1.2em;">${msg ? escapeHtml(msg) : ''}</div>
        <button id="pinBtn" class="btn btn-success w-100" type="submit"><i class="bi bi-unlock"></i> Unlock</button>
        <button class="btn btn-link btn-sm text-muted mt-2" type="button" onclick="logoutAdmin()">Logout</button></form></div>`;
    const f = document.getElementById('pinForm');
    const inp = document.getElementById('pinInput');
    setTimeout(() => inp && inp.focus(), 50);
    f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pin = String(inp.value || '');
        if (!pin) return;
        const btn = document.getElementById('pinBtn');
        btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Checking…';
        try {
            await adminUnlockFn({ pin });
            ADMIN_PIN = pin; inp.value = '';
            showToast('✅ Welcome Admin!', 'success');
            loadAdminPanel();
        } catch (err) {
            const code = String((err && err.code) || '');
            const m = code.includes('not-found') || (code.includes('internal') && !err.message)
                ? 'Function "adminUnlock" not reachable — please deploy rnd-functions (v3.6).'
                : (err && err.message) || 'Wrong PIN';
            document.getElementById('pinMsg').textContent = m;
            btn.disabled = false; btn.innerHTML = '<i class="bi bi-unlock"></i> Unlock';
            inp.value = ''; inp.focus();
        }
    });
}

// ============================================================
// v27: LIVE FEED → update only the users that changed
// ============================================================
const feedQueue = new Map();   // uid -> { txIds:Set, register:bool }
let feedTimer = null;
function queueFeed(f) {
    const add = (uid, txId, reg) => {
        if (!uid || typeof uid !== 'string') return;
        const q = feedQueue.get(uid) || { txIds: new Set(), register: false };
        if (txId) q.txIds.add(String(txId));
        if (reg) q.register = true;
        feedQueue.set(uid, q);
    };
    add(f.uid, f.txId, f.type === 'register');
    clearTimeout(feedTimer);
    feedTimer = setTimeout(flushFeed, 700);
}
const FEED_FIELDS = ['depositWallet', 'referralWallet', 'rndWallet', 'swapWallet', 'lockedRND', 'fixedWallet',
    'totalReferrals', 'referralEarnings', 'teamBusiness', 'totalStake', 'totalReleased'];
async function applyFeedUser(uid, q) {
    const old = allUsers[uid];
    if (q.register || !old) { await refreshUser(uid); return; }
    const base = `users/${uid}`;
    const ids = [...q.txIds];
    const [txSnaps, valSnaps] = await Promise.all([
        Promise.all(ids.map((id) => get(ref(db, `${base}/transactions/${id}`)))),
        Promise.all(FEED_FIELDS.map((f) => get(ref(db, `${base}/${f}`))))
    ]);
    const nu = { ...old, transactions: { ...(old.transactions || {}) } };
    const pkgIds = [];
    ids.forEach((id, i) => {
        if (!txSnaps[i].exists()) return;
        const tx = txSnaps[i].val();
        nu.transactions[id] = tx;
        if (tx && tx.type === 'package' && tx.packageId) pkgIds.push(String(tx.packageId));
    });
    FEED_FIELDS.forEach((f, i) => { if (valSnaps[i].exists()) nu[f] = valSnaps[i].val(); });
    if (pkgIds.length) {
        const ps = await Promise.all(pkgIds.map((p) => get(ref(db, `${base}/packages/${p}`))));
        nu.packages = { ...(old.packages || {}) };
        pkgIds.forEach((p, i) => { if (ps[i].exists()) nu.packages[p] = ps[i].val(); });
    }
    allUsers = { ...allUsers, [uid]: nu };
    detectActivityFromUsers({ [uid]: nu }, { [uid]: old }, allUsers);
}
async function flushFeed() {
    const jobs = [...feedQueue.entries()];
    feedQueue.clear();
    for (const [uid, q] of jobs) {
        try { await applyFeedUser(uid, q); } catch (e) { console.warn('feed user', uid, e && e.message); }
    }
    extractTransactionsFromUsers();
    if (isDataLoaded) safeRender();
}

// v28: one short detail line for Recent Transactions
function txDetail(t) {
    if (!t) return '';
    const nm = (x) => String(x || '').slice(0, 40);
    if (t.type === 'transfer_sent') return `→ to ${nm(t.to || t.toUsername || t.toUid)}`;
    if (t.type === 'transfer_received') return `← from ${nm(t.from || t.fromUsername || t.fromUid)}`;
    if (t.type === 'referral_commission' || t.type === 'level_commission' || t.type === 'direct_commission' || t.type === 'team_commission')
        return `Level ${t.level || t.referralLevel || '?'}${t.percent ? ' (' + t.percent + '%)' : ''} from ${nm(t.fromName || t.fromUser || t.fromUsername || t.fromUid)}${t.packageAmount ? ' · $' + t.packageAmount + ' package' : ''}`;
    if (t.type === 'swap') return `${(Number(t.amountIn) || 0).toFixed(4)} RND → USDT`;
    if (t.type === 'withdrawal') return `${t.walletAddress ? String(t.walletAddress).slice(0, 8) + '…' + String(t.walletAddress).slice(-6) : ''}${t.autoPayStatus === 'paid' || t.paidVia === 'auto_pay' ? ' · Auto Pay' : ''}`;
    if (t.type === 'package') return `${nm(t.planName)}${t.rndReceived ? ' · ' + (Number(t.rndReceived) || 0).toFixed(2) + ' RND' : ''}`;
    if (t.type === 'rank_reward') return nm(t.rank);
    if (t.type === 'fixed_release') return nm(t.planName);
    return '';
}

// v25: auto logout after 20 minutes without activity
let __lastAct = Date.now();
['click', 'keydown', 'mousemove', 'touchstart', 'scroll'].forEach((ev) => document.addEventListener(ev, () => { __lastAct = Date.now(); }, { passive: true }));
setInterval(() => {
    if (auth.currentUser && Date.now() - __lastAct > 20 * 60 * 1000) {
        signOut(auth).finally(() => location.reload());
    }
}, 60000);

// ============================================================
// v24: FAST USER LOADING (server function adminUsersLite)
// ============================================================
const usersLiteFn = adminCall('adminUsersLite', { timeout: 300000 });
let liteState = { loading: false, at: 0, info: null, error: '' };
async function gunzipB64(b64) {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
}
// Same trimming as the server (keeps the list light when one user is reloaded)
function trimUserLite(u) {
    if (!u || typeof u !== 'object') return u;
    const out = { ...u };
    if (u.transactions && typeof u.transactions === 'object') {
        const keep = {}, rel = [];
        for (const [id, tx] of Object.entries(u.transactions)) {
            if (tx && (tx.type === 'daily_release' || tx.type === 'pending_release')) rel.push([id, tx]); else keep[id] = tx;
        }
        rel.sort((a, b) => (Number(b[1].timestamp) || 0) - (Number(a[1].timestamp) || 0));
        rel.slice(0, 20).forEach(([id, tx]) => { keep[id] = tx; });
        out.transactions = keep;
    }
    if (u.withdrawalSettings && typeof u.withdrawalSettings === 'object') {
        const ws = {};
        for (const [k, v] of Object.entries(u.withdrawalSettings)) if (!/hash|salt|password|pin|secret/i.test(k)) ws[k] = v;
        out.withdrawalSettings = ws;
    }
    return out;
}
function liteStatusHtml() {
    if (liteState.loading) return '<span class="text-warning"><span class="spinner-border spinner-border-sm"></span> Loading users…</span>';
    if (liteState.error) return `<span class="text-danger">⚠️ ${escapeHtml(liteState.error)}</span>`;
    if (!liteState.at) return '';
    const t = new Date(liteState.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    return `<span class="text-muted">Users updated ${t}</span>`;
}
function paintLiteStatus() {
    const el = document.getElementById('liteStatus');
    if (el) el.innerHTML = liteStatusHtml();
}
async function loadUsersLite(force) {
    if (liteState.loading) return;
    liteState.loading = true; liteState.error = ''; paintLiteStatus();
    try {
        const res = await usersLiteFn({ force: !!force });
        const d = res && res.data;
        if (!d || !d.ok || !d.gz) throw new Error('Server sent no data');
        const newUsers = JSON.parse(await gunzipB64(d.gz)) || {};
        detectActivityFromUsers(newUsers, allUsers);
        allUsers = newUsers;
        liteState.at = d.at || Date.now(); liteState.info = d.info || null;
        extractTransactionsFromUsers();
        if (d.info) console.log('[admin] users loaded', d.count, 'users, sent', d.info.sentMB, 'MB (full', d.info.fullMB, 'MB)', d.cached ? '(cached)' : '', d.info.heaviest);
    } catch (e) {
        console.error('Users load error:', e);
        const code = String((e && e.code) || '');
        liteState.error = code.includes('not-found') || code.includes('internal')
            ? 'Function "adminUsersLite" not reachable — please deploy rnd-functions.zip (v3.4).'
            : 'Error loading users: ' + (e && e.message || e);
        showToast('⚠️ ' + liteState.error, 'error');
    } finally {
        liteState.loading = false;
        if (isDataLoaded) safeRender(); else paintLiteStatus();
    }
}
window.refreshAllUsers = function () { loadUsersLite(true); };
// Reload ONE user (after an admin action / live withdrawal change)
async function refreshUser(uid) {
    if (!uid) return;
    try {
        const snap = await get(ref(db, `users/${uid}`));
        const old = allUsers[uid];
        if (snap.exists()) {
            const nu = trimUserLite(snap.val());
            allUsers = { ...allUsers, [uid]: nu };
            detectActivityFromUsers({ [uid]: nu }, old ? { [uid]: old } : {}, allUsers);
        } else {
            const c = { ...allUsers }; delete c[uid]; allUsers = c;
        }
        extractTransactionsFromUsers();
        if (isDataLoaded) safeRender();
    } catch (e) { console.warn('refreshUser', uid, e && e.message); }
}

// ============================================================
// REALTIME LISTENERS
// ============================================================
function setupRealtimeListeners() {
    // v16: never open the same listeners twice (each re-open = full download)
    if (dataListeners.users) return;

    // v24: users come from the server (adminUsersLite) — no full download here.
    dataListeners.users = true;
    loadUsersLite(true);   // v29: always fresh on open / reload
    // Live: only the newest 25 withdrawal records (tiny). A new / changed one
    // reloads just that user, so pending withdrawals still appear at once.
    const seenW = {};
    let firstW = true;
    dataListeners.withdrawals = onValue(query(ref(db, 'withdrawals'), limitToLast(25)), (snap) => {
        const v = snap.exists() ? snap.val() : {};
        const changed = new Set();
        for (const [k, w] of Object.entries(v)) {
            const sig = (w && w.status) + '|' + (w && (w.updatedAt || w.processedAt || ''));
            if (!firstW && seenW[k] !== sig && w && w.uid) changed.add(w.uid);
            seenW[k] = sig;
        }
        firstW = false;
        changed.forEach((uid) => refreshUser(uid));
    }, (error) => console.warn('Withdrawals listener:', error && error.message));

    // v27: live feed of every new transaction (written by the server)
    const feedSeen = new Set();
    let feedFirst = true;
    dataListeners.feed = onValue(query(ref(db, 'adminFeed'), limitToLast(40)), (snap) => {
        const v = snap.exists() ? snap.val() : {};
        for (const [k, f] of Object.entries(v)) {
            if (feedSeen.has(k)) continue;
            feedSeen.add(k);
            if (!feedFirst && f && f.uid) queueFeed(f);
        }
        feedFirst = false;
        setFeedState('on');
    }, (error) => {
        console.warn('Feed listener:', error && error.message);
        const denied = /permission|denied/i.test(String((error && (error.code || error.message)) || ''));
        setFeedState('off', denied ? 'Firebase Rules v37 not published (adminFeed read denied)' : String((error && error.message) || 'error'));
    });

    // v16: withdrawals / deposits / global transactions / campaign_rewards
    // listeners removed — every screen reads from users (no extra download).

    dataListeners.settings = onValue(ref(db, 'settings'), (snapshot) => {
        allSettings = snapshot.exists() ? snapshot.val() : { rate: 1.00 };
        if (isDataLoaded) {
            const rateInput = document.getElementById('rndRate');
            const rateDisplay = document.getElementById('currentRateDisplay');
            if (rateInput && allSettings.rate) {
                rateInput.value = allSettings.rate;
                if (rateDisplay) rateDisplay.textContent = allSettings.rate;
            }
            safeRender();
        }
    });

    paintDbStatus();
}

// v29: live status in the header
let feedState = { s: 'wait', why: '' };
function paintDbStatus() {
    const el = document.getElementById('dbStatus');
    if (!el) return;
    if (feedState.s === 'off') {
        el.className = 'db-status loading';
        el.style.color = '#f87171';
        el.title = feedState.why;
        el.innerHTML = '<i class="bi bi-broadcast"></i> 🔴 Live OFF';
    } else {
        el.className = 'db-status connected';
        el.style.color = '';
        el.title = feedState.s === 'on' ? 'New transactions appear without refresh' : '';
        el.innerHTML = '<i class="bi bi-database"></i> Connected' + (feedState.s === 'on' ? ' · 🟢 Live' : '');
    }
}
function setFeedState(st, why) {
    const was = feedState.s;
    feedState = { s: st, why: why || '' };
    paintDbStatus();
    if (st === 'off' && was !== 'off') showToast('🔴 Live updates OFF: ' + (why || '') + '. Use Refresh meanwhile.', 'error');
}

// ============================================================
// EXTRACT TRANSACTIONS / PACKAGES
// ============================================================
function extractTransactionsFromUsers() {
    allTransactions = [];
    allPackages = [];
    for (let uid in allUsers) {
        const user = allUsers[uid];
        const transactions = user.transactions || {};
        for (let txId in transactions) {
            allTransactions.push({ id: txId, uid, user, source: 'user_transactions', ...transactions[txId] });
        }
        const packages = user.packages || {};
        for (let pkgId in packages) {
            allPackages.push({ id: pkgId, uid, user, ...packages[pkgId] });
        }
    }
    allTransactions.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    allPackages.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

// ============================================================
// ACTIVITY DETECTION
// ============================================================
function pushActivity(activity) {
    if (seenActivityIds.has(activity.id)) return;
    seenActivityIds.add(activity.id);
    activityFeed.unshift(activity);
    if (activityFeed.length > 300) {
        const removed = activityFeed.splice(300);
        removed.forEach(a => seenActivityIds.delete(a.id));
    }
}

function detectActivityFromUsers(newUsers, oldUsers, ownerMapOpt) {
    const ownerMap = ownerMapOpt || newUsers;
    for (const uid in newUsers) {
        const u = newUsers[uid];
        if (!u) continue;

        const userKey = `user_${uid}`;
        if (!previousSnapshot.users.has(userKey)) {
            previousSnapshot.users.add(userKey);
            if (previousSnapshot.initialized) {
                const sponsor = getSponsorInfo(u, ownerMap);
                pushActivity({
                    id: userKey, type: 'user', icon: 'bi-person-plus-fill',
                    title: 'New User Registered',
                    desc: `<strong>${escapeHtml(u.name || u.username || 'Unknown')}</strong> joined the platform` +
                          (sponsor ? ` · Referred by <strong style="color:#60a5fa;">${escapeHtml(sponsor.name)}</strong>` : ''),
                    user: u, sponsor, uid,
                    timestamp: u.createdAt || u.joinedAt || Date.now(),
                    status: 'completed'
                });
            }
        }

        const packages = u.packages || {};
        for (const pkgId in packages) {
            const pkg = packages[pkgId];
            const pkgKey = `pkg_${uid}_${pkgId}`;
            if (!previousSnapshot.packages.has(pkgKey)) {
                previousSnapshot.packages.add(pkgKey);
                if (previousSnapshot.initialized) {
                    pushActivity({
                        id: pkgKey, type: 'package', icon: 'bi-box-seam-fill',
                        title: 'Package Purchased',
                        desc: `<strong>${escapeHtml(u.name || u.username || 'Unknown')}</strong> purchased ${escapeHtml(pkg.planName || 'a package')}`,
                        user: u, uid,
                        amount: pkg.usdtAmount || 0, amountType: 'credit',
                        refId: pkgId,
                        timestamp: pkg.purchaseDate || pkg.createdAt || Date.now(),
                        status: pkg.status || 'active'
                    });
                }
            }
        }

        const txs = u.transactions || {};
        for (const txId in txs) {
            const tx = txs[txId];
            const txKey = `tx_${uid}_${txId}`;
            if (!previousSnapshot.transactions.has(txKey)) {
                previousSnapshot.transactions.add(txKey);
                if (previousSnapshot.initialized) {
                    processTransactionForActivity(tx, u, uid, txId);
                }
            }
        }
    }
}

function processTransactionForActivity(tx, user, uid, txId) {
    if (!tx) return;

    let icon = 'bi-receipt', amountType = null;
    let title = 'Transaction', type = 'reward';
    let desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> — ${escapeHtml(tx.type || 'tx')}`;

    if (tx.type === 'deposit') {
        icon = 'bi-arrow-down-circle-fill'; title = 'Deposit Made'; amountType = 'credit'; type = 'deposit';
    }
    else if (tx.type === 'withdrawal') {
        icon = 'bi-arrow-up-circle-fill'; title = 'Withdrawal Requested'; amountType = 'debit'; type = 'withdrawal';
    }
    else if (tx.type === 'admin_credit') {
        icon = 'bi-plus-circle-fill'; title = 'Admin Credit'; amountType = 'credit'; type = 'admin';
    }
    else if (tx.type === 'admin_debit') {
        icon = 'bi-dash-circle-fill'; title = 'Admin Debit'; amountType = 'debit'; type = 'admin';
    }
    else if (tx.type === 'direct_offer_withdrawal') {
        icon = 'bi-gift-fill'; title = 'Direct Offer Withdrawal'; amountType = 'debit'; type = 'direct-offer';
    }
    else if (tx.type === 'package') {
        icon = 'bi-box-seam-fill'; title = 'Package Purchase'; amountType = 'debit'; type = 'package';
    }
    else if (tx.type === 'referral_commission') {
        icon = 'bi-people-fill'; title = 'Referral Commission'; amountType = 'credit'; type = 'reward';
        const fromName = tx.fromName || tx.fromUsername || tx.fromUid || 'a user';
        const level = tx.level || tx.referralLevel || '';
        const levelStr = level ? ` (Level ${escapeHtml(String(level))})` : '';
        desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> received commission from <strong style="color:#fbbf24;">${escapeHtml(String(fromName))}</strong>${levelStr}`;
    }
    else if (tx.type === 'level_commission' || tx.type === 'direct_commission' || tx.type === 'team_commission') {
        icon = 'bi-people-fill';
        title = tx.type === 'direct_commission' ? 'Direct Referral Commission' : 'Team Commission';
        amountType = 'credit'; type = 'reward';
        const fromName = tx.fromName || tx.fromUsername || 'a user';
        const level = tx.level || tx.referralLevel || '';
        const levelStr = level ? ` (L${escapeHtml(String(level))})` : '';
        desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> earned ${escapeHtml(String(fromName))} referral${levelStr}`;
    }
    else if (tx.type === 'daily_release') {
        icon = 'bi-clock-history'; title = 'Daily Release'; amountType = 'credit'; type = 'release';
        const dayStr = tx.day ? ` · Day ${escapeHtml(String(tx.day))}` : '';
        desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> received daily release${dayStr}`;
        if (String(tx.status).toLowerCase() === 'pending') { title = 'Pending Release'; }
    }
    else if (tx.type === 'pending_release') {
        icon = 'bi-hourglass-split'; title = 'Pending Release'; amountType = 'credit'; type = 'release';
        const days = tx.daysCount ? ` · ${escapeHtml(String(tx.daysCount))} day(s)` : '';
        desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> received pending release${days}`;
    }
    else if (tx.type === 'swap') {
        icon = 'bi-arrow-left-right'; title = 'RND Swapped'; amountType = 'credit'; type = 'reward';
        desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> swapped ${escapeHtml((Number(tx.amountIn) || 0).toFixed(4))} RND → Swap Wallet`;
    }
    else if (tx.type === 'rank_reward') {
        icon = 'bi-trophy-fill'; title = 'Rank Reward'; amountType = 'credit'; type = 'reward';
        desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> received rank reward${tx.rank ? ' (' + escapeHtml(String(tx.rank)) + ')' : ''}`;
    }
    else if (tx.type === 'transfer_sent' || tx.type === 'transfer_received') {
        const sent = tx.type === 'transfer_sent';
        icon = sent ? 'bi-arrow-up-right' : 'bi-arrow-down-left'; title = sent ? 'Transfer Sent' : 'Transfer Received';
        amountType = sent ? 'debit' : 'credit'; type = 'reward';
        desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> ${sent ? 'sent to' : 'received from'} <strong style="color:#fbbf24;">${escapeHtml(String((sent ? tx.to : tx.from) || ''))}</strong>`;
    }
    else if (tx.type === 'package_completed') {
        icon = 'bi-check-circle-fill'; title = 'Package Completed'; amountType = 'credit'; type = 'reward';
    }
    else if (tx.type === 'referral_bonus') {
        icon = 'bi-gift-fill'; title = 'Referral Bonus'; amountType = 'credit'; type = 'reward';
        const fromName = tx.fromName || tx.fromUsername || 'a user';
        desc = `<strong>${escapeHtml(user.name || user.username || 'Unknown')}</strong> received referral bonus from <strong style="color:#fbbf24;">${escapeHtml(String(fromName))}</strong>`;
    }

    if (tx.type === 'withdrawal' && String(tx.status || 'pending').toLowerCase() === 'pending') {
        const pay = (tx.netAmount !== undefined && tx.netAmount !== null) ? tx.netAmount : tx.amount;
        showToast(`🔔 Naya withdrawal request: ${escapeHtmlPlain(user.name || user.username || 'User')} — pay ${fmtAmount(pay, txCurrency(tx))}`, 'warning');
    }

    pushActivity({
        id: `tx_${uid}_${txId}`,
        type, icon, title, desc, user, uid,
        amount: tx.type === 'swap' ? (tx.amountOut || 0) : (tx.amount || 0), amountType,
        currency: tx.type === 'swap' ? 'USDT' : txCurrency(tx),
        walletName: txWalletName(tx),
        refId: tx.withdrawalId || txId,
        timestamp: tx.timestamp || Date.now(),
        status: tx.status || 'completed'
    });
}

function detectActivityFromGlobalTransactions(globalTx) {
    if (!globalTx) return;

    for (const txId in globalTx) {
        const tx = globalTx[txId];
        if (!tx) continue;

        const isReferralType = ['referral_commission', 'level_commission', 'direct_commission', 'team_commission', 'referral_bonus'].includes(tx.type);
        if (!isReferralType) continue;

        const gKey = `gtx_${txId}`;
        if (previousSnapshot.transactions.has(gKey)) continue;
        previousSnapshot.transactions.add(gKey);

        if (!previousSnapshot.initialized) continue;

        const recipientUid = tx.uid || tx.userId || tx.toUid || null;
        const recipient = recipientUid ? (allUsers[recipientUid] || { name: 'Unknown', username: 'N/A' }) : { name: 'Unknown', username: 'N/A' };

        const fromName = tx.fromName || tx.fromUsername || tx.fromUid || tx.sourceUserName || 'a user';
        const level = tx.level || tx.referralLevel || '';
        const levelStr = level ? ` (Level ${escapeHtml(String(level))})` : '';

        let title = 'Referral Commission';
        let icon = 'bi-people-fill';
        let desc = '';

        if (tx.type === 'direct_commission') {
            title = 'Direct Referral Commission';
            desc = `<strong>${escapeHtml(recipient.name)}</strong> earned commission from <strong style="color:#fbbf24;">${escapeHtml(String(fromName))}</strong>${levelStr}`;
        } else if (tx.type === 'level_commission' || tx.type === 'team_commission') {
            title = 'Team Commission';
            desc = `<strong>${escapeHtml(recipient.name)}</strong> earned from <strong style="color:#fbbf24;">${escapeHtml(String(fromName))}</strong>${levelStr}`;
        } else if (tx.type === 'referral_bonus') {
            title = 'Referral Bonus';
            desc = `<strong>${escapeHtml(recipient.name)}</strong> received bonus from <strong style="color:#fbbf24;">${escapeHtml(String(fromName))}</strong>`;
        } else {
            desc = `<strong>${escapeHtml(recipient.name)}</strong> received commission from <strong style="color:#fbbf24;">${escapeHtml(String(fromName))}</strong>${levelStr}`;
        }

        pushActivity({
            id: gKey, type: 'reward', icon, title, desc, user: recipient, uid: recipientUid,
            amount: tx.amount || 0, amountType: 'credit',
            refId: txId, timestamp: tx.timestamp || Date.now(),
            status: tx.status || 'completed'
        });
    }
}

function detectActivityFromDeposits(newDeposits, oldDeposits) {
    for (const key in newDeposits) {
        const d = newDeposits[key];
        const dKey = `dep_${key}`;
        if (!previousSnapshot.deposits.has(dKey)) {
            previousSnapshot.deposits.add(dKey);
            if (previousSnapshot.initialized) {
                const user = allUsers[d.uid] || { name: 'Unknown', username: 'N/A' };
                pushActivity({
                    id: dKey, type: 'deposit', icon: 'bi-arrow-down-circle-fill',
                    title: 'Deposit Received',
                    desc: `<strong>${escapeHtml(user.name || 'Unknown')}</strong> deposited $${(Number(d.amount) || 0).toFixed(2)}`,
                    user, uid: d.uid, amount: d.amount || 0, amountType: 'credit',
                    refId: key, timestamp: d.timestamp || Date.now(),
                    status: d.status || 'pending'
                });
            }
        }
    }
}

function detectActivityFromCampaignRewards(newRewards, oldRewards) {
    for (const uid in newRewards) {
        const userRewards = newRewards[uid];
        if (!userRewards) continue;
        for (const campaignId in userRewards) {
            const reward = userRewards[campaignId];
            if (!reward) continue;
            const rKey = `cr_${uid}_${campaignId}_${reward.status}_${reward.updatedAt || reward.snapshotAt || reward.lastUpdated || 0}`;
            if (!previousSnapshot.campaignRewards.has(rKey)) {
                previousSnapshot.campaignRewards.add(rKey);
                const user = allUsers[uid] || { name: 'Unknown', username: 'N/A' };
                if (previousSnapshot.initialized) {
                    const status = String(reward.status || 'available').toLowerCase();
                    let title = 'Direct Offer Update', icon = 'bi-gift-fill';

                    if (reward.isFinalized && status === 'available') { title = 'Direct Offer Finalized'; icon = 'bi-trophy-fill'; }
                    else if (status === 'progress') { title = 'Direct Offer Progress'; icon = 'bi-graph-up-arrow'; }
                    else if (status === 'pending') { title = 'Direct Offer Withdrawal Requested'; icon = 'bi-hourglass-split'; }
                    else if (status === 'approved') { title = 'Direct Offer Withdrawal Approved'; icon = 'bi-check-circle-fill'; }
                    else if (status === 'paid') { title = 'Direct Offer Reward Paid'; icon = 'bi-currency-dollar'; }
                    else if (status === 'rejected') { title = 'Direct Offer Withdrawal Rejected'; icon = 'bi-x-circle-fill'; }

                    const amtVal = Number(reward.finalReward ?? reward.currentReward ?? 0);
                    pushActivity({
                        id: rKey, type: 'direct-offer', icon, title,
                        desc: `<strong>${escapeHtml(user.name || 'Unknown')}</strong> — ${escapeHtml(campaignId)} · $${amtVal.toFixed(2)}`,
                        user, uid, amount: amtVal, amountType: 'credit',
                        refId: reward.withdrawalId || campaignId,
                        timestamp: reward.updatedAt || reward.snapshotAt || reward.lastUpdated || Date.now(),
                        status
                    });
                }
            }
        }
    }
}

// ============================================================
// LOAD ADMIN PANEL
// ============================================================
let panelStarted = false;
async function loadAdminPanel() {
    if (panelStarted) { renderDashboard(); return; }
    panelStarted = true;
    try {
        const ac = document.getElementById('adminContent');
        if (ac) ac.innerHTML = `<div class="text-center py-5"><div class="spinner-border text-success mb-3"></div>
            <h5>Loading users…</h5><p class="text-muted small mb-0">Server is preparing the list (first open can take up to a minute).</p></div>`;
        setupRealtimeListeners();
        // wait for the server list (max 5 minutes)
        const t0 = Date.now();
        while (liteState.loading && Date.now() - t0 < 300000) await new Promise((r) => setTimeout(r, 300));
        isDataLoaded = true; previousSnapshot.initialized = true;
        renderDashboard();
    } catch (error) {
        console.error('Error loading admin:', error);
        document.getElementById('adminContent').innerHTML = `
            <div class="text-center py-5">
                <i class="bi bi-exclamation-triangle text-danger fs-1 d-block mb-3"></i>
                <h4>Error Loading Panel</h4>
                <p class="text-muted">${escapeHtml(error.message || 'Please check your connection.')}</p>
                <button class="btn btn-primary-custom mt-3" onclick="location.reload()">Refresh</button>
            </div>
        `;
    }
}

// ============================================================
// STATS HELPERS
// ============================================================
function computeStats() {
    let totalUsers = 0, totalDepositWallet = 0, totalRNDWallet = 0,
        totalLockedRND = 0, totalReferrals = 0, totalReferralWallet = 0, totalSwapWallet = 0, totalFixedWallet = 0;
    for (let key in allUsers) {
        const u = allUsers[key];
        if (!u) continue;
        totalUsers++;
        totalRNDWallet += (Number(u.rndWallet) || 0);
        totalLockedRND += (Number(u.lockedRND) || 0);
        totalFixedWallet += Math.max(0, Number(u.fixedWallet) || 0);
        totalDepositWallet += (Number(u.depositWallet) || 0);
        totalReferralWallet += (Number(u.referralWallet) || 0);
        totalSwapWallet += (Number(u.swapWallet) || 0);
        totalReferrals += (Number(u.totalReferrals) || 0);
    }
    return { totalUsers, totalDepositWallet, totalRNDWallet, totalLockedRND, totalFixedWallet, totalReferrals, totalReferralWallet, totalSwapWallet };
}

function countPendingItems() {
    let pendingWithdrawals = 0, pendingDeposits = 0;
    for (const tx of allTransactions) {
        if (tx.type === 'withdrawal' && String(tx.status).toLowerCase() === 'pending') pendingWithdrawals++;
        if (tx.type === 'deposit' && String(tx.status).toLowerCase() === 'pending') pendingDeposits++;
    }
    return { pendingWithdrawals, pendingDeposits };
}

// ============================================================
// RENDER DASHBOARD
// ============================================================
function renderDashboard() {
    const stats = computeStats();
    const currentRate = allSettings.rate || 1.00;
    const pendingCounts = countPendingItems();
    const pendingTotal = pendingCounts.pendingWithdrawals + pendingCounts.pendingDeposits;
    document.title = (pendingTotal > 0 ? `(${pendingTotal}) ` : '') + 'Admin Panel - RND Staking';

    document.getElementById('adminContent').innerHTML = `
        <div class="row g-4">

            <!-- TOP USER SEARCH SECTION -->
            <div class="col-12">
                <div class="user-search-section">
                    <div class="section-title">
                        <i class="bi bi-search"></i> Search User
                        <span class="text-muted small" style="font-weight:400;font-size:0.75rem;margin-left:auto;">Name, Username, Email ya UID se</span>
                    </div>
                    <div class="user-search-input-wrap">
                        <i class="bi bi-search search-icon"></i>
                        <input type="text" id="userSearchInput" placeholder="Type user name, username, email or UID..." oninput="handleTopSearch(this.value)">
                    </div>
                    <div class="search-results-list" id="userSearchResults"></div>
                </div>
            </div>

            <!-- HEADER -->
            <div class="col-12">
                <div class="d-flex flex-wrap justify-content-between align-items-center">
                    <h4 class="fw-bold"><i class="bi bi-shield-lock text-success me-2"></i>Admin Dashboard</h4>
                    <span class="small d-flex align-items-center gap-2 flex-wrap"><span id="liteStatus">${liteStatusHtml()}</span>
                        <button class="btn btn-sm btn-outline-success" onclick="refreshAllUsers()" ${liteState.loading ? 'disabled' : ''}><i class="bi bi-arrow-clockwise"></i> Refresh</button></span>
                </div>
                <hr class="border-secondary">
            </div>
            ${suspiciousRoleHtml()}
            ${adjustHistoryHtml()}

            <!-- QUICK NAV SECTION -->
            <div class="col-12">
                <div class="quick-nav-section">
                    <span class="quick-nav-label"><i class="bi bi-lightning-charge-fill"></i> Quick Access:</span>
                    <a href="rank-reward-admin.html" class="btn-rank-reward">
                        <i class="bi bi-trophy-fill"></i> Rank Reward
                    </a>
                    <a href="direct-offer-admin.html" class="btn-direct-offer">
                        <i class="bi bi-gift-fill"></i> Direct Offer
                    </a>
                    <a href="deposit-review-admin.html" class="btn-direct-offer" style="background:rgba(34,197,94,.12);border-color:rgba(34,197,94,.45);color:#4ade80;">
                        <i class="bi bi-shield-check"></i> Deposit Review
                    </a>
                    <a href="offer-income-admin.html" class="btn-direct-offer" style="background:rgba(251,191,36,.12);border-color:rgba(251,191,36,.45);color:#fbbf24;">
                        <i class="bi bi-cash-coin"></i> Offer Income
                    </a>
                    <a href="bot-accounts-admin.html" class="btn-direct-offer" style="background:rgba(248,113,113,.12);border-color:rgba(248,113,113,.45);color:#f87171;">
                        <i class="bi bi-robot"></i> Bot Accounts
                    </a>
                    <a href="admin-2fa.html" class="btn-direct-offer" style="background:rgba(56,189,248,.12);border-color:rgba(56,189,248,.45);color:#38bdf8;">
                        <i class="bi bi-shield-lock"></i> 2-Step Login
                    </a>
                </div>
            </div>

            <!-- STATS ROW 1 -->
            <div class="col-12">
                <div class="row g-3">
                    <div class="col-md-2 col-4">
                        <div class="stat-card">
                            <div class="stat-icon green"><i class="bi bi-people"></i></div>
                            <div class="stat-number">${stats.totalUsers}</div>
                            <div class="stat-label">Total Users</div>
                        </div>
                    </div>
                    <div class="col-md-2 col-4">
                        <div class="stat-card">
                            <div class="stat-icon blue"><i class="bi bi-arrow-down-circle"></i></div>
                            <div class="stat-number">${allTransactions.filter(t => t.type === 'deposit').length}</div>
                            <div class="stat-label">Total Deposits</div>
                        </div>
                    </div>
                    <div class="col-md-2 col-4">
                        <div class="stat-card">
                            <div class="stat-icon orange"><i class="bi bi-arrow-up-circle"></i></div>
                            <div class="stat-number">${allTransactions.filter(t => t.type === 'withdrawal').length}</div>
                            <div class="stat-label">Withdrawals</div>
                        </div>
                    </div>
                    <div class="col-md-3 col-6">
                        <div class="stat-card">
                            <div class="stat-icon purple"><i class="bi bi-cash-stack"></i></div>
                            <div class="stat-number">$${allTransactions.filter(t => t.type === 'deposit' && !['rejected', 'failed', 'pending'].includes(String(t.status || '').toLowerCase())).reduce((s, t) => s + (Number(t.amount) || 0), 0).toFixed(2)}</div>
                            <div class="stat-label">Total Deposited</div>
                        </div>
                    </div>
                    <div class="col-md-3 col-6">
                        <div class="stat-card">
                            <div class="stat-icon" style="background:rgba(251,191,36,0.12);color:#fbbf24;"><i class="bi bi-currency-dollar"></i></div>
                            <div class="stat-number" style="color:#fbbf24;">$${escapeHtml(currentRate)}</div>
                            <div class="stat-label">RND Rate</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- STATS ROW 2 -->
            <div class="col-12">
                <div class="row g-3">
                    <div class="col-lg col-md-4 col-6">
                        <div class="stat-card">
                            <div class="stat-icon" style="background:rgba(46,204,113,0.12);color:#2ecc71;"><i class="bi bi-wallet2"></i></div>
                            <div class="stat-number" style="color:#2ecc71;">$${stats.totalDepositWallet.toFixed(2)}</div>
                            <div class="stat-label">Deposit Wallet</div>
                        </div>
                    </div>
                    <div class="col-lg col-md-4 col-6">
                        <div class="stat-card">
                            <div class="stat-icon" style="background:rgba(96,165,250,0.12);color:#60a5fa;"><i class="bi bi-coin"></i></div>
                            <div class="stat-number" style="color:#60a5fa;">${stats.totalRNDWallet.toFixed(2)}</div>
                            <div class="stat-label">RND Wallet</div>
                        </div>
                    </div>
                    <div class="col-lg col-md-4 col-6">
                        <div class="stat-card">
                            <div class="stat-icon" style="background:rgba(167,139,250,0.12);color:#a78bfa;"><i class="bi bi-lock"></i></div>
                            <div class="stat-number" style="color:#a78bfa;">${stats.totalLockedRND.toFixed(2)}</div>
                            <div class="stat-label">Locked RND</div>
                        </div>
                    </div>
                    <div class="col-lg col-md-4 col-6">
                        <div class="stat-card">
                            <div class="stat-icon" style="background:rgba(244,114,182,0.12);color:#f472b6;"><i class="bi bi-safe"></i></div>
                            <div class="stat-number" style="color:#f472b6;">${stats.totalFixedWallet.toFixed(2)}</div>
                            <div class="stat-label">Fixed Wallet RND</div>
                        </div>
                    </div>
                    <div class="col-lg col-md-4 col-6">
                        <div class="stat-card">
                            <div class="stat-icon" style="background:rgba(251,191,36,0.12);color:#fbbf24;"><i class="bi bi-people"></i></div>
                            <div class="stat-number" style="color:#fbbf24;">${stats.totalReferrals}</div>
                            <div class="stat-label">Total Referrals</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- TABS -->
            <div class="col-12">
                <ul class="nav nav-tabs-custom" style="border-bottom:1px solid rgba(46,204,113,0.1);margin-bottom:20px;flex-wrap:wrap;">
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'dashboard' ? 'active' : ''}" onclick="switchTab('dashboard')">
                            <i class="bi bi-speedometer2"></i> Dashboard
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'activity' ? 'active' : ''}" onclick="switchTab('activity')">
                            <i class="bi bi-activity"></i> Live Activity
                            ${activityFeed.length > 0 ? `<span class="tab-count-badge">${activityFeed.length}</span>` : ''}
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'withdrawals' ? 'active' : ''}" onclick="switchTab('withdrawals')">
                            <i class="bi bi-arrow-up-circle"></i> Withdrawals
                            ${pendingCounts.pendingWithdrawals > 0 ? `<span class="tab-count-badge pending">${pendingCounts.pendingWithdrawals}</span>` : ''}
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'limit' ? 'active' : ''}" onclick="switchTab('limit')">
                            <i class="bi bi-sliders"></i> Business Settings
                            <span class="tab-count-badge" style="background:${limitSettings().enabled ? 'rgba(46,204,113,0.2);color:#2ecc71' : 'rgba(148,163,184,0.15);color:#94a3b8'};">${limitSettings().enabled ? limX() + ' ON' : 'OFF'}</span>
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'fixed' ? 'active' : ''}" onclick="switchTab('fixed')">
                            <i class="bi bi-safe"></i> Fixed Wallet
                            ${fixedTool.data && fixedTool.data.totals.matured > 0 ? `<span class="tab-count-badge pending">${fixedTool.data.totals.matured}</span>` : ''}
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'autopay' ? 'active' : ''}" onclick="switchTab('autopay')">
                            <i class="bi bi-lightning-charge"></i> Auto Pay
                            <span class="tab-count-badge" style="background:${apSettings().autoPay ? 'rgba(46,204,113,0.2);color:#2ecc71' : 'rgba(148,163,184,0.15);color:#94a3b8'};">${apSettings().autoPay ? 'ON' : 'OFF'}</span>
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'deposits' ? 'active' : ''}" onclick="switchTab('deposits')">
                            <i class="bi bi-arrow-down-circle"></i> Deposits
                            ${pendingCounts.pendingDeposits > 0 ? `<span class="tab-count-badge pending">${pendingCounts.pendingDeposits}</span>` : ''}
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'users' ? 'active' : ''}" onclick="switchTab('users')">
                            <i class="bi bi-people"></i> Users (${stats.totalUsers})
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'packages' ? 'active' : ''}" onclick="switchTab('packages')">
                            <i class="bi bi-box-seam"></i> Packages (${allPackages.length})
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'email' ? 'active' : ''}" onclick="switchTab('email')">
                            <i class="bi bi-envelope-at"></i> Email Change
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link ${currentTab === 'settings' ? 'active' : ''}" onclick="switchTab('settings')">
                            <i class="bi bi-gear"></i> Settings
                        </a>
                    </li>
                </ul>
            </div>

            <div class="col-12">
                ${currentTab === 'dashboard' ? renderDashboardTab() : ''}
                ${currentTab === 'activity' ? renderActivityTab() : ''}
                ${currentTab === 'withdrawals' ? renderWithdrawalsTab() : ''}
                ${currentTab === 'deposits' ? renderDepositsTab() : ''}
                ${currentTab === 'users' ? renderUsersTab() : ''}
                ${currentTab === 'packages' ? renderPackagesTab() : ''}
                ${currentTab === 'settings' ? renderSettingsTab() : ''}
                ${currentTab === 'email' ? renderEmailTab() : ''}
                ${currentTab === 'autopay' ? renderAutoPayTab() : ''}
                ${currentTab === 'limit' ? renderLimitTab() : ''}
                ${currentTab === 'fixed' ? renderFixedTab() : ''}
            </div>
        </div>
    `;

    // Forms turant attach (delay nahi, taaki submit par page reload na ho)
    const settingsForm = document.getElementById('settingsForm');
    if (settingsForm) settingsForm.addEventListener('submit', async (e) => { e.preventDefault(); await saveSettings(); });

    const adminForm = document.getElementById('adminAdjustForm');
    if (adminForm) adminForm.addEventListener('submit', handleAdminAdjustment);
}

// ============================================================
// TOP SEARCH LOGIC
// ============================================================
window.handleTopSearch = function(query) {
    const resultsDiv = document.getElementById('userSearchResults');
    if (!resultsDiv) return;
    const q = String(query || '').trim().toLowerCase();

    if (!q) {
        resultsDiv.innerHTML = '';
        return;
    }

    clearTimeout(topSearchTimeout);
    topSearchTimeout = setTimeout(() => {
        const matched = [];
        for (const uid in allUsers) {
            const u = allUsers[uid];
            if (!u) continue;
            const name = String(u.name || '').toLowerCase();
            const username = String(u.username || '').toLowerCase();
            const email = String(u.email || '').toLowerCase();
            const uidL = String(uid).toLowerCase();
            const code = String(u.referralCode || '').toLowerCase();

            if (name.includes(q) || username.includes(q) || email.includes(q) || uidL.includes(q) || code.includes(q)) {
                matched.push({ uid, u });
            }
        }

        if (matched.length === 0) {
            resultsDiv.innerHTML = `<div class="no-data" style="padding:20px;"><i class="bi bi-person-x" style="font-size:2rem;"></i><p style="font-size:0.85rem;">No user found for "${escapeHtml(query)}"</p></div>`;
            return;
        }

        resultsDiv.innerHTML = matched.slice(0, 20).map(({ uid, u }) => {
            const sponsor = getSponsorInfo(u, allUsers);
            const initial = (u.name || u.username || 'U').charAt(0).toUpperCase();
            const referredHtml = sponsor
                ? `<div class="referred-by"><i class="bi bi-arrow-return-right"></i> Referred by <strong>${escapeHtml(sponsor.name)}</strong> (@${escapeHtml(sponsor.username)})</div>`
                : `<div class="referred-by" style="color:#556688;"><i class="bi bi-dash-circle"></i> No referrer</div>`;
            return `
                <div class="search-result-item" onclick="viewUserDetails('${escapeAttr(uid)}'); document.getElementById('userSearchResults').innerHTML=''; document.getElementById('userSearchInput').value='';">
                    <div class="avatar-sm">${escapeHtml(initial)}</div>
                    <div class="info">
                        <div class="name">${escapeHtml(u.name || 'Unknown')} <span style="color:#8899bb;font-weight:400;">@${escapeHtml(u.username || 'N/A')}</span></div>
                        <div class="meta">${escapeHtml(u.email || 'No email')} · ${escapeHtml(uid.substring(0, 14))}...</div>
                        ${referredHtml}
                    </div>
                    <div class="arrow"><i class="bi bi-chevron-right"></i></div>
                </div>
            `;
        }).join('');
    }, 200);
};

// ============================================================
// DASHBOARD TAB
// ============================================================
function renderDashboardTab() {
    const recent = allTransactions.slice(0, 50);
    if (recent.length === 0) {
        return `<div class="card-glass"><div class="card-title"><i class="bi bi-clock-history text-success me-2"></i>Recent Transactions</div><div class="no-data"><i class="bi bi-inbox"></i><p>No recent activity</p></div></div>`;
    }
    return `
        <div class="card-glass">
            <div class="card-title"><i class="bi bi-clock-history text-success me-2"></i>Recent Transactions</div>
            <div class="table-responsive">
                <table class="table table-custom">
                    <thead><tr><th>Type</th><th>User</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                    <tbody>
                        ${recent.map(item => {
                            const s = String(item.status || 'pending').toLowerCase();
                            const statusClass = s === 'pending' ? 'badge-pending' :
                                               ['approved','completed','success','paid'].includes(s) ? 'badge-approved' : 'badge-rejected';
                            const statusText = s === 'pending' ? '⏳ Pending' :
                                               ['approved','completed','success','paid'].includes(s) ? '✅ Done' : '❌ Rejected';
                            const isDebit = DEBIT_TYPES.includes(item.type);
                            const amountColor = isDebit ? '#f87171' : '#2ecc71';
                            const sign = isDebit ? '-' : '+';
                            return `
                                <tr>
                                    <td><i class="bi ${getTypeIcon(item.type)}" style="color:${amountColor};"></i> ${escapeHtml(getTypeLabel(item.type))}</td>
                                    <td><strong>${escapeHtml(item.user?.name || 'Unknown')}</strong>${txDetail(item) ? `<br><small style="color:#fbbf24;">${escapeHtml(txDetail(item))}</small>` : ''}</td>
                                    <td><strong style="color:${amountColor}">${sign}${escapeHtml(txDisplayAmount(item))}</strong>${txWalletName(item) ? `<br><small style="color:#60a5fa;">${escapeHtml(txWalletName(item))}</small>` : ''}${item.refunded ? `<br><small style="color:#34d399;">↩ Refunded${item.refundedToWallet ? ' to ' + escapeHtml(WALLET_LABELS[item.refundedToWallet] || item.refundedToWallet) : ''}</small>` : ''}</td>
                                    <td><span class="${statusClass}">${statusText}</span></td>
                                    <td style="font-size:0.8rem;color:#8899bb;">${escapeHtml(new Date(item.timestamp || 0).toLocaleString('en-IN'))}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// ============================================================
// ACTIVITY TAB
// ============================================================
function renderActivityTab() {
    if (activityFeed.length === 0) {
        return `<div class="card-glass"><div class="card-title"><i class="bi bi-activity text-success me-2"></i>Live Activity</div><div class="no-data"><i class="bi bi-hourglass-split"></i><p>Waiting for activity...</p><p style="font-size:0.8rem;color:#556688;">Naye events yahan turant dikhenge.</p></div></div>`;
    }
    return `
        <div class="card-glass">
            <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
                <div class="card-title" style="margin-bottom:0;">
                    <i class="bi bi-activity text-success me-2"></i>Live Activity
                    <span class="tab-count-badge">${activityFeed.length}</span>
                </div>
                <button class="btn btn-sm" style="background:rgba(239,68,68,0.1);color:#f87171;border:1px solid rgba(239,68,68,0.2);border-radius:8px;" onclick="clearActivityFeed()">
                    <i class="bi bi-trash"></i> Clear Feed
                </button>
            </div>
            <div class="activity-feed">
                ${activityFeed.slice(0, 100).map(a => renderActivityCard(a)).join('')}
            </div>
        </div>
    `;
}

function renderActivityCard(a) {
    const statusBadge = getStatusBadge(a.status);
    const amountHtml = a.amount > 0
        ? `<span class="activity-amount ${a.amountType || 'credit'}">${a.amountType === 'debit' ? '-' : '+'}${escapeHtml(fmtAmount(a.amount, a.currency || 'USDT'))}${a.walletName ? ' · ' + escapeHtml(a.walletName) : ''}</span>` : '';
    return `
        <div class="activity-card type-${escapeAttr(a.type)}">
            <div class="activity-icon type-${escapeAttr(a.type)}"><i class="bi ${escapeAttr(a.icon)}"></i></div>
            <div class="activity-content">
                <div class="activity-title">${escapeHtml(a.title)} ${statusBadge}</div>
                <div class="activity-desc">${a.desc}</div>
                <div class="activity-meta">
                    <span class="rel-time"><i class="bi bi-clock"></i> ${escapeHtml(relativeTime(a.timestamp))}</span>
                    <span class="abs-time">${escapeHtml(new Date(a.timestamp).toLocaleString('en-IN'))}</span>
                    ${a.refId ? `<span class="ref-id">${escapeHtml(String(a.refId).substring(0, 20))}</span>` : ''}
                    ${amountHtml}
                </div>
            </div>
        </div>
    `;
}

function getStatusBadge(status) {
    if (!status) return '';
    const s = String(status).toLowerCase();
    if (s === 'pending') return `<span class="activity-status-badge badge-pending">Pending</span>`;
    if (['approved','completed','success','paid','active'].includes(s)) return `<span class="activity-status-badge badge-approved">${escapeHtml(s)}</span>`;
    if (['rejected','failed','cancelled'].includes(s)) return `<span class="activity-status-badge badge-rejected">${escapeHtml(s)}</span>`;
    if (s === 'available') return `<span class="activity-status-badge badge-available">Available</span>`;
    if (s === 'progress') return `<span class="activity-status-badge badge-approved">Progress</span>`;
    return `<span class="activity-status-badge badge-completed">${escapeHtml(s)}</span>`;
}

window.clearActivityFeed = function() {
    activityFeed = []; seenActivityIds.clear(); renderDashboard();
    showToast('✅ Activity feed cleared', 'success');
};

// ============================================================
// 💸 ONE-CLICK PAY (v17) — admin pays a withdrawal from his own
// MetaMask / Trust Wallet on BSC (BEP-20). Users never connect a wallet.
// ------------------------------------------------------------
// 1. Checks: pending, valid 0x address, amount > 0, BSC network,
//    token balance + BNB for gas in the admin wallet.
// 2. LOCK in Firebase (admin/withdrawalPayments/{withdrawalId}) BEFORE
//    sending, so a double click / second admin / second tab can NEVER
//    send the same withdrawal twice.
// 3. Sends token.transfer(userAddress, AMOUNT TO PAY) — admin confirms
//    in his wallet. The transaction hash is saved at once.
// 4. Waits for the BSC receipt. Success → withdrawal is APPROVED with
//    payTxHash (same atomic approve as before). Failed → lock is cleared,
//    nothing approved, admin can try again.
// 5. If the page was closed after sending, the next click on Pay only
//    CHECKS the saved hash (never sends again).
// Amount paid = "AMOUNT TO PAY" (net after fee), rounded DOWN to
// 2 decimals (USDT) / 4 decimals (RND) — exactly what the table shows.
// ============================================================
const BSC_CHAIN_ID = '0x38';
const PAY_TOKENS = {
    USDT: { address: '0x55d398326f99059fF775485246999027B3197955', dp: 2 }, // BSC-USD (BEP-20)
    RND:  { address: '0xcF1FbF18bE9202865bcf88E6349B9D207F75942d', dp: 4 }  // RND (BEP-20)
};
const BSCSCAN_TX = 'https://bscscan.com/tx/';
const payInProgress = new Set();
const tokenDecimalsCache = {};

const isEvmAddress = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a || '').trim());
const hexPad = (hex) => hex.replace(/^0x/, '').padStart(64, '0');

// "12.3456" → BigInt units (no floating point)
function toUnits(amountStr, decimals) {
    const [i, f = ''] = String(amountStr).split('.');
    const frac = (f + '0'.repeat(decimals)).slice(0, decimals);
    return BigInt(i || '0') * (10n ** BigInt(decimals)) + BigInt(frac || '0');
}
function fromUnits(units, decimals, dp) {
    const base = 10n ** BigInt(decimals);
    const whole = units / base;
    const frac = (units % base).toString().padStart(decimals, '0').slice(0, dp);
    return `${whole}${dp ? '.' + frac : ''}`;
}
function payAmountString(tx, dp) {
    const n = Number((tx.netAmount !== undefined && tx.netAmount !== null && tx.netAmount !== '') ? tx.netAmount : tx.amount) || 0;
    const p = 10 ** dp;
    return (Math.floor(n * p + 1e-6) / p).toFixed(dp);
}

async function eth(method, params = []) {
    return window.ethereum.request({ method, params });
}
async function ensureBsc() {
    const chain = await eth('eth_chainId');
    if (String(chain).toLowerCase() === BSC_CHAIN_ID) return;
    try {
        await eth('wallet_switchEthereumChain', [{ chainId: BSC_CHAIN_ID }]);
    } catch (err) {
        if (err && err.code === 4902) {
            await eth('wallet_addEthereumChain', [{
                chainId: BSC_CHAIN_ID, chainName: 'BNB Smart Chain',
                nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
                rpcUrls: ['https://bsc-dataseed.binance.org/'], blockExplorerUrls: ['https://bscscan.com/']
            }]);
        } else throw err;
    }
    const after = await eth('eth_chainId');
    if (String(after).toLowerCase() !== BSC_CHAIN_ID) throw new Error('Please switch your wallet to BNB Smart Chain (BSC).');
}
async function tokenDecimals(token) {
    if (tokenDecimalsCache[token] !== undefined) return tokenDecimalsCache[token];
    const res = await eth('eth_call', [{ to: token, data: '0x313ce567' }, 'latest']);
    const d = Number(BigInt(res));
    if (!(d >= 0 && d <= 36)) throw new Error('Could not read token decimals');
    tokenDecimalsCache[token] = d;
    return d;
}
async function tokenBalance(token, owner) {
    const res = await eth('eth_call', [{ to: token, data: '0x70a08231' + hexPad(owner.toLowerCase()) }, 'latest']);
    return BigInt(res && res !== '0x' ? res : '0x0');
}
async function waitReceipt(hash, maxMs = 180000) {
    const start = Date.now();
    while (Date.now() - start < maxMs) {
        const r = await eth('eth_getTransactionReceipt', [hash]).catch(() => null);
        if (r && r.status) return r;
        await new Promise((res) => setTimeout(res, 3000));
    }
    return null; // still pending
}

function setPayButtons(withdrawalId, busy, label) {
    document.querySelectorAll(`button[data-pay-wid="${CSS.escape(withdrawalId)}"]`).forEach((b) => {
        b.disabled = busy;
        b.innerHTML = busy ? `<span class="spinner-border spinner-border-sm"></span> ${escapeHtml(label || 'Paying…')}` : '<i class="bi bi-send-fill"></i> Pay';
    });
}

async function finishPaid(uid, withdrawalId, lockRef, info, receipt) {
    const extra = {
        payTxHash: info.txHash, paidFrom: info.from, paidTo: info.to, paidToken: info.token,
        paidAmount: info.amount, paidAt: Date.now(), paidVia: 'one_click_pay',
        paidBlock: receipt && receipt.blockNumber ? Number(BigInt(receipt.blockNumber)) : null
    };
    const result = await updateWithdrawalStatusAtomic(uid, withdrawalId, 'approved', '', extra);
    await update(lockRef, { status: 'confirmed', confirmedAt: Date.now(), approved: !!result.success });
    if (result.success) {
        showToast(`✅ Paid ${info.amount} ${info.token} & approved. TX ${info.txHash.slice(0, 12)}…`, 'success');
    } else {
        showToast(`⚠️ Payment confirmed on BSC (TX ${info.txHash.slice(0, 12)}…) but approve said: ${result.error}. Do NOT pay again.`, 'warning');
    }
    setTimeout(renderDashboard, 500);
}

window.payWithdrawal = async function (uid, withdrawalId) {
    if (payInProgress.has(withdrawalId)) return;
    const tx = allTransactions.find(t => t.uid === uid && t.type === 'withdrawal' && t.withdrawalId === withdrawalId);
    if (!tx) { showToast('❌ Withdrawal not found. Refresh the page.', 'error'); return; }
    if (String(tx.status || 'pending').toLowerCase() !== 'pending') { showToast('Already processed.', 'warning'); return; }

    const cur = txCurrency(tx);
    const tokenInfo = PAY_TOKENS[cur];
    if (!tokenInfo) { showToast(`❌ One-Click Pay supports USDT and RND only (this is ${cur}).`, 'error'); return; }
    const to = String(tx.walletAddress || tx.wallet || tx.address || tx.toAddress || '').trim();
    if (!isEvmAddress(to)) { showToast('❌ User address is not a valid BEP-20 address. Pay manually or reject.', 'error'); return; }
    if (to.toLowerCase() === tokenInfo.address.toLowerCase()) { showToast('❌ Address is the token contract itself. Reject this withdrawal.', 'error'); return; }
    const amountStr = payAmountString(tx, tokenInfo.dp);
    if (!(Number(amountStr) > 0)) { showToast('❌ Amount to pay is zero.', 'error'); return; }
    if (!window.ethereum) {
        showToast('❌ No wallet found. Open the admin panel in MetaMask / Trust Wallet browser (or Chrome with MetaMask).', 'error');
        return;
    }

    payInProgress.add(withdrawalId);
    setPayButtons(withdrawalId, true, 'Checking…');
    const lockRef = ref(db, `admin/withdrawalPayments/${withdrawalId}`);
    let lockedByMe = false;
    let sentHash = null;
    try {
        // ---- earlier attempt? (page closed after sending) → only CHECK, never send again
        const prev = (await get(lockRef)).val();
        if (prev && !prev.txHash && prev.status === 'sending') {
            const again = confirm(`⚠️ An earlier Pay attempt (${prev.by || 'admin'}, ${new Date(Number(prev.at || 0)).toLocaleString('en-IN')}) did not save a transaction hash.\n\nOpen your wallet's Activity and check that NO ${prev.amount || ''} ${prev.token || ''} was sent to ${prev.to || 'this address'}.\n\nPress OK only if nothing was sent.`);
            if (!again) return;
            if ((Date.now() - Number(prev.at || 0)) < 5 * 60 * 1000) { showToast('Please wait 5 minutes after the earlier attempt, then try again.', 'warning'); return; }
        }
        if (prev && prev.txHash) {
            setPayButtons(withdrawalId, true, 'Checking BSC…');
            await ensureBsc();
            const r = await eth('eth_getTransactionReceipt', [prev.txHash]).catch(() => null);
            if (r && r.status === '0x1') { await finishPaid(uid, withdrawalId, lockRef, prev, r); return; }
            if (r && r.status === '0x0') {
                await set(lockRef, null);
                showToast('Earlier payment FAILED on BSC (no money left your wallet). Click Pay again to retry.', 'warning');
                return;
            }
            showToast(`⏳ A payment was already sent (TX ${prev.txHash.slice(0, 12)}…) and is not confirmed yet. Check BscScan — do NOT pay manually.`, 'warning');
            window.open(BSCSCAN_TX + prev.txHash, '_blank', 'noopener');
            return;
        }

        // ---- wallet + network + balances
        const accounts = await eth('eth_requestAccounts');
        const from = accounts && accounts[0];
        if (!from) throw new Error('Wallet not connected');
        await ensureBsc();
        const decimals = await tokenDecimals(tokenInfo.address);
        const units = toUnits(amountStr, decimals);
        const [bal, bnb] = await Promise.all([tokenBalance(tokenInfo.address, from), eth('eth_getBalance', [from, 'latest'])]);
        if (bal < units) throw new Error(`Not enough ${cur} in your wallet (${fromUnits(bal, decimals, tokenInfo.dp)} ${cur}).`);
        if (BigInt(bnb) === 0n) throw new Error('No BNB in your wallet for gas fee.');

        const user = tx.user || allUsers[uid] || {};
        const ok = confirm(`💸 ONE-CLICK PAY\n\nUser: ${user.name || ''} (${user.username || uid})\nPay: ${amountStr} ${cur} (BEP-20)\nTo: ${to}\nFrom (your wallet): ${from}\n\nYour wallet will ask you to confirm. Continue?`);
        if (!ok) return;

        // ---- LOCK (only one payment per withdrawal, ever)
        const lockRes = await runTransaction(lockRef, (curLock) => {
            if (curLock && (curLock.txHash || (Date.now() - Number(curLock.at || 0)) < 5 * 60 * 1000)) return; // someone else is paying
            return { status: 'sending', at: Date.now(), by: auth.currentUser?.email || 'admin', uid, withdrawalId, token: cur, amount: amountStr, to, from };
        });
        if (!lockRes.committed) throw new Error('Another admin / tab is paying this withdrawal right now.');
        lockedByMe = true;

        setPayButtons(withdrawalId, true, 'Confirm in wallet…');
        const data = '0xa9059cbb' + hexPad(to.toLowerCase()) + hexPad(units.toString(16));
        sentHash = await eth('eth_sendTransaction', [{ from, to: tokenInfo.address, data, value: '0x0' }]);
        const info = { txHash: sentHash, from, to, token: cur, amount: amountStr };
        await update(lockRef, { status: 'sent', txHash: sentHash, sentAt: Date.now() });
        writeAuditLog({ type: 'withdrawal_pay_sent', uid, withdrawalId, ...info, timestamp: Date.now() });

        setPayButtons(withdrawalId, true, 'Waiting for BSC…');
        const receipt = await waitReceipt(sentHash);
        if (!receipt) {
            showToast(`⏳ Sent (TX ${sentHash.slice(0, 12)}…) but not confirmed yet. Click Pay later to check — it will NOT send again.`, 'warning');
            return;
        }
        if (receipt.status !== '0x1') {
            await set(lockRef, null);
            showToast('❌ Payment FAILED on BSC. Nothing was approved. You can try again.', 'error');
            return;
        }
        await finishPaid(uid, withdrawalId, lockRef, info, receipt);
    } catch (err) {
        console.error('One-Click Pay error:', err);
        // Release the lock ONLY if nothing was sent
        if (lockedByMe && !sentHash) { try { await set(lockRef, null); } catch (_) { /* ignore */ } }
        const msg = err && (err.code === 4001 || /reject|denied/i.test(err.message || '')) ? 'Cancelled in wallet. Nothing was sent.' : (err && err.message) || 'Payment failed';
        showToast('❌ ' + msg, 'error');
    } finally {
        payInProgress.delete(withdrawalId);
        setPayButtons(withdrawalId, false);
    }
};

// ============================================================
// WITHDRAWALS TAB
// ============================================================
function renderWithdrawalsTab() {
    const seenIds = new Set();
    const list = [];

    for (const tx of allTransactions) {
        if (tx.type !== 'withdrawal' && tx.type !== 'direct_offer_withdrawal') continue;
        const wid = tx.withdrawalId || tx.id;
        if (seenIds.has(wid)) continue;
        seenIds.add(wid);
        list.push({ ...tx, withdrawalId: wid });
    }

    list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (list.length === 0) return `<div class="card-glass"><div class="no-data"><i class="bi bi-inbox"></i><p>No withdrawals found.</p></div></div>`;
    const pendingCount = list.filter(w => String(w.status).toLowerCase() === 'pending').length;
    return `
        <div class="card-glass">
            <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
                <div class="card-title" style="margin-bottom:0;">
                    <i class="bi bi-arrow-up-circle text-success me-2"></i>Withdrawals (${list.length})
                    ${pendingCount > 0 ? `<span class="tab-count-badge pending">${pendingCount} pending</span>` : ''}
                </div>
                <input type="text" id="tabSearchBox" class="search-box" placeholder="Search by user..." oninput="filterWithdrawals(this.value)">
            </div>
            <div class="table-responsive">
                <table class="table table-custom" id="withdrawalsTable">
                    <thead><tr><th>#</th><th>User</th><th>Type</th><th>Amount to pay</th><th>Wallet Address</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                        ${list.map((w, i) => {
                            const user = w.user || allUsers[w.uid] || { name: 'Unknown', username: 'N/A' };
                            const status = String(w.status || 'pending').toLowerCase();
                            const statusClass = (status === 'pending' || status === 'processing') ? 'badge-pending' : ['approved','success','paid'].includes(status) ? 'badge-approved' : 'badge-rejected';
                            const statusText = status === 'pending' ? '⏳ Pending' : status === 'processing' ? '⚡ Auto paying' : ['approved','success','paid'].includes(status) ? (w.paidVia === 'auto_pay' ? '⚡ Auto paid' : '✅ Done') : '❌ Rejected';
                            const autoNote = (status === 'pending' && w.autoPayStatus === 'to_admin' && w.autoPayReason)
                                ? `<br><small style="color:#fbbf24;font-size:0.68rem;">Auto: ${escapeHtml(w.autoPayReason)}</small>` : '';
                            const isDirectOffer = w.type === 'direct_offer_withdrawal';
                            const walletAddr = w.walletAddress || w.wallet || w.address || w.toAddress || '';

                            const walletHtml = walletAddr
                                ? `<div class="wallet-cell"><span class="addr" title="${escapeAttr(walletAddr)}">${escapeHtml(walletAddr)}</span><button class="btn-copy" data-addr="${escapeAttr(walletAddr)}" onclick="event.stopPropagation(); copyAddress(this.dataset.addr,'Wallet', this)"><i class="bi bi-clipboard"></i></button></div>`
                                : `<span style="color:#556688;font-size:0.75rem;">No address</span>`;

                            const refundNote = (status === 'rejected' && w.refunded)
                                ? `<br><small style="color:#34d399;font-size:0.7rem;">↩ ${escapeHtml(fmtAmount(w.refundedAmount, w.currency || 'USDT'))} refunded${w.refundedToWallet ? ' to ' + escapeHtml(WALLET_LABELS[w.refundedToWallet] || w.refundedToWallet) : ''}</small>` : '';

                            return `
                                <tr data-user="${escapeAttr((user.username || user.name || '').toLowerCase())}">
                                    <td>${i + 1}</td>
                                    <td><strong>${escapeHtml(user.name || 'Unknown')}</strong><br><small style="color:#556688;">${escapeHtml(user.username || 'N/A')}</small></td>
                                    <td>${isDirectOffer ? '<span style="color:#f59e0b;font-size:0.75rem;"><i class="bi bi-gift"></i> Direct Offer</span>' : '<span style="color:#2ecc71;font-size:0.75rem;">Regular</span>'}</td>
                                    <td>${(() => {
                                        const cur = String(w.currency || 'USDT').toUpperCase();
                                        const dp = cur === 'RND' ? 4 : 2;
                                        const hasFee = w.netAmount !== undefined && w.netAmount !== null && w.netAmount !== '';
                                        const req = Number(w.requestedAmount ?? w.amount) || 0;
                                        const pay = hasFee ? (Number(w.netAmount) || 0) : (Number(w.amount) || 0);
                                        const fee = w.feeAmount !== undefined && w.feeAmount !== null ? Number(w.feeAmount) || 0 : Math.max(0, req - pay);
                                        const wName = WALLET_LABELS[w.walletType || w.deductedFromWallet] || '';
                                        return `<div style="font-size:0.66rem;color:#8899bb;font-weight:700;letter-spacing:.04em;">AMOUNT TO PAY</div>`
                                            + `<strong style="color:#34d399;font-size:1.05rem;">${pay.toFixed(dp)} ${escapeHtml(cur)}</strong>`
                                            + (hasFee ? `<br><small style="color:#8899bb;">Requested ${req.toFixed(dp)} • Fee${w.feePercentage !== undefined && w.feePercentage !== null ? ' ' + escapeHtml(String(w.feePercentage)) + '%' : ''} (${fee.toFixed(dp)})</small>` : '')
                                            + (wName ? `<br><small style="color:#60a5fa;">${escapeHtml(wName)}</small>` : '');
                                    })()}</td>
                                    <td>${walletHtml}</td>
                                    <td style="font-size:0.8rem;color:#8899bb;">${escapeHtml(new Date(w.timestamp || 0).toLocaleString('en-IN'))}</td>
                                    <td><span class="${statusClass}">${statusText}</span>${refundNote}${autoNote}</td>
                                    <td>
                                        ${status === 'pending' && !isDirectOffer ? `
                                            ${isEvmAddress(walletAddr) && PAY_TOKENS[String(w.currency || 'USDT').toUpperCase()] ? `<button class="btn btn-warning-custom btn-sm me-1 mb-1" title="Pay from your wallet (BSC) and approve" data-pay-wid="${escapeAttr(w.withdrawalId || '')}" data-uid="${escapeAttr(w.uid)}" data-wid="${escapeAttr(w.withdrawalId || '')}" onclick="payWithdrawal(this.dataset.uid, this.dataset.wid)"><i class="bi bi-send-fill"></i> Pay</button>` : ''}
                                            <button class="btn btn-success-custom btn-sm me-1" data-uid="${escapeAttr(w.uid)}" data-wid="${escapeAttr(w.withdrawalId || '')}" onclick="approveWithdrawal(this.dataset.uid, this.dataset.wid)"><i class="bi bi-check-lg"></i></button>
                                            <button class="btn btn-danger-custom btn-sm" data-uid="${escapeAttr(w.uid)}" data-wid="${escapeAttr(w.withdrawalId || '')}" onclick="rejectWithdrawal(this.dataset.uid, this.dataset.wid)"><i class="bi bi-x-lg"></i></button>
                                        ` : status === 'processing' ? `<span style="color:#fbbf24;font-size:0.72rem;">Server is paying — do NOT pay manually</span>${w.payTxHash ? `<br><a href="${escapeAttr(BSCSCAN_TX + w.payTxHash)}" target="_blank" rel="noopener" style="color:#60a5fa;font-size:0.7rem;"><i class="bi bi-box-arrow-up-right"></i> BscScan</a>` : ''}<br><a href="#" style="color:#60a5fa;font-size:0.7rem;" onclick="event.preventDefault();switchTab('autopay')">Check in Auto Pay tab</a>` : isDirectOffer ? `<span style="color:#f59e0b;font-size:0.7rem;">Manage in Direct Offer page</span>` : `<span style="color:#34d399;font-size:0.75rem;">✓ Done</span>${w.payTxHash ? `<br><a href="${escapeAttr(BSCSCAN_TX + w.payTxHash)}" target="_blank" rel="noopener" style="color:#60a5fa;font-size:0.7rem;"><i class="bi bi-box-arrow-up-right"></i> BscScan</a>` : ''}`}
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

window.filterWithdrawals = function(value) {
    const rows = document.querySelectorAll('#withdrawalsTable tbody tr');
    const s = value.toLowerCase();
    rows.forEach(r => { r.style.display = (r.getAttribute('data-user') || '').includes(s) ? '' : 'none'; });
};

window.approveWithdrawal = async function(uid, withdrawalId) {
    const tx = allTransactions.find(t => t.uid === uid && t.type === 'withdrawal' && t.withdrawalId === withdrawalId);
    const pay = tx ? fmtAmount((tx.netAmount !== undefined && tx.netAmount !== null) ? tx.netAmount : tx.amount, txCurrency(tx)) : '';
    const addr = tx ? (tx.walletAddress || tx.wallet || '') : '';
    if (!confirm(`✅ Approve this withdrawal?${pay ? `\n\nAMOUNT TO PAY: ${pay}` : ''}${addr ? `\nAddress: ${addr}` : ''}`)) return;
    const result = await updateWithdrawalStatusAtomic(uid, withdrawalId, 'approved');
    if (result.success) { showToast('✅ Approved!', 'success'); setTimeout(renderDashboard, 500); }
    else showToast('❌ ' + (result.error || 'Failed'), 'error');
};

window.rejectWithdrawal = async function(uid, withdrawalId) {
    const remark = prompt('❌ Reason for rejection (optional):');
    if (remark === null) return;
    const result = await updateWithdrawalStatusAtomic(uid, withdrawalId, 'rejected', remark);
    if (result.success) {
        if (result.refund) {
            const walletLabel = WALLET_LABELS[result.refund.wallet] || result.refund.wallet;
            showToast(`❌ Rejected — ${result.refund.amount} wapas ${walletLabel} me refund ho gaya (naya balance: ${result.refund.newBalance})`, 'success');
        } else {
            showToast('❌ Rejected (refund nahi hua — original deduction nahi mili)', 'warning');
        }
        setTimeout(renderDashboard, 500);
    }
    else showToast('❌ ' + (result.error || 'Failed'), 'error');
};

// ============================================================
// DEPOSITS TAB
// ============================================================
function renderDepositsTab() {
    const list = allTransactions.filter(t => t.type === 'deposit').sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    if (list.length === 0) return `<div class="card-glass"><div class="no-data"><i class="bi bi-inbox"></i><p>No deposits found.</p></div></div>`;
    const pendingCount = list.filter(d => String(d.status).toLowerCase() === 'pending').length;
    return `
        <div class="card-glass">
            <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
                <div class="card-title" style="margin-bottom:0;">
                    <i class="bi bi-arrow-down-circle text-success me-2"></i>Deposits (${list.length})
                    ${pendingCount > 0 ? `<span class="tab-count-badge pending">${pendingCount} pending</span>` : ''}
                </div>
                <input type="text" id="tabSearchBox" class="search-box" placeholder="Search by user..." oninput="filterDeposits(this.value)">
            </div>
            <div class="table-responsive">
                <table class="table table-custom" id="depositsTable">
                    <thead><tr><th>#</th><th>User</th><th>Amount</th><th>Details</th><th>Date</th><th>Status</th></tr></thead>
                    <tbody>
                        ${list.map((d, i) => {
                            const user = d.user || allUsers[d.uid] || { name: 'Unknown', username: 'N/A' };
                            const status = String(d.status || 'pending').toLowerCase();
                            const statusClass = status === 'pending' ? 'badge-pending' : ['approved','completed','success'].includes(status) ? 'badge-approved' : 'badge-rejected';
                            const statusText = status === 'pending' ? '⏳ Pending' : ['approved','completed','success'].includes(status) ? '✅ Approved' : '❌ Rejected';
                            return `
                                <tr data-user="${escapeAttr((user.username || user.name || '').toLowerCase())}">
                                    <td>${i + 1}</td>
                                    <td><strong>${escapeHtml(user.name || 'Unknown')}</strong><br><small style="color:#556688;">${escapeHtml(user.username || 'N/A')}</small></td>
                                    <td><strong style="color:#2ecc71;">$${(Number(d.amount) || 0).toFixed(2)}</strong></td>
                                    <td style="font-size:0.8rem;color:#8899bb;">${escapeHtml(d.description || 'Deposit')}${d.txHash ? `<br><small>TX: ${escapeHtml(String(d.txHash).substring(0, 15))}...</small>` : ''}</td>
                                    <td style="font-size:0.8rem;color:#8899bb;">${escapeHtml(new Date(d.timestamp || 0).toLocaleString('en-IN'))}</td>
                                    <td><span class="${statusClass}">${statusText}</span></td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}
window.filterDeposits = function(value) {
    const rows = document.querySelectorAll('#depositsTable tbody tr');
    const s = value.toLowerCase();
    rows.forEach(r => { r.style.display = (r.getAttribute('data-user') || '').includes(s) ? '' : 'none'; });
};

// ============================================================
// USERS TAB (Inline Adjustments)
// ============================================================
function renderUsersTab() {
    const filteredUsers = Object.keys(allUsers);
    const selectedUser = mobileAdjustUser ? allUsers[mobileAdjustUser] : null;

    return `
        <div class="alert py-2 small mb-3" style="background:rgba(46,204,113,.08);border:1px solid rgba(46,204,113,.3);color:#9fd8b4;">
            <i class="bi bi-shield-lock"></i> Wallet Credit / Debit is switched off for security. Balances change only through deposits, packages, rewards and withdrawals.
        </div>
        <div class="card-glass">
            <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
                <div class="card-title" style="margin-bottom:0;"><i class="bi bi-people text-success me-2"></i>All Users (${filteredUsers.length})</div>
                <input type="text" id="tabSearchBox" class="search-box" placeholder="Search by name..." oninput="filterUsers(this.value)">
            </div>
            <div class="table-responsive">
                <table class="table table-custom" id="usersTable">
                    <thead><tr><th>#</th><th>User</th><th>Email</th><th>Deposit</th><th>Referral</th><th>Swap</th><th>RND</th><th>Locked</th><th>Refs</th><th>Referred By</th><th>Action</th></tr></thead>
                    <tbody>
                        ${filteredUsers.map((key, i) => {
                            const u = allUsers[key];
                            const sponsor = getSponsorInfo(u, allUsers);
                            const sponsorHtml = sponsor
                                ? `<span style="color:#60a5fa;font-size:0.78rem;"><i class="bi bi-person-check"></i> ${escapeHtml(sponsor.name)}</span>`
                                : `<span style="color:#556688;font-size:0.78rem;">Direct</span>`;
                            return `
                                <tr data-user="${escapeAttr([u.username, u.name, u.email, key, u.referralCode].join(' ').toLowerCase())}">
                                    <td>${i + 1}</td>
                                    <td><strong>${escapeHtml(u.name || 'Unknown')}</strong>${(u.banned === true || u.banned === 'true') ? ' <span class="badge-rejected" style="font-size:0.65rem;">BANNED</span>' : ''}<br><small style="color:#556688;">@${escapeHtml(u.username || 'N/A')}</small></td>
                                    <td style="font-size:0.85rem;">${escapeHtml(u.email || 'N/A')}</td>
                                    <td><strong style="color:#2ecc71;">$${(Number(u.depositWallet) || 0).toFixed(2)}</strong></td>
                                    <td><strong style="color:#fbbf24;">$${(Number(u.referralWallet) || 0).toFixed(2)}</strong></td>
                                    <td><strong style="color:#22d3ee;">$${(Number(u.swapWallet) || 0).toFixed(2)}</strong></td>
                                    <td><strong style="color:#60a5fa;">${(Number(u.rndWallet) || 0).toFixed(4)}</strong></td>
                                    <td><strong style="color:#a78bfa;">${(Number(u.lockedRND) || 0).toFixed(2)}</strong></td>
                                    <td>${u.totalReferrals || 0}</td>
                                    <td>${sponsorHtml}</td>
                                    <td>
                                        <button type="button" class="btn btn-sm me-1" style="background:rgba(96,165,250,0.15);border-color:rgba(96,165,250,0.2);color:#60a5fa;" onclick="selectUserForAdjustment('${escapeAttr(key)}')" title="Select for Adjustment"><i class="bi bi-pencil-square"></i></button>
                                        <button type="button" class="btn btn-sm" style="background:rgba(46,204,113,0.15);border-color:rgba(46,204,113,0.2);color:#2ecc71;" onclick="viewUserDetails('${escapeAttr(key)}')" title="View Details"><i class="bi bi-eye"></i></button>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

window.filterUsers = function(value) {
    const rows = document.querySelectorAll('#usersTable tbody tr');
    const s = value.toLowerCase();
    rows.forEach(r => { r.style.display = (r.getAttribute('data-user') || '').includes(s) ? '' : 'none'; });
};

// ============================================================
// SEARCH & SELECT HELPERS FOR ADJUSTMENT
// ============================================================
window.handleAdjustSearch = function(query) {
    const resultsDiv = document.getElementById('adjustSearchResults');
    if (!resultsDiv) return;
    const q = String(query || '').trim().toLowerCase();

    if (!q) {
        resultsDiv.style.display = 'none';
        resultsDiv.innerHTML = '';
        return;
    }

    clearTimeout(adjustSearchTimeout);
    adjustSearchTimeout = setTimeout(() => {
        const matched = [];
        for (const uid in allUsers) {
            const u = allUsers[uid];
            if (!u) continue;
            const name = String(u.name || '').toLowerCase();
            const username = String(u.username || '').toLowerCase();
            const email = String(u.email || '').toLowerCase();
            const uidL = String(uid).toLowerCase();

            if (name.includes(q) || username.includes(q) || email.includes(q) || uidL.includes(q)) {
                matched.push({ uid, u });
            }
        }

        if (matched.length === 0) {
            resultsDiv.innerHTML = `<div class="p-3 text-muted text-center" style="color:#8899bb !important;"><i class="bi bi-person-x"></i> No user found for "${escapeHtml(query)}"</div>`;
            resultsDiv.style.display = 'block';
            return;
        }

        resultsDiv.innerHTML = matched.slice(0, 10).map(({ uid, u }) => `
            <div class="p-3 border-bottom" style="border-color:rgba(255,255,255,0.05) !important; cursor:pointer; transition:0.2s;"
                 onmouseover="this.style.background='rgba(96,165,250,0.15)'"
                 onmouseout="this.style.background='transparent'"
                 ontouchstart="this.style.background='rgba(96,165,250,0.15)'"
                 ontouchend="this.style.background='transparent'"
                 onclick="selectUserForAdjustment('${escapeAttr(uid)}')">
                <div class="fw-bold" style="color:#fff;">${escapeHtml(u.name || 'Unknown')}</div>
                <div class="small" style="color:#60a5fa;">@${escapeHtml(u.username || 'N/A')} · ${escapeHtml(uid.substring(0, 12))}...</div>
            </div>
        `).join('');
        resultsDiv.style.display = 'block';
    }, 200);
};

window.selectUserForAdjustment = function(uid) {
    mobileAdjustUser = uid;
    const resultsDiv = document.getElementById('adjustSearchResults');
    if (resultsDiv) {
        resultsDiv.style.display = 'none';
        resultsDiv.innerHTML = '';
    }
    const searchInput = document.getElementById('adjustSearchInput');
    if (searchInput) searchInput.value = '';

    renderDashboard();
    showToast('✅ User selected for adjustment', 'success');
};

window.handleAdminAdjustment = function (e) { if (e) e.preventDefault(); showToast('Credit / Debit is disabled for security.', 'error'); };

// ============================================================
// USER DETAILS ALERT
// ============================================================
window.viewUserDetails = async function(userId) {
    await refreshUser(userId);
    const user = allUsers[userId];
    if (!user) { showToast('❌ User not found!', 'error'); return; }
    const userTxs = allTransactions.filter(t => t.uid === userId);
    const userPackages = allPackages.filter(p => p.uid === userId);
    const sponsor = getSponsorInfo(user, allUsers);
    const pendingW = userTxs.filter(t => t.type === 'withdrawal' && String(t.status || '').toLowerCase() === 'pending').length;
    alert(`📊 User Details
━━━━━━━━━━━━━━━━━━━━━━
👤 Name: ${user.name || 'Unknown'}
📛 Username: ${user.username || 'N/A'}
📧 Email: ${user.email || 'N/A'}
🆔 UID: ${userId}
🔗 Referral Code: ${user.referralCode || 'N/A'}
${(user.banned === true || user.banned === 'true') ? '⛔ BANNED\n' : ''}━━━━━━━━━━━━━━━━━━━━━━
👥 Referred By: ${sponsor ? `${sponsor.name} (@${sponsor.username})` : 'Direct Signup'}
━━━━━━━━━━━━━━━━━━━━━━
💰 Deposit Wallet: $${(Number(user.depositWallet) || 0).toFixed(2)}
💳 Referral Wallet: $${(Number(user.referralWallet) || 0).toFixed(2)}
🔄 Swap Wallet: $${(Number(user.swapWallet) || 0).toFixed(2)}
📊 RND Wallet: ${(Number(user.rndWallet) || 0).toFixed(4)} RND
🔒 Locked RND: ${(Number(user.lockedRND) || 0).toFixed(2)}
🏦 Fixed Wallet: ${(Number(user.fixedWallet) || 0).toFixed(2)} RND
💵 Total Stake: $${(Number(user.totalStake) || 0).toFixed(2)}
🏢 Team Business: $${(Number(user.teamBusiness) || 0).toFixed(2)}
━━━━━━━━━━━━━━━━━━━━━━
📥 Transactions: ${userTxs.length}
⏳ Pending Withdrawals: ${pendingW}
📦 Packages: ${userPackages.length}
👥 Referrals: ${user.totalReferrals || 0}`);
};

// ============================================================
// PACKAGES TAB
// ============================================================
function renderPackagesTab() {
    if (allPackages.length === 0) return `<div class="card-glass"><div class="no-data"><i class="bi bi-inbox"></i><p>No packages found.</p></div></div>`;
    return `
        <div class="card-glass">
            <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
                <div class="card-title" style="margin-bottom:0;"><i class="bi bi-box-seam text-success me-2"></i>All Packages (${allPackages.length})</div>
                <input type="text" id="tabSearchBox" class="search-box" placeholder="Search by user..." oninput="filterPackages(this.value)">
            </div>
            <div class="table-responsive">
                <table class="table table-custom" id="packagesTable">
                    <thead><tr><th>#</th><th>User</th><th>Plan</th><th>Amount</th><th>Total RND</th><th>Released</th><th>Locked</th><th>Status</th></tr></thead>
                    <tbody>
                        ${allPackages.map((pkg, i) => {
                            const user = pkg.user || allUsers[pkg.uid] || { name: 'Unknown', username: 'N/A' };
                            const status = String(pkg.status || 'active').toLowerCase();
                            const statusClass = status === 'active' ? 'badge-active' : ['refunded', 'cancelled', 'failed'].includes(status) ? 'badge-rejected' : 'badge-completed';
                            const statusText = status === 'active' ? '🟢 Active' : '🔵 ' + escapeHtml(status);
                            const released = Number(pkg.releasedRND) || 0;
                            const locked = pkg.remainingRND !== undefined && pkg.remainingRND !== null ? Math.max(0, Number(pkg.remainingRND) || 0) : Math.max(0, (Number(pkg.totalRND) || 0) - released);
                            return `
                                <tr data-user="${escapeAttr((user.username || user.name || '').toLowerCase())}">
                                    <td>${i + 1}</td>
                                    <td><strong>${escapeHtml(user.name || 'Unknown')}</strong><br><small style="color:#556688;">${escapeHtml(user.username || 'N/A')}</small></td>
                                    <td style="color:#fbbf24;">${escapeHtml(pkg.planName || 'Package')}</td>
                                    <td><strong style="color:#2ecc71;">$${(Number(pkg.usdtAmount ?? pkg.totalAmount) || 0).toFixed(2)}</strong>${pkg.paymentMethod ? `<br><small style="color:#8899bb;">${escapeHtml(String(pkg.paymentMethod).replace(/_/g, ' + '))}</small>` : ''}</td>
                                    <td><strong style="color:#60a5fa;">${(Number(pkg.totalRND) || 0).toFixed(2)}</strong></td>
                                    <td style="color:#34d399;">${released.toFixed(2)}</td>
                                    <td style="color:#a78bfa;">${locked.toFixed(2)}</td>
                                    <td><span class="${statusClass}">${statusText}</span></td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}
window.filterPackages = function(value) {
    const rows = document.querySelectorAll('#packagesTable tbody tr');
    const s = value.toLowerCase();
    rows.forEach(r => { r.style.display = (r.getAttribute('data-user') || '').includes(s) ? '' : 'none'; });
};

// ============================================================
// SETTINGS TAB
// ============================================================
function renderSettingsTab() {
    const currentRate = allSettings.rate || 1.00;
    const stats = computeStats();
    return `
        <div class="card-glass">
            <div class="card-title"><i class="bi bi-gear text-success me-2"></i>Admin Settings</div>
            <form id="settingsForm">
                <div class="row g-3">
                    <div class="col-md-6">
                        <label class="form-label">RND Token Rate (USD)</label>
                        <input type="number" id="rndRate" class="form-control form-control-custom" step="0.0001" value="${escapeAttr(currentRate)}" required>
                        <small class="text-muted">Current rate: 1 RND = $<span id="currentRateDisplay">${escapeHtml(currentRate)}</span></small>
                    </div>
                    <div class="col-md-6 d-flex align-items-end">
                        <button type="submit" class="btn-primary-custom" id="saveSettingsBtn"><i class="bi bi-save me-2"></i>Update Rate</button>
                    </div>
                </div>
            </form>
            <hr class="border-secondary">
            <div class="row g-3">
                <div class="col-md-6">
                    <h6 class="text-muted">📊 Platform Stats</h6>
                    <div class="info-row"><span class="label">Total Users</span><span class="value">${stats.totalUsers}</span></div>
                    <div class="info-row"><span class="label">Total Deposits</span><span class="value">${allTransactions.filter(t => t.type === 'deposit').length}</span></div>
                    <div class="info-row"><span class="label">Total Withdrawals</span><span class="value">${allTransactions.filter(t => t.type === 'withdrawal').length}</span></div>
                    <div class="info-row"><span class="label">Total Packages</span><span class="value">${allPackages.length}</span></div>
                    <div class="info-row"><span class="label">Total Deposit Wallet</span><span class="value" style="color:#2ecc71;">$${stats.totalDepositWallet.toFixed(2)}</span></div>
                    <div class="info-row"><span class="label">Total Referral Wallet</span><span class="value" style="color:#fbbf24;">$${stats.totalReferralWallet.toFixed(2)}</span></div>
                    <div class="info-row"><span class="label">Total Swap Wallet</span><span class="value" style="color:#22d3ee;">$${stats.totalSwapWallet.toFixed(2)}</span></div>
                    <div class="info-row"><span class="label">Total RND Wallet</span><span class="value" style="color:#60a5fa;">${stats.totalRNDWallet.toFixed(2)}</span></div>
                    <div class="info-row"><span class="label">Total Locked RND</span><span class="value" style="color:#a78bfa;">${stats.totalLockedRND.toFixed(2)}</span></div>
                    <div class="info-row"><span class="label">Total Fixed Wallet RND</span><span class="value" style="color:#f472b6;">${stats.totalFixedWallet.toFixed(2)}</span></div>
                </div>
                <div class="col-md-6">
                    <h6 class="text-muted">🔗 Quick Links</h6>
                    <div class="info-row" style="padding:12px 0;display:flex;justify-content:space-between;align-items:center;">
                        <span class="label"><i class="bi bi-trophy-fill" style="color:#fbbf24;"></i> Rank Reward</span>
                        <a href="rank-reward-admin.html" class="btn-rank-reward" style="padding:6px 14px;font-size:0.75rem;">Open →</a>
                    </div>
                    <div class="info-row" style="padding:12px 0;display:flex;justify-content:space-between;align-items:center;">
                        <span class="label"><i class="bi bi-gift-fill" style="color:#a78bfa;"></i> Direct Offer</span>
                        <a href="direct-offer-admin.html" class="btn-direct-offer" style="padding:6px 14px;font-size:0.75rem;">Open →</a>
                    </div>
                    <div class="info-row" style="padding:12px 0;display:flex;justify-content:space-between;align-items:center;">
                        <span class="label"><i class="bi bi-shield-check" style="color:#4ade80;"></i> Deposit Review</span>
                        <a href="deposit-review-admin.html" class="btn-direct-offer" style="padding:6px 14px;font-size:0.75rem;">Open →</a>
                    </div>
                    <div class="info-row" style="padding:12px 0;display:flex;justify-content:space-between;align-items:center;">
                        <span class="label"><i class="bi bi-cash-coin" style="color:#fbbf24;"></i> Lifetime Offer Income</span>
                        <a href="offer-income-admin.html" class="btn-direct-offer" style="padding:6px 14px;font-size:0.75rem;">Open →</a>
                    </div>
                    <div class="info-row" style="padding:12px 0;display:flex;justify-content:space-between;align-items:center;">
                        <span class="label"><i class="bi bi-robot" style="color:#f87171;"></i> Bot Accounts</span>
                        <a href="bot-accounts-admin.html" class="btn-direct-offer" style="padding:6px 14px;font-size:0.75rem;">Open →</a>
                    </div>
                </div>
            </div>
        </div>
    `;
}


// ============================================================
// ✉️ EMAIL CHANGE (v18) — admin changes a user's LOGIN email
// Uses the Cloud Function "adminChangeEmail" (server / Admin SDK).
// ============================================================
function findUserForEmailTool(q) {
    const v = String(q || '').trim();
    if (!v) return null;
    if (allUsers[v]) return v;
    const low = v.toLowerCase();
    for (const [uid, u] of Object.entries(allUsers)) {
        if (!u) continue;
        if (String(u.email || '').toLowerCase() === low || String(u.username || '').toLowerCase() === low ||
            String(u.referralCode || '').toLowerCase() === low) return uid;
    }
    return null;
}

async function loadEmailLogs() {
    emailTool.logsLoading = true;
    try {
        const snap = await get(query(ref(db, 'admin/emailChanges'), limitToLast(30)));
        const list = [];
        snap.forEach(c => { list.push({ id: c.key, ...(c.val() || {}) }); });
        emailTool.logs = list.sort((a, b) => (b.at || 0) - (a.at || 0));
    } catch (e) {
        console.warn('Email change log not readable:', e.message);
        emailTool.logs = [];
    }
    emailTool.logsLoading = false;
    if (currentTab === 'email') renderDashboard();
}

window.emailToolFind = function () {
    const q = document.getElementById('etSearch')?.value || '';
    const uid = findUserForEmailTool(q);
    emailTool.uid = uid;
    emailTool.result = null;
    emailTool.error = uid ? '' : 'No user found for this User ID / email / username.';
    renderDashboard();
};

window.emailToolClear = function () {
    emailTool.uid = null; emailTool.result = null; emailTool.error = '';
    ['etSearch', 'etNew', 'etConfirm', 'etReason'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    renderDashboard();
};

window.emailToolSubmit = async function () {
    if (emailTool.busy || !emailTool.uid) return;
    const u = allUsers[emailTool.uid] || {};
    const newEmail = (document.getElementById('etNew')?.value || '').trim().toLowerCase();
    const confirmEmail = (document.getElementById('etConfirm')?.value || '').trim().toLowerCase();
    const reason = (document.getElementById('etReason')?.value || '').trim();
    const logoutAll = !!document.getElementById('etLogout')?.checked;
    const resetLink = !!document.getElementById('etReset')?.checked;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newEmail)) { showToast('❌ Enter a valid new email.', 'error'); return; }
    if (newEmail !== confirmEmail) { showToast('❌ New email and Confirm email do not match.', 'error'); return; }
    if (reason.length < 5) { showToast('❌ Please write the reason (how you verified the user).', 'error'); return; }
    if (!confirm(`✉️ CHANGE LOGIN EMAIL\n\nUser: ${u.name || ''} (${emailTool.uid})\nOld: ${u.email || '—'}\nNew: ${newEmail}\n\nThe user will log in with the NEW email from now on.${logoutAll ? '\nThe user will be logged out on all devices.' : ''}\n\nContinue?`)) return;

    emailTool.busy = true; emailTool.error = ''; emailTool.result = null;
    renderDashboard();
    try {
        const res = await adminCall('adminChangeEmail')({ uid: emailTool.uid, newEmail, reason, logoutAll, resetLink });
        const r = res.data || {};
        if (r.ok) {
            emailTool.result = r;
            refreshUser(emailTool.uid);
            showToast(`✅ Email changed: ${r.oldEmail || '—'} → ${r.newEmail}`, 'success');
            ['etNew', 'etConfirm', 'etReason'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
            writeAuditLog({ type: 'email_change', uid: emailTool.uid, oldEmail: r.oldEmail, newEmail: r.newEmail, timestamp: Date.now() });
            emailTool.logs = null; loadEmailLogs();
        } else {
            emailTool.error = r.error || 'Email could not be changed.';
            showToast('❌ ' + emailTool.error, 'error');
        }
    } catch (e) {
        const code = String(e.code || '');
        emailTool.error = (code.includes('not-found') || code.includes('internal') || code.includes('unavailable'))
            ? `Could not reach the server function "adminChangeEmail". Please check that rnd-functions.zip is deployed. (${e.message || code})`
            : (e.message || 'Request failed');
        showToast('❌ ' + emailTool.error, 'error');
    } finally {
        emailTool.busy = false;
        renderDashboard();
    }
};

window.emailToolCopy = function (text) {
    navigator.clipboard.writeText(text).then(() => showToast('✅ Copied', 'success')).catch(() => showToast('❌ Copy failed', 'error'));
};

function renderEmailTab() {
    const uid = emailTool.uid;
    const u = uid ? (allUsers[uid] || {}) : null;
    const r = emailTool.result;
    const fmtTime = (t) => t ? new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
    return `
        <div class="card-glass" id="emailTool">
            <div class="card-title"><i class="bi bi-envelope-at text-success me-2"></i>Change User Login Email</div>
            <p class="text-muted" style="font-size:0.82rem;margin-bottom:14px;">
                Use this when a user lost their phone or their email is closed. <b>First verify the user</b> (call / video / old details).
                The user then logs in with the NEW email. Balance, packages, User ID and referral code do not change.
            </p>
            <div class="row g-2 mb-3">
                <div class="col-md-8">
                    <input type="text" id="etSearch" class="form-control form-control-custom" placeholder="User ID, current email, username or referral code" autocomplete="off" spellcheck="false"
                        onkeydown="if(event.key==='Enter'){event.preventDefault();emailToolFind();}">
                </div>
                <div class="col-md-4 d-flex gap-2">
                    <button type="button" class="btn-primary-custom" style="flex:1" onclick="emailToolFind()"><i class="bi bi-search me-1"></i>Find User</button>
                    <button type="button" class="btn btn-outline-secondary btn-sm" onclick="emailToolClear()" title="Clear"><i class="bi bi-x-lg"></i></button>
                </div>
            </div>
            ${emailTool.error ? `<div class="alert alert-danger py-2" style="font-size:0.85rem;">${escapeHtml(emailTool.error)}</div>` : ''}
            ${u ? `
            <div class="row g-3">
                <div class="col-md-5">
                    <div style="padding:14px;border-radius:12px;background:rgba(46,204,113,0.05);border:1px solid rgba(46,204,113,0.15);">
                        <div class="info-row"><span class="label">Name</span><span class="value">${escapeHtml(u.name || '—')}</span></div>
                        <div class="info-row"><span class="label">Username</span><span class="value">${escapeHtml(u.username || '—')}</span></div>
                        <div class="info-row"><span class="label">User ID</span><span class="value" style="font-family:monospace;font-size:0.75rem;word-break:break-all;">${escapeHtml(uid)}</span></div>
                        <div class="info-row"><span class="label">Current email</span><span class="value" style="color:#fbbf24;word-break:break-all;">${escapeHtml(u.email || '—')}</span></div>
                        <div class="info-row"><span class="label">Referral code</span><span class="value">${escapeHtml(u.referralCode || '—')}</span></div>
                        <div class="info-row"><span class="label">Joined</span><span class="value">${escapeHtml(fmtTime(u.createdAt))}</span></div>
                        ${u.emailChangedAt ? `<div class="info-row"><span class="label">Email last changed</span><span class="value">${escapeHtml(fmtTime(u.emailChangedAt))}</span></div>` : ''}
                        ${u.banned === true || u.banned === 'true' ? '<div class="text-danger mt-2" style="font-size:0.8rem;">⚠️ This user is banned.</div>' : ''}
                    </div>
                </div>
                <div class="col-md-7">
                    <label class="form-label">New email</label>
                    <input type="email" id="etNew" class="form-control form-control-custom mb-2" placeholder="new@email.com" autocomplete="off" spellcheck="false">
                    <label class="form-label">Confirm new email</label>
                    <input type="email" id="etConfirm" class="form-control form-control-custom mb-2" placeholder="Type the new email again" autocomplete="off" spellcheck="false">
                    <label class="form-label">Reason / how you verified the user</label>
                    <input type="text" id="etReason" class="form-control form-control-custom mb-2" maxlength="300" placeholder="e.g. Phone lost — verified on video call, old email + mobile matched">
                    <div class="form-check mb-1">
                        <input class="form-check-input" type="checkbox" id="etLogout" checked>
                        <label class="form-check-label" for="etLogout" style="font-size:0.85rem;">Log the user out on ALL devices (recommended if the phone was stolen)</label>
                    </div>
                    <div class="form-check mb-3">
                        <input class="form-check-input" type="checkbox" id="etReset" checked>
                        <label class="form-check-label" for="etReset" style="font-size:0.85rem;">Make a "set new password" link for the new email</label>
                    </div>
                    <button type="button" class="btn-primary-custom" onclick="emailToolSubmit()" ${emailTool.busy ? 'disabled' : ''}>
                        ${emailTool.busy ? '<span class="spinner-border spinner-border-sm me-2"></span>Changing...' : '<i class="bi bi-check2-circle me-2"></i>Change Email'}
                    </button>
                </div>
            </div>` : ''}
            ${r ? `
            <div class="mt-3" style="padding:14px;border-radius:12px;background:rgba(46,204,113,0.08);border:1px solid rgba(46,204,113,0.3);">
                <div style="color:#2ecc71;font-weight:700;margin-bottom:6px;"><i class="bi bi-check-circle-fill me-1"></i>Email changed successfully</div>
                <div style="font-size:0.85rem;">${escapeHtml(r.oldEmail || '—')} → <b>${escapeHtml(r.newEmail)}</b>${r.loggedOutAllDevices ? ' • logged out on all devices' : ''}</div>
                ${r.resetLink ? `
                <div class="mt-2" style="font-size:0.82rem;">Send this link to the user (WhatsApp / SMS) so they can set a new password:</div>
                <div class="d-flex gap-2 mt-1">
                    <input type="text" readonly id="etLink" class="form-control form-control-custom" value="${escapeAttr(r.resetLink)}" style="font-size:0.72rem;">
                    <button type="button" class="btn btn-success btn-sm" onclick="emailToolCopy(document.getElementById('etLink').value)"><i class="bi bi-clipboard"></i> Copy</button>
                </div>
                <div class="text-muted mt-1" style="font-size:0.72rem;">The link works once and expires after some time. The user can also use "Forgot password" with the new email.</div>` : `
                <div class="text-muted mt-1" style="font-size:0.78rem;">The user can now use "Forgot password" on the login page with the new email.</div>`}
            </div>` : ''}
        </div>

        <div class="card-glass mt-3">
            <div class="card-title d-flex justify-content-between align-items-center">
                <span><i class="bi bi-clock-history text-success me-2"></i>Email Change History</span>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="emailTool.logs=null;loadEmailLogs()" ${emailTool.logsLoading ? 'disabled' : ''}><i class="bi bi-arrow-clockwise"></i></button>
            </div>
            ${emailTool.logs === null || emailTool.logsLoading ? '<div class="text-muted" style="font-size:0.85rem;"><span class="spinner-border spinner-border-sm me-2"></span>Loading...</div>' :
              emailTool.logs.length === 0 ? '<div class="text-muted" style="font-size:0.85rem;">No email changes yet.</div>' :
              `<div class="table-responsive"><table class="table table-dark table-hover" style="font-size:0.8rem;">
                <thead><tr><th>Date</th><th>User</th><th>Old email</th><th>New email</th><th>Reason</th><th>By</th></tr></thead>
                <tbody>${emailTool.logs.map(l => `<tr>
                    <td style="white-space:nowrap;">${escapeHtml(fmtTime(l.at))}</td>
                    <td>${escapeHtml(l.name || '')}<div style="font-family:monospace;font-size:0.68rem;color:#94a3b8;">${escapeHtml(l.uid || '')}</div></td>
                    <td style="word-break:break-all;">${escapeHtml(l.oldEmail || '—')}</td>
                    <td style="word-break:break-all;color:#2ecc71;">${escapeHtml(l.newEmail || '')}</td>
                    <td>${escapeHtml(l.reason || '')}${l.loggedOutAllDevices ? '<div style="font-size:0.68rem;color:#fbbf24;">logged out all devices</div>' : ''}</td>
                    <td style="font-size:0.7rem;">${escapeHtml(l.by || '')}</td></tr>`).join('')}</tbody>
              </table></div>`}
        </div>`;
}
window.emailTool = emailTool;
window.loadEmailLogs = loadEmailLogs;

// ============================================================
// ⚡ AUTO PAY (v19) — instant withdrawals from the HOT WALLET
// Settings are saved in settings/withdrawal (read by the server function
// withdrawRequest). Hot wallet address + balances come from the Cloud
// Function "adminHotWallet" (the private key never leaves the server).
// ============================================================
const AP_DEFAULTS = { autoPay: false, autoLimitUSDT: 50, autoLimitRND: 50, dailyTotalUSDT: 1000, dailyTotalRND: 5000 };
let autoPay = { status: null, loading: false, error: '', log: null, saving: false };

function apSettings() {
    const s = (allSettings && typeof allSettings.withdrawal === 'object' && allSettings.withdrawal) || {};
    const en = (s.enabled && typeof s.enabled === 'object') ? s.enabled : {};
    const n = (v, d) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);
    return {
        autoPay: s.autoPay === true,
        autoLimitUSDT: n(s.autoLimitUSDT, AP_DEFAULTS.autoLimitUSDT),
        autoLimitRND: n(s.autoLimitRND, AP_DEFAULTS.autoLimitRND),
        dailyTotalUSDT: n(s.dailyTotalUSDT, AP_DEFAULTS.dailyTotalUSDT),
        dailyTotalRND: n(s.dailyTotalRND, AP_DEFAULTS.dailyTotalRND),
        enabled: { rndWallet: en.rndWallet !== false, referralWallet: en.referralWallet !== false, swapWallet: en.swapWallet !== false },
        closedMessage: typeof s.closedMessage === 'string' ? s.closedMessage : '',
        updatedAt: s.updatedAt || 0, updatedBy: s.updatedBy || ''
    };
}

function apRerender() {
    if (currentTab !== 'autopay') return;
    const st = captureUiState();
    renderDashboard();
    restoreUiState(st);
}

async function loadAutoPay() {
    if (autoPay.loading) return;
    autoPay.loading = true; autoPay.error = '';
    apRerender();
    try {
        const res = await adminCall('adminHotWallet', { timeout: 120000 })({});
        autoPay.status = res.data || null;
    } catch (e) {
        const code = String(e.code || '');
        autoPay.error = code.includes('permission') ? 'Admin only.' :
            `Could not reach the server function "adminHotWallet". Check that Functions v2.0 is deployed. (${e.message || code})`;
    }
    try {
        const snap = await get(query(ref(db, 'admin/autoPay/log'), limitToLast(25)));
        const list = [];
        snap.forEach(c => { list.push({ wid: c.key, ...(c.val() || {}) }); });
        autoPay.log = list.sort((a, b) => (b.paidAt || 0) - (a.paidAt || 0));
    } catch (e) { autoPay.log = []; }
    autoPay.loading = false;
    apRerender();
}

window.saveAutoPaySettings = async function () {
    if (autoPay.saving) return;
    const val = (id) => document.getElementById(id);
    const num = (id) => Number(String(val(id)?.value || '').trim());
    const on = !!val('apOn')?.checked;
    const data = {
        autoPay: on,
        autoLimitUSDT: num('apLimitUSDT'), autoLimitRND: num('apLimitRND'),
        dailyTotalUSDT: num('apCapUSDT'), dailyTotalRND: num('apCapRND'),
        enabled: { rndWallet: !!val('wdRnd')?.checked, referralWallet: !!val('wdRef')?.checked, swapWallet: !!val('wdSwap')?.checked },
        closedMessage: String(val('wdClosedMsg')?.value || '').trim().slice(0, 200),
        updatedAt: Date.now(), updatedBy: auth.currentUser?.email || 'admin'
    };
    for (const [k, max] of [['autoLimitUSDT', 50], ['autoLimitRND', 50], ['dailyTotalUSDT', 5000], ['dailyTotalRND', 20000]]) {
        if (!Number.isFinite(data[k]) || data[k] < 0 || data[k] > max) { showToast(`❌ Please enter a valid number (0 – ${max}).`, 'error'); return; }
    }
    const st = autoPay.status;
    if (on && st && st.keySet === false) {
        if (!confirm('⚠️ The hot wallet private key is NOT set on the server.\nAuto Pay will not pay anything until you set HOT_WALLET_KEY in Cloud Shell.\n\nSave anyway?')) return;
    }
    const before = apSettings();
    if (on && !before.autoPay) {
        if (!confirm(`⚡ TURN AUTO PAY ON?\n\nWithdrawals up to ${data.autoLimitUSDT} USDT / ${data.autoLimitRND} RND per user per day will be PAID AUTOMATICALLY from the hot wallet${st && st.address ? `\n${st.address}` : ''}.\n\nCompany limit per day: ${data.dailyTotalUSDT} USDT / ${data.dailyTotalRND} RND.\nBigger withdrawals still wait for your approval.\n\nContinue?`)) return;
    }
    if (!data.enabled.rndWallet && before.enabled.rndWallet) {
        if (!confirm('🔒 Close RND Wallet withdrawals?\n\nUsers will see a message to swap RND to USDT instead.\nPending RND withdrawals are NOT changed.')) return;
    }
    autoPay.saving = true; apRerender();
    try {
        const savedW = await saveSettingServer('withdrawal', data);
        allSettings = { ...(allSettings || {}), withdrawal: savedW };
        writeAuditLog({ type: 'autopay_settings', ...data, timestamp: Date.now() });
        showToast(`✅ Saved. Auto Pay is ${on ? 'ON' : 'OFF'}.`, 'success');
    } catch (e) {
        showToast('❌ Could not save: ' + (e.message || e), 'error');
    }
    autoPay.saving = false; apRerender();
};

window.apCopy = function (text) {
    navigator.clipboard.writeText(text).then(() => showToast('✅ Copied', 'success')).catch(() => showToast('❌ Copy failed', 'error'));
};

function renderAutoPayTab() {
    const s = apSettings();
    const st = autoPay.status;
    const fmtTime = (t) => t ? new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
    const bal = (v, dp) => { const n = Number(v); return Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: dp }) : '—'; };
    const lowBnb = st && st.balances && Number(st.balances.BNB) < 0.005;
    const sw = (id, checked, label, sub) => `
        <div class="form-check form-switch mb-2">
            <input class="form-check-input" type="checkbox" role="switch" id="${id}" ${checked ? 'checked' : ''} style="cursor:pointer;">
            <label class="form-check-label" for="${id}" style="font-size:0.88rem;cursor:pointer;">${label}${sub ? `<div class="text-muted" style="font-size:0.74rem;">${sub}</div>` : ''}</label>
        </div>`;
    return `
        <div class="row g-3">
            <div class="col-lg-5">
                <div class="card-glass h-100">
                    <div class="card-title d-flex justify-content-between align-items-center">
                        <span><i class="bi bi-safe2 text-success me-2"></i>Hot Wallet</span>
                        <button type="button" class="btn btn-outline-secondary btn-sm" onclick="loadAutoPay()" ${autoPay.loading ? 'disabled' : ''}>${autoPay.loading ? '<span class="spinner-border spinner-border-sm"></span>' : '<i class="bi bi-arrow-clockwise"></i>'} Refresh</button>
                    </div>
                    ${autoPay.error ? `<div class="alert alert-danger py-2" style="font-size:0.82rem;">${escapeHtml(autoPay.error)}</div>` : ''}
                    ${!st && !autoPay.error ? '<div class="text-muted" style="font-size:0.85rem;"><span class="spinner-border spinner-border-sm me-2"></span>Loading from server...</div>' : ''}
                    ${st ? `
                        <div class="info-row"><span class="label">Private key on server</span><span class="value">${st.keySet ? '<span style="color:#34d399;">✅ Set</span>' : '<span style="color:#f87171;">❌ Not set</span>'}</span></div>
                        ${st.address ? `
                        <div class="info-row"><span class="label">Address</span><span class="value" style="font-family:monospace;font-size:0.72rem;word-break:break-all;">${escapeHtml(st.address)}
                            <button class="btn-copy" onclick="apCopy('${escapeAttr(st.address)}')"><i class="bi bi-clipboard"></i></button>
                            <a href="https://bscscan.com/address/${escapeAttr(st.address)}" target="_blank" rel="noopener" style="color:#60a5fa;margin-left:4px;"><i class="bi bi-box-arrow-up-right"></i></a></span></div>` : ''}
                        ${st.balances ? `
                        <div class="row g-2 my-2">
                            <div class="col-4"><div style="padding:10px;border-radius:10px;background:rgba(46,204,113,0.06);text-align:center;"><div style="font-size:0.68rem;color:#8899bb;font-weight:700;">USDT</div><div style="font-weight:800;color:#34d399;">${bal(st.balances.USDT, 2)}</div></div></div>
                            <div class="col-4"><div style="padding:10px;border-radius:10px;background:rgba(96,165,250,0.06);text-align:center;"><div style="font-size:0.68rem;color:#8899bb;font-weight:700;">RND</div><div style="font-weight:800;color:#60a5fa;">${bal(st.balances.RND, 4)}</div></div></div>
                            <div class="col-4"><div style="padding:10px;border-radius:10px;background:rgba(251,191,36,0.06);text-align:center;"><div style="font-size:0.68rem;color:#8899bb;font-weight:700;">BNB (gas)</div><div style="font-weight:800;color:${lowBnb ? '#f87171' : '#fbbf24'};">${bal(st.balances.BNB, 5)}</div></div></div>
                        </div>
                        ${lowBnb ? '<div class="text-danger" style="font-size:0.78rem;">⚠️ BNB is low — add BNB for gas, otherwise withdrawals go to admin.</div>' : ''}` : ''}
                        ${st.networkError ? `<div class="text-warning" style="font-size:0.78rem;">BSC network: ${escapeHtml(st.networkError)}</div>` : ''}
                        <div class="info-row"><span class="label">Auto paid today (${escapeHtml(st.today || '')})</span><span class="value">${bal(st.todayTotal && st.todayTotal.USDT, 2)} USDT • ${bal(st.todayTotal && st.todayTotal.RND, 4)} RND</span></div>
                        ${(st.sentPending || []).length ? `<div class="mt-2" style="font-size:0.78rem;color:#fbbf24;">⏳ Sent, waiting for BSC (${st.sentPending.length}): ${st.sentPending.map(p => `<a href="${escapeAttr(BSCSCAN_TX + p.txHash)}" target="_blank" rel="noopener" style="color:#60a5fa;">${escapeHtml(p.amount + ' ' + p.token)}</a>`).join(', ')}<br><span class="text-muted">Press Refresh after a minute — it finishes them automatically. Do NOT pay them manually.</span></div>` : ''}
                        ${(st.resolved || []).length ? `<div class="mt-1" style="font-size:0.78rem;color:#34d399;">✓ Finished now: ${st.resolved.length}</div>` : ''}
                    ` : ''}
                    <div class="text-muted mt-3" style="font-size:0.74rem;">
                        To change the wallet: Cloud Shell → <code>firebase functions:secrets:set HOT_WALLET_KEY</code> → paste the new key → deploy.
                        Keep only a small amount in the hot wallet and top it up when needed.
                    </div>
                </div>
            </div>

            <div class="col-lg-7">
                <div class="card-glass h-100">
                    <div class="card-title"><i class="bi bi-lightning-charge-fill text-warning me-2"></i>Auto Pay Settings
                        <span class="${s.autoPay ? 'badge-approved' : 'badge-rejected'}" style="margin-left:8px;font-size:0.72rem;">${s.autoPay ? 'ON' : 'OFF'}</span></div>
                    ${sw('apOn', s.autoPay, '<b>Auto Pay</b> — pay small withdrawals instantly (no admin)', 'OFF = every withdrawal waits for your approval (old way).')}
                    <div class="row g-2 mt-1">
                        <div class="col-6">
                            <label class="form-label" style="font-size:0.8rem;">Auto limit per user per day (USDT)</label>
                            <input type="number" id="apLimitUSDT" class="form-control form-control-custom" min="0" step="1" value="${escapeAttr(String(s.autoLimitUSDT))}">
                        </div>
                        <div class="col-6">
                            <label class="form-label" style="font-size:0.8rem;">Auto limit per user per day (RND)</label>
                            <input type="number" id="apLimitRND" class="form-control form-control-custom" min="0" step="1" value="${escapeAttr(String(s.autoLimitRND))}">
                        </div>
                        <div class="col-6">
                            <label class="form-label" style="font-size:0.8rem;">Company max auto per day (USDT)</label>
                            <input type="number" id="apCapUSDT" class="form-control form-control-custom" min="0" step="1" value="${escapeAttr(String(s.dailyTotalUSDT))}">
                        </div>
                        <div class="col-6">
                            <label class="form-label" style="font-size:0.8rem;">Company max auto per day (RND)</label>
                            <input type="number" id="apCapRND" class="form-control form-control-custom" min="0" step="1" value="${escapeAttr(String(s.dailyTotalRND))}">
                        </div>
                    </div>
                    <div class="text-muted mt-1 mb-3" style="font-size:0.74rem;">More than the user limit → waits for admin approval. Fees stay the same (RND 5%, Referral 5%, Swap 20%).</div>

                    <div style="font-weight:700;font-size:0.85rem;margin-bottom:6px;">Withdrawals open for users</div>
                    ${sw('wdRnd', s.enabled.rndWallet, 'RND Wallet withdrawal', 'OFF = users can only swap RND to USDT.')}
                    ${sw('wdRef', s.enabled.referralWallet, 'Referral Wallet withdrawal (USDT)')}
                    ${sw('wdSwap', s.enabled.swapWallet, 'Swap Wallet withdrawal (USDT)')}
                    <label class="form-label mt-1" style="font-size:0.8rem;">Message when a withdrawal is closed (optional)</label>
                    <input type="text" id="wdClosedMsg" class="form-control form-control-custom mb-3" maxlength="200" placeholder="e.g. RND withdrawal is closed. Please swap RND to USDT." value="${escapeAttr(s.closedMessage)}">

                    <button type="button" class="btn-primary-custom" onclick="saveAutoPaySettings()" ${autoPay.saving ? 'disabled' : ''}>
                        ${autoPay.saving ? '<span class="spinner-border spinner-border-sm me-2"></span>Saving...' : '<i class="bi bi-save me-2"></i>Save Settings'}
                    </button>
                    ${s.updatedAt ? `<div class="text-muted mt-2" style="font-size:0.72rem;">Last saved ${escapeHtml(fmtTime(s.updatedAt))} by ${escapeHtml(s.updatedBy)}</div>` : ''}
                </div>
            </div>

            <div class="col-12">
                <div class="card-glass">
                    <div class="card-title"><i class="bi bi-clock-history text-success me-2"></i>Recent Auto Payments</div>
                    ${autoPay.log === null ? '<div class="text-muted" style="font-size:0.85rem;"><span class="spinner-border spinner-border-sm me-2"></span>Loading...</div>' :
                      autoPay.log.length === 0 ? '<div class="text-muted" style="font-size:0.85rem;">No auto payments yet.</div>' : `
                    <div class="table-responsive"><table class="table table-custom" style="font-size:0.8rem;">
                        <thead><tr><th>Date</th><th>User</th><th>Paid</th><th>To</th><th>TX</th></tr></thead>
                        <tbody>${autoPay.log.map(l => { const u = allUsers[l.uid] || {}; return `<tr>
                            <td style="white-space:nowrap;">${escapeHtml(fmtTime(l.paidAt))}</td>
                            <td><strong>${escapeHtml(u.name || '—')}</strong><br><small style="color:#556688;">${escapeHtml(u.username || l.uid || '')}</small></td>
                            <td style="color:#34d399;font-weight:700;">${escapeHtml(String(l.paidAmount || ''))} ${escapeHtml(l.paidToken || '')}</td>
                            <td style="font-family:monospace;font-size:0.7rem;">${escapeHtml(String(l.paidTo || '').slice(0, 10))}…${escapeHtml(String(l.paidTo || '').slice(-6))}</td>
                            <td>${l.payTxHash ? `<a href="${escapeAttr(BSCSCAN_TX + l.payTxHash)}" target="_blank" rel="noopener" style="color:#60a5fa;"><i class="bi bi-box-arrow-up-right"></i> BscScan</a>` : '—'}</td>
                        </tr>`; }).join('')}</tbody>
                    </table></div>`}
                </div>
            </div>
        </div>`;
}
window.loadAutoPay = loadAutoPay;

// ============================================================
// 🎯 2X EARNING LIMIT (v20) — ON/OFF + member report
// Limit = 2 × all packages a member bought; referral commission + rank
// rewards count. Commission above it LAPSES, rank reward above it is HELD.
// All money decisions are made by the Cloud Functions; this tab only saves
// settings/earningLimit and shows the report (function adminEarningsReport).
// ============================================================
let limitTool = { report: null, loading: false, error: '', search: '', filter: 'reached', saving: false };

function limitSettings() {
    const s = (allSettings && typeof allSettings.earningLimit === 'object' && allSettings.earningLimit) || {};
    const mu = Number(s.multiplier);
    return { enabled: s.enabled === true, multiplier: Number.isFinite(mu) && mu >= 1 && mu <= 6 ? mu : 2, updatedAt: s.updatedAt || 0, updatedBy: s.updatedBy || '' };
}
const limX = () => limitSettings().multiplier + 'X';

// ---------- Referral commission levels (settings/commission) ----------
// Same checks as the server (lib/settings.js): 1–10 levels, 0–50% each,
// total above 0 and at most 60%. Anything else → the server uses 8/4/2/1/1/1/1/1/0.5/0.5 (v3.9).
const COMM_DEFAULT = [8, 4, 2, 1, 1, 1, 1, 1, 0.5, 0.5];   // v30: 10 levels (server v3.9 default)
const COMM_MAX_LEVELS = 10, COMM_MAX_EACH = 50, COMM_MAX_TOTAL = 60;
function commSaved() {
    const c = (allSettings && typeof allSettings.commission === 'object' && allSettings.commission) || {};
    let lv = c.levels;
    if (lv && !Array.isArray(lv) && typeof lv === 'object') lv = Object.keys(lv).sort((a, b) => a - b).map((k) => lv[k]);
    const ok = Array.isArray(lv) && commCheck(lv.map(Number)) === '';
    return { levels: ok ? lv.map(Number) : COMM_DEFAULT.slice(), custom: ok, updatedAt: c.updatedAt || 0, updatedBy: c.updatedBy || '' };
}
function commCheck(arr) {
    if (!arr.length) return 'Add at least 1 level.';
    if (arr.length > COMM_MAX_LEVELS) return `Maximum ${COMM_MAX_LEVELS} levels.`;
    for (let i = 0; i < arr.length; i++) {
        const v = arr[i];
        if (!Number.isFinite(v) || v < 0) return `Level ${i + 1}: enter a number (0 or more).`;
        if (v > COMM_MAX_EACH) return `Level ${i + 1}: maximum ${COMM_MAX_EACH}%.`;
    }
    const t = arr.reduce((a, v) => a + v, 0);
    if (!(t > 0)) return 'Total must be more than 0%.';
    if (t > COMM_MAX_TOTAL + 1e-9) return `Total is ${+t.toFixed(4)}% — maximum ${COMM_MAX_TOTAL}%.`;
    return '';
}
let commEdit = null;   // working copy while editing (array of strings)
function commDraft() { return commEdit || commSaved().levels.map(String); }
function commReadInputs() {
    const d = commDraft().slice();
    d.forEach((_, i) => { const el = document.getElementById('commLv' + i); if (el) d[i] = el.value; });
    commEdit = d;
}
window.commInput = function () {
    commReadInputs();
    const arr = commEdit.map((v) => v === '' ? NaN : Number(v));
    const t = arr.reduce((a, v) => a + (Number.isFinite(v) ? v : 0), 0);
    const err = commCheck(arr);
    const te = document.getElementById('commTotal'); if (te) { te.textContent = (+t.toFixed(4)) + '%'; te.style.color = err ? '#f87171' : '#34d399'; }
    const ee = document.getElementById('commErr'); if (ee) ee.textContent = err;
    const ex = document.getElementById('commEx'); if (ex) ex.innerHTML = commExample(arr);
};
function commExample(arr) {
    return arr.map((v, i) => Number.isFinite(v) ? `L${i + 1}: $${(100 * v / 100).toFixed(2)}` : `L${i + 1}: ?`).join(' · ');
}
window.commAddLevel = function () { commReadInputs(); if (commEdit.length < COMM_MAX_LEVELS) commEdit.push('0'); limitRerender(); };
window.commRemoveLevel = function () { commReadInputs(); if (commEdit.length > 1) commEdit.pop(); limitRerender(); };
window.commReset = function () { commEdit = null; limitRerender(); };
window.commUseDefault = function () { commEdit = COMM_DEFAULT.map(String); limitRerender(); };
window.saveCommission = async function () {
    if (limitTool.saving) return;
    commReadInputs();
    const arr = commEdit.map((v) => v === '' ? NaN : Number(v));
    const err = commCheck(arr);
    if (err) { showToast('❌ ' + err, 'error'); return; }
    const old = commSaved().levels;
    const t = +arr.reduce((a, v) => a + v, 0).toFixed(4);
    const msg = `💰 SAVE REFERRAL COMMISSION LEVELS?\n\nNow:  ${old.map((v, i) => `L${i + 1} ${v}%`).join(', ')}\nNew:  ${arr.map((v, i) => `L${i + 1} ${v}%`).join(', ')}\nTotal: ${t}%  (${arr.length} levels)\n\n• Applies to packages bought AFTER saving.\n• Packages already bought keep their old %.\n• Team business is counted on the same ${arr.length} levels.\n\nContinue?`;
    if (!confirm(msg)) return;
    limitTool.saving = true; limitRerender();
    try {
        const data = { levels: arr, updatedAt: Date.now(), updatedBy: auth.currentUser?.email || 'admin' };
        const savedC = await saveSettingServer('commission', data);
        allSettings = { ...(allSettings || {}), commission: savedC };
        writeAuditLog({ type: 'commission_levels', old, levels: arr, total: t, updatedBy: data.updatedBy, timestamp: Date.now() });
        commEdit = null;
        showToast(`✅ Commission saved: ${arr.length} levels, total ${t}%.`, 'success');
    } catch (e) {
        showToast('❌ Could not save: ' + (e.message || e), 'error');
    }
    limitTool.saving = false; limitRerender();
};

window.saveLimitMultiplier = async function () {
    if (limitTool.saving) return;
    const s = limitSettings();
    const v = Number(document.getElementById('limitMult')?.value);
    if (!Number.isFinite(v) || v < 1 || v > 6) { showToast('❌ Choose 1X to 6X.', 'error'); return; }
    if (v === s.multiplier) { showToast('Already ' + v + 'X.', 'info'); return; }
    const msg = `🎯 CHANGE EARNING LIMIT TO ${v}X?\n\nA member with $100 of packages can earn up to $${100 * v} (referral commission + rank rewards).\nNow: ${s.multiplier}X → New: ${v}X\nThe limit is ${s.enabled ? 'ON — this works immediately.' : 'OFF — this is used when you turn it ON.'}\n\nNothing already paid or lapsed changes. Continue?`;
    if (!confirm(msg)) return;
    limitTool.saving = true; limitRerender();
    try {
        const data = { enabled: s.enabled, multiplier: v, updatedAt: Date.now(), updatedBy: auth.currentUser?.email || 'admin' };
        const savedL = await saveSettingServer('earningLimit', data);
        allSettings = { ...(allSettings || {}), earningLimit: savedL };
        writeAuditLog({ type: 'earning_limit_multiplier', old: s.multiplier, ...data, timestamp: Date.now() });
        limitTool.report = null;   // limits changed — reload the report
        showToast(`✅ Earning limit is now ${v}X.`, 'success');
    } catch (e) {
        showToast('❌ Could not save: ' + (e.message || e), 'error');
    }
    limitTool.saving = false; limitRerender();
};
function limitRerender() {
    if (currentTab !== 'limit') return;
    const st = captureUiState();
    renderDashboard();
    restoreUiState(st);
}
async function loadLimitReport() {
    if (limitTool.loading) return;
    limitTool.loading = true; limitTool.error = '';
    limitRerender();
    try {
        const res = await adminCall('adminEarningsReport', { timeout: 300000 })({});
        limitTool.report = res.data || null;
    } catch (e) {
        const code = String(e.code || '');
        limitTool.error = code.includes('permission') ? 'Admin only.' : `Could not load the report. Check that Functions v3.1 is deployed. (${e.message || code})`;
    }
    limitTool.loading = false;
    limitRerender();
}
window.loadLimitReport = loadLimitReport;

window.saveEarningLimit = async function (on) {
    if (limitTool.saving) return;
    const r = limitTool.report;
    const msg = on
        ? `🎯 TURN THE ${limX()} EARNING LIMIT ON?\n\nFrom now on:\n• Referral commission above ${limX()} a member's packages is NOT paid (lapsed).\n• Team business from purchases after a member reached the limit is not added to his team business.\n• Rank rewards above the limit are HELD until he buys a new package.\n${r ? `\nMembers already at/over the limit right now: ${r.reachedCount}\n` : '\n(Tip: load the report first to see who is affected.)\n'}\nNothing already paid is taken back. Continue?`
        : `🎯 Turn the ${limX()} Earning Limit OFF?\n\nCommission and rank rewards will be paid in full again (as before). Lapsed amounts are NOT paid back. Continue?`;
    if (!confirm(msg)) return;
    limitTool.saving = true; limitRerender();
    try {
        const data = { enabled: !!on, multiplier: limitSettings().multiplier, updatedAt: Date.now(), updatedBy: auth.currentUser?.email || 'admin' };
        const savedL = await saveSettingServer('earningLimit', data);
        allSettings = { ...(allSettings || {}), earningLimit: savedL };
        writeAuditLog({ type: 'earning_limit', ...data, timestamp: Date.now() });
        showToast(`✅ ${limX()} Earning Limit is ${on ? 'ON' : 'OFF'}.`, 'success');
    } catch (e) {
        showToast('❌ Could not save: ' + (e.message || e), 'error');
    }
    limitTool.saving = false; limitRerender();
};
window.limitSetFilter = function (f) { limitTool.filter = f; limitRerender(); };
window.limitDownloadCsv = function () {
    const rows = (limitTool.report && limitTool.report.rows) || [];
    const head = ['UID', 'Name', 'Email', 'Packages', 'Limit', 'Referral', 'Rank', 'Earned', 'Remaining', 'Over', 'LapsedIncome', 'LapsedBV'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [head.join(',')].concat(rows.map((r) => [r.uid, r.name, r.email, r.invested, r.limit, r.referral, r.rank, r.earned, r.remaining, r.over, r.lapsedIncome, r.lapsedBV].map(esc).join(','))).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${limX().toLowerCase()}-limit-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
};

function renderLimitTab() {
    const s = limitSettings();
    const r = limitTool.report;
    const m = (v) => '$' + Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const q = (document.getElementById('limitSearch')?.value ?? limitTool.search).trim().toLowerCase();
    let rows = r ? r.rows : [];
    if (limitTool.filter === 'reached') rows = rows.filter((x) => x.earned >= x.limit);
    else if (limitTool.filter === 'near') rows = rows.filter((x) => x.earned < x.limit && x.earned >= x.limit * 0.8);
    if (q) rows = rows.filter((x) => [x.name, x.email, x.uid].some((v) => String(v || '').toLowerCase().includes(q)));
    const fbtn = (k, label) => `<button type="button" class="btn btn-sm ${limitTool.filter === k ? 'btn-success' : 'btn-outline-secondary'}" onclick="limitSetFilter('${k}')">${label}</button>`;
    return `
        <div class="row g-3">
            <div class="col-lg-4">
                <div class="card-glass h-100">
                    <div class="card-title"><i class="bi bi-bullseye text-warning me-2"></i>${s.multiplier}X Earning Limit
                        <span class="${s.enabled ? 'badge-approved' : 'badge-rejected'}" style="margin-left:8px;font-size:0.72rem;">${s.enabled ? 'ON' : 'OFF'}</span></div>
                    <div style="font-size:0.82rem;color:#aab8d4;line-height:1.55;">
                        Limit = <b>${s.multiplier} × all packages</b> the member bought (refunded not counted).<br>
                        Counted: <b>referral commission (all levels) + rank rewards</b>.<br>
                        Not counted: Daily Release, Diamond Royalty, Direct Offer.<br><br>
                        When the limit is reached:<br>
                        • commission is <b>lapsed</b> (part that fits is paid)<br>
                        • team business of later purchases is <b>lapsed</b> for him (upline gets it as usual)<br>
                        • rank reward is <b>held</b> and paid after he buys a new package
                    </div>
                    <div class="d-flex gap-2 mt-3">
                        <button type="button" class="btn btn-success btn-sm flex-fill" onclick="saveEarningLimit(true)" ${s.enabled || limitTool.saving ? 'disabled' : ''}><i class="bi bi-toggle-on me-1"></i>Turn ON</button>
                        <button type="button" class="btn btn-outline-danger btn-sm flex-fill" onclick="saveEarningLimit(false)" ${!s.enabled || limitTool.saving ? 'disabled' : ''}><i class="bi bi-toggle-off me-1"></i>Turn OFF</button>
                    </div>
                    <div class="mt-3" style="padding:10px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);">
                        <label for="limitMult" style="font-size:0.78rem;color:#aab8d4;font-weight:700;">Limit multiplier</label>
                        <div class="d-flex gap-2 mt-1">
                            <select id="limitMult" class="form-control form-control-custom form-control-sm" style="max-width:130px" onchange="document.getElementById('limitMultEx').textContent='$100 package → up to $'+(100*this.value)+' income'">
                                ${[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6].map((v) => `<option value="${v}" ${v === s.multiplier ? 'selected' : ''}>${v}X</option>`).join('')}
                            </select>
                            <button type="button" class="btn btn-outline-warning btn-sm" onclick="saveLimitMultiplier()" ${limitTool.saving ? 'disabled' : ''}><i class="bi bi-save me-1"></i>Save</button>
                        </div>
                        <div id="limitMultEx" class="text-muted mt-1" style="font-size:0.74rem;">$100 package → up to $${100 * s.multiplier} income</div>
                    </div>
                    ${s.updatedAt ? `<div class="text-muted mt-2" style="font-size:0.72rem;">Last change ${escapeHtml(new Date(s.updatedAt).toLocaleString('en-IN'))} by ${escapeHtml(s.updatedBy)}</div>` : ''}
                </div>
            </div>
            <div class="col-lg-8">
                <div class="card-glass h-100">
                    <div class="card-title d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <span><i class="bi bi-clipboard-data text-success me-2"></i>Member Report</span>
                        <span class="d-flex gap-2">
                            <button type="button" class="btn btn-outline-secondary btn-sm" onclick="loadLimitReport()" ${limitTool.loading ? 'disabled' : ''}>${limitTool.loading ? '<span class="spinner-border spinner-border-sm"></span> Loading…' : '<i class="bi bi-arrow-clockwise"></i> ' + (r ? 'Refresh' : 'Load report')}</button>
                            ${r ? '<button type="button" class="btn btn-outline-secondary btn-sm" onclick="limitDownloadCsv()"><i class="bi bi-download"></i> CSV</button>' : ''}
                        </span>
                    </div>
                    ${limitTool.error ? `<div class="alert alert-danger py-2" style="font-size:0.82rem;">${escapeHtml(limitTool.error)}</div>` : ''}
                    ${!r && !limitTool.error ? `<div class="text-muted" style="font-size:0.85rem;">${limitTool.loading ? 'Reading all members (can take up to a minute)…' : 'Press "Load report" to see every member&#39;s packages, limit and income.'}</div>` : ''}
                    ${r ? `
                    <div class="row g-2 mb-3">
                        <div class="col-4"><div style="padding:10px;border-radius:10px;background:rgba(248,113,113,0.08);text-align:center;"><div style="font-size:0.7rem;color:#8899bb;font-weight:700;">AT / OVER LIMIT</div><div style="font-weight:800;color:#f87171;font-size:1.2rem;">${r.reachedCount}</div></div></div>
                        <div class="col-4"><div style="padding:10px;border-radius:10px;background:rgba(251,191,36,0.08);text-align:center;"><div style="font-size:0.7rem;color:#8899bb;font-weight:700;">NEAR (80%+)</div><div style="font-weight:800;color:#fbbf24;font-size:1.2rem;">${r.near}</div></div></div>
                        <div class="col-4"><div style="padding:10px;border-radius:10px;background:rgba(46,204,113,0.08);text-align:center;"><div style="font-size:0.7rem;color:#8899bb;font-weight:700;">MEMBERS</div><div style="font-weight:800;color:#34d399;font-size:1.2rem;">${r.members}</div></div></div>
                    </div>
                    <div class="d-flex gap-2 flex-wrap mb-2">
                        ${fbtn('reached', 'At / over limit')}${fbtn('near', 'Near limit')}${fbtn('all', 'All')}
                        <input type="search" id="limitSearch" class="form-control form-control-custom form-control-sm" style="max-width:240px" placeholder="Search name / email / ID" value="${escapeAttr(limitTool.search)}" oninput="limitTool.search=this.value;limitRerender()">
                    </div>
                    <div class="table-responsive" style="max-height:520px;overflow:auto;"><table class="table table-custom" style="font-size:0.78rem;">
                        <thead><tr><th>Member</th><th>Packages</th><th>Limit (${s.multiplier}X)</th><th>Referral</th><th>Rank</th><th>Earned</th><th>Left / Over</th><th>Lapsed</th></tr></thead>
                        <tbody>${rows.length ? rows.map((x) => `<tr>
                            <td><strong>${escapeHtml(x.name || '—')}</strong><br><small style="color:#556688;">${escapeHtml(x.email || x.uid)}</small></td>
                            <td>${m(x.invested)}</td><td>${m(x.limit)}</td><td>${m(x.referral)}</td><td>${m(x.rank)}</td>
                            <td><b>${m(x.earned)}</b></td>
                            <td>${x.over > 0 ? `<span style="color:#f87171;font-weight:700;">+${m(x.over)} over</span>` : `<span style="color:#34d399;">${m(x.remaining)} left</span>`}</td>
                            <td style="color:#fbbf24;">${x.lapsedIncome > 0 || x.lapsedBV > 0 ? `${m(x.lapsedIncome)}<br><small>BV ${m(x.lapsedBV)}</small>` : '—'}</td>
                        </tr>`).join('') : '<tr><td colspan="8" class="text-muted text-center">No members in this list.</td></tr>'}</tbody>
                    </table></div>
                    <div class="text-muted mt-1" style="font-size:0.72rem;">Income before the limit started is taken from each member's commission records and rank rewards. Members "over" the limit simply get no more commission until they buy a new package — nothing is taken back.</div>` : ''}
                </div>
            </div>
            <div class="col-12">${renderCommissionCard()}</div>
        </div>`;
}
function renderCommissionCard() {
    const sv = commSaved();
    const d = commDraft();
    const arr = d.map((v) => v === '' ? NaN : Number(v));
    const total = arr.reduce((a, v) => a + (Number.isFinite(v) ? v : 0), 0);
    const err = commCheck(arr);
    const changed = commEdit !== null && JSON.stringify(arr) !== JSON.stringify(sv.levels);
    return `
        <div class="card-glass">
            <div class="card-title d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span><i class="bi bi-diagram-3 text-info me-2"></i>Referral Commission Levels
                    <span class="badge-approved" style="margin-left:8px;font-size:0.72rem;">${sv.levels.length} levels · ${+sv.levels.reduce((a, v) => a + v, 0).toFixed(4)}%</span></span>
                <span style="font-size:0.74rem;color:#8899bb;">Now: ${sv.levels.map((v, i) => `L${i + 1} ${v}%`).join(' · ')}${sv.custom ? '' : ' (default)'}</span>
            </div>
            <div style="font-size:0.8rem;color:#aab8d4;line-height:1.5;" class="mb-2">
                Set 1 to ${COMM_MAX_LEVELS} levels and the % for each (max ${COMM_MAX_EACH}% per level, total max ${COMM_MAX_TOTAL}%).
                New % applies to packages bought after saving; old packages keep their %. A 0% level gets no commission but still counts the team business.
            </div>
            <div class="row g-2">
                ${d.map((v, i) => `<div class="col-6 col-md-4 col-lg-2">
                    <label for="commLv${i}" style="font-size:0.72rem;color:#8899bb;font-weight:700;">LEVEL ${i + 1} %</label>
                    <input id="commLv${i}" type="number" min="0" max="${COMM_MAX_EACH}" step="0.01" inputmode="decimal" class="form-control form-control-custom form-control-sm" value="${escapeAttr(v)}" oninput="commInput()">
                </div>`).join('')}
            </div>
            <div class="d-flex flex-wrap gap-2 align-items-center mt-3">
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="commAddLevel()" ${d.length >= COMM_MAX_LEVELS ? 'disabled' : ''}><i class="bi bi-plus-lg"></i> Add level</button>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="commRemoveLevel()" ${d.length <= 1 ? 'disabled' : ''}><i class="bi bi-dash-lg"></i> Remove last</button>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="commUseDefault()">Default 10 levels (8/4/2/1/1/1/1/1/0.5/0.5)</button>
                ${commEdit !== null ? '<button type="button" class="btn btn-outline-secondary btn-sm" onclick="commReset()">Cancel changes</button>' : ''}
                <span style="font-size:0.85rem;margin-left:auto;">Total: <b id="commTotal" style="color:${err ? '#f87171' : '#34d399'}">${+total.toFixed(4)}%</b></span>
                <button type="button" class="btn btn-success btn-sm" onclick="saveCommission()" ${limitTool.saving ? 'disabled' : ''}><i class="bi bi-save me-1"></i>Save levels</button>
            </div>
            <div id="commErr" style="color:#f87171;font-size:0.78rem;min-height:1em;" class="mt-1">${escapeHtml(err)}</div>
            <div style="font-size:0.74rem;color:#8899bb;">Example, $100 package: <span id="commEx">${commExample(arr)}</span>${changed ? ' <b style="color:#fbbf24;">(not saved yet)</b>' : ''}</div>
            ${sv.updatedAt ? `<div class="text-muted mt-1" style="font-size:0.72rem;">Last change ${escapeHtml(new Date(sv.updatedAt).toLocaleString('en-IN'))} by ${escapeHtml(sv.updatedBy)}</div>` : ''}
        </div>`;
}
window.limitRerender = limitRerender;
window.limitTool = limitTool;

// ============================================================
// 🔒 FIXED WALLET (v22) — admin releases Fixed packages after maturity
// All money moves on the server (adminFixedRelease). This tab only lists
// and sends the admin's choice (which packages, what %).
// ============================================================
let fixedTool = { old: null, oldLoading: false, oldSel: new Set(), oldBusy: false, oldErr: '', data: null, loading: false, error: '', filter: 'ready', search: '', selected: new Set(), percent: '', busy: false, last: null, history: null };
function fixedRerender() {
    if (currentTab !== 'fixed') return;
    const st = captureUiState();
    renderDashboard();
    restoreUiState(st);
}
async function loadFixed() {
    if (fixedTool.loading) return;
    fixedTool.loading = true; fixedTool.error = ''; fixedRerender();
    try {
        const res = await adminCall('adminFixedRelease', { timeout: 120000 })({ action: 'list' });
        fixedTool.data = res.data || null;
        const ok = new Set((fixedTool.data?.rows || []).filter(fxReady).map((r) => r.key));
        fixedTool.selected = new Set([...fixedTool.selected].filter((k) => ok.has(k)));
    } catch (e) {
        const code = String(e.code || '');
        fixedTool.error = code.includes('permission') ? 'Admin only.' : `Could not load. Check that Functions v3.2 is deployed. (${e.message || code})`;
    }
    try {
        const h = await get(query(ref(db, 'admin/fixedReleases'), orderByChild('at'), limitToLast(15)));
        fixedTool.history = h.exists() ? Object.entries(h.val()).map(([id, v]) => ({ id, ...v })).filter((v) => v.at).sort((a, b) => b.at - a.at) : [];
    } catch (e) { fixedTool.history = []; }
    fixedTool.loading = false; fixedRerender();
}
window.loadFixed = loadFixed;
const fxReady = (r) => r.matured && r.status !== 'completed' && r.remainingRND > 0;
function fxRows() {
    const rows = (fixedTool.data && fixedTool.data.rows) || [];
    const q = (document.getElementById('fixedSearch')?.value ?? fixedTool.search).trim().toLowerCase();
    let out = rows;
    if (fixedTool.filter === 'ready') out = rows.filter(fxReady);
    else if (fixedTool.filter === 'waiting') out = rows.filter((r) => !r.matured && r.status !== 'completed');
    else if (fixedTool.filter === 'done') out = rows.filter((r) => r.status === 'completed' || r.remainingRND <= 0);
    if (q) out = out.filter((r) => [r.name, r.email, r.uid, r.packageId, r.planName].some((v) => String(v || '').toLowerCase().includes(q)));
    return out;
}
function fxPreview() {
    const p = Number(fixedTool.percent);
    if (!(p > 0 && p <= 100)) return { p: 0, total: 0, n: 0 };
    const rows = ((fixedTool.data && fixedTool.data.rows) || []).filter((r) => fixedTool.selected.has(r.key) && fxReady(r));
    const total = rows.reduce((a, r) => a + Math.min(r.totalRND * p / 100, r.remainingRND), 0);
    return { p, total, n: rows.length };
}
window.fixedSetFilter = function (f) { fixedTool.filter = f; fixedRerender(); };
window.fixedToggle = function (key, on) { on ? fixedTool.selected.add(key) : fixedTool.selected.delete(key); fixedRerender(); };
window.fixedSelectAll = function (on) {
    const vis = fxRows().filter(fxReady).map((r) => r.key);
    vis.forEach((k) => (on ? fixedTool.selected.add(k) : fixedTool.selected.delete(k)));
    fixedRerender();
};
window.fixedSetPercent = function (v) { fixedTool.percent = String(v); fixedRerender(); };
window.fixedRelease = async function () {
    if (fixedTool.busy) return;
    const pv = fxPreview();
    if (!pv.p) { showToast('❌ Enter a % between 0.01 and 100.', 'error'); return; }
    if (!pv.n) { showToast('❌ Select at least one READY package.', 'error'); return; }
    const fmt = (v) => Number(v).toLocaleString('en-US', { maximumFractionDigits: 4 });
    const msg = `🔒 RELEASE FROM FIXED WALLET?\n\n${pv.p}% of each package's total RND\nPackages: ${pv.n}\nTotal: ${fmt(pv.total)} RND\n\nFixed Wallet → RND Wallet. This cannot be undone.\n(Never more than what is left in a package.)\n\nContinue?`;
    if (!confirm(msg)) return;
    fixedTool.busy = true; fixedRerender();
    const requestId = 'fx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    try {
        const res = await adminCall('adminFixedRelease', { timeout: 300000 })({ action: 'release', percent: pv.p, keys: [...fixedTool.selected], requestId });
        const d = res.data || {};
        fixedTool.last = d;
        writeAuditLog({ type: 'fixed_release', requestId, percent: pv.p, released: d.released || 0, totalRND: d.totalRND || 0, failed: d.failed || 0, timestamp: Date.now() });
        showToast(`✅ Released ${fmt(d.totalRND || 0)} RND to ${d.released || 0} package(s)${d.failed ? ` — ${d.failed} skipped` : ''}.`, d.failed ? 'warning' : 'success');
        fixedTool.selected = new Set();
    } catch (e) {
        showToast('❌ Release failed: ' + (e.message || e) + ' — press Refresh, then check before trying again.', 'error');
    }
    fixedTool.busy = false;
    await loadFixed();
    loadUsersLite(true);
};
window.fixedFindOld = async function () {
    if (fixedTool.oldLoading) return;
    fixedTool.oldLoading = true; fixedTool.oldErr = ''; fixedRerender();
    try {
        const r = await adminCall('adminFixedRelease', { timeout: 300000 })({ action: 'listOld' });
        fixedTool.old = r.data || { rows: [], totalRND: 0 };
        fixedTool.oldSel = new Set();
    } catch (e) {
        fixedTool.oldErr = 'Could not load: ' + (e.message || e.code || e) + ' (needs Functions v3.3)';
    }
    fixedTool.oldLoading = false; fixedRerender();
};
window.fixedOldToggle = function (key, on) { on ? fixedTool.oldSel.add(key) : fixedTool.oldSel.delete(key); fixedRerender(); };
window.fixedOldAll = function (on) { ((fixedTool.old && fixedTool.old.rows) || []).forEach((r) => (on ? fixedTool.oldSel.add(r.key) : fixedTool.oldSel.delete(r.key))); fixedRerender(); };
window.fixedMoveOld = async function () {
    if (fixedTool.oldBusy || !fixedTool.oldSel.size) return;
    const rows = ((fixedTool.old && fixedTool.old.rows) || []).filter((r) => fixedTool.oldSel.has(r.key));
    const tot = rows.reduce((a, r) => a + Number(r.remainingRND || 0), 0);
    if (!confirm(`🔒 MOVE ${rows.length} OLD 6 MONTHS FIXED PACKAGE(S) TO THE FIXED WALLET?\n\nTotal ${tot.toLocaleString('en-US', { maximumFractionDigits: 4 })} RND: Locked RND → Fixed Wallet (same RND, nothing added or removed).\n\nAfter this they are NOT released automatically on the maturity day any more — you release them from this tab (any %), like new Fixed packages.\n\nThis cannot be undone. Continue?`)) return;
    fixedTool.oldBusy = true; fixedRerender();
    try {
        const r = await adminCall('adminFixedRelease', { timeout: 300000 })({ action: 'moveOld', keys: [...fixedTool.oldSel] });
        const d = r.data || {};
        writeAuditLog({ type: 'fixed_move_old', moved: d.moved || 0, totalRND: d.totalRND || 0, failed: d.failed || 0, timestamp: Date.now() });
        showToast(`✅ Moved ${d.moved || 0} package(s), ${Number(d.totalRND || 0).toLocaleString('en-US', { maximumFractionDigits: 4 })} RND to Fixed Wallets${d.failed ? ` — ${d.failed} skipped` : ''}.`, d.failed ? 'warning' : 'success');
    } catch (e) {
        showToast('❌ Move failed: ' + (e.message || e) + ' — press Find again, then check.', 'error');
    }
    fixedTool.oldBusy = false;
    fixedTool.old = null; fixedTool.oldSel = new Set();
    await loadFixed();
    loadUsersLite(true);
    await window.fixedFindOld();
};
function renderFixedOld() {
    const o = fixedTool.old;
    const n = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
    const rows = (o && o.rows) || [];
    const allSel = rows.length > 0 && rows.every((r) => fixedTool.oldSel.has(r.key));
    return `
        <div class="card-glass mt-3">
            <div class="card-title d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span><i class="bi bi-hourglass-split text-info me-2"></i>Old 6 Months Fixed (before Fixed Wallet)</span>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="fixedFindOld()" ${fixedTool.oldLoading ? 'disabled' : ''}>${fixedTool.oldLoading ? '<span class="spinner-border spinner-border-sm"></span> Searching…' : '<i class="bi bi-search"></i> ' + (o ? 'Search again' : 'Find old packages')}</button>
            </div>
            <div style="font-size:0.8rem;color:#aab8d4;line-height:1.5;" class="mb-2">
                6 Months Fixed packages bought before 11 Dec 2026 still release ALL RND automatically on their maturity day.
                If you want to control them too, select them and press <b>Move to Fixed Wallet</b>. Optional — if you do nothing, they keep the old rule.
            </div>
            ${fixedTool.oldErr ? `<div class="alert alert-danger py-2" style="font-size:0.82rem;">${escapeHtml(fixedTool.oldErr)}</div>` : ''}
            ${o ? (rows.length ? `
            <div class="d-flex flex-wrap gap-2 align-items-center mb-2">
                <span style="font-size:0.82rem;">Found <b>${rows.length}</b> package(s) • <b>${n(o.totalRND)} RND</b> • selected ${fixedTool.oldSel.size}</span>
                <button type="button" class="btn btn-info btn-sm ms-auto" onclick="fixedMoveOld()" ${fixedTool.oldBusy || !fixedTool.oldSel.size ? 'disabled' : ''}>${fixedTool.oldBusy ? '<span class="spinner-border spinner-border-sm"></span> Moving…' : '<i class="bi bi-arrow-right-circle me-1"></i>Move to Fixed Wallet'}</button>
            </div>
            <div class="table-responsive" style="max-height:360px;overflow:auto;"><table class="table table-custom" style="font-size:0.78rem;">
                <thead><tr><th><input type="checkbox" aria-label="Select all old" ${allSel ? 'checked' : ''} onchange="fixedOldAll(this.checked)"></th><th>Member</th><th>Plan</th><th>Paid</th><th>Locked RND</th><th>Maturity</th></tr></thead>
                <tbody>${rows.map((r) => `<tr>
                    <td><input type="checkbox" aria-label="Select" ${fixedTool.oldSel.has(r.key) ? 'checked' : ''} onchange="fixedOldToggle('${escapeAttr(r.key)}', this.checked)"></td>
                    <td><strong>${escapeHtml(r.name || '—')}</strong><br><small style="color:#556688;">${escapeHtml(r.email || r.uid)}</small></td>
                    <td>${escapeHtml(r.planName || '')}</td><td>$${n(r.usdtAmount)}</td><td><b>${n(r.remainingRND)}</b></td><td>${escapeHtml(r.maturityDate || '—')}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : '<div class="text-muted" style="font-size:0.82rem;">No old 6 Months Fixed packages left — nothing to move.</div>') : ''}
        </div>`;
}
window.fixedDownloadCsv = function () {
    const rows = (fixedTool.data && fixedTool.data.rows) || [];
    const head = ['UID', 'Name', 'Email', 'Plan', 'PackageID', 'USDT', 'TotalRND', 'ReleasedRND', 'RemainingRND', 'Released%', 'Purchased', 'Maturity', 'Status'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [head.join(',')].concat(rows.map((r) => [r.uid, r.name, r.email, r.planName, r.packageId, r.usdtAmount, r.totalRND, r.releasedRND, r.remainingRND, r.releasedPercent,
        r.purchaseDate ? new Date(r.purchaseDate).toISOString().slice(0, 10) : '', r.maturityDate, fxReady(r) ? 'ready' : (r.status === 'completed' ? 'completed' : 'waiting')].map(esc).join(','))).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `fixed-wallet-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
};
function renderFixedTab() {
    const d = fixedTool.data;
    const t = d ? d.totals : null;
    const n = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
    const rows = d ? fxRows() : [];
    const pv = fxPreview();
    const allRows = (d && d.rows) || [];
    const cnt = { ready: allRows.filter(fxReady).length, waiting: allRows.filter((r) => !r.matured && r.status !== 'completed').length, done: allRows.filter((r) => r.status === 'completed' || r.remainingRND <= 0).length, all: allRows.length };
    const fbtn = (k, label) => `<button type="button" class="btn btn-sm ${fixedTool.filter === k ? 'btn-success' : 'btn-outline-secondary'}" onclick="fixedSetFilter('${k}')">${label} (${cnt[k]})</button>`;
    const visReady = rows.filter(fxReady);
    const allSel = visReady.length > 0 && visReady.every((r) => fixedTool.selected.has(r.key));
    const box = (label, v, color) => `<div class="col-6 col-md-3"><div style="padding:10px;border-radius:10px;background:rgba(255,255,255,0.03);text-align:center;"><div style="font-size:0.7rem;color:#8899bb;font-weight:700;">${label}</div><div style="font-weight:800;color:${color};font-size:1.1rem;">${v}</div></div></div>`;
    return `
        <div class="card-glass">
            <div class="card-title d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span><i class="bi bi-safe text-warning me-2"></i>Fixed Wallet — Release to RND Wallet</span>
                <span class="d-flex gap-2">
                    <button type="button" class="btn btn-outline-secondary btn-sm" onclick="loadFixed()" ${fixedTool.loading ? 'disabled' : ''}>${fixedTool.loading ? '<span class="spinner-border spinner-border-sm"></span> Loading…' : '<i class="bi bi-arrow-clockwise"></i> Refresh'}</button>
                    ${d ? '<button type="button" class="btn btn-outline-secondary btn-sm" onclick="fixedDownloadCsv()"><i class="bi bi-download"></i> CSV</button>' : ''}
                </span>
            </div>
            <div style="font-size:0.8rem;color:#aab8d4;line-height:1.5;" class="mb-2">
                6 Months Fixed (40%) and 12 Months Fixed (100%). All RND sits in the member's Fixed Wallet. After the maturity date choose packages and a % of their total RND (e.g. 100, 50, 20, 10) and press Release. Members do not see any schedule.
            </div>
            ${fixedTool.error ? `<div class="alert alert-danger py-2" style="font-size:0.82rem;">${escapeHtml(fixedTool.error)}</div>` : ''}
            ${!d && !fixedTool.error ? `<div class="text-muted" style="font-size:0.85rem;">${fixedTool.loading ? 'Loading Fixed packages…' : 'Press Refresh to load.'}</div>` : ''}
            ${d ? `
            <div class="row g-2 mb-3">
                ${box('READY NOW', cnt.ready, '#fbbf24')}${box('READY RND LEFT', n(t.maturedRemainingRND), '#fbbf24')}
                ${box('IN FIXED WALLETS', n(t.remainingRND) + ' RND', '#60a5fa')}${box('RELEASED SO FAR', n(t.releasedRND) + ' RND', '#34d399')}
            </div>
            <div style="padding:12px;border-radius:12px;background:rgba(251,191,36,0.06);border:1px solid rgba(251,191,36,0.2);" class="mb-3">
                <div class="d-flex flex-wrap gap-2 align-items-center">
                    <label for="fixedPct" style="font-size:0.8rem;font-weight:700;color:#fbbf24;">Release %</label>
                    <input id="fixedPct" type="number" min="0.01" max="100" step="0.01" inputmode="decimal" class="form-control form-control-custom form-control-sm" style="max-width:110px" value="${escapeAttr(fixedTool.percent)}" placeholder="e.g. 20" onchange="fixedSetPercent(this.value)">
                    ${[10, 20, 25, 50, 100].map((v) => `<button type="button" class="btn btn-sm ${Number(fixedTool.percent) === v ? 'btn-warning' : 'btn-outline-warning'}" onclick="fixedSetPercent(${v})">${v}%</button>`).join('')}
                </div>
                <div class="d-flex flex-wrap gap-2 align-items-center mt-2">
                    <span style="font-size:0.82rem;">Selected: <b>${pv.n || [...fixedTool.selected].length}</b> package(s)${pv.p ? ` · will release <b style="color:#fbbf24;">${n(pv.total)} RND</b>` : ''}</span>
                    <button type="button" class="btn btn-warning btn-sm ms-auto" onclick="fixedRelease()" ${fixedTool.busy || !pv.n || !pv.p ? 'disabled' : ''}>${fixedTool.busy ? '<span class="spinner-border spinner-border-sm"></span> Releasing…' : '<i class="bi bi-box-arrow-up-right me-1"></i>Release'}</button>
                </div>
                ${fixedTool.last ? `<div class="mt-2" style="font-size:0.76rem;color:#aab8d4;">Last release: ${fixedTool.last.percent}% · ${n(fixedTool.last.totalRND)} RND to ${fixedTool.last.released} package(s)${fixedTool.last.failed ? ` · ${fixedTool.last.failed} skipped: ${escapeHtml(Object.values(fixedTool.last.results || {}).filter((r) => !r.ok).map((r) => r.reason).slice(0, 3).join('; '))}` : ''}</div>` : ''}
            </div>
            <div class="d-flex gap-2 flex-wrap mb-2">
                ${fbtn('ready', 'Ready')}${fbtn('waiting', 'Waiting')}${fbtn('done', 'Completed')}${fbtn('all', 'All')}
                <input type="search" id="fixedSearch" class="form-control form-control-custom form-control-sm" style="max-width:240px" placeholder="Search name / email / ID" value="${escapeAttr(fixedTool.search)}" oninput="fixedTool.search=this.value;fixedRerender()">
            </div>
            <div class="table-responsive" style="max-height:520px;overflow:auto;"><table class="table table-custom" style="font-size:0.78rem;">
                <thead><tr><th><input type="checkbox" aria-label="Select all ready" ${allSel ? 'checked' : ''} ${visReady.length ? '' : 'disabled'} onchange="fixedSelectAll(this.checked)"></th><th>Member</th><th>Plan</th><th>Paid</th><th>Total RND</th><th>Released</th><th>Left</th><th>Maturity</th></tr></thead>
                <tbody>${rows.length ? rows.map((r) => `<tr>
                    <td>${fxReady(r) ? `<input type="checkbox" aria-label="Select" ${fixedTool.selected.has(r.key) ? 'checked' : ''} onchange="fixedToggle('${escapeAttr(r.key)}', this.checked)">` : ''}</td>
                    <td><strong>${escapeHtml(r.name || '—')}</strong><br><small style="color:#556688;">${escapeHtml(r.email || r.uid)}</small></td>
                    <td>${escapeHtml(r.planName || '')}</td>
                    <td>$${n(r.usdtAmount)}</td>
                    <td>${n(r.totalRND)}</td>
                    <td>${n(r.releasedRND)} <small style="color:#8899bb;">(${r.releasedPercent}%)</small></td>
                    <td><b>${n(r.remainingRND)}</b></td>
                    <td>${escapeHtml(r.maturityDate)}<br>${fxReady(r) ? '<span style="color:#fbbf24;font-weight:700;">Ready</span>' : (r.status === 'completed' || r.remainingRND <= 0 ? '<span style="color:#34d399;">Completed</span>' : '<span style="color:#8899bb;">Waiting</span>')}</td>
                </tr>`).join('') : '<tr><td colspan="8" class="text-muted text-center">No packages in this list.</td></tr>'}</tbody>
            </table></div>
            <div class="card-title mt-3" style="font-size:0.9rem;"><i class="bi bi-clock-history me-2"></i>Release history (last 15)</div>
            ${fixedTool.history && fixedTool.history.length ? `<div class="table-responsive"><table class="table table-custom" style="font-size:0.76rem;">
                <thead><tr><th>Date</th><th>%</th><th>Packages</th><th>RND</th><th>By</th></tr></thead>
                <tbody>${fixedTool.history.map((h) => `<tr><td>${escapeHtml(new Date(h.at).toLocaleString('en-IN'))}</td><td>${Number(h.percent || 0)}%</td><td>${Number(h.released || 0)} / ${Number(h.requested || 0)}</td><td>${n(h.totalRND)}</td><td>${escapeHtml(h.by || '')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="text-muted" style="font-size:0.8rem;">No releases yet.</div>'}
            ` : ''}
        </div>
        ${renderFixedOld()}`;
}
window.fixedTool = fixedTool;
window.fixedRerender = fixedRerender;

// ============================================================
// SWITCH TAB
// ============================================================
window.switchTab = function(tab) {
    currentTab = tab;
    if (tab === 'email' && emailTool.logs === null && !emailTool.logsLoading) loadEmailLogs();
    if (tab === 'autopay' && !autoPay.loading) setTimeout(loadAutoPay, 0);
    if (tab === 'fixed' && !fixedTool.loading && !fixedTool.data) setTimeout(loadFixed, 0);
    if (tab !== 'users') {
        mobileAdjustUser = null;
    }
    renderDashboard();
};

// ============================================================
// SAVE SETTINGS
// ============================================================
async function saveSettings() {
    const rateInput = document.getElementById('rndRate');
    if (!rateInput) return;
    const rate = parseFloat(rateInput.value);
    if (!rate || rate <= 0 || !isFinite(rate)) { showToast('❌ Enter a valid rate.', 'error'); return; }
    const btn = document.getElementById('saveSettingsBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...'; }
    try {
        await saveSettingServer('rate', rate);
        const display = document.getElementById('currentRateDisplay');
        if (display) display.textContent = rate;
        showToast('✅ Rate updated to $' + rate, 'success');
    } catch (error) { showToast('❌ Error: ' + error.message, 'error'); }
    const btn2 = document.getElementById('saveSettingsBtn');
    if (btn2) { btn2.disabled = false; btn2.innerHTML = '<i class="bi bi-save me-2"></i>Update Rate'; }
}

// ============================================================
// TYPE HELPERS
// ============================================================
function getTypeLabel(type) {
    const map = {
        'deposit': 'Deposit', 'withdrawal': 'Withdrawal',
        'package': 'Package Purchase', 'transfer_sent': 'Transfer Sent',
        'transfer_received': 'Transfer Received', 'referral_commission': 'Referral Commission',
        'daily_release': 'Daily Release', 'admin_credit': 'Admin Credit',
        'admin_debit': 'Admin Debit', 'bonus': 'Bonus Credit',
        'package_completed': 'Package Completed',
        'direct_offer_withdrawal': 'Direct Offer Withdrawal',
        'level_commission': 'Level Commission',
        'direct_commission': 'Direct Commission',
        'team_commission': 'Team Commission',
        'referral_bonus': 'Referral Bonus',
        'pending_release': 'Pending Release',
        'swap': 'RND Swap',
        'rank_reward': 'Rank Reward',
        'package_purchase': 'Package Purchase'
    };
    return map[type] || String(type || '').replace(/_/g, ' ');
}
function getTypeIcon(type) {
    const map = {
        'deposit': 'bi-arrow-down-circle', 'withdrawal': 'bi-arrow-up-circle',
        'package': 'bi-box-seam', 'transfer_sent': 'bi-arrow-up-right',
        'transfer_received': 'bi-arrow-down-left', 'referral_commission': 'bi-people',
        'daily_release': 'bi-clock-history', 'admin_credit': 'bi-plus-circle',
        'admin_debit': 'bi-dash-circle', 'bonus': 'bi-gift',
        'package_completed': 'bi-check-circle',
        'direct_offer_withdrawal': 'bi-gift-fill',
        'level_commission': 'bi-people-fill',
        'direct_commission': 'bi-people-fill',
        'team_commission': 'bi-diagram-3',
        'referral_bonus': 'bi-gift-fill',
        'pending_release': 'bi-hourglass-split',
        'swap': 'bi-arrow-left-right',
        'rank_reward': 'bi-trophy',
        'package_purchase': 'bi-box-seam'
    };
    return map[type] || 'bi-circle';
}
