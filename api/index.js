const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(process.cwd(), 'backend', 'data', 'db.json');

function loadSeed() {
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function sanitizeUser(user) {
  const copy = { ...user };
  delete copy.password;
  return copy;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const urlObj = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;
  const db = loadSeed();

  let body = {};
  if (req.body && typeof req.body === 'object') {
    body = req.body;
  } else if (typeof req.body === 'string' && req.body) {
    try { body = JSON.parse(req.body); } catch {}
  }

  if (pathname === '/api/health') {
    return res.status(200).json({ ok: true, service: 'SmartHire Vercel API', persistent: false });
  }

  if (pathname === '/api/state') {
    return res.status(200).json({
      companies: db.companies,
      users: db.users.map(sanitizeUser),
      jobs: db.jobs,
      applications: db.applications,
      interviews: db.interviews,
      savedJobs: db.savedJobs,
      auditLogs: db.auditLogs || []
    });
  }

  if (pathname === '/api/model/match' && req.method === 'POST') {
    const user = db.users.find(u => u.id === body.candidateId);
    const job = db.jobs.find(j => j.id === body.jobId);
    if (!user || !job) return res.status(404).json({ error: 'Candidate or job not found.' });
    const skills = ((user.profile && user.profile.skills) || []).map(s => String(s).toLowerCase());
    const jobSkills = job.skills || [];
    const matched = jobSkills.filter(s => skills.includes(String(s).toLowerCase()));
    const missing = jobSkills.filter(s => !skills.includes(String(s).toLowerCase()));
    const skillPct = jobSkills.length ? (matched.length / jobSkills.length) * 60 : 40;
    const locPct = (user.profile && user.profile.location && job.location.toLowerCase().includes(user.profile.location.toLowerCase())) || job.location.toLowerCase() === 'remote' ? 20 : 10;
    const score = Math.min(99, Math.max(25, Math.round(skillPct + locPct + 15)));
    return res.status(200).json({ score, matchedSkills: matched, missingSkills: missing });
  }

  return res.status(200).json({ ok: true, persistent: false });
};
