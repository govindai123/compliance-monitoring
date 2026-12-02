/**
 * Compliance Monitoring - Google Apps Script backend
 * Spreadsheet = DB, Drive = file storage, GitHub Pages = frontend.
 */

const CONFIG = {
  SPREADSHEET_ID: 'PUT_SPREADSHEET_ID_HERE',
  DRIVE_FOLDER_ID: 'PUT_DRIVE_FOLDER_ID_HERE',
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
    case 'login': return login_(body);
    case 'logout': return logout_(body);
    case 'me': return me_(body);
    case 'changePassword': return changePassword_(body);
    case 'dashboard': return withAuth_(body, dashboard_);
    case 'listCirculars': return withAuth_(body, listCirculars_);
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
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() { return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID); }
function sh_(name) { return ss_().getSheetByName(name); }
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

function userPublic_(u) {
  return { sap: String(u.sap), name: u.name, email: u.email || '', role: String(u.role||'').toLowerCase(), must_change_password: String(u.must_change_password) === 'true' || u.must_change_password === true };
}

function setup_() {
  const ss = ss_();
  const ensure = (name, headers) => {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    if (sheet.getLastRow() === 0) sheet.appendRow(headers);
    else {
      const existing = sheet.getRange(1,1,1,Math.max(1,sheet.getLastColumn())).getValues()[0].map(String);
      if (existing.length === 1 && existing[0] === '') sheet.getRange(1,1,1,headers.length).setValues([headers]);
    }
  };
  ensure(SHEETS.USERS, ['sap','name','email','role','password_hash','salt','must_change_password','created_at','changed_at']);
  ensure(SHEETS.CIRCULARS, ['id','sl','subject','date','applicability','pdf_file_id','pdf_name','pdf_url']);
  ensure(SHEETS.READ, ['id','circular_id','subject','sap','name','email','viewed_at']);
  ensure(SHEETS.DOCUMENTS, ['id','file_id','name','mime_type','size','uploaded_by','uploaded_by_sap','uploaded_at','file_url']);
  ensure(SHEETS.QUERIES, ['id','sap','name','email','subject','message','posted_at']);
  ensure(SHEETS.SESSIONS, ['token','sap','created_at','expires_at']);

  seedUsers_();
  seedCirculars_();
  return { ok: true, message: 'Setup complete. Check sheets and replace CONFIG IDs.' };
}

function seedUsers_() {
  const existing = rows_(SHEETS.USERS);
  if (existing.length) return;
  const seed = [
    ['88000222','Mr. Govind Kumar Srivastava','gk.srivastava@aiesl.in','admin'],
    ['88000415','Mr. Varun Butta','varun.butta@aiesl.in','admin'],
    ['88000999','Mr. MM Sharma','mm.sharma@aiesl.in','viewer'],
    ['88000012','Mr. Sanjay mangla','sanjai.mangla@aiesl.in','viewer'],
    ['88800045','Mr. Parthasarthi Panda','parthasarthi.panda@aiesl.in','viewer'],
    ['88000156','Mr. Sarvesh Gupta','sarvesh.gupta@aiesl.in','admin'],
  ];
  seed.forEach(r => {
    const salt = makeSalt_();
    append_(SHEETS.USERS, {sap:r[0],name:r[1],email:r[2],role:r[3],password_hash:hash_(CONFIG.INITIAL_PASSWORD,salt),salt:salt,must_change_password:true,created_at:nowStr_(),changed_at:''});
  });
}

function seedCirculars_() {
  const existing = rows_(SHEETS.CIRCULARS);
  if (existing.length) return;
  const seed = [
    ['1',1,'POTENTIAL UNDETECTED LEADING EDGE OUT OF POSITION CONDITION','07-07-2020','Scoot Airline'],
    ['2',2,'CAMP CIRCULAR 11 of 2026 (Technical)','04-11-2026','Alliance Airline'],
    ['3',3,'PROXIMITY SENSOR CONTAMINATION FOLLOWING LUBRICATION','05-11-2026','Airbus'],
    ['4',4,'SAFA FINDING-HFE (Hand-held fire Extinguisher)with damaged and deteriorated operating instruction placard','05-11-2026','Airbus'],
  ];
  seed.forEach(r => append_(SHEETS.CIRCULARS, {id:r[0],sl:r[1],subject:r[2],date:r[3],applicability:r[4],pdf_file_id:'',pdf_name:'',pdf_url:''}));
}

function getUserBySap_(sap) {
  sap = String(sap||'').trim();
  return rows_(SHEETS.USERS).find(u => String(u.sap) === sap);
}

