const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const SEED_BACKUP = fs.readFileSync(DB_PATH, 'utf8');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function readDb() {
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sanitizeUser(user) {
  const copy = { ...user };
  delete copy.password;
  return copy;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  // REST API connectors
  if (pathname.startsWith('/api/')) {
    try {
      const db = readDb();

      if (pathname === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, { ok: true, service: 'SmartHire API', persistent: true });
      }

      if (pathname === '/api/model/match' && req.method === 'POST') {
        const { candidateId, jobId } = await readBody(req);
        const user = db.users.find(u => u.id === candidateId);
        const job = db.jobs.find(j => j.id === jobId);
        if (!user || !job) return sendJson(res, 404, { error: 'Candidate or job not found.' });
        const skills = ((user.profile && user.profile.skills) || []).map(s => String(s).toLowerCase());
        const jobSkills = job.skills || [];
        const matched = jobSkills.filter(s => skills.includes(String(s).toLowerCase()));
        const missing = jobSkills.filter(s => !skills.includes(String(s).toLowerCase()));
        const skillPct = jobSkills.length ? (matched.length / jobSkills.length) * 60 : 40;
        const locPct = (user.profile && user.profile.location && job.location.toLowerCase().includes(user.profile.location.toLowerCase())) || job.location.toLowerCase() === 'remote' ? 20 : 10;
        const score = Math.min(99, Math.max(25, Math.round(skillPct + locPct + 15)));
        return sendJson(res, 200, { score, matchedSkills: matched, missingSkills: missing });
      }

      if (pathname === '/api/state' && req.method === 'GET') {
        return sendJson(res, 200, {
          companies: db.companies,
          users: db.users.map(sanitizeUser),
          jobs: db.jobs,
          applications: db.applications,
          interviews: db.interviews,
          savedJobs: db.savedJobs,
          auditLogs: db.auditLogs || []
        });
      }

      if (pathname === '/api/auth/login' && req.method === 'POST') {
        const { email, password, role } = await readBody(req);
        const normalizedEmail = String(email || '').trim().toLowerCase();
        const user = db.users.find(u => u.email.toLowerCase() === normalizedEmail);
        if (!user || user.password !== password) {
          return sendJson(res, 401, { error: 'Invalid email or password.' });
        }
        if (role && user.role !== role) {
          return sendJson(res, 403, { error: `This account is registered as ${user.role}, not ${role}.` });
        }
        if (user.status === 'Suspended') {
          return sendJson(res, 403, { error: 'Your account has been suspended by an administrator.' });
        }
        return sendJson(res, 200, { user: sanitizeUser(user) });
      }

      if (pathname === '/api/auth/register' && req.method === 'POST') {
        const { fullName, email, password, role } = await readBody(req);
        const cleanEmail = String(email || '').trim().toLowerCase();
        if (!fullName || !cleanEmail || !password) {
          return sendJson(res, 400, { error: 'Full name, email, and password are required.' });
        }
        if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) {
          return sendJson(res, 409, { error: 'An account with this email already exists.' });
        }
        const safeRole = role === 'recruiter' ? 'recruiter' : 'candidate';
        const newUser = {
          id: `user-${Date.now()}`,
          fullName: String(fullName).trim(),
          email: cleanEmail,
          password: String(password),
          role: safeRole,
          companyId: safeRole === 'recruiter' ? 'comp-zoho' : null,
          status: 'Approved',
          profile: safeRole === 'candidate' ? {
            phone: '',
            location: '',
            education: '',
            graduationYear: '',
            experience: '',
            jobPreference: '',
            skills: [],
            resumeName: '',
            resumeSizeKb: 0,
            resumeDataUrl: ''
          } : undefined
        };
        db.users.push(newUser);
        writeDb(db);
        return sendJson(res, 201, { user: sanitizeUser(newUser) });
      }

      if (pathname === '/api/auth/forgot-password' && req.method === 'POST') {
        const { email } = await readBody(req);
        const cleanEmail = String(email || '').trim().toLowerCase();
        const exists = db.users.some(u => u.email.toLowerCase() === cleanEmail);
        if (!exists) {
          return sendJson(res, 404, { error: 'No registered account found with this email.' });
        }
        return sendJson(res, 200, { message: `Password reset link sent to ${cleanEmail}.` });
      }

      if (pathname === '/api/jobs' && req.method === 'POST') {
        const body = await readBody(req);
        const company = db.companies.find(c => c.id === body.companyId) || db.companies[0];
        const titleWords = String(body.title || 'JB').trim().split(/\s+/);
        const code = titleWords.map(w => w[0]).join('').slice(0, 3).toUpperCase();
        const newJob = {
          id: `job-${Date.now()}`,
          code,
          recruiterId: body.recruiterId || 'user-recruiter',
          companyId: company.id,
          companyName: body.companyName || company.name,
          title: String(body.title || '').trim(),
          description: String(body.description || '').trim(),
          experienceReq: body.experienceReq || '0-2 years experience.',
          experienceLevel: body.experienceLevel || 'Fresher',
          skills: Array.isArray(body.skills) ? body.skills : [],
          salaryMin: Number(body.salaryMin) || 5,
          salaryMax: Number(body.salaryMax) || 8,
          location: String(body.location || '').trim(),
          employmentType: body.employmentType || 'Full-time',
          status: body.status === 'Draft' ? 'Draft' : 'Pending',
          featured: false,
          createdAt: new Date().toISOString()
        };
        db.jobs.unshift(newJob);
        writeDb(db);
        return sendJson(res, 201, { job: newJob });
      }

      if (pathname.startsWith('/api/jobs/') && req.method === 'PATCH') {
        const id = pathname.split('/').pop();
        const updates = await readBody(req);
        const idx = db.jobs.findIndex(j => j.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Job not found.' });
        db.jobs[idx] = { ...db.jobs[idx], ...updates };
        writeDb(db);
        return sendJson(res, 200, { job: db.jobs[idx] });
      }

      if (pathname.startsWith('/api/profile/') && req.method === 'PUT') {
        const userId = pathname.split('/').pop();
        const body = await readBody(req);
        const idx = db.users.findIndex(u => u.id === userId);
        if (idx === -1) return sendJson(res, 404, { error: 'User not found.' });
        if (body.fullName) db.users[idx].fullName = body.fullName;
        if (body.email) db.users[idx].email = body.email;
        db.users[idx].profile = { ...(db.users[idx].profile || {}), ...(body.profile || {}) };
        writeDb(db);
        return sendJson(res, 200, { user: sanitizeUser(db.users[idx]) });
      }

      if (pathname === '/api/saved-jobs/toggle' && req.method === 'POST') {
        const { userId, jobId } = await readBody(req);
        const list = db.savedJobs[userId] || [];
        const exists = list.includes(jobId);
        db.savedJobs[userId] = exists ? list.filter(id => id !== jobId) : [...list, jobId];
        writeDb(db);
        return sendJson(res, 200, { savedIds: db.savedJobs[userId], saved: !exists });
      }

      if (pathname === '/api/applications' && req.method === 'POST') {
        const { jobId, candidateId } = await readBody(req);
        const existing = db.applications.find(a => a.jobId === jobId && a.candidateId === candidateId);
        if (existing) {
          return sendJson(res, 200, { application: existing, duplicate: true });
        }
        const app = {
          id: `app-${Date.now()}`,
          jobId,
          candidateId,
          status: 'Applied',
          appliedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        db.applications.unshift(app);
        writeDb(db);
        return sendJson(res, 201, { application: app });
      }

      if (pathname.startsWith('/api/applications/') && req.method === 'PATCH') {
        const id = pathname.split('/').pop();
        const { status } = await readBody(req);
        const idx = db.applications.findIndex(a => a.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Application not found.' });
        db.applications[idx].status = status;
        db.applications[idx].updatedAt = new Date().toISOString();
        writeDb(db);
        return sendJson(res, 200, { application: db.applications[idx] });
      }

      if (pathname === '/api/interviews' && req.method === 'POST') {
        const body = await readBody(req);
        const interview = {
          id: `int-${Date.now()}`,
          applicationId: body.applicationId || '',
          recruiterId: body.recruiterId || 'user-recruiter',
          candidateId: body.candidateId,
          candidateName: body.candidateName,
          jobTitle: body.jobTitle || 'Role Interview',
          companyName: body.companyName || 'SmartHire Partner',
          date: body.date,
          time: body.time,
          type: body.type || 'Video',
          meetingLink: body.meetingLink || 'https://meet.smarthire.dev/room',
          interviewer: body.interviewer || 'Hiring Panel',
          status: 'Pending'
        };
        db.interviews.unshift(interview);
        if (interview.applicationId) {
          const appIdx = db.applications.findIndex(a => a.id === interview.applicationId);
          if (appIdx !== -1) {
            db.applications[appIdx].status = 'Interview';
            db.applications[appIdx].updatedAt = new Date().toISOString();
          }
        }
        writeDb(db);
        return sendJson(res, 201, { interview });
      }

      if (pathname.startsWith('/api/interviews/') && req.method === 'PATCH') {
        const id = pathname.split('/').pop();
        const updates = await readBody(req);
        const idx = db.interviews.findIndex(i => i.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Interview not found.' });
        db.interviews[idx] = { ...db.interviews[idx], ...updates };
        writeDb(db);
        return sendJson(res, 200, { interview: db.interviews[idx] });
      }

      if (pathname.startsWith('/api/admin/users/') && req.method === 'PATCH') {
        const id = pathname.split('/').pop();
        const updates = await readBody(req);
        const idx = db.users.findIndex(u => u.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'User not found.' });
        db.users[idx] = { ...db.users[idx], ...updates };
        writeDb(db);
        return sendJson(res, 200, { user: sanitizeUser(db.users[idx]) });
      }

      if (pathname.startsWith('/api/admin/companies/') && req.method === 'PATCH') {
        const id = pathname.split('/').pop();
        const updates = await readBody(req);
        const idx = db.companies.findIndex(c => c.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Company not found.' });
        db.companies[idx] = { ...db.companies[idx], ...updates };
        writeDb(db);
        return sendJson(res, 200, { company: db.companies[idx] });
      }

      if (pathname === '/api/audit' && req.method === 'POST') {
        const entry = await readBody(req);
        db.auditLogs = db.auditLogs || [];
        db.auditLogs.unshift({
          id: `audit-${Date.now()}`,
          actor: entry.actor || 'Platform Admin',
          action: entry.action || 'Action',
          target: entry.target || '',
          details: entry.details || '',
          timestamp: new Date().toISOString()
        });
        writeDb(db);
        return sendJson(res, 201, { auditLogs: db.auditLogs });
      }

      if (pathname === '/api/reset' && req.method === 'POST') {
        fs.writeFileSync(DB_PATH, SEED_BACKUP, 'utf8');
        return sendJson(res, 200, { ok: true });
      }

      return sendJson(res, 404, { error: 'Endpoint not found.' });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Server error' });
    }
  }

  // Clean route aliases from product plan
  const ROUTE_REDIRECTS = {
    '/jobs': '/pages/jobs.html',
    '/login': '/pages/auth.html?mode=login',
    '/register': '/pages/auth.html?mode=register',
    '/candidate/dashboard': '/pages/candidate-dashboard.html',
    '/applications': '/pages/applications.html',
    '/resume-builder': '/pages/resume-builder.html',
    '/recruiter/dashboard': '/pages/recruiter-dashboard.html',
    '/recruiter/post-job': '/pages/post-job.html',
    '/recruiter/applicants': '/pages/applicants.html',
    '/admin/dashboard': '/pages/admin-dashboard.html'
  };
  if (ROUTE_REDIRECTS[pathname]) {
    res.writeHead(302, { Location: ROUTE_REDIRECTS[pathname] });
    return res.end();
  }

  // Static file serving
  let relPath = pathname === '/' ? '/index.html' : pathname;
  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(FRONTEND_DIR, safePath);

  if (!filePath.startsWith(FRONTEND_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('404 Not Found');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`SmartHire server running at http://localhost:${PORT}`);
});
