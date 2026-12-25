(async function () {
  await window.SmartHireStore.initStore();
  window.SmartHireUI.renderPublicHeader('jobs');
  window.SmartHireUI.renderPublicFooter();

  const { escapeHtml, showToast, openModal } = window.SmartHireUI;
  const params = new URLSearchParams(window.location.search);
  const jobId = params.get('id');

  function render() {
    const db = window.SmartHireStore.getDb();
    const job = db.jobs.find(j => j.id === jobId) || db.jobs.find(j => j.status === 'Approved');
    const container = document.getElementById('job-details-container');

    if (!job) {
      container.innerHTML = `<div class="card"><h2>Job not found</h2><p class="caption">This job posting is unavailable.</p><a href="jobs.html" class="btn btn-primary">Browse Jobs</a></div>`;
      return;
    }

    const company = db.companies.find(c => c.id === job.companyId || c.name === job.companyName) || {
      name: job.companyName,
      industry: 'Technology company',
      headquarters: job.location
    };

    const user = window.SmartHireStore.getCurrentUser();
    const existingApp = user ? db.applications.find(a => a.jobId === job.id && a.candidateId === user.id) : null;
    const saved = window.SmartHireStore.isJobSaved(job.id);
    const descLines = String(job.description || '').split('\n').filter(Boolean);

    container.innerHTML = `
      <div class="details-layout">
        <article class="card">
          <h1>${escapeHtml(job.title)}</h1>
          <p class="job-meta" style="margin-bottom:24px;">
            ${escapeHtml(job.companyName)} - ${escapeHtml(job.location)} - ${escapeHtml(job.employmentType)} - Rs ${escapeHtml(job.salaryMin)}-${escapeHtml(job.salaryMax)} LPA
          </p>

          <h3>Job description</h3>
          <div style="margin-bottom:24px;color:var(--text);">
            ${descLines.map(line => `<p style="margin:0 0 8px;">${escapeHtml(line)}</p>`).join('')}
          </div>

          <h3>Experience</h3>
          <p style="margin:0 0 24px;">${escapeHtml(job.experienceReq || job.experienceLevel)}</p>

          <h3>Required skills</h3>
          <div class="skills-row">
            ${(job.skills || []).map(skill => `<span class="skill-chip">${escapeHtml(skill)}</span>`).join('')}
          </div>
        </article>

        <aside style="display:flex;flex-direction:column;gap:16px;">
          <div class="card">
            ${existingApp ? `
              <div class="alert alert-success" style="margin-bottom:12px;">Applied • Status: <strong>${escapeHtml(existingApp.status)}</strong></div>
              <a href="applications.html" class="btn btn-primary btn-block" style="margin-bottom:12px;">Track Application</a>
            ` : `
              <button type="button" class="btn btn-primary btn-block" id="apply-now-btn" style="margin-bottom:12px;">Apply Now</button>
            `}
            <button type="button" class="btn btn-outline btn-block" id="save-job-btn">${saved ? 'Saved ✓' : 'Save job'}</button>
          </div>

          <div class="card">
            <h3 style="margin-bottom:12px;">About the company</h3>
            <p class="job-meta" style="margin:0 0 8px;">${escapeHtml(company.industry)}</p>
            <p class="job-meta" style="margin:0 0 12px;">Head office: ${escapeHtml(company.headquarters)}</p>
            <a href="jobs.html?company=${encodeURIComponent(job.companyName)}" class="link-btn">See all openings</a>
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);">
              <button type="button" class="link-btn" id="report-job-btn" style="color:var(--text-muted);font-size:13px;">Report / flag listing</button>
            </div>
          </div>

          ${user && user.role === 'candidate' ? (() => {
            const m = window.SmartHireAI.scoreCandidateForJob(user, job);
            return `
              <div class="card" style="background:var(--hero-surface);">
                <div class="ai-card-header" style="margin-bottom:8px;">
                  <h3 style="margin:0;">AI Match Score</h3>
                  <span class="badge ${m.badgeClass}">${m.score}%</span>
                </div>
                <p class="caption" style="margin:0 0 12px;">${m.matchedSkills.length} of ${(job.skills || []).length} required skills matched.</p>
                <button type="button" class="btn btn-outline btn-block" id="analyze-job-match-btn">Analyze Match &amp; Skills</button>
              </div>
            `;
          })() : ''}
        </aside>
      </div>
    `;

    const applyBtn = document.getElementById('apply-now-btn');
    if (applyBtn) {
      applyBtn.addEventListener('click', async () => {
        const currentUser = window.SmartHireStore.getCurrentUser();
        if (!currentUser) {
          const returnUrl = encodeURIComponent(`job-details.html?id=${job.id}&autoApply=1`);
          window.location.href = `auth.html?mode=login&role=candidate&returnUrl=${returnUrl}`;
          return;
        }
        if (currentUser.role !== 'candidate') {
          showToast('Please log in with a Candidate account to apply.', 'warning');
          return;
        }
        const profile = currentUser.profile || {};
        openModal({
          title: `Apply for ${job.title}`,
          bodyHtml: `
            <p style="margin-top:0;">Submitting your application to <strong>${escapeHtml(job.companyName)}</strong>.</p>
            <div style="background:var(--surface);padding:14px;border-radius:8px;font-size:14px;">
              <div><strong>Candidate:</strong> ${escapeHtml(currentUser.fullName)}</div>
              <div><strong>Email:</strong> ${escapeHtml(currentUser.email)}</div>
              <div><strong>Resume:</strong> ${escapeHtml(profile.resumeName || 'Not uploaded yet (recommended in My Profile)')}</div>
            </div>
          `,
          actionsHtml: `
            <button type="button" class="btn btn-ghost" id="cancel-apply">Cancel</button>
            <button type="button" class="btn btn-primary" id="confirm-apply">Submit Application</button>
          `,
          onMount: (card, close) => {
            card.querySelector('#cancel-apply').addEventListener('click', close);
            card.querySelector('#confirm-apply').addEventListener('click', async () => {
              await window.SmartHireStore.applyToJob(job.id);
              close();
              showToast('Application submitted! Track progress in Applications.', 'success');
              render();
            });
          }
        });
      });
    }

    const saveBtn = document.getElementById('save-job-btn');
    saveBtn.addEventListener('click', async () => {
      try {
        const nowSaved = await window.SmartHireStore.toggleSaveJob(job.id);
        showToast(nowSaved ? 'Job saved to your list' : 'Removed from saved jobs', 'success');
        render();
      } catch (err) {
        if (err.message === 'AUTH_REQUIRED') {
          const returnUrl = encodeURIComponent(`job-details.html?id=${job.id}`);
          window.location.href = `auth.html?mode=login&role=candidate&returnUrl=${returnUrl}`;
        }
      }
    });

    const matchBtn = document.getElementById('analyze-job-match-btn');
    if (matchBtn && user) {
      matchBtn.addEventListener('click', () => {
        window.SmartHireAI.openJobMatchModal(user, job, render);
      });
    }

    const reportBtn = document.getElementById('report-job-btn');
    if (reportBtn) {
      reportBtn.addEventListener('click', () => {
        openModal({
          title: 'Report Job Listing',
          bodyHtml: `
            <p class="caption" style="margin-top:0;">Flag this posting for administrator moderation.</p>
            <div class="form-group" style="margin-bottom:0;">
              <label for="flag-reason-input" class="form-label">Reason</label>
              <input type="text" id="flag-reason-input" class="input" placeholder="e.g. Misleading salary or outdated vacancy" />
            </div>
          `,
          actionsHtml: `
            <button type="button" class="btn btn-ghost" id="flag-cancel">Cancel</button>
            <button type="button" class="btn btn-danger" id="flag-submit">Submit Report</button>
          `,
          onMount: (card, close) => {
            card.querySelector('#flag-cancel').addEventListener('click', close);
            card.querySelector('#flag-submit').addEventListener('click', async () => {
              const reason = card.querySelector('#flag-reason-input').value.trim() || 'Flagged by visitor';
              await window.SmartHireStore.flagJob(job.id, reason);
              close();
              showToast('Job flagged for Admin review', 'warning');
            });
          }
        });
      });
    }
  }

  render();

  if (params.get('autoApply') === '1') {
    const user = window.SmartHireStore.getCurrentUser();
    if (user && user.role === 'candidate') {
      const btn = document.getElementById('apply-now-btn');
      if (btn) btn.click();
    }
  }

  window.SmartHireStore.onSync(render);
})();
