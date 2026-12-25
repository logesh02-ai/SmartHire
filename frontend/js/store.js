(function () {
  const DB_KEY = 'smarthire_db_v1';
  const SESSION_KEY = 'smarthire_session_v1';
  const CHANNEL_NAME = 'smarthire_sync_v1';
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

  const DEFAULT_DB = {
    companies: [
      { id: 'comp-zoho', name: 'Zoho', industry: 'Software products company', headquarters: 'Chennai', description: 'Global suite of cloud software products built in India for businesses worldwide.', status: 'Approved', verified: true },
      { id: 'comp-deloitte', name: 'Deloitte', industry: 'Consulting & Analytics', headquarters: 'Bengaluru', description: 'Leading audit, consulting, tax, and enterprise data advisory services firm.', status: 'Approved', verified: true },
      { id: 'comp-freshworks', name: 'Freshworks', industry: 'SaaS & Customer Engagement', headquarters: 'Chennai', description: 'Modern cloud-based customer service, IT, and CRM software solutions.', status: 'Approved', verified: true },
      { id: 'comp-tcs', name: 'TCS', industry: 'IT Services & Digital Design', headquarters: 'Coimbatore', description: 'Enterprise technology consulting, digital transformation, and product design hubs.', status: 'Approved', verified: true },
      { id: 'comp-infosys', name: 'Infosys', industry: 'Digital Services & Cloud', headquarters: 'Bengaluru', description: 'Next-generation digital services, cloud infrastructure, and quality engineering.', status: 'Approved', verified: false }
    ],
    users: [
      {
        id: 'user-priya',
        fullName: 'Priya S',
        email: 'priya@smarthire.com',
        password: 'password123',
        role: 'candidate',
        companyId: null,
        status: 'Approved',
        profile: {
          phone: '+91 98765 43210',
          location: 'Chennai',
          education: 'B.Tech CSE',
          graduationYear: '2026',
          experience: 'Fresher',
          jobPreference: '',
          projects: 'Smart Inventory Tracker (Python + SQL); Responsive Portfolio Site (HTML/CSS/JS)',
          skills: ['Python', 'SQL', 'JavaScript'],
          assessments: [],
          resumeName: 'resume.pdf',
          resumeSizeKb: 420,
          resumeDataUrl: ''
        }
      },
      {
        id: 'user-arun',
        fullName: 'Arun K',
        email: 'arun@smarthire.com',
        password: 'password123',
        role: 'candidate',
        companyId: null,
        status: 'Approved',
        profile: {
          phone: '+91 98400 11223',
          location: 'Chennai',
          education: 'B.E IT',
          graduationYear: '2025',
          experience: '1-3 years',
          jobPreference: 'Frontend Developer',
          skills: ['HTML', 'CSS', 'JavaScript', 'React'],
          resumeName: 'arun_resume.pdf',
          resumeSizeKb: 380,
          resumeDataUrl: ''
        }
      },
      {
        id: 'user-meena',
        fullName: 'Meena R',
        email: 'meena@smarthire.com',
        password: 'password123',
        role: 'candidate',
        companyId: null,
        status: 'Approved',
        profile: {
          phone: '+91 99123 44556',
          location: 'Coimbatore',
          education: 'MCA',
          graduationYear: '2026',
          experience: 'Fresher',
          jobPreference: 'UI/UX Designer',
          skills: ['Figma', 'CSS', 'Prototyping', 'Wireframing'],
          resumeName: 'meena_portfolio.pdf',
          resumeSizeKb: 610,
          resumeDataUrl: ''
        }
      },
      {
        id: 'user-vikram',
        fullName: 'Vikram J',
        email: 'vikram@smarthire.com',
        password: 'password123',
        role: 'candidate',
        companyId: null,
        status: 'Approved',
        profile: {
          phone: '+91 97890 33221',
          location: 'Bengaluru',
          education: 'B.Sc Computer Science',
          graduationYear: '2025',
          experience: 'Fresher',
          jobPreference: 'Python Developer',
          skills: ['Python', 'Django', 'Git'],
          resumeName: 'vikram_cv.pdf',
          resumeSizeKb: 310,
          resumeDataUrl: ''
        }
      },
      { id: 'user-recruiter', fullName: 'Karthik V', email: 'recruiter@smarthire.com', password: 'password123', role: 'recruiter', companyId: 'comp-zoho', status: 'Approved' },
      { id: 'user-rahul', fullName: 'Rahul M', email: 'rahul@infosys-partner.com', password: 'password123', role: 'recruiter', companyId: 'comp-infosys', status: 'Pending' },
      { id: 'user-admin', fullName: 'Platform Admin', email: 'admin@smarthire.com', password: 'password123', role: 'admin', companyId: null, status: 'Approved' }
    ],
    jobs: [
      { id: 'job-1', code: 'FE', recruiterId: 'user-recruiter', companyId: 'comp-zoho', companyName: 'Zoho', title: 'Frontend Developer', description: 'Build responsive interfaces for web products.\nWork with designers and backend developers to deliver accessible, fast user experiences.', experienceReq: '0-2 years. Freshers with projects are welcome.', experienceLevel: 'Fresher', skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Git'], salaryMin: 6, salaryMax: 9, location: 'Chennai', employmentType: 'Full-time', status: 'Approved', featured: true, createdAt: '2026-12-20T09:00:00Z' },
      { id: 'job-2', code: 'DA', recruiterId: 'user-recruiter', companyId: 'comp-deloitte', companyName: 'Deloitte', title: 'Data Analyst', description: 'Analyze enterprise datasets, build executive dashboards, and uncover actionable insights for client teams.', experienceReq: '1-3 years in SQL, Python, and BI visualization tools.', experienceLevel: '1-3 years', skills: ['SQL', 'Python', 'Excel', 'Power BI'], salaryMin: 7, salaryMax: 10, location: 'Bengaluru', employmentType: 'Full-time', status: 'Approved', featured: true, createdAt: '2026-12-21T10:30:00Z' },
      { id: 'job-3', code: 'PY', recruiterId: 'user-recruiter', companyId: 'comp-freshworks', companyName: 'Freshworks', title: 'Python Developer', description: 'Design scalable REST APIs, background workers, and database integrations powering SaaS workflows.', experienceReq: '1-3 years building backend services in Python.', experienceLevel: '1-3 years', skills: ['Python', 'Flask', 'SQL', 'REST API', 'Git'], salaryMin: 8, salaryMax: 12, location: 'Chennai', employmentType: 'Full-time', status: 'Approved', featured: true, createdAt: '2026-12-22T11:15:00Z' },
      { id: 'job-4', code: 'UX', recruiterId: 'user-recruiter', companyId: 'comp-tcs', companyName: 'TCS', title: 'UI/UX Designer', description: 'Create wireframes, design systems, and interactive prototypes for enterprise web and mobile applications.', experienceReq: '0-2 years. Freshers with a strong design portfolio are welcome.', experienceLevel: 'Fresher', skills: ['Figma', 'Wireframing', 'Prototyping', 'CSS', 'Accessibility'], salaryMin: 5, salaryMax: 8, location: 'Coimbatore', employmentType: 'Full-time', status: 'Approved', featured: true, createdAt: '2026-12-22T14:00:00Z' },
      { id: 'job-5', code: 'BE', recruiterId: 'user-recruiter', companyId: 'comp-freshworks', companyName: 'Freshworks', title: 'Senior Backend Engineer', description: 'Lead distributed microservice architecture and performance tuning for high-throughput SaaS products.', experienceReq: '1-3 years in Node.js, Python, or Go distributed systems.', experienceLevel: '1-3 years', skills: ['Python', 'Node.js', 'SQL', 'Docker', 'Redis'], salaryMin: 11, salaryMax: 16, location: 'Remote', employmentType: 'Remote', status: 'Approved', featured: false, createdAt: '2026-12-23T08:45:00Z' },
      { id: 'job-6', code: 'IN', recruiterId: 'user-recruiter', companyId: 'comp-zoho', companyName: 'Zoho', title: 'Web Engineering Intern', description: 'Six-month hands-on internship building UI components and writing automated browser tests alongside mentors.', experienceReq: 'Fresher. Final-year students or recent graduates.', experienceLevel: 'Fresher', skills: ['HTML', 'CSS', 'JavaScript', 'Git'], salaryMin: 3, salaryMax: 5, location: 'Chennai', employmentType: 'Internship', status: 'Approved', featured: false, createdAt: '2026-12-23T12:00:00Z' },
      { id: 'job-7', code: 'CL', recruiterId: 'user-recruiter', companyId: 'comp-infosys', companyName: 'Infosys', title: 'Cloud Support Associate', description: 'Monitor cloud deployments, troubleshoot Linux and network incidents, and automate infrastructure checks.', experienceReq: '0-2 years. Freshers with cloud fundamentals welcome.', experienceLevel: 'Fresher', skills: ['Linux', 'Python', 'SQL', 'Cloud'], salaryMin: 4, salaryMax: 6, location: 'Bengaluru', employmentType: 'Full-time', status: 'Approved', featured: false, createdAt: '2026-12-24T09:30:00Z' },
      { id: 'job-8', code: 'DA2', recruiterId: 'user-recruiter', companyId: 'comp-deloitte', companyName: 'Deloitte', title: 'Data Analyst (Risk)', description: 'Evaluate financial risk models and build automated SQL data quality pipelines for advisory engagements.', experienceReq: '1-3 years in risk analytics and SQL reporting.', experienceLevel: '1-3 years', skills: ['SQL', 'Python', 'Tableau'], salaryMin: 8, salaryMax: 12, location: 'Bengaluru', employmentType: 'Full-time', status: 'Pending', featured: false, createdAt: '2026-12-24T15:00:00Z' },
      { id: 'job-9', code: 'QA', recruiterId: 'user-rahul', companyId: 'comp-infosys', companyName: 'Infosys', title: 'QA Engineer', description: 'Design end-to-end automated test suites, API regression checks, and performance benchmarks.', experienceReq: '0-2 years in test automation and JavaScript/Python.', experienceLevel: 'Fresher', skills: ['JavaScript', 'Playwright', 'Python', 'API Testing'], salaryMin: 5, salaryMax: 8, location: 'Bengaluru', employmentType: 'Full-time', status: 'Pending', featured: false, createdAt: '2026-12-24T17:20:00Z' }
    ],
    applications: [
      { id: 'app-1', jobId: 'job-2', candidateId: 'user-priya', status: 'Under review', appliedAt: '2026-12-21T11:00:00Z', updatedAt: '2026-12-22T09:00:00Z' },
      { id: 'app-2', jobId: 'job-3', candidateId: 'user-priya', status: 'Shortlisted', appliedAt: '2026-12-22T12:00:00Z', updatedAt: '2026-12-23T10:30:00Z' },
      { id: 'app-3', jobId: 'job-4', candidateId: 'user-priya', status: 'Interview', appliedAt: '2026-12-22T15:00:00Z', updatedAt: '2026-12-24T09:00:00Z' },
      { id: 'app-4', jobId: 'job-7', candidateId: 'user-priya', status: 'Rejected', appliedAt: '2026-12-20T10:00:00Z', updatedAt: '2026-12-23T16:00:00Z' },
      { id: 'app-5', jobId: 'job-1', candidateId: 'user-arun', status: 'Shortlisted', appliedAt: '2026-12-21T09:30:00Z', updatedAt: '2026-12-23T14:00:00Z' },
      { id: 'app-6', jobId: 'job-4', candidateId: 'user-meena', status: 'Interview', appliedAt: '2026-12-22T16:00:00Z', updatedAt: '2026-12-24T10:00:00Z' },
      { id: 'app-7', jobId: 'job-3', candidateId: 'user-vikram', status: 'Rejected', appliedAt: '2026-12-22T18:00:00Z', updatedAt: '2026-12-24T11:00:00Z' }
    ],
    interviews: [
      { id: 'int-1', applicationId: 'app-6', recruiterId: 'user-recruiter', candidateId: 'user-meena', candidateName: 'Meena R', jobTitle: 'UI/UX Designer', companyName: 'TCS', date: '2027-01-04', time: '10:00', type: 'Video', meetingLink: 'https://meet.smarthire.dev/meena-ux', interviewer: 'Karthik V (Design Lead)', status: 'Pending' },
      { id: 'int-2', applicationId: 'app-5', recruiterId: 'user-recruiter', candidateId: 'user-arun', candidateName: 'Arun K', jobTitle: 'Frontend Developer', companyName: 'Zoho', date: '2027-01-05', time: '14:00', type: 'Video', meetingLink: 'https://meet.smarthire.dev/arun-fe', interviewer: 'Karthik V (Frontend Architect)', status: 'Approved' },
      { id: 'int-3', applicationId: 'app-3', recruiterId: 'user-recruiter', candidateId: 'user-priya', candidateName: 'Priya S', jobTitle: 'UI/UX Designer', companyName: 'TCS', date: '2027-01-04', time: '10:00', type: 'Video', meetingLink: 'https://meet.smarthire.dev/tcs-priya', interviewer: 'Ananya R (UX Manager)', status: 'Approved' }
    ],
    savedJobs: {
      'user-priya': ['job-1']
    },
    auditLogs: [
      { id: 'audit-1', actor: 'Platform Admin', action: 'Verified Company', target: 'Zoho', details: 'Verified employer headquarters and domain', timestamp: '2026-12-23T10:00:00Z' },
      { id: 'audit-2', actor: 'Platform Admin', action: 'Approved Job', target: 'Frontend Developer (Zoho)', details: 'Approved listing for public job board', timestamp: '2026-12-23T10:15:00Z' }
    ]
  };

  let apiOnline = false;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getDb() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) {
        const seeded = clone(DEFAULT_DB);
        localStorage.setItem(DB_KEY, JSON.stringify(seeded));
        return seeded;
      }
      return JSON.parse(raw);
    } catch {
      return clone(DEFAULT_DB);
    }
  }

  function saveDb(db, broadcast = true) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    if (broadcast && channel) {
      channel.postMessage({ type: 'db_updated', at: Date.now() });
    }
  }

  async function apiCall(path, method = 'GET', body = null) {
    if (!window.location.protocol.startsWith('http')) return null;
    try {
      const res = await fetch(path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.error || 'Request failed');
        err.status = res.status;
        throw err;
      }
      apiOnline = true;
      return data;
    } catch (err) {
      if (err.status) throw err;
      return null;
    }
  }

  async function initStore() {
    if (!localStorage.getItem(DB_KEY)) {
      saveDb(clone(DEFAULT_DB), false);
    }
    try {
      const health = await apiCall('/api/health');
      if (health && health.persistent) {
        const remote = await apiCall('/api/state');
        if (remote && Array.isArray(remote.jobs)) {
          const local = getDb();
          const mergedUsers = remote.users.map(ru => {
            const lu = local.users.find(u => u.id === ru.id);
            return { ...lu, ...ru, password: (lu && lu.password) || 'password123' };
          });
          saveDb({ ...remote, users: mergedUsers }, false);
        }
      }
    } catch {
      // Offline / static / ephemeral mode uses localStorage seamlessly
    }
    return getDb();
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(user) {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    const clean = { id: user.id, fullName: user.fullName, email: user.email, role: user.role, companyId: user.companyId || null };
    localStorage.setItem(SESSION_KEY, JSON.stringify(clean));
  }

  function getCurrentUser() {
    const sess = getSession();
    if (!sess) return null;
    const db = getDb();
    return db.users.find(u => u.id === sess.id) || null;
  }

  async function login(email, password, expectedRole) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    try {
      const remote = await apiCall('/api/auth/login', 'POST', { email: cleanEmail, password, role: expectedRole });
      if (remote && remote.user) {
        setSession(remote.user);
        await initStore();
        return remote.user;
      }
    } catch (err) {
      if (err.status) throw err;
    }

    const db = getDb();
    const user = db.users.find(u => u.email.toLowerCase() === cleanEmail);
    if (!user || user.password !== password) {
      throw new Error('Invalid email or password.');
    }
    if (expectedRole && user.role !== expectedRole) {
      throw new Error(`This account is registered as ${user.role}, not ${expectedRole}.`);
    }
    if (user.status === 'Suspended') {
      throw new Error('Your account has been suspended by an administrator.');
    }
    setSession(user);
    return user;
  }

  async function quickLogin(role) {
    const db = getDb();
    const targetEmail = role === 'admin'
      ? 'admin@smarthire.com'
      : role === 'recruiter'
        ? 'recruiter@smarthire.com'
        : 'priya@smarthire.com';
    const user = db.users.find(u => u.email === targetEmail) || db.users.find(u => u.role === role);
    if (!user) throw new Error('Demo user not found');
    setSession(user);
    return user;
  }

  async function register(fullName, email, password, role) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    try {
      const remote = await apiCall('/api/auth/register', 'POST', { fullName, email: cleanEmail, password, role });
      if (remote && remote.user) {
        setSession(remote.user);
        await initStore();
        return remote.user;
      }
    } catch (err) {
      if (err.status) throw err;
    }

    const db = getDb();
    if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('An account with this email already exists.');
    }
    const safeRole = role === 'recruiter' ? 'recruiter' : 'candidate';
    const newUser = {
      id: `user-${Date.now()}`,
      fullName: String(fullName).trim(),
      email: cleanEmail,
      password,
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
    saveDb(db);
    setSession(newUser);
    return newUser;
  }

  async function forgotPassword(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    try {
      const remote = await apiCall('/api/auth/forgot-password', 'POST', { email: cleanEmail });
      if (remote) return remote.message;
    } catch (err) {
      if (err.status) throw err;
    }
    const db = getDb();
    const exists = db.users.some(u => u.email.toLowerCase() === cleanEmail);
    if (!exists) throw new Error('No registered account found with this email.');
    return `Password reset link sent to ${cleanEmail}.`;
  }

  function logout() {
    setSession(null);
  }

  function getProfileCompletion(user) {
    if (!user) return { percent: 0, missing: [] };
    const p = user.profile || {};
    const checks = [
      { key: 'fullName', label: 'Full name', ok: Boolean(user.fullName && user.fullName.trim()) },
      { key: 'email', label: 'Email', ok: Boolean(user.email && user.email.trim()) },
      { key: 'phone', label: 'Phone number', ok: Boolean(p.phone && p.phone.trim()) },
      { key: 'location', label: 'Location', ok: Boolean(p.location && p.location.trim()) },
      { key: 'education', label: 'College / Degree', ok: Boolean(p.education && p.education.trim()) },
      { key: 'graduationYear', label: 'Graduation year', ok: Boolean(p.graduationYear && p.graduationYear.trim()) },
      { key: 'experience', label: 'Experience', ok: Boolean(p.experience && p.experience.trim()) },
      { key: 'jobPreference', label: 'Job preference', ok: Boolean(p.jobPreference && p.jobPreference.trim()) },
      { key: 'skills', label: 'Skills', ok: Array.isArray(p.skills) && p.skills.length > 0 },
      { key: 'resume', label: 'PDF Resume', ok: Boolean(p.resumeName && p.resumeName.trim()) }
    ];
    const done = checks.filter(c => c.ok).length;
    const missing = checks.filter(c => !c.ok).map(c => c.label);
    return {
      percent: Math.round((done / checks.length) * 100),
      missing
    };
  }

  function getApprovedJobs() {
    return getDb().jobs.filter(j => j.status === 'Approved');
  }

  function getRecommendedJobs(user, limit = 3) {
    const jobs = getApprovedJobs();
    if (!user || !user.profile) return jobs.slice(0, limit);
    const userSkills = (user.profile.skills || []).map(s => s.toLowerCase());
    const pref = (user.profile.jobPreference || '').toLowerCase();
    const loc = (user.profile.location || '').toLowerCase();

    const scored = jobs.map(job => {
      let score = 0;
      const jobSkills = (job.skills || []).map(s => s.toLowerCase());
      jobSkills.forEach(js => {
        if (userSkills.includes(js)) score += 3;
      });
      if (loc && job.location.toLowerCase().includes(loc)) score += 2;
      if (pref && job.title.toLowerCase().includes(pref)) score += 4;
      if (job.featured) score += 1;
      return { job, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(x => x.job);
  }

  async function updateProfile(userId, payload) {
    const db = getDb();
    const idx = db.users.findIndex(u => u.id === userId);
    if (idx === -1) throw new Error('User not found');
    if (payload.fullName) db.users[idx].fullName = payload.fullName;
    if (payload.email) db.users[idx].email = payload.email;
    db.users[idx].profile = { ...(db.users[idx].profile || {}), ...(payload.profile || {}) };
    saveDb(db);
    setSession(db.users[idx]);
    await apiCall(`/api/profile/${userId}`, 'PUT', payload).catch(() => null);
    return db.users[idx];
  }

  async function toggleSaveJob(jobId) {
    const user = getCurrentUser();
    if (!user) throw new Error('AUTH_REQUIRED');
    const db = getDb();
    const list = db.savedJobs[user.id] || [];
    const exists = list.includes(jobId);
    db.savedJobs[user.id] = exists ? list.filter(id => id !== jobId) : [...list, jobId];
    saveDb(db);
    await apiCall('/api/saved-jobs/toggle', 'POST', { userId: user.id, jobId }).catch(() => null);
    return !exists;
  }

  function isJobSaved(jobId) {
    const user = getCurrentUser();
    if (!user) return false;
    const db = getDb();
    return (db.savedJobs[user.id] || []).includes(jobId);
  }

  async function applyToJob(jobId) {
    const user = getCurrentUser();
    if (!user) throw new Error('AUTH_REQUIRED');
    if (user.role !== 'candidate') throw new Error('Only candidate accounts can apply for jobs.');
    const db = getDb();
    const existing = db.applications.find(a => a.jobId === jobId && a.candidateId === user.id);
    if (existing) return { application: existing, duplicate: true };
    const app = {
      id: `app-${Date.now()}`,
      jobId,
      candidateId: user.id,
      status: 'Applied',
      appliedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    db.applications.unshift(app);
    saveDb(db);
    await apiCall('/api/applications', 'POST', { jobId, candidateId: user.id }).catch(() => null);
    return { application: app, duplicate: false };
  }

  async function createJob(payload) {
    const user = getCurrentUser();
    const db = getDb();
    const company = db.companies.find(c => c.id === (payload.companyId || (user && user.companyId))) || db.companies[0];
    const words = String(payload.title || 'JB').trim().split(/\s+/);
    const code = words.map(w => w[0]).join('').slice(0, 3).toUpperCase();
    const newJob = {
      id: `job-${Date.now()}`,
      code,
      recruiterId: user ? user.id : 'user-recruiter',
      companyId: company.id,
      companyName: payload.companyName || company.name,
      title: String(payload.title || '').trim(),
      description: String(payload.description || '').trim(),
      experienceReq: payload.experienceReq || '0-2 years experience.',
      experienceLevel: payload.experienceLevel || 'Fresher',
      skills: Array.isArray(payload.skills) ? payload.skills : [],
      salaryMin: Number(payload.salaryMin) || 5,
      salaryMax: Number(payload.salaryMax) || 8,
      location: String(payload.location || '').trim(),
      employmentType: payload.employmentType || 'Full-time',
      status: payload.status === 'Draft' ? 'Draft' : 'Pending',
      featured: false,
      createdAt: new Date().toISOString()
    };
    db.jobs.unshift(newJob);
    saveDb(db);
    await apiCall('/api/jobs', 'POST', newJob).catch(() => null);
    return newJob;
  }

  async function updateJobStatus(jobId, status) {
    return updateJob(jobId, { status });
  }

  async function updateJob(jobId, updates) {
    const db = getDb();
    const idx = db.jobs.findIndex(j => j.id === jobId);
    if (idx === -1) throw new Error('Job not found');
    db.jobs[idx] = { ...db.jobs[idx], ...updates };
    saveDb(db);
    await apiCall(`/api/jobs/${jobId}`, 'PATCH', updates).catch(() => null);
    return db.jobs[idx];
  }

  async function flagJob(jobId, reason) {
    return updateJob(jobId, { flaggedReason: reason || 'Reported for review' });
  }

  async function addAuditLog(action, target, details = '') {
    const user = getCurrentUser();
    const db = getDb();
    db.auditLogs = db.auditLogs || [];
    const entry = {
      id: `audit-${Date.now()}`,
      actor: user ? user.fullName : 'Platform Admin',
      action,
      target,
      details,
      timestamp: new Date().toISOString()
    };
    db.auditLogs.unshift(entry);
    saveDb(db);
    await apiCall('/api/audit', 'POST', entry).catch(() => null);
    return entry;
  }

  async function recordAssessment(userId, result) {
    const db = getDb();
    const idx = db.users.findIndex(u => u.id === userId);
    if (idx === -1) return null;
    const p = db.users[idx].profile || {};
    const existing = Array.isArray(p.assessments) ? p.assessments : [];
    const filtered = existing.filter(a => a.track !== result.track);
    filtered.unshift({ ...result, completedAt: new Date().toISOString() });
    return updateProfile(userId, { profile: { ...p, assessments: filtered } });
  }

  async function updateApplicationStatus(applicationId, status) {
    const db = getDb();
    const idx = db.applications.findIndex(a => a.id === applicationId);
    if (idx === -1) throw new Error('Application not found');
    db.applications[idx].status = status;
    db.applications[idx].updatedAt = new Date().toISOString();
    saveDb(db);
    await apiCall(`/api/applications/${applicationId}`, 'PATCH', { status }).catch(() => null);
    return db.applications[idx];
  }

  function checkInterviewClash(date, time, excludeId = null) {
    if (!date || !time) return null;
    const db = getDb();
    return db.interviews.find(i =>
      i.id !== excludeId &&
      i.status !== 'Cancelled' &&
      i.date === date &&
      i.time === time
    ) || null;
  }

  async function scheduleInterview(payload) {
    const user = getCurrentUser();
    const db = getDb();
    const interview = {
      id: `int-${Date.now()}`,
      applicationId: payload.applicationId || '',
      recruiterId: user ? user.id : 'user-recruiter',
      candidateId: payload.candidateId,
      candidateName: payload.candidateName,
      jobTitle: payload.jobTitle || 'Role Interview',
      companyName: payload.companyName || 'SmartHire Partner',
      date: payload.date,
      time: payload.time,
      type: payload.type || 'Video',
      meetingLink: payload.meetingLink || 'https://meet.smarthire.dev/room',
      interviewer: payload.interviewer || 'Hiring Panel',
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
    saveDb(db);
    await apiCall('/api/interviews', 'POST', interview).catch(() => null);
    return interview;
  }

  async function updateInterview(interviewId, updates) {
    const db = getDb();
    const idx = db.interviews.findIndex(i => i.id === interviewId);
    if (idx === -1) throw new Error('Interview not found');
    db.interviews[idx] = { ...db.interviews[idx], ...updates };
    saveDb(db);
    await apiCall(`/api/interviews/${interviewId}`, 'PATCH', updates).catch(() => null);
    return db.interviews[idx];
  }

  async function updateUserAdmin(userId, updates) {
    const db = getDb();
    const idx = db.users.findIndex(u => u.id === userId);
    if (idx === -1) throw new Error('User not found');
    db.users[idx] = { ...db.users[idx], ...updates };
    saveDb(db);
    await apiCall(`/api/admin/users/${userId}`, 'PATCH', updates).catch(() => null);
    return db.users[idx];
  }

  async function updateCompanyAdmin(companyId, updates) {
    const db = getDb();
    const idx = db.companies.findIndex(c => c.id === companyId);
    if (idx === -1) throw new Error('Company not found');
    db.companies[idx] = { ...db.companies[idx], ...updates };
    saveDb(db);
    await apiCall(`/api/admin/companies/${companyId}`, 'PATCH', updates).catch(() => null);
    return db.companies[idx];
  }

  async function resetDemoData() {
    const fresh = clone(DEFAULT_DB);
    saveDb(fresh);
    await apiCall('/api/reset', 'POST', {}).catch(() => null);
    return fresh;
  }

  window.SmartHireStore = {
    initStore,
    getDb,
    saveDb,
    getSession,
    setSession,
    getCurrentUser,
    login,
    quickLogin,
    register,
    forgotPassword,
    logout,
    getProfileCompletion,
    getApprovedJobs,
    getRecommendedJobs,
    updateProfile,
    toggleSaveJob,
    isJobSaved,
    applyToJob,
    createJob,
    updateJob,
    updateJobStatus,
    flagJob,
    addAuditLog,
    recordAssessment,
    updateApplicationStatus,
    checkInterviewClash,
    scheduleInterview,
    updateInterview,
    updateUserAdmin,
    updateCompanyAdmin,
    resetDemoData,
    isApiOnline: () => apiOnline,
    onSync: (cb) => {
      if (channel) channel.addEventListener('message', cb);
      window.addEventListener('storage', (e) => {
        if (e.key === DB_KEY) cb();
      });
    }
  };
})();