function createSession_(sap) {
  const token = token_();
  const created = new Date();
  const expires = new Date(created.getTime() + 7*24*60*60*1000);
  append_(SHEETS.SESSIONS, {token, sap:String(sap), created_at:created.toISOString(), expires_at:expires.toISOString()});
  return token;
}

function getSessionUser_(token) {
  if (!token) return null;
  const s = rows_(SHEETS.SESSIONS).find(x => String(x.token) === String(token));
  if (!s) return null;
  if (new Date(s.expires_at).getTime() < Date.now()) return null;
  const u = getUserBySap_(s.sap);
  return u ? { session: s, user: u } : null;
}

function withAuth_(body, fn, roles) {
  const auth = getSessionUser_(body.token);
  if (!auth) return { ok: false, error: 'Unauthorized. Please login again.' };
  const role = String(auth.user.role||'').toLowerCase();
  if (roles && roles.length && !roles.includes(role)) return { ok: false, error: 'Forbidden.' };
  return fn(auth, body);
}

function login_(body) {
  const sap = String(body.sap||'').trim();
  const password = String(body.password||'');
  const user = getUserBySap_(sap);
  if (!user) return { ok:false, error:'SAP number not found.' };
  const ok = hash_(password, String(user.salt)) === String(user.password_hash);
  if (!ok) return { ok:false, error:'Incorrect password.' };
  const token = createSession_(sap);
  return { ok:true, token, user:userPublic_(user) };
}

function logout_(body) {
  // Optional: keep simple; sessions expire naturally. Can delete row if desired.
  return { ok:true };
}

function me_(body) {
  return withAuth_(body, (auth) => ({ ok:true, user:userPublic_(auth.user) }));
}

function changePassword_(body) {
  return withAuth_(body, (auth) => {
    const newPassword = String(body.new_password||'');
    const confirm = String(body.confirm_password||'');
    if (newPassword.length < 8) return { ok:false, error:'Password must be at least 8 characters.' };
    if (newPassword !== confirm) return { ok:false, error:'Passwords do not match.' };
    if (newPassword === CONFIG.INITIAL_PASSWORD) return { ok:false, error:'Choose a different password.' };
    const salt = makeSalt_();
    updateRow_(SHEETS.USERS, auth.user._row, { password_hash: hash_(newPassword,salt), salt, must_change_password:false, changed_at: nowStr_() });
    return { ok:true };
  });
}

function dashboard_(auth) {
  const user = userPublic_(auth.user);
  const circulars = rows_(SHEETS.CIRCULARS);
  const docs = rows_(SHEETS.DOCUMENTS);
  const queries = rows_(SHEETS.QUERIES);
  const reads = rows_(SHEETS.READ);
  const myQueries = user.role === 'admin' ? queries : queries.filter(q => String(q.sap)===user.sap);
  const myReads = reads.filter(r => String(r.sap)===user.sap);
  const unread = user.role === 'viewer' ? Math.max(0, circulars.length - new Set(myReads.map(r=>String(r.circular_id))).size) : 0;
  return { ok:true, stats:{ circulars:circulars.length, documents:docs.length, queries:myQueries.length, unread } };
}

function listCirculars_(auth) {
  const user = userPublic_(auth.user);
  const circulars = rows_(SHEETS.CIRCULARS).sort((a,b)=>Number(a.sl)-Number(b.sl));
  const reads = rows_(SHEETS.READ);
  const items = circulars.map(c => {
    const cReads = reads.filter(r => String(r.circular_id) === String(c.id));
    return {
      id:String(c.id), sl:c.sl, subject:c.subject, date:c.date, applicability:c.applicability,
      pdf_url:c.pdf_url||'', pdf_name:c.pdf_name||'', pdf_file_id:c.pdf_file_id||'',
      read_count:cReads.length,
      read_by_me: cReads.some(r => String(r.sap)===user.sap)
    };
  });
  return { ok:true, items };
}

function markRead_(auth, body) {
  const user = userPublic_(auth.user);
  const circularId = String(body.circular_id||'');
  const circular = rows_(SHEETS.CIRCULARS).find(c=>String(c.id)===circularId);
  if (!circular) return { ok:false, error:'Circular not found.' };
  const reads = rows_(SHEETS.READ);
  const existing = reads.find(r => String(r.circular_id)===circularId && String(r.sap)===user.sap);
  const payload = { circular_id:circularId, subject:circular.subject, sap:user.sap, name:user.name, email:user.email, viewed_at: nowStr_() };
  if (existing) updateRow_(SHEETS.READ, existing._row, payload);
  else append_(SHEETS.READ, { id: Utilities.getUuid(), ...payload });
  return { ok:true };
}

