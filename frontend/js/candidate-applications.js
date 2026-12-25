(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['candidate']);
  if (!guard) return;
  if (guard.unauthorized) {
    window.location.href = window.SmartHireUI.getDashboardPath(guard.user.role);
    return;
  }

  const { escapeHtml, renderPortalSidebar, renderAvatar } = window.SmartHireUI;
  renderPortalSidebar('candidate', 'applications');

  const STAGES = ['Applied', 'Under review', 'Shortlisted', 'Interview', 'Selected'];

  function render() {
    const user = window.SmartHireStore.getCurrentUser();
    if (!user) return;
    renderAvatar(user);

    const db = window.SmartHireStore.getDb();
    const myApps = db.applications.filter(a => a.candidateId === user.id);
    const container = document.getElementById('applications-tracker-list');

    if (myApps.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align:center;padding:40px 24px;">
          <h3>No applications submitted yet</h3>
          <p class="caption" style="margin-bottom:16px;">Explore open positions and apply to track your hiring stages here.</p>
          <a href="jobs.html" class="btn btn-primary">Find Jobs</a>
        </div>
      `;
      return;
    }

    container.innerHTML = myApps.map(app => {
      const job = db.jobs.find(j => j.id === app.jobId) || { title: 'Position', companyName: 'Company' };
      const isRejected = app.status === 'Rejected';
      const steps = isRejected ? ['Applied', 'Under review', 'Rejected'] : STAGES;
      const activeIdx = isRejected ? 2 : Math.max(0, STAGES.indexOf(app.status));

      const stepperHtml = steps.map((label, idx) => {
        let cls = '';
        if (isRejected) {
          cls = idx === 2 ? 'rejected' : 'done';
        } else {
          if (idx < activeIdx) cls = 'done';
          else if (idx === activeIdx) cls = 'current';
        }
        return `
          <div class="step-item ${cls}">
            <div class="step-dot"></div>
            <div class="step-label">${escapeHtml(label)}</div>
          </div>
        `;
      }).join('');

      const similarKeyword = encodeURIComponent(job.title.split(' ')[0] || '');
      const rejectedFooter = isRejected
        ? `<div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
            <span class="caption" style="color:var(--danger);">This application did not move forward.</span>
            <a href="jobs.html?q=${similarKeyword}" class="link-btn">Find similar jobs →</a>
          </div>`
        : '';

      return `
        <article class="tracker-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <h3 style="margin:0;">${escapeHtml(job.title)} - ${escapeHtml(job.companyName)}</h3>
            <a href="job-details.html?id=${encodeURIComponent(job.id)}" class="link-btn">View job</a>
          </div>
          <div class="stepper">${stepperHtml}</div>
          ${rejectedFooter}
        </article>
      `;
    }).join('');
  }

  render();
  window.SmartHireStore.onSync(render);
})();
