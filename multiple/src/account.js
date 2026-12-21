/* ---------- ACCOUNT: one Reach Point sign-in (Google, through tranche_), a synced watchlist, and the old app's saved data ---------- */
// ACCT.state: 'out' (nobody signed in) | 'in' | 'down' (the account service could not be reached).
// ACCT.synced turns true once the saved watchlist has been read for this sign-in; only then are changes written back, so a
// slow or failed read can never overwrite what is saved.
const ACCT = { me: null, state: 'out', synced: false, timer: 0 };
const SIGNIN_UNAVAILABLE = 'Sign-in is temporarily unavailable. Please try again in a few minutes.';
const SIGNIN_FAILURES = { cancelled: 'Sign-in was cancelled.', state: 'That sign-in link expired. Please try again.' };

// Someone who used the app before the rename keeps their watchlist, holdings and acknowledged notice. Runs once per browser
// and never overwrites anything saved here since. The old keys stay where they are, so rolling back loses nothing.
function importOldData() {
  try {
    if (store.get('imported', false)) return;
    const old = importLegacy((k) => localStorage.getItem(k));
    if (old.watch && localStorage.getItem('multiple.pro.v2.watch') === null) store.set('watch', old.watch);
    if (old.port && localStorage.getItem('multiple.pro.v2.port') === null) store.set('port', old.port);
    if (old.ack) store.set('ack', true);
    store.set('imported', true);
  } catch (e) { /* storage blocked: nothing to import */ }
}

function renderAcctButton() {
  const b = document.getElementById('acctbtn'); if (!b) return;
  if (ACCT.state === 'in' && ACCT.me) {
    const name = ACCT.me.name || ACCT.me.email || 'Account';
    b.className = 'acct in'; b.textContent = name.trim().charAt(0).toUpperCase() || 'A';
    b.setAttribute('aria-label', 'Account: ' + name); b.title = name;
  } else {
    b.className = 'acct'; b.textContent = 'Sign in'; b.removeAttribute('title'); b.setAttribute('aria-label', 'Sign in');
  }
}

async function syncWatchlist() {
  if (!ACCT.me) return;
  const local = store.get('watch', WATCH_DEFAULT);
  try {
    const saved = await getWatchlist();
    const chosen = chooseWatchlist(local, saved);
    if (JSON.stringify(chosen) !== JSON.stringify(local)) {
      store.set('watch', chosen);
      await ensureSymbols(chosen); refreshDerived();
      if (['watch', 'home', 'dash', 'earn', 'portfolio'].includes(S.view)) renderRoute();
    }
    // First sign-in with nothing saved yet: the list from this browser becomes the saved one.
    if (!(Array.isArray(saved) && saved.length)) await putWatchlist(chosen, ACCT.me.csrf).catch(() => {});
    ACCT.synced = true;
  } catch (e) { /* could not read it: leave the saved list alone */ }
}

// Called by store.set('watch', ...): write the list back for a signed-in person, once they stop changing it.
function acctSaveWatch(list) {
  if (!ACCT.me || !ACCT.synced) return;
  clearTimeout(ACCT.timer);
  ACCT.timer = setTimeout(() => { putWatchlist(list, ACCT.me.csrf).catch(() => {}); }, 700);
}

async function initAccount() {
  const q = new URLSearchParams(location.search);
  if (q.get('signin') === 'failed') {
    const msg = SIGNIN_FAILURES[q.get('reason')] || SIGNIN_UNAVAILABLE;
    q.delete('signin'); q.delete('reason');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
    openDialog('Sign-in', `<p>${esc(msg)}</p>`, [{ label: 'Close', pri: true, fn: closeDialog }]);
  }
  renderAcctButton();
  try {
    ACCT.me = await getMe();
    ACCT.state = ACCT.me ? 'in' : 'out';
  } catch (e) { ACCT.state = 'down'; }
  renderAcctButton();
  if (ACCT.me) syncWatchlist();
}

function acctClick() {
  if (ACCT.state === 'down') { openDialog('Sign-in', `<p>${esc(SIGNIN_UNAVAILABLE)}</p>`, [{ label: 'Close', pri: true, fn: closeDialog }]); return; }
  if (ACCT.state !== 'in' || !ACCT.me) { location.href = signInUrl(location.origin + location.pathname); return; }
  const me = ACCT.me;
  openDialog('Your account',
    `<p><b>${esc(me.name || 'Signed in')}</b>${me.email ? `<br><span class="mut">${esc(me.email)}</span>` : ''}</p>
     <p style="margin-top:8px">Your watchlist is saved to your Reach Point account, so it follows you to other browsers and to other Reach Point tools.</p>
     <p style="margin-top:8px"><a href="${esc(exportUrl())}" target="_blank" rel="noopener">Download my data</a></p>`,
    [{ label: 'Close', fn: closeDialog },
      { label: 'Delete account', fn: confirmDeleteAccount },
      { label: 'Sign out', pri: true, fn: async () => {
        const ok = await signOutRequest(me.csrf).catch(() => false);
        closeDialog();
        if (ok) { ACCT.me = null; ACCT.state = 'out'; ACCT.synced = false; renderAcctButton(); }
        else openDialog('Sign out', '<p>We could not sign you out just now. Please try again in a few minutes.</p>', [{ label: 'Close', pri: true, fn: closeDialog }]);
      } }]);
}

function confirmDeleteAccount() {
  const me = ACCT.me; if (!me) return;
  openDialog('Delete your account?',
    '<p>This permanently deletes your Reach Point account and the data saved to it, including in other Reach Point tools that use the same sign-in. It cannot be undone. Anything saved only in this browser stays here.</p>',
    [{ label: 'Cancel', fn: closeDialog },
      { label: 'Delete account', pri: true, fn: async () => {
        const ok = await deleteAccount(me.csrf).catch(() => false);
        closeDialog();
        if (ok) { ACCT.me = null; ACCT.state = 'out'; ACCT.synced = false; renderAcctButton(); openDialog('Account deleted', '<p>Your account was deleted.</p>', [{ label: 'Close', pri: true, fn: closeDialog }]); }
        else openDialog('Delete account', '<p>We could not delete the account just now. Please try again in a few minutes.</p>', [{ label: 'Close', pri: true, fn: closeDialog }]);
      } }]);
}
