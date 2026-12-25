(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['recruiter']);
  if (!guard) return;
  if (guard.unauthorized) {
    window.location.href = window.SmartHireUI.getDashboardPath(guard.user.role);
    return;
  }

  const { escapeHtml, statusBadgeClass, showToast, openModal, openResumePreview, renderPortalSidebar, renderAvatar } = window.SmartHireUI;
  renderPortalSidebar('recruiter', 'applicants');
  renderAvatar(window.SmartHireStore.getCurrentUser());

  let selectedAppId = null;
  let searchQuery = '';
  let statusFilter = 'All';
  let skillFilter = '';
  let locFilter = '';
  let expFilter = 'All';
  const compareIds = new Set();

  function getEnrichedApps() {
    const db = window.SmartHireStore.getDb();
    return db.applications.map(app => {
      const candidate = db.users.find(u => u.id === app.candidateId) || { fullName: 'Candidate', profile: {} };
      const job = db.jobs.find(j => j.id === app.jobId) || { title: 'Role', companyName: 'Company' };
      return { app, candidate, job };
    });
  }

  function renderDetailPanel(items) {
    const panel = document.getElementById('applicant-detail-panel');
    const selected = items.find(x => x.app.id === selectedAppId) || items[0];
    if (!selected) {
      panel.innerHTML = `<p class="caption" style="margin:0;">Select an applicant to view details.</p>`;
      return;
    }
    selectedAppId = selected.app.id;
    const { app, candidate, job } = selected;
    const p = candidate.profile || {};
    const skills = p.skills || [];
    const fit = window.SmartHireAI.scoreCandidateForJob(candidate, job);

    panel.innerHTML = `
      <div class="ai-card-header" style="margin-bottom:4px;">
        <h2 style="margin:0;">${escapeHtml(candidate.fullName)}</h2>
        <span class="badge ${fit.badgeClass}">${fit.score}% Role Fit</span>
      </div>
      <div class="caption" style="margin-bottom:12px;">${escapeHtml(p.education || 'Graduate')} - ${escapeHtml(p.experience || 'Fresher')} • ${escapeHtml(job.title)}</div>

      <div class="skills-row" style="margin-bottom:20px;">
        ${skills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('') || '<span class="caption">No skills listed</span>'}
      </div>

      <button type="button" class="btn btn-success btn-block" id="detail-shortlist-btn" style="margin-bottom:10px;">Shortlist</button>
      <button type="button" class="btn btn-danger btn-block" id="detail-reject-btn" style="margin-bottom:16px;">Reject</button>

      <div class="form-group" style="margin-bottom:0;">
        <label for="detail-status-select" class="form-label">Update status</label>
        <select id="detail-status-select" class="select">
          ${['Applied', 'Under review', 'Shortlisted', 'Interview', 'Selected', 'Rejected'].map(st => `
            <option value="${st}" ${app.status === st ? 'selected' : ''}>${st}</option>
          `).join('')}
        </select>
      </div>
    `;

    document.getElementById('detail-shortlist-btn').addEventListener('click', async () => {
      await window.SmartHireStore.updateApplicationStatus(app.id, 'Shortlisted');
      showToast(`${candidate.fullName} shortlisted`, 'success');
      render();
    });

    document.getElementById('detail-reject-btn').addEventListener('click', () => {
      openModal({
        title: 'Confirm Rejection',
        bodyHtml: `<p style="margin:0;">Are you sure you want to reject <strong>${escapeHtml(candidate.fullName)}</strong> for <strong>${escapeHtml(job.title)}</strong>? The candidate will see the Rejected status on their tracker.</p>`,
        actionsHtml: `
          <button type="button" class="btn btn-ghost" id="cancel-reject">Cancel</button>
          <button type="button" class="btn btn-danger" id="confirm-reject">Confirm Reject</button>
        `,
        onMount: (card, close) => {
          card.querySelector('#cancel-reject').addEventListener('click', close);
          card.querySelector('#confirm-reject').addEventListener('click', async () => {
            await window.SmartHireStore.updateApplicationStatus(app.id, 'Rejected');
            close();
            showToast(`${candidate.fullName} marked as Rejected`, 'danger');
            render();
          });
        }
      });
    });

    document.getElementById('detail-status-select').addEventListener('change', async (e) => {
      const nextStatus = e.target.value;
      await window.SmartHireStore.updateApplicationStatus(app.id, nextStatus);
      showToast(`Status updated to ${nextStatus}`, 'success');
      render();
    });
  }

  function render() {
    let items = getEnrichedApps();
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      items = items.filter(({ candidate, job }) =>
        candidate.fullName.toLowerCase().includes(q) ||
        job.title.toLowerCase().includes(q) ||
        ((candidate.profile && candidate.profile.education) || '').toLowerCase().includes(q) ||
        ((candidate.profile && candidate.profile.skills) || []).some(s => s.toLowerCase().includes(q))
      );
    }
    if (statusFilter !== 'All') {
      items = items.filter(({ app }) => app.status === statusFilter);
    }
    if (skillFilter.trim()) {
      const sf = skillFilter.trim().toLowerCase();
      items = items.filter(({ candidate }) =>
        ((candidate.profile && candidate.profile.skills) || []).some(s => s.toLowerCase().includes(sf))
      );
    }
    if (locFilter.trim()) {
      const lf = locFilter.trim().toLowerCase();
      items = items.filter(({ candidate }) =>
        ((candidate.profile && candidate.profile.location) || '').toLowerCase().includes(lf)
      );
    }
    if (expFilter !== 'All') {
      items = items.filter(({ candidate }) =>
        ((candidate.profile && candidate.profile.experience) || '').toLowerCase().includes(expFilter.toLowerCase())
      );
    }

    const compareBtn = document.getElementById('compare-selected-btn');
    if (compareBtn) compareBtn.textContent = `Compare Selected (${compareIds.size})`;

    if (!items.some(x => x.app.id === selectedAppId)) {
      selectedAppId = items[0] ? items[0].app.id : null;
    }

    const tbody = document.getElementById('applicants-tbody');
    if (items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="caption">No applicants match your search or filter.</td></tr>`;
    } else {
      tbody.innerHTML = items.map(({ app, candidate, job }) => {
        const fit = window.SmartHireAI.scoreCandidateForJob(candidate, job);
        const p = candidate.profile || {};
        return `
        <tr class="clickable-row ${app.id === selectedAppId ? 'selected-row' : ''}" data-app-id="${app.id}">
          <td>
            <input type="checkbox" class="compare-cb" data-compare-id="${app.id}" ${compareIds.has(app.id) ? 'checked' : ''} aria-label="Compare ${escapeHtml(candidate.fullName)}" />
          </td>
          <td>
            <strong>${escapeHtml(candidate.fullName)}</strong>
            <div class="caption">${escapeHtml(job.title)} • ${escapeHtml(p.location || 'India')} • <span style="color:var(--primary);font-weight:600;">${fit.score}% fit</span></div>
          </td>
          <td>
            <button type="button" class="link-btn view-pdf-btn" data-cand-id="${candidate.id}">View PDF</button>
          </td>
          <td><span class="badge ${statusBadgeClass(app.status)}">${escapeHtml(app.status)}</span></td>
        </tr>
      `;
      }).join('');

      tbody.querySelectorAll('input.compare-cb').forEach(cb => {
        cb.addEventListener('click', (e) => e.stopPropagation());
        cb.addEventListener('change', () => {
          const cid = cb.getAttribute('data-compare-id');
          if (cb.checked) compareIds.add(cid);
          else compareIds.delete(cid);
          if (compareBtn) compareBtn.textContent = `Compare Selected (${compareIds.size})`;
        });
      });

      tbody.querySelectorAll('tr[data-app-id]').forEach(row => {
        row.addEventListener('click', (e) => {
          if (e.target.classList.contains('view-pdf-btn') || e.target.classList.contains('compare-cb')) return;
          selectedAppId = row.getAttribute('data-app-id');
          render();
        });
      });

      tbody.querySelectorAll('.view-pdf-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const db = window.SmartHireStore.getDb();
          const cand = db.users.find(u => u.id === btn.getAttribute('data-cand-id'));
          if (cand) openResumePreview(cand.fullName, cand.profile || {});
        });
      });
    }

    renderDetailPanel(items);
  }

  document.getElementById('app-search-input').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    render();
  });
  document.getElementById('app-status-filter').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    render();
  });
  document.getElementById('app-skill-filter').addEventListener('input', (e) => {
    skillFilter = e.target.value;
    render();
  });
  document.getElementById('app-loc-filter').addEventListener('input', (e) => {
    locFilter = e.target.value;
    render();
  });
  document.getElementById('app-exp-filter').addEventListener('change', (e) => {
    expFilter = e.target.value;
    render();
  });

  document.getElementById('compare-selected-btn').addEventListener('click', () => {
    const all = getEnrichedApps();
    const chosen = all.filter(x => compareIds.has(x.app.id));
    if (chosen.length < 2) {
      showToast('Select at least 2 applicants to compare side by side.', 'warning');
      return;
    }
    openModal({
      title: 'Candidate Qualification Comparison',
      bodyHtml: `
        <p class="caption" style="margin-top:0;">Comparing job-related skills, experience, and education consistently.</p>
        <div class="table-wrap" style="margin-bottom:0;">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Role Fit</th>
                <th>Education</th>
                <th>Experience</th>
                <th>Matched Skills</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${chosen.map(({ app, candidate, job }) => {
                const fit = window.SmartHireAI.scoreCandidateForJob(candidate, job);
                const p = candidate.profile || {};
                return `
                  <tr>
                    <td><strong>${escapeHtml(candidate.fullName)}</strong><div class="caption">${escapeHtml(job.title)}</div></td>
                    <td><span class="badge ${fit.badgeClass}">${fit.score}%</span></td>
                    <td>${escapeHtml(p.education || '—')}</td>
                    <td>${escapeHtml(p.experience || '—')}</td>
                    <td>${escapeHtml(fit.matchedSkills.join(', ') || 'None')}</td>
                    <td><span class="badge ${statusBadgeClass(app.status)}">${escapeHtml(app.status)}</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `,
      actionsHtml: '<button type="button" class="btn btn-primary" id="cmp-close">Close</button>',
      onMount: (c, close) => c.querySelector('#cmp-close').addEventListener('click', close)
    });
  });

  render();
  window.SmartHireStore.onSync(render);
})();
