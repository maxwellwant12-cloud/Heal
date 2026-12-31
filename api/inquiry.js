// POST /api/inquiry  JSON from the consultation form -> saved to data/inquiries.json and data/inquiries.csv
// (and forwarded to Google Sheets if GSHEET_URL and GSHEET_SECRET are configured).

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const REQUIRED = { name: 100, specialty: 60 };
const OPTIONAL = { email: 254, phone: 30, patient: 40, dob: 10, state: 60, timeline: 60 };
const CSV_COLUMNS = ['id', 'submittedAt', 'name', 'specialty', 'email', 'phone', 'patient', 'dob', 'state', 'timeline', 'consentAt', 'consentTextVersion'];

function resolveDataDir() {
  const preferred = path.join(process.cwd(), 'data');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch (err) {
    if (err && ['EROFS', 'EACCES', 'EPERM'].includes(err.code)) {
      const fallback = path.join(os.tmpdir(), 'healow-data');
      fs.mkdirSync(fallback, { recursive: true });
      return fallback;
    }
    throw err;
  }
}

function csvCell(value) {
  let s = value == null ? '' : String(value);
  // Neutralize spreadsheet formula injection while keeping raw values intact in JSON.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function saveInquiry(record) {
  const dir = resolveDataDir();
  const jsonPath = path.join(dir, 'inquiries.json');
  const csvPath = path.join(dir, 'inquiries.csv');

  let records = [];
  if (fs.existsSync(jsonPath)) {
    const raw = fs.readFileSync(jsonPath, 'utf8').trim();
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) records = parsed;
    }
  }
  records.push(record);
  const tmpPath = path.join(dir, '.inquiries.' + process.pid + '.' + Date.now() + '.tmp');
  fs.writeFileSync(tmpPath, JSON.stringify(records, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, jsonPath);

  const needsHeader = !fs.existsSync(csvPath) || fs.statSync(csvPath).size === 0;
  const line = CSV_COLUMNS.map((k) => csvCell(record[k])).join(',') + '\n';
  fs.appendFileSync(csvPath, (needsHeader ? CSV_COLUMNS.join(',') + '\n' : '') + line, 'utf8');

  return { jsonPath, csvPath };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  // Only accept the form on this site.
  const origin = req.headers.origin;
  try {
    if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Not allowed.' });
  } catch { return res.status(403).json({ error: 'Not allowed.' }); }

  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { body = null; }
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Invalid request.' });

  const row = {};
  for (const [key, max] of Object.entries({ ...REQUIRED, ...OPTIONAL })) {
    const v = typeof body[key] === 'string' ? body[key].replace(/[\u0000-\u001f\u007f]+/g, ' ').trim() : '';
    if ((!v && key in REQUIRED) || v.length > max) return res.status(400).json({ error: 'Check the ' + key + ' field.' });
    row[key] = v;
  }
  const digits = row.phone.replace(/\D/g, '').length;
  if (!row.email && !row.phone) return res.status(400).json({ error: 'Add an email or a phone number.' });
  if (row.phone && (digits < 10 || digits > 15)) return res.status(400).json({ error: 'Check the phone field.' });
  if (row.dob && (!/^\d{4}-\d{2}-\d{2}$/.test(row.dob) || row.dob > new Date().toISOString().slice(0, 10))) return res.status(400).json({ error: 'Check the dob field.' });
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(row.email)) return res.status(400).json({ error: 'Check the email field.' });
  if (body.consent !== true) return res.status(400).json({ error: 'Consent is required.' });
  row.consentAt = new Date().toISOString();
  row.consentTextVersion = String(body.consentTextVersion || '').slice(0, 20);

  const record = {
    id: crypto.randomUUID(),
    submittedAt: row.consentAt,
    ...row
  };

  try {
    saveInquiry(record);
  } catch (e) {
    console.error('Inquiry not saved locally:', e.message);
    return res.status(500).json({ error: 'Could not save your inquiry. Please try again.' });
  }

  const { GSHEET_URL: url, GSHEET_SECRET: secret } = process.env;
  if (url && secret && /^https:\/\/script\.google\.com\//.test(url)) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...row, secret }),
        signal: AbortSignal.timeout(20000)
      });
      const text = await r.text();
      let out = null;
      try { out = JSON.parse(text); } catch { /* Google shows an HTML page when the deployment is wrong */ }
      if (!r.ok || !out || out.ok !== true) throw new Error(out && out.error ? out.error : 'unexpected answer, HTTP ' + r.status + '. Check that the web app access is set to Anyone.');
    } catch (e) {
      // The visitor's details are never written to the log.
      console.error('Inquiry not saved to Google Sheet:', e.message);
      return res.status(502).json({ error: 'Not saved.' });
    }
  }

  return res.status(200).json({ ok: true, id: record.id });
};
