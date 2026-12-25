(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['recruiter']);
  if (!guard) return;
  if (guard.unauthorized) {
    window.location.href = window.SmartHireUI.getDashboardPath(guard.user.role);
    return;
  }

  const { escapeHtml, showToast, renderPortalSidebar, renderAvatar } = window.SmartHireUI;
  renderPortalSidebar('recruiter', 'post-job');
  const user = window.SmartHireStore.getCurrentUser();
  renderAvatar(user);

  const editId = new URLSearchParams(window.location.search).get('editId');
  let skills = [];

  if (editId) {
    const existing = window.SmartHireStore.getDb().jobs.find(j => j.id === editId);
    if (existing) {
      document.querySelector('h1').textContent = 'Edit job posting';
      document.getElementById('job-title').value = existing.title || '';
      document.getElementById('job-desc').value = existing.description || '';
      document.getElementById('job-sal-min').value = existing.salaryMin || 5;
      document.getElementById('job-sal-max').value = existing.salaryMax || 8;
      document.getElementById('job-location').value = existing.location || '';
      document.getElementById('job-type').value = existing.employmentType || 'Full-time';
      skills = [...(existing.skills || [])];
      document.getElementById('submit-approval-btn').textContent = 'Update job posting';
    }
  }

  function renderSkills() {
    const list = document.getElementById('job-skills-list');
    list.innerHTML = skills.map((s, idx) => `
      <span class="skill-chip">
        ${escapeHtml(s)}
        <button type="button" data-idx="${idx}" aria-label="Remove ${escapeHtml(s)}">×</button>
      </span>
    `).join('');
    list.querySelectorAll('button[data-idx]').forEach(b => {
      b.addEventListener('click', () => {
        skills.splice(Number(b.getAttribute('data-idx')), 1);
        renderSkills();
      });
    });
  }

  const skillInput = document.getElementById('job-skill-input');
  skillInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = skillInput.value.trim();
      if (val && !skills.some(s => s.toLowerCase() === val.toLowerCase())) {
        skills.push(val);
        renderSkills();
      }
      skillInput.value = '';
    }
  });

  async function saveJob(status) {
    const pendingSkill = skillInput.value.trim();
    if (pendingSkill && !skills.some(s => s.toLowerCase() === pendingSkill.toLowerCase())) {
      skills.push(pendingSkill);
      skillInput.value = '';
      renderSkills();
    }

    const title = document.getElementById('job-title').value.trim();
    const description = document.getElementById('job-desc').value.trim();
    const salaryMin = Number(document.getElementById('job-sal-min').value) || 5;
    const salaryMax = Number(document.getElementById('job-sal-max').value) || Math.max(salaryMin + 2, 8);
    const location = document.getElementById('job-location').value.trim() || 'Chennai';
    const employmentType = document.getElementById('job-type').value;

    document.getElementById('job-title-err').textContent = '';
    document.getElementById('job-desc-err').textContent = '';

    let valid = true;
    if (!title) {
      document.getElementById('job-title-err').textContent = 'Job title is required.';
      valid = false;
    }
    if (!description) {
      document.getElementById('job-desc-err').textContent = 'Job description is required.';
      valid = false;
    }
    if (!valid) return;

    if (editId) {
      await window.SmartHireStore.updateJob(editId, {
        title,
        description,
        skills: skills.length ? skills : ['Communication'],
        salaryMin,
        salaryMax: Math.max(salaryMin, salaryMax),
        location,
        employmentType
      });
      showToast('Job posting updated!', 'success');
      window.location.href = 'recruiter-dashboard.html';
      return;
    }

    await window.SmartHireStore.createJob({
      title,
      description,
      skills: skills.length ? skills : ['Communication'],
      salaryMin,
      salaryMax: Math.max(salaryMin, salaryMax),
      location,
      employmentType,
      status
    });

    showToast(
      status === 'Pending'
        ? 'Job submitted! Waiting for Admin approval.'
        : 'Draft saved locally.',
      status === 'Pending' ? 'success' : 'primary'
    );

    document.getElementById('post-job-form').reset();
    skills = [];
    renderSkills();
    renderDrafts();
  }

  function renderDrafts() {
    const db = window.SmartHireStore.getDb();
    const drafts = db.jobs.filter(j => j.status === 'Draft');
    const sec = document.getElementById('saved-drafts-section');
    if (drafts.length === 0) {
      sec.innerHTML = '';
      return;
    }
    sec.innerHTML = `
      <h2>Saved drafts</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Job</th><th>Location</th><th>Salary</th><th>Action</th></tr></thead>
          <tbody>
            ${drafts.map(d => `
              <tr>
                <td><strong>${escapeHtml(d.title)}</strong></td>
                <td>${escapeHtml(d.location)}</td>
                <td>Rs ${escapeHtml(d.salaryMin)}-${escapeHtml(d.salaryMax)} LPA</td>
                <td><button type="button" class="btn btn-primary btn-sm" data-submit-draft="${d.id}">Submit for approval</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    sec.querySelectorAll('button[data-submit-draft]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await window.SmartHireStore.updateJobStatus(btn.getAttribute('data-submit-draft'), 'Pending');
        showToast('Draft submitted for Admin approval!', 'success');
        renderDrafts();
      });
    });
  }

  document.getElementById('post-job-form').addEventListener('submit', (e) => {
    e.preventDefault();
    saveJob('Pending');
  });

  document.getElementById('save-draft-btn').addEventListener('click', () => saveJob('Draft'));

  document.getElementById('ai-jd-helper-btn').addEventListener('click', () => {
    const draft = window.SmartHireAI.draftJobDescription({
      title: document.getElementById('job-title').value.trim(),
      skills,
      employmentType: document.getElementById('job-type').value,
      location: document.getElementById('job-location').value.trim()
    });
    document.getElementById('job-desc').value = draft;
    showToast('Draft job description generated — review and customize before publishing.', 'success');
  });

  renderSkills();
  renderDrafts();
})();
