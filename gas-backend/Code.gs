/**
 * Compliance Monitoring - Google Apps Script backend
 * Spreadsheet = DB, Drive = file storage, GitHub Pages = frontend.
 */

const CONFIG = {
  SPREADSHEET_ID: '1tcQmhgu-7wp382GceBwwNB1pO_qm2OlC-1UupnGVyZs',
  MASTER_SHEET_ID: 0,
  DRIVE_FOLDER_ID: '1jOdzdoSZRamvYAlTOykLofLECtnebL0Z',
  TECH_CIRCULAR_FOLDER_ID: '1jOdzdoSZRamvYAlTOykLofLECtnebL0Z',
  APP_NAME: 'Compliance Monitoring',
  ORG: 'WB, AIESL, Delhi',
  INITIAL_PASSWORD: 'Test123',
};

const SHEETS = {
  USERS: 'Users',
  CIRCULARS: 'Circulars',
  READ: 'ReadAndSigned',
  DOCUMENTS: 'Documents',
  QUERIES: 'Queries',
  SESSIONS: 'Sessions',
};

// Required web app entry points
function doGet(e) { return handleRequest_(e); }
function doPost(e) { return handleRequest_(e); }

function handleRequest_(e) {
  try {
    const params = e && e.parameter ? e.parameter : {};
    let body = {};
    if (e && e.postData && e.postData.contents) {
      try { body = JSON.parse(e.postData.contents); } catch (_) { body = {}; }
    }
    const action = params.action || body.action || 'ping';
    const result = dispatch_(action, params, body);
    return json_(result);
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function dispatch_(action, params, body) {
  switch (action) {
    case 'ping': return { ok: true, app: CONFIG.APP_NAME, now: new Date().toISOString() };
    case 'setup': return setup_();
    case 'syncUsers': return syncUsers_();
    case 'refreshUsers': return syncUsers_();
    case 'sheetInfo': return sheetInfo_();
    case 'login': return login_(body);
    case 'forgotPassword': return forgotPassword_(body);
    case 'logout': return logout_(body);
    case 'me': return me_(body);
    case 'changePassword': return changePassword_(body);
    case 'dashboard': return withAuth_(body, dashboard_);
    case 'listCirculars': return withAuth_(body, listCirculars_);
    case 'getCircularPdf': return withAuth_(body, getCircularPdf_);
    case 'translate': return withAuth_(body, translate_);
    case 'circularViewers': return withAuth_(body, circularViewers_, ['admin']);
    case 'downloadViewers': return withAuth_(body, downloadViewers_, ['admin']);
    case 'saveViewersReport': return withAuth_(body, saveViewersReportAction_, ['admin']);
    case 'markOpened': return withAuth_(body, markOpened_, ['viewer']);
    case 'markRead': return withAuth_(body, markRead_, ['viewer']);
    case 'listDocuments': return withAuth_(body, listDocuments_);
    case 'uploadDocument': return withAuth_(body, uploadDocument_, ['admin']);
    case 'deleteDocument': return withAuth_(body, deleteDocument_, ['admin']);
    case 'listQueries': return withAuth_(body, listQueries_);
    case 'postQuery': return withAuth_(body, postQuery_, ['viewer']);
    case 'reminderStatus': return withAuth_(body, reminderStatus_, ['admin']);
    case 'sendReminder': return withAuth_(body, sendReminder_, ['admin']);
    default: return { ok: false, error: 'Unknown action: ' + action };
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ss_() { return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID); }
function sh_(name) {
  const s = ss_().getSheetByName(name);
  if (!s) throw new Error('Sheet tab "' + name + '" not found. Run setup in Apps Script or open ?action=setup once.');
  return s;
}
function rows_(name) {
  const sheet = sh_(name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).filter(r => r.some(c => c !== '' && c !== null)).map((r, idx) => {
    const obj = { _row: idx + 2 };
    headers.forEach((h, i) => obj[h] = r[i]);
    return obj;
  });
}
function append_(name, obj) {
  const sheet = sh_(name);
  const headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String);
  const row = headers.map(h => obj[h] !== undefined ? obj[h] : '');
  sheet.appendRow(row);
}
function updateRow_(name, rowNum, obj) {
  const sheet = sh_(name);
  const headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String);
  headers.forEach((h, i) => { if (obj[h] !== undefined) sheet.getRange(rowNum, i+1).setValue(obj[h]); });
}
function nowStr_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kolkata', 'dd-MM-yyyy HH:mm:ss'); }
function hash_(text, salt) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + text, Utilities.Charset.UTF_8);
  return bytes.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');
}
function makeSalt_() { return Utilities.getUuid().replace(/-/g,''); }
function token_() { return Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,''); }
function userPublic_(u) { return { sap: String(u.sap), name: u.name, email: u.email || '', role: String(u.role||'').toLowerCase(), must_change_password: String(u.must_change_password) === 'true' || u.must_change_password === true }; }

/* ---------- Users are read from the Google Sheet, not hardcoded ---------- */

