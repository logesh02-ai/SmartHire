(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['candidate']);
  if (!guard) return;
  if (guard.unauthorized) {
    window.location.href = window.SmartHireUI.getDashboardPath(guard.user.role);
    return;
  }

  const { escapeHtml, statusBadgeClass, renderPortalSidebar, renderAvatar, openModal, formatInterviewDate } = window.SmartHireUI;
  renderPortalSidebar('candidate', 'dashboard');

  function render() {
    const user = window.SmartHireStore.getCurrentUser();
    if (!user) return;
    renderAvatar(user);
    document.getElementById('welcome-heading').textContent = `Welcome back, ${user.fullName}`;

    const db = window.SmartHireStore.getDb();
    const myApps = db.applications.filter(a => a.candidateId === user.id);
    const shortlistedCount = myApps.filter(a => a.status === 'Shortlisted' || a.status === 'Selected').length;
    const myInterviews = db.interviews.filter(i => i.candidateId === user.id && i.status !== 'Cancelled');
    const completion = window.SmartHireStore.getProfileCompletion(user);

    const hintEl = document.getElementById('profile-missing-hint');
    if (completion.missing.length > 0) {
      hintEl.innerHTML = `Missing profile sections: <strong>${escapeHtml(completion.missing.slice(0, 3).join(', '))}</strong> — <a href="candidate-profile.html" class="link-btn">Complete profile →</a>`;
    } else {
      hintEl.innerHTML = `<span style="color:var(--success);font-weight:600;">Profile 100% complete</span> — your skill recommendations are active.`;
    }

    document.getElementById('candidate-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Applied</div><div class="kpi-value">${myApps.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Shortlisted</div><div class="kpi-value">${shortlistedCount}</div></div>
      <div class="kpi-card"><div class="kpi-label">Interviews</div><div class="kpi-value">${myInterviews.length}</div></div>
      <a href="candidate-profile.html" class="kpi-card" style="display:block;">
        <div class="kpi-label">Profile complete</div>
        <div class="kpi-value">${completion.percent}%</div>
      </a>
    `;

    const tbody = document.getElementById('candidate-apps-tbody');
    if (myApps.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" class="caption">No applications yet. <a href="jobs.html" class="link-btn">Browse open roles</a></td></tr>`;
    } else {
      tbody.innerHTML = myApps.slice(0, 5).map(app => {
        const job = db.jobs.find(j => j.id === app.jobId) || { title: 'Role', companyName: 'Company' };
        return `
          <tr class="clickable-row" onclick="window.location.href='applications.html'">
            <td><strong>${escapeHtml(job.title)}</strong></td>
            <td>${escapeHtml(job.companyName)}</td>
            <td><span class="badge ${statusBadgeClass(app.status)}">${escapeHtml(app.status)}</span></td>
          </tr>
        `;
      }).join('');
    }

    const intCard = document.getElementById('upcoming-interviews-card');
    if (myInterviews.length === 0) {
      intCard.innerHTML = `
        <h3>Upcoming interviews</h3>
        <p class="caption" style="margin:8px 0 0;">No upcoming interviews scheduled yet.</p>
      `;
    } else {
      const next = myInterviews[0];
      intCard.innerHTML = `
        <h3>Upcoming interviews</h3>
        <div style="margin:12px 0 6px;font-weight:600;">${escapeHtml(next.companyName)} - ${escapeHtml(formatInterviewDate(next.date, next.time))}</div>
        <div class="caption" style="margin-bottom:16px;">${escapeHtml(next.type)} call • ${escapeHtml(next.jobTitle)}</div>
        <button type="button" class="btn btn-primary btn-block" id="view-interview-details-btn">View details</button>
      `;
      document.getElementById('view-interview-details-btn').addEventListener('click', () => {
        const job = db.jobs.find(j => j.title === next.jobTitle) || db.jobs[0];
        const prep = window.SmartHireAI.getInterviewPrepPlan(next, job);
        openModal({
          title: 'Interview Details & Prep Model',
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:10px;font-size:15px;margin-bottom:16px;">
              <div><strong>Role:</strong> ${escapeHtml(next.jobTitle)} (${escapeHtml(next.companyName)})</div>
              <div><strong>When:</strong> ${escapeHtml(formatInterviewDate(next.date, next.time))}</div>
              <div><strong>Format:</strong> ${escapeHtml(next.type)}</div>
              <div><strong>Status:</strong> <span class="badge ${statusBadgeClass(next.status)}">${escapeHtml(next.status)}</span></div>
              <div><strong>Meeting link / venue:</strong> <span style="color:var(--primary);word-break:break-all;">${escapeHtml(next.meetingLink)}</span></div>
            </div>
            <div class="ai-metric-box" style="background:var(--hero-surface);">
              <strong style="display:block;margin-bottom:8px;">AI Interview Prep Checklist</strong>
              <ul style="margin:0;padding-left:18px;font-size:14px;display:flex;flex-direction:column;gap:6px;">
                ${prep.topics.slice(0, 3).map(t => `<li>${escapeHtml(t)}</li>`).join('')}
                ${prep.checklist.map(c => `<li>${escapeHtml(c)}</li>`).join('')}
              </ul>
            </div>
          `,
          actionsHtml: '<button type="button" class="btn btn-primary" id="close-int-modal">Close</button>',
          onMount: (c, close) => c.querySelector('#close-int-modal').addEventListener('click', close)
        });
      });
    }

    const recs = window.SmartHireStore.getRecommendedJobs(user, 3);
    const recGrid = document.getElementById('recommended-jobs-grid');
    recGrid.innerHTML = recs.map(job => {
      const match = window.SmartHireAI.scoreCandidateForJob(user, job);
      return `
        <div class="job-card" data-open-job="${encodeURIComponent(job.id)}">
          <div class="ai-card-header">
            <h3 class="job-title">${escapeHtml(job.title)}</h3>
            <span class="badge ${match.badgeClass}">${match.score}% match</span>
          </div>
          <div class="job-meta">${escapeHtml(job.companyName)} - ${escapeHtml(job.location)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span class="badge badge-primary">${escapeHtml(job.employmentType)}</span>
            <button type="button" class="link-btn" data-analyze-job="${escapeHtml(job.id)}">Match breakdown</button>
          </div>
          <div class="job-salary">Rs ${escapeHtml(job.salaryMin)}-${escapeHtml(job.salaryMax)} LPA</div>
        </div>
      `;
    }).join('');

    recGrid.querySelectorAll('.job-card[data-open-job]').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button[data-analyze-job]')) return;
        window.location.href = `job-details.html?id=${card.getAttribute('data-open-job')}`;
      });
    });

    recGrid.querySelectorAll('button[data-analyze-job]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const jid = btn.getAttribute('data-analyze-job');
        const targetJob = db.jobs.find(j => j.id === jid);
        if (targetJob) window.SmartHireAI.openJobMatchModal(user, targetJob, render);
      });
    });

    const aiModelBtn = document.getElementById('open-ai-model-btn');
    if (aiModelBtn) {
      aiModelBtn.onclick = () => window.SmartHireAI.openCareerModelModal(user, render);
    }
    const quizBtn = document.getElementById('open-skill-quiz-btn');
    if (quizBtn) {
      quizBtn.onclick = () => window.SmartHireAI.openSkillAssessmentModal(user, render);
    }
    const prepBtn = document.getElementById('open-interview-prep-btn');
    if (prepBtn) {
      prepBtn.onclick = () => window.SmartHireAI.openInterviewPracticeModal(user);
    }

    const savedIds = (db.savedJobs && db.savedJobs[user.id]) || [];
    const savedJobs = db.jobs.filter(j => savedIds.includes(j.id) && j.status === 'Approved');
    const savedGrid = document.getElementById('saved-jobs-section');
    if (savedGrid) {
      savedGrid.innerHTML = savedJobs.length
        ? savedJobs.map(job => `
            <a href="job-details.html?id=${encodeURIComponent(job.id)}" class="job-card">
              <div class="ai-card-header">
                <h3 class="job-title">${escapeHtml(job.title)}</h3>
                <span class="badge badge-primary">Saved</span>
              </div>
              <div class="job-meta">${escapeHtml(job.companyName)} - ${escapeHtml(job.location)}</div>
              <div class="job-salary">Rs ${escapeHtml(job.salaryMin)}-${escapeHtml(job.salaryMax)} LPA</div>
            </a>
          `).join('')
        : `<div class="card" style="grid-column:1 / -1;"><span class="caption">No saved jobs yet. Bookmark roles from Find Jobs or Job Details to revisit them here.</span></div>`;
    }

    const assessBox = document.getElementById('verified-assessments-box');
    const assessments = (user.profile && user.profile.assessments) || [];
    if (assessBox) {
      assessBox.innerHTML = assessments.length
        ? `<div class="card"><h3 style="margin-bottom:8px;">Skill Assessment Results</h3><div class="skills-row">${assessments.map(a => `<span class="badge ${a.passed ? 'badge-success' : 'badge-warning'}">${escapeHtml(a.track)}: ${a.score}% ${a.passed ? '✓' : ''}</span>`).join('')}</div></div>`
        : '';
    }
  }

  render();
  window.SmartHireStore.onSync(render);
})();