function listDocuments_(auth) {
  const docs = rows_(SHEETS.DOCUMENTS).reverse().map(d => ({
    id:String(d.id), name:d.name, file_url:d.file_url, uploaded_by:d.uploaded_by, uploaded_at:d.uploaded_at, size:d.size
  }));
  return { ok:true, items: docs };
}

function uploadDocument_(auth, body) {
  if (!body.file_name || !body.file_base64) return { ok:false, error:'Missing file data.' };
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
  const bytes = Utilities.base64Decode(body.file_base64);
  const blob = Utilities.newBlob(bytes, body.mime_type || MimeType.PDF, body.file_name);
  const file = folder.createFile(blob);
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch(e) {}
  const rec = {
    id: Utilities.getUuid(), file_id:file.getId(), name:file.getName(), mime_type:file.getMimeType(), size:file.getSize(),
    uploaded_by: auth.user.name, uploaded_by_sap: String(auth.user.sap), uploaded_at: nowStr_(), file_url: file.getUrl()
  };
  append_(SHEETS.DOCUMENTS, rec);
  return { ok:true, item: rec };
}

function deleteDocument_(auth, body) {
  const id = String(body.id||'');
  const docs = rows_(SHEETS.DOCUMENTS);
  const target = docs.find(d => String(d.id)===id);
  if (!target) return { ok:false, error:'File not found.' };
  try { if (target.file_id) DriveApp.getFileById(String(target.file_id)).setTrashed(true); } catch(e) {}
  sh_(SHEETS.DOCUMENTS).deleteRow(target._row);
  return { ok:true };
}

function listQueries_(auth) {
  const user = userPublic_(auth.user);
  let qs = rows_(SHEETS.QUERIES);
  if (user.role !== 'admin') qs = qs.filter(q => String(q.sap)===user.sap);
  qs = qs.reverse().map(q => ({ id:String(q.id), sap:String(q.sap), name:q.name, subject:q.subject, message:q.message, posted_at:q.posted_at }));
  return { ok:true, items: qs };
}

function postQuery_(auth, body) {
  const subject = String(body.subject||'').trim();
  const message = String(body.message||'').trim();
  if (!subject || !message) return { ok:false, error:'Subject and message are required.' };
  const user = userPublic_(auth.user);
  append_(SHEETS.QUERIES, { id:Utilities.getUuid(), sap:user.sap, name:user.name, email:user.email, subject, message, posted_at: nowStr_() });
  // Email admins
  const admins = rows_(SHEETS.USERS).filter(u=>String(u.role).toLowerCase()==='admin' && u.email);
  if (admins.length) {
    MailApp.sendEmail({ to: admins.map(a=>a.email).join(','), subject: `[Compliance Query] ${subject}`, body: `From: ${user.name} (SAP ${user.sap})\n\n${message}` });
  }
  return { ok:true };
}

function reminderStatus_(auth, body) {
  const circularId = String(body.circular_id||'');
  const circulars = rows_(SHEETS.CIRCULARS).sort((a,b)=>Number(a.sl)-Number(b.sl));
  const selected = circulars.find(c=>String(c.id)===circularId) || circulars[0];
  if (!selected) return { ok:true, circulars:[], selected:null, rows:[], pending:[] };
  const viewers = rows_(SHEETS.USERS).filter(u=>String(u.role).toLowerCase()==='viewer');
  const reads = rows_(SHEETS.READ).filter(r=>String(r.circular_id)===String(selected.id));
  const rows = viewers.map(v => ({ sap:String(v.sap), name:v.name, email:v.email, read: reads.some(r=>String(r.sap)===String(v.sap)) }));
  return {
    ok:true,
    circulars: circulars.map(c=>({id:String(c.id), sl:c.sl, subject:c.subject})),
    selected: {id:String(selected.id), subject:selected.subject},
    rows,
    pending: rows.filter(r=>!r.read)
  };
}

function sendReminder_(auth, body) {
  const status = reminderStatus_(auth, body);
  if (!status.ok) return status;
  if (!status.pending.length) return { ok:true, message:'All viewers have already read this circular.' };
  const to = status.pending.map(p=>p.email).filter(Boolean).join(',');
  if (!to) return { ok:false, error:'No pending viewer emails found.' };
  MailApp.sendEmail({ to, subject: `[Reminder] Read & Sign: ${status.selected.subject}`, body: `Please log in to Compliance Monitoring portal and read/sign: ${status.selected.subject}` });
  return { ok:true, message:`Reminder sent to ${status.pending.length} viewer(s).` };
}