function cleanSap_(v) {
  let s = String(v === null || v === undefined ? '' : v).trim();
  if (/^\d+\.0$/.test(s)) s = s.slice(0, -2);
  s = s.replace(/\s+/g, '');
  return s;
}
function normHeader_(h) { return String(h || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function normText_(v) { return String(v === null || v === undefined ? '' : v).trim().toLowerCase(); }

function findMasterSheet_() {
  const ss = ss_();
  if (CONFIG.MASTER_SHEET_ID !== '' && CONFIG.MASTER_SHEET_ID !== null && CONFIG.MASTER_SHEET_ID !== undefined) {
    const sheets = ss.getSheets();
    for (let i = 0; i < sheets.length; i++) {
      if (String(sheets[i].getSheetId()) === String(CONFIG.MASTER_SHEET_ID)) return sheets[i];
    }
  }
  const preferred = ['Master User', 'Master Users', 'Master Index', 'User Master', 'Users Master', 'Master'];
  for (let i = 0; i < preferred.length; i++) {
    const s = ss.getSheetByName(preferred[i]);
    if (s) return s;
  }
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    const s = sheets[i];
    if (s.getName() === SHEETS.USERS || s.getLastRow() < 1) continue;
    const headers = s.getRange(1, 1, 1, Math.max(1, s.getLastColumn())).getValues()[0].map(String).map(normHeader_);
    if (headers.some(h => h.indexOf('sap') >= 0) && headers.some(h => h.indexOf('name') >= 0)) return s;
  }
  return null;
}

function sheetInfo_() {
  const master = findMasterSheet_();
  return {
    ok: true,
    master_sheet_id: CONFIG.MASTER_SHEET_ID === undefined ? '' : CONFIG.MASTER_SHEET_ID,
    master_name: master ? master.getName() : '',
    master_gid: master ? master.getSheetId() : '',
    sheets: ss_().getSheets().map(s => {
      let headers = [];
      try { headers = s.getRange(1, 1, 1, Math.max(1, s.getLastColumn())).getValues()[0].map(String); } catch (e) {}
      return { name: s.getName(), gid: s.getSheetId(), rows: s.getLastRow(), headers: headers };
    })
  };
}

function masterUsers_() {
  const sheet = findMasterSheet_();
  if (!sheet) return { sheet: null, users: [] };
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return { sheet: sheet, users: [] };
  const headers = values[0].map(String).map(normHeader_);
  const col = {};
  headers.forEach((h, i) => {
    if (h.indexOf('sap') >= 0 && col.sap === undefined) col.sap = i;
    else if (h.indexOf('email') >= 0 && col.email === undefined) col.email = i;
    else if (h.indexOf('name') >= 0 && col.name === undefined) col.name = i;
    else if (h.indexOf('role') >= 0 && col.role === undefined) col.role = i;
  });
  if (col.sap === undefined) return { sheet: sheet, users: [] };
  if (col.role === undefined) col.role = 3; // Column D = Role when the header is not labelled "Role".
  const users = [];
  values.slice(1).forEach(r => {
    const sap = cleanSap_(r[col.sap]);
    if (!sap) return;
    const name = col.name === undefined ? '' : String(r[col.name] || '').trim();
    const email = col.email === undefined ? '' : String(r[col.email] || '').trim();
    let role = col.role === undefined ? '' : String(r[col.role] || '').trim().toLowerCase();
    if (role.indexOf('admin') >= 0) role = 'admin';
    else if (role.indexOf('view') >= 0) role = 'viewer';
    else role = 'viewer';
    users.push({ sap: sap, name: name, email: email, role: role });
  });
  return { sheet: sheet, users: users };
}

function matchStored_(m, stored) {
  return stored.find(u => cleanSap_(u.sap) === cleanSap_(m.sap))
      || stored.find(u => m.email && normText_(u.email) === normText_(m.email))
      || stored.find(u => m.name && normText_(u.name) === normText_(m.name))
      || null;
}

// Live view of users: master sheet is the source of truth for sap/name/email/role,
// while the Users tab keeps password hashes. No manual sync is needed for login.
function allUsers_() {
  const stored = rows_(SHEETS.USERS);
  const master = masterUsers_();
  if (!master.sheet || !master.users.length) return stored;
  return master.users.map(m => {
    const s = matchStored_(m, stored);
    const hasStoredPassword = !!(s && s.salt && s.password_hash);
    let salt = hasStoredPassword ? String(s.salt) : makeSalt_();
    let passwordHash = hasStoredPassword ? String(s.password_hash) : hash_(CONFIG.INITIAL_PASSWORD, salt);
    const changedAt = String((s && s.changed_at) || '').trim();
    const mcp = s ? s.must_change_password : true;
    const mcpStr = String(mcp === undefined || mcp === null ? '' : mcp).toLowerCase().trim();
    const mustChange = hasStoredPassword
      ? (mcp === true || mcpStr === 'true' || (!changedAt && mcpStr !== 'false'))
      : true;
    return {
      _row: s ? s._row : 0,
      sap: m.sap,
      name: m.name || (s ? s.name : ''),
      email: m.email || (s ? s.email : ''),
      role: m.role,
      password_hash: passwordHash,
      salt: salt,
      must_change_password: mustChange,
      created_at: s ? s.created_at : nowStr_(),
      changed_at: changedAt
    };
  });
}

function materializeUser_(u) {
  const stored = matchStored_(u, rows_(SHEETS.USERS));
  const rec = {
    sap: cleanSap_(u.sap),
    name: u.name || '',
    email: u.email || '',
    role: u.role || 'viewer',
    password_hash: String(u.password_hash || ''),
    salt: String(u.salt || ''),
    must_change_password: u.must_change_password === true || String(u.must_change_password) === 'true',
    created_at: stored ? stored.created_at : nowStr_(),
    changed_at: stored ? stored.changed_at : ''
  };
  if (stored) updateRow_(SHEETS.USERS, stored._row, rec);
  else append_(SHEETS.USERS, rec);
}

function syncUsers_() {
  const master = masterUsers_();
  if (!master.sheet) {
    return { ok: false, error: 'Master user sheet not found. Add a tab named "Master User" with SAP no., Name, Email id and Role columns.' };
  }
  if (!master.users.length) {
    return { ok: false, error: 'No users found in "' + master.sheet.getName() + '". Check its SAP no. column.' };
  }

  const existing = rows_(SHEETS.USERS);
  const bySap = {}, byEmail = {}, byName = {};
  existing.forEach(u => {
    bySap[String(u.sap)] = u;
    if (u.email) byEmail[normText_(u.email)] = u;
    if (u.name) byName[normText_(u.name)] = u;
  });

  const keep = [];
  const seen = {};
  master.users.forEach(m => {
    const prev = bySap[m.sap] || (m.email && byEmail[normText_(m.email)]) || (m.name && byName[normText_(m.name)]);
    const hadPassword = !!(prev && prev.salt && prev.password_hash);
    const salt = hadPassword ? String(prev.salt) : makeSalt_();
    const passwordHash = hadPassword ? String(prev.password_hash) : hash_(CONFIG.INITIAL_PASSWORD, salt);
    const prevChangedAt = String((prev && prev.changed_at) || '').trim();
    const prevMcp = prev ? prev.must_change_password : true;
    const prevMcpStr = String(prevMcp === undefined || prevMcp === null ? '' : prevMcp).toLowerCase().trim();
    const mustChange = hadPassword ? (prevMcp === true || prevMcpStr === 'true' || (!prevChangedAt && prevMcpStr !== 'false')) : true;
    keep.push({
      sap: m.sap,
      name: m.name || (prev ? prev.name : ''),
      email: m.email || (prev ? prev.email : ''),
      role: m.role,
      password_hash: passwordHash,
      salt: salt,
      must_change_password: mustChange,
      created_at: prev ? prev.created_at : nowStr_(),
      changed_at: prev ? prev.changed_at : ''
    });
    seen[m.sap] = true;
  });

  const added = keep.filter(u => !bySap[u.sap]).length;
  const removed = existing.filter(u => !seen[String(u.sap)]).length;
  const sheet = sh_(SHEETS.USERS);
  if (sheet.getLastRow() > 1) sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
  keep.forEach(u => append_(SHEETS.USERS, u));

  return {
    ok: true,
    synced: true,
    source: master.sheet.getName(),
    source_gid: master.sheet.getSheetId(),
    total: keep.length,
    added: added,
    updated: keep.length - added,
    removed: removed,
    users: keep.map(u => ({ sap: u.sap, name: u.name, role: u.role }))
  };
}

/* ---------- Setup / seed ---------- */

function setup_() {
  const ss = ss_();
  const ensure = (name, headers) => {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    if (sheet.getLastRow() === 0) { sheet.appendRow(headers); return; }
    const existing = sheet.getRange(1,1,1,Math.max(1,sheet.getLastColumn())).getValues()[0].map(String);
    if (existing.length === 1 && existing[0] === '') { sheet.getRange(1,1,1,headers.length).setValues([headers]); return; }
    const missing = headers.filter(h => existing.indexOf(h) < 0);
    if (missing.length) {
      const next = existing.concat(missing);
      sheet.getRange(1,1,1,next.length).setValues([next]);
    }
  };
  ensure(SHEETS.USERS, ['sap','name','email','role','password_hash','salt','must_change_password','created_at','changed_at']);
  ensure(SHEETS.CIRCULARS, ['id','sl','subject','date','applicability','pdf_file_id','pdf_name','pdf_url']);
  ensure(SHEETS.READ, ['id','circular_id','subject','sap','name','email','opened_at','viewed_at','duration_seconds','status']);
  ensure(SHEETS.DOCUMENTS, ['id','file_id','name','mime_type','size','uploaded_by','uploaded_by_sap','uploaded_at','file_url']);
  ensure(SHEETS.QUERIES, ['id','sap','name','email','subject','message','posted_at']);
  ensure(SHEETS.SESSIONS, ['token','sap','created_at','expires_at']);

  seedCirculars_();
  let users = syncUsers_();
  if (!users.ok) {
    seedUsers_();
    users = { ok: true, synced: false, message: 'Used built-in users because no master sheet was found.' };
  }
  return { ok: true, message: 'Setup complete.', users: users };
}

function seedUsers_() {
  if (rows_(SHEETS.USERS).length) return;
  [['88000222','Mr. Govind Kumar Srivastava','gk.srivastava@aiesl.in','admin'],['88000415','Mr. Varun Butta','varun.butta@aiesl.in','admin'],['88000999','Mr. MM Sharma','mm.sharma@aiesl.in','viewer'],['88000012','Mr. Sanjay mangla','sanjai.mangla@aiesl.in','viewer'],['88800045','Mr. Parthasarthi Panda','parthasarthi.panda@aiesl.in','viewer'],['88000156','Mr. Sarvesh Gupta','sarvesh.gupta@aiesl.in','admin']]
  .forEach(r => { const salt = makeSalt_(); append_(SHEETS.USERS, {sap:r[0],name:r[1],email:r[2],role:r[3],password_hash:hash_(CONFIG.INITIAL_PASSWORD,salt),salt:salt,must_change_password:true,created_at:nowStr_(),changed_at:''}); });
}
function seedCirculars_() {
  if (rows_(SHEETS.CIRCULARS).length) return;
  [['1',1,'POTENTIAL UNDETECTED LEADING EDGE OUT OF POSITION CONDITION','07-07-2020','Scoot Airline'],['2',2,'CAMP CIRCULAR 11 of 2026 (Technical)','04-11-2026','Alliance Airline'],['3',3,'PROXIMITY SENSOR CONTAMINATION FOLLOWING LUBRICATION','05-11-2026','Airbus'],['4',4,'SAFA FINDING-HFE (Hand-held fire Extinguisher)with damaged and deteriorated operating instruction placard','05-11-2026','Airbus']]
  .forEach(r => append_(SHEETS.CIRCULARS, {id:r[0],sl:r[1],subject:r[2],date:r[3],applicability:r[4],pdf_file_id:'',pdf_name:'',pdf_url:''}));
}

/* ---------- Auth + API ---------- */

function getUserBySap_(sap) { sap = cleanSap_(sap); return allUsers_().find(u => String(u.sap) === sap); }
function createSession_(sap) { const token = token_(); const created = new Date(); const expires = new Date(created.getTime() + 7*24*60*60*1000); append_(SHEETS.SESSIONS, {token, sap:String(sap), created_at:created.toISOString(), expires_at:expires.toISOString()}); return token; }
function getSessionUser_(token) { if (!token) return null; const s = rows_(SHEETS.SESSIONS).find(x => String(x.token) === String(token)); if (!s || new Date(s.expires_at).getTime() < Date.now()) return null; const u = getUserBySap_(s.sap); return u ? { session:s, user:u } : null; }
function withAuth_(body, fn, roles) { const auth = getSessionUser_(body.token); if (!auth) return { ok:false, error:'Unauthorized. Please login again.' }; const role = String(auth.user.role||'').toLowerCase(); if (roles && roles.length && !roles.includes(role)) return { ok:false, error:'Forbidden.' }; return fn(auth, body); }
function login_(body) {
  const user = getUserBySap_(body.sap);
  if (!user) return {ok:false,error:'SAP number not found.'};
  const inputHash = hash_(String(body.password||''), String(user.salt));
  if (inputHash !== String(user.password_hash)) return {ok:false,error:'Incorrect password.'};
  const isDefault = inputHash === hash_(CONFIG.INITIAL_PASSWORD, String(user.salt));
  if (isDefault) {
    const stored = matchStored_(user, rows_(SHEETS.USERS));
    if (stored) updateRow_(SHEETS.USERS, stored._row, { must_change_password: true, changed_at: '' });
    user.must_change_password = true;
    user.changed_at = '';
  }
  materializeUser_(user);
  const fresh = getUserBySap_(user.sap) || user;
  if (isDefault || fresh.must_change_password === true || String(fresh.must_change_password) === 'true' || (!String(fresh.changed_at||'').trim() && String(fresh.must_change_password).toLowerCase() !== 'false')) {
    fresh.must_change_password = true;
  }
  return {ok:true, token:createSession_(fresh.sap), user:userPublic_(fresh)};
}
function forgotPassword_(body) {
  const user = getUserBySap_(body.sap);
  if (!user) return {ok:false,error:'SAP number not found.'};
  const email = String(user.email || '').trim();
  if (!email) return {ok:false,error:'No email ID found for this SAP number in Sheet1. Please contact admin.'};
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const salt = makeSalt_();
  const rec = {
    sap: cleanSap_(user.sap),
    name: user.name || '',
    email: email,
    role: user.role || 'viewer',
    password_hash: hash_(otp, salt),
    salt: salt,
    must_change_password: true,
    created_at: user.created_at || nowStr_(),
    changed_at: ''
  };
  const stored = matchStored_(user, rows_(SHEETS.USERS));
  if (stored) updateRow_(SHEETS.USERS, stored._row, rec);
  else append_(SHEETS.USERS, rec);
  MailApp.sendEmail({
    to: email,
    subject: CONFIG.APP_NAME + ' - One Time Password',
    body: 'Dear ' + (user.name || 'User') + ',\n\nYour one-time password for ' + CONFIG.APP_NAME + ' is: ' + otp + '\n\nSAP Number: ' + user.sap + '\n\nUse this password to log in. You will be asked to change it after login.\n\n' + CONFIG.ORG
  });
  return {ok:true, message:'One-time password sent to your registered email ID.'};
}
function logout_(body) { return {ok:true}; }
function me_(body) { return withAuth_(body, auth => ({ok:true, user:userPublic_(auth.user)})); }
function changePassword_(body) { return withAuth_(body, auth => { const np=String(body.new_password||''), cp=String(body.confirm_password||''); if(np.length<8) return {ok:false,error:'Password must be at least 8 characters.'}; if(np!==cp) return {ok:false,error:'Passwords do not match.'}; if(np===CONFIG.INITIAL_PASSWORD) return {ok:false,error:'Choose a different password.'}; const stored=matchStored_(auth.user, rows_(SHEETS.USERS)); if(!stored) return {ok:false,error:'User record not found. Run ?action=syncUsers once.'}; const salt=makeSalt_(); updateRow_(SHEETS.USERS, stored._row, {password_hash:hash_(np,salt), salt, must_change_password:false, changed_at:nowStr_()}); return {ok:true}; }); }
function dashboard_(auth) {
  const user = userPublic_(auth.user);
  const circulars = rows_(SHEETS.CIRCULARS).sort((a,b) => Number(a.sl) - Number(b.sl));
  const docs = rows_(SHEETS.DOCUMENTS);
  const queries = rows_(SHEETS.QUERIES);
  const reads = rows_(SHEETS.READ);
  const viewers = allUsers_().filter(u => String(u.role).toLowerCase() === 'viewer');
  const viewerSaps = {};
  viewers.forEach(v => viewerSaps[String(v.sap)] = true);
  const circularStats = circulars.map(c => {
    const unique = {};
    reads.filter(r => String(r.circular_id) === String(c.id) && viewerSaps[String(r.sap)] && isFullyRead_(readStatus_(r))).forEach(r => unique[String(r.sap)] = true);
    const viewed = Object.keys(unique).length;
    return {
      id: String(c.id),
      sl: c.sl,
      subject: c.subject,
      viewed: viewed,
      total: viewers.length,
      pending: Math.max(0, viewers.length - viewed)
    };
  });
  const myQueries = user.role === 'admin' ? queries : queries.filter(q => String(q.sap) === user.sap);
  const myReads = reads.filter(r => String(r.sap) === user.sap);
  const totalViewed = circularStats.reduce((sum, c) => sum + c.viewed, 0);
  return {
    ok: true,
    stats: {
      circulars: circulars.length,
      documents: docs.length,
      queries: myQueries.length,
      unread: user.role === 'viewer' ? Math.max(0, circulars.length - new Set(myReads.map(r => String(r.circular_id))).size) : 0,
      viewers: viewers.length,
      total_viewed: totalViewed
    },
    circularStats: circularStats
  };
}
function normDriveName_(s) {
  return String(s || '')
    .replace(/\.pdf$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}
function driveWords_(s) { return normDriveName_(s).split(' ').filter(Boolean); }
function findTechCircularFolder_() {
  const configuredId = CONFIG.TECH_CIRCULAR_FOLDER_ID || CONFIG.DRIVE_FOLDER_ID;
  try { return DriveApp.getFolderById(configuredId); } catch (e) {}
  try {
    const parent = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
    const direct = parent.getFoldersByName('Tech Circular');
    if (direct.hasNext()) return direct.next();
    const subs = parent.getFolders();
    while (subs.hasNext()) {
      const f = subs.next();
      if (normDriveName_(f.getName()) === 'tech circular') return f;
    }
  } catch (e) {}
  const globalFolders = DriveApp.getFoldersByName('Tech Circular');
  if (globalFolders.hasNext()) return globalFolders.next();
  return null;
}
function collectPdfFiles_(folder, depth) {
  const out = [];
  if (!folder) return out;
  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    if (String(f.getMimeType() || '').toLowerCase() === 'application/pdf') out.push(f);
  }
  if (depth > 0) {
    const subs = folder.getFolders();
    while (subs.hasNext()) {
      out.push.apply(out, collectPdfFiles_(subs.next(), depth - 1));
    }
  }
  return out;
}
function findCircularPdfInFolder_(folder, circular) {
  if (!folder) return null;
  const subject = normDriveName_(circular.subject);
  const subjectWords = driveWords_(circular.subject);
  const sl = String(circular.sl || '').replace(/\.0$/, '').trim();
  const files = collectPdfFiles_(folder, 2);
  let best = null;
  let bestScore = 0;
  files.forEach(f => {
    const name = normDriveName_(f.getName());
    const nameWords = driveWords_(f.getName());
    let score = 0;
    if (name && name === subject) score = 100;
    else if (sl && (name === sl || name === 'tech circular ' + sl || name === 'circular ' + sl || name === '0' + sl)) score = 95;
    else if (sl && (name.indexOf(sl + ' ') === 0 || name.indexOf('tech circular ' + sl + ' ') === 0 || name.indexOf('circular ' + sl + ' ') === 0)) score = 92;
    else if (name && subject && (name.indexOf(subject) >= 0 || subject.indexOf(name) >= 0)) score = 85;
    else {
      const seen = {};
      nameWords.forEach(w => seen[w] = true);
      let common = 0;
      subjectWords.forEach(w => { if (seen[w]) common++; });
      const overlap = subjectWords.length ? common / subjectWords.length : 0;
      if (overlap >= 0.75) score = 60 + overlap * 25;
    }
    if (score > bestScore) { bestScore = score; best = f; }
  });
  if (!best || bestScore < 60) return null;
  try { best.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return best;
}
function driveViewUrl_(id) { return 'https://drive.google.com/file/d/' + id + '/view'; }
function drivePreviewUrl_(id) { return 'https://drive.google.com/file/d/' + id + '/preview'; }

function getCircularPdf_(auth, body) {
  const circular = findCircularById_(body.circular_id);
  if (!circular) return { ok:false, error:'Circular not found.' };
  let fileId = String(circular.pdf_file_id || '').trim();
  let file = null;
  if (fileId) {
    try { file = DriveApp.getFileById(fileId); } catch (e) { file = null; }
  }
  if (!file) {
    const folder = findTechCircularFolder_();
    file = findCircularPdfInFolder_(folder, circular);
    if (file) {
      fileId = file.getId();
      try { updateRow_(SHEETS.CIRCULARS, circular._row, { pdf_file_id: fileId, pdf_name: file.getName(), pdf_url: driveViewUrl_(fileId) }); } catch (e) {}
    }
  }
  if (!file) return { ok:false, error:'PDF not found for this circular in the Tech Circular Drive folder.' };
  const blob = file.getBlob();
  const bytes = blob.getBytes();
  const maxBytes = 8 * 1024 * 1024;
  if (bytes.length > maxBytes) return { ok:false, error:'PDF is too large to read for speech (' + Math.round(bytes.length/1024/1024) + ' MB). Please use a smaller file.' };
  return {
    ok: true,
    circular: { id:String(circular.id), sl:circular.sl, subject:circular.subject, date:circular.date, applicability:circular.applicability },
    file_name: file.getName(),
    mime_type: blob.getContentType() || 'application/pdf',
    base64: Utilities.base64Encode(bytes)
  };
}

function translate_(auth, body) {
  const text = String(body.text || '').trim();
  if (!text) return { ok:true, text:'' };
  const target = String(body.target || 'en').split('-')[0].toLowerCase();
  const source = String(body.source || 'en').split('-')[0].toLowerCase();
  if (!target || target === source) return { ok:true, text:text };
  const max = 3500;
  let out = '';
  for (let i = 0; i < text.length; i += max) {
    const part = text.slice(i, i + max);
    const translated = LanguageApp.translate(part, source || 'en', target);
    out += (out ? ' ' : '') + translated;
  }
  return { ok:true, text: out, target: target };
}

function listCirculars_(auth) {
  const user = userPublic_(auth.user);
  const reads = rows_(SHEETS.READ);
  const folder = findTechCircularFolder_();
  const items = rows_(SHEETS.CIRCULARS).sort((a,b)=>Number(a.sl)-Number(b.sl)).map(c => {
    const cReads = reads.filter(r => String(r.circular_id) === String(c.id));
    const fullyRead = cReads.filter(r => isFullyRead_(readStatus_(r)));
    let pdfFileId = String(c.pdf_file_id || '');
    let pdfName = String(c.pdf_name || '');
    let pdfUrl = String(c.pdf_url || '');
    const file = findCircularPdfInFolder_(folder, c);
    if (file) {
      pdfFileId = file.getId();
      pdfName = file.getName();
      pdfUrl = driveViewUrl_(pdfFileId);
      if (String(c.pdf_file_id || '') !== pdfFileId || String(c.pdf_name || '') !== pdfName || String(c.pdf_url || '') !== pdfUrl) {
        updateRow_(SHEETS.CIRCULARS, c._row, { pdf_file_id: pdfFileId, pdf_name: pdfName, pdf_url: pdfUrl });
      }
    } else if (pdfFileId && !pdfUrl) {
      pdfUrl = driveViewUrl_(pdfFileId);
    }
    const previewUrl = pdfFileId ? drivePreviewUrl_(pdfFileId) : (pdfUrl ? pdfUrl.replace('/view', '/preview') : '');
    const my = cReads.find(r => String(r.sap) === user.sap);
    return {
      id: String(c.id),
      sl: c.sl,
      subject: c.subject,
      date: c.date,
      applicability: c.applicability,
      pdf_url: pdfUrl,
      pdf_preview_url: previewUrl,
      pdf_name: pdfName,
      pdf_file_id: pdfFileId,
      read_count: fullyRead.length,
      read_by_me: isFullyRead_(readStatus_(my)),
      my_status: my ? readStatus_(my) : 'Not Viewed'
    };
  });
  return { ok: true, items: items };
}
function findCircularById_(id) {
  return rows_(SHEETS.CIRCULARS).find(c => String(c.id) === String(id || '')) || null;
}

function readStatus_(r) {
  const explicit = String(r && r.status || '').trim();
  if (explicit) return explicit;
  // Backward compatibility for old rows that only had viewed_at.
  if (r && String(r.viewed_at || '').trim()) return 'Viewed, Read and Understood';
  return 'Not Viewed';
}
function isFullyRead_(status) { return status === 'Viewed, Read and Understood'; }

function circularViewerData_(circular) {
  const map = {};
  allUsers_().filter(u => String(u.role).toLowerCase() === 'viewer').forEach(v => {
    map[String(v.sap)] = { sap: String(v.sap), name: v.name || '', email: v.email || '', status: 'Not Viewed', read: false, opened_at: '', viewed_at: '', duration_seconds: 0 };
  });
  rows_(SHEETS.READ).filter(r => String(r.circular_id) === String(circular.id)).forEach(r => {
    const sap = String(r.sap || '').trim();
    if (!sap) return;
    const status = readStatus_(r);
    const row = {
      sap: sap,
      name: r.name || (map[sap] ? map[sap].name : ''),
      email: r.email || (map[sap] ? map[sap].email : ''),
      status: status,
      read: isFullyRead_(status),
      opened_at: String(r.opened_at || ''),
      viewed_at: String(r.viewed_at || ''),
      duration_seconds: Number(r.duration_seconds || 0)
    };
    const prev = map[sap];
    if (!prev || isFullyRead_(status) || (!isFullyRead_(prev.status) && status === 'Opened but not read')) {
      map[sap] = row;
    } else if (prev && !prev.opened_at && row.opened_at) {
      prev.opened_at = row.opened_at;
    }
  });
  const rows = Object.keys(map).map(k => map[k]).sort((a,b) => String(a.name || '').localeCompare(String(b.name || '')));
  const viewed = rows.filter(r => r.read);
  return {
    rows: rows,
    viewed: viewed,
    pending: rows.filter(r => !r.read),
    total: rows.length,
    viewed_count: viewed.length,
    pending_count: rows.length - viewed.length
  };
}

function circularViewers_(auth, body) {
  const circulars = rows_(SHEETS.CIRCULARS).sort((a,b) => Number(a.sl) - Number(b.sl));
  if (!circulars.length) return { ok:true, circulars:[], selected:null, rows:[], viewed:[], pending:[], total:0, viewed_count:0, pending_count:0 };
  const selected = circulars.find(c => String(c.id) === String(body.circular_id || '')) || circulars[0];
  const data = circularViewerData_(selected);
  return {
    ok: true,
    circulars: circulars.map(c => ({ id: String(c.id), sl: c.sl, subject: c.subject })),
    selected: { id: String(selected.id), sl: selected.sl, subject: selected.subject, date: selected.date, applicability: selected.applicability },
    rows: data.rows,
    viewed: data.viewed,
    pending: data.pending,
    total: data.total,
    viewed_count: data.viewed_count,
    pending_count: data.pending_count
  };
}

function csvCell_(v) { return '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"'; }
function safeFileName_(s) { return String(s || 'Tech Circular').replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().substring(0, 120); }
function dateStamp_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kolkata', 'yyyyMMdd-HHmm'); }

function downloadViewers_(auth, body) {
  const circular = findCircularById_(body.circular_id);
  if (!circular) return { ok:false, error:'Circular not found.' };
  const data = circularViewerData_(circular);
  const lines = [['SAP No.','Name','Email ID','Status','Opened On','Viewed On','Duration (sec)']]
    .concat(data.rows.map(r => [r.sap, r.name, r.email, r.status, r.opened_at || '', r.viewed_at || '', r.duration_seconds || '']))
    .map(row => row.map(csvCell_).join(','))
    .join('\r\n');
  return {
    ok: true,
    filename: 'Viewers - ' + safeFileName_(circular.subject) + ' - ' + dateStamp_() + '.csv',
    csv: '\uFEFF' + lines
  };
}

function safeSheetName_(s) {
  const n = String(s || 'Circular').replace(/[\\\/\?\*\[\]:]/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 90);
  return n || 'Circular';
}

function getOrCreateViewersReport_(folder) {
  const files = folder.getFilesByName('Tech Circular Viewer Report');
  while (files.hasNext()) {
    const f = files.next();
    if (String(f.getMimeType()) === MimeType.GOOGLE_SHEETS) return f;
  }
  const ss = SpreadsheetApp.create('Tech Circular Viewer Report');
  const file = DriveApp.getFileById(ss.getId());
  folder.addFile(file);
  try { DriveApp.getRootFolder().removeFile(file); } catch (e) {}
  return file;
}

function updateViewersSummary_(ss, circular, data) {
  let sheet = ss.getSheetByName('Summary');
  if (!sheet) {
    sheet = ss.insertSheet('Summary');
    sheet.getRange(1,1,1,7).setValues([['Circular ID','SL','Subject','Total Viewers','Viewed','Pending','Updated On']]).setFontWeight('bold');
  }
  const last = sheet.getLastRow();
  let rowNum = 0;
  if (last > 1) {
    const ids = sheet.getRange(2,1,last-1,1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(circular.id)) { rowNum = i + 2; break; }
    }
  }
  const row = [String(circular.id), circular.sl, circular.subject, data.total, data.viewed_count, data.pending_count, nowStr_()];
  if (rowNum) sheet.getRange(rowNum,1,1,row.length).setValues([row]);
  else sheet.appendRow(row);
  sheet.autoResizeColumns(1, 7);
}

function saveViewersReportToDrive_(circular) {
  const folder = findTechCircularFolder_();
  if (!folder) return { ok:false, error:'Tech Circular folder not found.' };
  const file = getOrCreateViewersReport_(folder);
  const ss = SpreadsheetApp.openById(file.getId());
  const data = circularViewerData_(circular);
  const tabName = safeSheetName_(circular.subject);
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) sheet = ss.insertSheet(tabName);
  sheet.clear();
  sheet.getRange(1,1).setValue('Tech Circular: ' + circular.subject).setFontWeight('bold');
  sheet.getRange(2,1).setValue('Updated as on: ' + nowStr_());
  const headers = ['SAP No.','Name','Email ID','Status','Opened On','Viewed On','Duration (sec)'];
  sheet.getRange(4,1,1,headers.length).setValues([headers]).setFontWeight('bold');
  if (data.rows.length) {
    const values = data.rows.map(r => [r.sap, r.name, r.email, r.status, r.opened_at || '', r.viewed_at || '', r.duration_seconds || '']);
    sheet.getRange(5,1,values.length,headers.length).setValues(values);
  }
  sheet.autoResizeColumns(1, headers.length);
  updateViewersSummary_(ss, circular, data);
  try {
    const def = ss.getSheetByName('Sheet1');
    if (def && tabName !== 'Sheet1' && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  } catch (e) {}
  return { ok:true, message:'Viewer report saved to Google Drive.', file_id:file.getId(), file_url:file.getUrl() };
}

function saveViewersReportAction_(auth, body) {
  const circular = findCircularById_(body.circular_id);
  if (!circular) return { ok:false, error:'Circular not found.' };
  return saveViewersReportToDrive_(circular);
}

function ensureReadHeaders_() {
  const sheet = sh_(SHEETS.READ);
  const headers = sheet.getRange(1,1,1,Math.max(1,sheet.getLastColumn())).getValues()[0].map(String);
  const needed = ['id','circular_id','subject','sap','name','email','opened_at','viewed_at','duration_seconds','status'];
  const missing = needed.filter(h => headers.indexOf(h) < 0);
  if (missing.length) sheet.getRange(1,1,1,headers.length + missing.length).setValues([headers.concat(missing)]);
}

function markOpened_(auth, body) {
  const user = userPublic_(auth.user);
  const circular = findCircularById_(body.circular_id);
  if (!circular) return { ok:false, error:'Circular not found.' };
  ensureReadHeaders_();
  const existing = rows_(SHEETS.READ).find(r => String(r.circular_id) === String(circular.id) && String(r.sap) === user.sap);
  if (existing && isFullyRead_(readStatus_(existing))) return { ok:true, status:'Viewed, Read and Understood' };
  const payload = { circular_id:String(circular.id), subject:circular.subject, sap:user.sap, name:user.name, email:user.email, opened_at: existing && existing.opened_at ? existing.opened_at : nowStr_(), viewed_at: existing ? (existing.viewed_at || '') : '', duration_seconds: existing ? Number(existing.duration_seconds || 0) : 0, status:'Opened but not read' };
  if (existing) updateRow_(SHEETS.READ, existing._row, payload);
  else append_(SHEETS.READ, { id:Utilities.getUuid(), ...payload });
  try { saveViewersReportToDrive_(circular); } catch (e) {}
  return { ok:true, status:'Opened but not read' };
}

function markRead_(auth, body) {
  const user = userPublic_(auth.user);
  const circular = findCircularById_(body.circular_id);
  if (!circular) return { ok:false, error:'Circular not found.' };
  const duration = Number(body.duration_seconds || 0);
  if (duration < 120) return { ok:false, status:'Opened but not read', error:'Keep the circular open for at least 2 minutes before marking as read.' };
  ensureReadHeaders_();
  const existing = rows_(SHEETS.READ).find(r => String(r.circular_id) === String(circular.id) && String(r.sap) === user.sap);
  const payload = { circular_id:String(circular.id), subject:circular.subject, sap:user.sap, name:user.name, email:user.email, opened_at: existing && existing.opened_at ? existing.opened_at : nowStr_(), viewed_at:nowStr_(), duration_seconds: Math.round(duration), status:'Viewed, Read and Understood' };
  if (existing) updateRow_(SHEETS.READ, existing._row, payload);
  else append_(SHEETS.READ, { id:Utilities.getUuid(), ...payload });
  try { saveViewersReportToDrive_(circular); } catch (e) {}
  return { ok:true, status:'Viewed, Read and Understood' };
}
function listDocuments_(auth) { return {ok:true, items: rows_(SHEETS.DOCUMENTS).reverse().map(d=>({id:String(d.id),name:d.name,file_url:d.file_url,uploaded_by:d.uploaded_by,uploaded_at:d.uploaded_at,size:d.size}))}; }
function uploadDocument_(auth, body) { if(!body.file_name||!body.file_base64) return {ok:false,error:'Missing file data.'}; const file=DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID).createFile(Utilities.newBlob(Utilities.base64Decode(body.file_base64), body.mime_type||MimeType.PDF, body.file_name)); try{file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);}catch(e){} const rec={id:Utilities.getUuid(),file_id:file.getId(),name:file.getName(),mime_type:file.getMimeType(),size:file.getSize(),uploaded_by:auth.user.name,uploaded_by_sap:String(auth.user.sap),uploaded_at:nowStr_(),file_url:file.getUrl()}; append_(SHEETS.DOCUMENTS,rec); return {ok:true,item:rec}; }
function deleteDocument_(auth, body) { const target=rows_(SHEETS.DOCUMENTS).find(d=>String(d.id)===String(body.id||'')); if(!target) return {ok:false,error:'File not found.'}; try{ if(target.file_id) DriveApp.getFileById(String(target.file_id)).setTrashed(true);}catch(e){} sh_(SHEETS.DOCUMENTS).deleteRow(target._row); return {ok:true}; }
function listQueries_(auth) { const user=userPublic_(auth.user); let qs=rows_(SHEETS.QUERIES); if(user.role!=='admin') qs=qs.filter(q=>String(q.sap)===user.sap); return {ok:true, items:qs.reverse().map(q=>({id:String(q.id),sap:String(q.sap),name:q.name,subject:q.subject,message:q.message,posted_at:q.posted_at}))}; }
function postQuery_(auth, body) { const subject=String(body.subject||'').trim(), message=String(body.message||'').trim(); if(!subject||!message) return {ok:false,error:'Subject and message are required.'}; const user=userPublic_(auth.user); append_(SHEETS.QUERIES,{id:Utilities.getUuid(),sap:user.sap,name:user.name,email:user.email,subject,message,posted_at:nowStr_()}); const admins=allUsers_().filter(u=>String(u.role).toLowerCase()==='admin'&&u.email); if(admins.length) MailApp.sendEmail({to:admins.map(a=>a.email).join(','),subject:`[Compliance Query] ${subject}`,body:`From: ${user.name} (SAP ${user.sap})\n\n${message}`}); return {ok:true}; }
function reminderStatus_(auth, body) {
  const circulars = rows_(SHEETS.CIRCULARS).sort((a,b)=>Number(a.sl)-Number(b.sl));
  const selected = circulars.find(c=>String(c.id)===String(body.circular_id||'')) || circulars[0];
  if (!selected) return {ok:true,circulars:[],selected:null,rows:[],pending:[]};
  const data = circularViewerData_(selected);
  const rows = data.rows.map(r => ({ sap:r.sap, name:r.name, email:r.email, read:r.read, status:r.status, viewed_at:r.viewed_at || '' }));
  return {
    ok:true,
    circulars:circulars.map(c=>({id:String(c.id),sl:c.sl,subject:c.subject})),
    selected:{id:String(selected.id),subject:selected.subject,sl:selected.sl},
    rows: rows,
    pending: rows.filter(r=>!r.read)
  };
}
function sendReminder_(auth, body) { const status=reminderStatus_(auth, body); if(!status.ok) return status; if(!status.pending.length) return {ok:true,message:'All viewers have already read this circular.'}; const to=status.pending.map(p=>p.email).filter(Boolean).join(','); if(!to) return {ok:false,error:'No pending viewer emails found.'}; MailApp.sendEmail({to,subject:`[Reminder] Read & Sign: ${status.selected.subject}`,body:`Please log in to Compliance Monitoring portal and read/sign: ${status.selected.subject}`}); return {ok:true,message:`Reminder sent to ${status.pending.length} viewer(s).`}; }
