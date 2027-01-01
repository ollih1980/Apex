// Optional Google Drive sync. The full backup is kept as one file in the hidden app data folder of the user's own
// Drive (scope drive.appdata: this app sees only its own file). Google is contacted only after the user opens My setups (library) and presses Sync (data).
// Sync merges: the Drive file is merged into the local data (same rules as importing a file), then the merged
// data is uploaded. Deleted configs are therefore not removed on other devices.

// OAuth client ID (type "Web application") from the Google Cloud Console. It is public, not a secret.
// Leave empty to hide the Google Drive section.
const GOOGLE_CLIENT_ID = '958037827848-nnvvcu9qu9t2urq73mgq72qamgkjmkr6.apps.googleusercontent.com';

const GD_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const GD_FILE = 'bareboworks-backup.json';
const GD_API = 'https://www.googleapis.com/drive/v3/files';
const GD_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const GD_TIMEOUT_MS = 20000;
let gdToken = '', gdTokenEnd = 0, gdBusy = false;

const gdMsg = t => { $('gdMsg').textContent = t; };
const gdLibReady = () => !!(window.google && google.accounts && google.accounts.oauth2);

function gdLoadLib() {
  if (gdLibReady()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = resolve; s.onerror = () => reject(new Error('lib'));
    document.head.append(s);
  });
}

// Must run directly in the click handler (popup blockers), so the library has to be loaded before
function gdAuth() {
  if (gdToken && Date.now() < gdTokenEnd) return Promise.resolve(gdToken);
  return new Promise((resolve, reject) => {
    google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: GD_SCOPE,
      callback: r => {
        if (r.error || !r.access_token) { reject(new Error('auth')); return; }
        gdToken = r.access_token; gdTokenEnd = Date.now() + (r.expires_in - 60) * 1000;
        $('gdOut').hidden = false;
        resolve(gdToken);
      },
      error_callback: () => reject(new Error('auth'))
    }).requestAccessToken();
  });
}

async function gdFetch(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { ...opt.headers, Authorization: 'Bearer ' + gdToken }, signal: AbortSignal.timeout(GD_TIMEOUT_MS) });
  if (r.status === 401) gdToken = '';
  if (!r.ok) throw new Error('http');
  return r;
}

async function gdUpload(id, json) {
  if (id) return gdFetch(GD_UPLOAD + '/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json });
  const b = 'bw' + Math.random().toString(36).slice(2);
  const body = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: GD_FILE, parents: ['appDataFolder'] })
    + '\r\n--' + b + '\r\nContent-Type: application/json\r\n\r\n' + json + '\r\n--' + b + '--';
  return gdFetch(GD_UPLOAD + '?uploadType=multipart', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
}

async function gdSync() {
  if (gdBusy) return;
  if (!gdLibReady()) {
    gdMsg(tr('Loading Google sign-in…', 'Google-Anmeldung wird geladen…'));
    try { await gdLoadLib(); gdMsg(tr('Ready. Press the button again to sign in.', 'Bereit. Klicke erneut zum Anmelden.')); }
    catch (e) { gdMsg(tr('Google is not reachable. Check your internet connection.', 'Google nicht erreichbar. Überprüfe die Internetverbindung.')); }
    return;
  }
  gdBusy = true; $('gdSync').disabled = true;
  try {
    gdMsg(tr('Signing in…', 'Anmeldung…'));
    await gdAuth();
    gdMsg(tr('Syncing…', 'Synchronisierung…'));
    const q = encodeURIComponent("name='" + GD_FILE + "' and trashed=false");
    const found = (await (await gdFetch(GD_API + '?spaces=appDataFolder&pageSize=1&fields=files(id)&q=' + q)).json()).files || [];
    const id = found[0] && found[0].id;
    if (id) {
      const text = await (await gdFetch(GD_API + '/' + id + '?alt=media')).text();
      if (text.length > MAX_IMPORT_BYTES) { gdMsg(tr('The file in Google Drive is too large.', 'Die Datei in Google Drive ist zu groß.')); return; }
      let data = null;
      try { data = JSON.parse(text); } catch (e) { /* applyImport reports invalid data */ }
      if (!applyImport(data, tr(' loaded from Google Drive.', ' aus Google Drive geladen.'), true)) { gdMsg(tr('Sync stopped. See the message above.', 'Synchronisierung angehalten. Siehe Meldung oben.')); return; }
    }
    const backup = buildBackup();
    if (!(backup.bows.length + backup.arrows.length + backup.tuning.length + backup.scores.length)) { gdMsg(tr('Nothing to upload yet.', 'Noch nichts zum Hochladen vorhanden.')); return; }
    await gdUpload(id, JSON.stringify(backup));
    gdMsg(tr('Synced with Google Drive: ', 'Mit Google Drive synchronisiert: ') + new Date().toLocaleString() + '.');
  } catch (e) {
    gdMsg(e.message === 'auth' ? tr('Google sign-in was cancelled or failed.', 'Google-Anmeldung wurde abgebrochen oder ist fehlgeschlagen.') : tr('Sync with Google Drive failed. Try again later.', 'Synchronisierung mit Google Drive fehlgeschlagen. Später erneut versuchen.'));
  } finally { gdBusy = false; $('gdSync').disabled = false; }
}

function gdDisconnect() {
  if (gdToken && gdLibReady()) google.accounts.oauth2.revoke(gdToken);
  gdToken = ''; gdTokenEnd = 0; $('gdOut').hidden = true;
  gdMsg(tr('Disconnected. BareboWorks no longer has access to your Google Drive.', 'Getrennt. BareboWorks hat keinen Zugriff mehr auf dein Google Drive.'));
}

if (GOOGLE_CLIENT_ID) {
  $('gdBox').hidden = false;
  $('gdSync').onclick = gdSync;
  $('gdOut').onclick = gdDisconnect;
  // Load the Google library as soon as the setups dialog is opened, so the sign-in popup is not blocked later
  document.querySelectorAll('[data-open="setupsDlg"]').forEach(b => b.addEventListener('click', () => { gdLoadLib().catch(() => {}); }));
}
