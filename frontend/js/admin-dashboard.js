(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['admin']);
  if (!guard) return;

  const { escapeHtml, statusBadgeClass, showToast, openModal, renderPortalSidebar, renderAvatar, getDashboardPath } = window.SmartHireUI;

  if (guard.unauthorized) {
    document.body.innerHTML = `
      <main class="container" style="padding:64px 24px;max-width:600px;">
        <div class="card">
          <h1>Access restricted</h1>
          <p style="color:var(--text-muted);">Only the <strong>admin</strong> role can open the Admin dashboard. You are currently signed in as <strong>${escapeHtml(guard.user.role)}</strong>.</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px;">
            <a href="${getDashboardPath(guard.user.role)}" class="btn btn-primary">Go to my dashboard</a>
            <a href="auth.html?mode=login&role=admin" class="btn btn-outline">Sign in as Admin</a>
          </div>
        </div>
      </main>
    `;
    return;
  }

  let activeSection = 'dashboard';

  renderPortalSidebar('admin', 'dashboard', (key, e) => {
    e.preventDefault();
    activeSection = key;
    updateVisibleSections();
  });

  function updateVisibleSections() {
    const approvals = document.getElementById('approvals-section');
    const usersSec = document.getElementById('users-section');
    const companiesSec = document.getElementById('companies-section');
    const appsSec = document.getElementById('applications-section');

    approvals.style.display = (activeSection === 'dashboard' || activeSection === 'approvals') ? 'block' : 'none';
    usersSec.style.display = (activeSection === 'dashboard' || activeSection === 'users') ? 'block' : 'none';
    companiesSec.style.display = activeSection === 'companies' ? 'block' : 'none';
    appsSec.style.display = activeSection === 'applications' ? 'block' : 'none';
  }

  function render() {
    const user = window.SmartHireStore.getCurrentUser();
    if (!user) return;
    renderAvatar(user);

    const db = window.SmartHireStore.getDb();
    const activeJobs = db.jobs.filter(j => j.status === 'Approved').length;

    document.getElementById('admin-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Users</div><div class="kpi-value">${db.users.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Companies</div><div class="kpi-value">${db.companies.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Active jobs</div><div class="kpi-value">${activeJobs}</div></div>
      <div class="kpi-card"><div class="kpi-label">Applications</div><div class="kpi-value">${db.applications.length}</div></div>
    `;

    // Job Approvals queue (Pending first, then recent Approved/Rejected)
    const sortedJobs = [...db.jobs].sort((a, b) => (a.status === 'Pending' ? -1 : 1) - (b.status === 'Pending' ? -1 : 1));
    document.getElementById('admin-jobs-tbody').innerHTML = sortedJobs.map(job => `
      <tr>
        <td><strong>${escapeHtml(job.title)}</strong></td>
        <td>${escapeHtml(job.companyName)}</td>
        <td><span class="badge ${statusBadgeClass(job.status)}">${escapeHtml(job.status)}</span></td>
        <td>
          <button type="button" class="link-btn" style="color:var(--success);" data-approve-job="${job.id}">Approve</button>
          <span style="color:var(--text-muted);margin:0 6px;">|</span>
          <button type="button" class="link-btn" style="color:var(--danger);" data-reject-job="${job.id}">Reject</button>
        </td>
      </tr>
    `).join('');

    document.querySelectorAll('button[data-approve-job]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await window.SmartHireStore.updateJobStatus(btn.getAttribute('data-approve-job'), 'Approved');
        showToast('Job approved and now live on Job Listings!', 'success');
        render();
      });
    });

    document.querySelectorAll('button[data-reject-job]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await window.SmartHireStore.updateJobStatus(btn.getAttribute('data-reject-job'), 'Rejected');
        showToast('Job posting rejected', 'danger');
        render();
      });
    });

    // Combined Users & Companies table
    const entities = [
      ...db.users.filter(u => u.role !== 'admin').map(u => ({
        kind: 'user',
        id: u.id,
        name: u.fullName,
        role: u.role.charAt(0).toUpperCase() + u.role.slice(1),
        status: u.status,
        raw: u
      })),
      ...db.companies.map(c => ({
        kind: 'company',
        id: c.id,
        name: c.name,
        role: 'Company',
        status: c.status,
        raw: c
      }))
    ];

    document.getElementById('admin-entities-tbody').innerHTML = entities.map(ent => `
      <tr>
        <td><strong>${escapeHtml(ent.name)}</strong></td>
        <td>${escapeHtml(ent.role)}</td>
        <td><span class="badge ${statusBadgeClass(ent.status)}">${escapeHtml(ent.status)}</span></td>
        <td>
          ${ent.status === 'Pending'
            ? `<button type="button" class="link-btn" data-review-ent="${ent.kind}:${ent.id}">Review</button>`
            : `
              <button type="button" class="link-btn" data-edit-ent="${ent.kind}:${ent.id}">Edit</button>
              <span style="color:var(--text-muted);margin:0 6px;">|</span>
              <button type="button" class="link-btn" style="color:${ent.status === 'Suspended' ? 'var(--success)' : 'var(--danger)'};" data-suspend-ent="${ent.kind}:${ent.id}">
                ${ent.status === 'Suspended' ? 'Activate' : 'Suspend'}
              </button>
            `}
        </td>
      </tr>
    `).join('');

    document.querySelectorAll('button[data-suspend-ent]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const [kind, id] = btn.getAttribute('data-suspend-ent').split(':');
        const target = entities.find(e => e.kind === kind && e.id === id);
        const nextStatus = target.status === 'Suspended' ? 'Approved' : 'Suspended';
        if (kind === 'user') await window.SmartHireStore.updateUserAdmin(id, { status: nextStatus });
        else await window.SmartHireStore.updateCompanyAdmin(id, { status: nextStatus });
        showToast(`${target.name} status set to ${nextStatus}`, nextStatus === 'Suspended' ? 'warning' : 'success');
        render();
      });
    });

    document.querySelectorAll('button[data-review-ent]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [kind, id] = btn.getAttribute('data-review-ent').split(':');
        const target = entities.find(e => e.kind === kind && e.id === id);
        openModal({
          title: `Review ${target.role} Account`,
          bodyHtml: `<p style="margin:0;">Approve or reject <strong>${escapeHtml(target.name)}</strong> (${escapeHtml(target.raw.email || '')})?</p>`,
          actionsHtml: `
            <button type="button" class="btn btn-danger" id="rev-reject">Suspend</button>
            <button type="button" class="btn btn-success" id="rev-approve">Approve</button>
          `,
          onMount: (card, close) => {
            card.querySelector('#rev-approve').addEventListener('click', async () => {
              await window.SmartHireStore.updateUserAdmin(id, { status: 'Approved' });
              close();
              showToast(`${target.name} approved`, 'success');
              render();
            });
            card.querySelector('#rev-reject').addEventListener('click', async () => {
              await window.SmartHireStore.updateUserAdmin(id, { status: 'Suspended' });
              close();
              showToast(`${target.name} suspended`, 'warning');
              render();
            });
          }
        });
      });
    });

    document.querySelectorAll('button[data-edit-ent]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [kind, id] = btn.getAttribute('data-edit-ent').split(':');
        const target = entities.find(e => e.kind === kind && e.id === id);
        openModal({
          title: `Edit ${target.role}`,
          bodyHtml: `
            <div class="form-group">
              <label for="edit-ent-name" class="form-label">Name</label>
              <input type="text" id="edit-ent-name" class="input" value="${escapeHtml(target.name)}" />
            </div>
            <div class="form-group">
              <label for="edit-ent-status" class="form-label">Status</label>
              <select id="edit-ent-status" class="select">
                <option value="Approved" ${target.status === 'Approved' ? 'selected' : ''}>Approved</option>
                <option value="Pending" ${target.status === 'Pending' ? 'selected' : ''}>Pending</option>
                <option value="Suspended" ${target.status === 'Suspended' ? 'selected' : ''}>Suspended</option>
              </select>
            </div>
          `,
          actionsHtml: `
            <button type="button" class="btn btn-ghost" id="edit-cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="edit-save">Save</button>
          `,
          onMount: (card, close) => {
            card.querySelector('#edit-cancel').addEventListener('click', close);
            card.querySelector('#edit-save').addEventListener('click', async () => {
              const nextName = card.querySelector('#edit-ent-name').value.trim();
              const nextStatus = card.querySelector('#edit-ent-status').value;
              if (kind === 'user') {
                await window.SmartHireStore.updateUserAdmin(id, { fullName: nextName || target.name, status: nextStatus });
              } else {
                await window.SmartHireStore.updateCompanyAdmin(id, { name: nextName || target.name, status: nextStatus });
              }
              close();
              showToast('Record updated', 'success');
              render();
            });
          }
        });
      });
    });

    // Companies standalone table
    document.getElementById('admin-companies-tbody').innerHTML = db.companies.map(c => `
      <tr>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td>${escapeHtml(c.industry)}</td>
        <td>${escapeHtml(c.headquarters)}</td>
        <td><span class="badge ${statusBadgeClass(c.status)}">${escapeHtml(c.status)}</span></td>
        <td>
          <button type="button" class="link-btn" data-toggle-comp="${c.id}">${c.status === 'Suspended' ? 'Activate' : 'Suspend'}</button>
        </td>
      </tr>
    `).join('');

    document.querySelectorAll('button[data-toggle-comp]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-toggle-comp');
        const comp = db.companies.find(c => c.id === id);
        const nextStatus = comp.status === 'Suspended' ? 'Approved' : 'Suspended';
        await window.SmartHireStore.updateCompanyAdmin(id, { status: nextStatus });
        showToast(`${comp.name} ${nextStatus}`, 'success');
        render();
      });
    });

    // Applications monitoring table
    document.getElementById('admin-apps-tbody').innerHTML = db.applications.map(a => {
      const cand = db.users.find(u => u.id === a.candidateId) || { fullName: 'Candidate' };
      const job = db.jobs.find(j => j.id === a.jobId) || { title: 'Job', companyName: 'Company' };
      return `
        <tr>
          <td><strong>${escapeHtml(cand.fullName)}</strong></td>
          <td>${escapeHtml(job.title)}</td>
          <td>${escapeHtml(job.companyName)}</td>
          <td><span class="badge ${statusBadgeClass(a.status)}">${escapeHtml(a.status)}</span></td>
        </tr>
      `;
    }).join('');
  }

  updateVisibleSections();
  render();
  window.SmartHireStore.onSync(render);
})();
