// Shared inquiry storage helper (zero dependencies).
// Uses Upstash Redis / Vercel KV REST API when configured (permanent on Vercel),
// otherwise saves to local data/inquiries.json and data/inquiries.csv
// (falling back to /tmp/healow-data only if the filesystem is read-only).

const fs = require('fs');
const os = require('os');
const path = require('path');

const CSV_COLUMNS = [
  'id',
  'submittedAt',
  'name',
  'specialty',
  'email',
  'phone',
  'patient',
  'dob',
  'state',
  'timeline',
  'consentAt',
  'consentTextVersion',
];

const REDIS_KEY = 'healow:inquiries';

function getKvConfig(env = process.env) {
  const url = String(env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = String(env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (url && token && /^https:\/\//.test(url)) return { url, token };
  return null;
}

function csvCell(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function toCsv(records) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const r of records) {
    lines.push(CSV_COLUMNS.map((k) => csvCell(r[k])).join(','));
  }
  return lines.join('\n') + '\n';
}

function resolveDataDir() {
  const preferred = path.join(process.cwd(), 'data');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return { dir: preferred, storage: 'local' };
  } catch (err) {
    if (err && ['EROFS', 'EACCES', 'EPERM'].includes(err.code)) {
      const fallback = path.join(os.tmpdir(), 'healow-data');
      fs.mkdirSync(fallback, { recursive: true });
      return { dir: fallback, storage: 'tmp' };
    }
    throw err;
  }
}

async function kvCommand(kv, args) {
  const r = await fetch(kv.url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + kv.token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error('KV HTTP ' + r.status);
  const data = await r.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

async function saveInquiry(record) {
  const kv = getKvConfig();
  if (kv) {
    await kvCommand(kv, ['RPUSH', REDIS_KEY, JSON.stringify(record)]);
    return { storage: 'kv' };
  }

  const { dir, storage } = resolveDataDir();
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

  return { storage, jsonPath, csvPath };
}

async function listInquiries() {
  const kv = getKvConfig();
  if (kv) {
    const items = (await kvCommand(kv, ['LRANGE', REDIS_KEY, '0', '-1'])) || [];
    const records = items
      .map((raw) => {
        try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
      })
      .filter(Boolean)
      .reverse();
    return { storage: 'kv', persistent: true, records };
  }

  const { dir, storage } = resolveDataDir();
  const jsonPath = path.join(dir, 'inquiries.json');
  let records = [];
  if (fs.existsSync(jsonPath)) {
    const raw = fs.readFileSync(jsonPath, 'utf8').trim();
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) records = parsed.slice().reverse();
    }
  }
  return { storage, persistent: storage === 'local', records };
}

module.exports = { CSV_COLUMNS, csvCell, toCsv, saveInquiry, listInquiries, getKvConfig };
