(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['candidate']);
  if (!guard) return;
  if (guard.unauthorized) {
    window.location.href = window.SmartHireUI.getDashboardPath(guard.user.role);
    return;
  }

  const { escapeHtml, showToast, renderPortalSidebar, renderAvatar } = window.SmartHireUI;
  renderPortalSidebar('candidate', 'resume-builder');

  let user = window.SmartHireStore.getCurrentUser();
  renderAvatar(user);

  const fields = {
    name: document.getElementById('rb-name'),
    email: document.getElementById('rb-email'),
    phone: document.getElementById('rb-phone'),
    location: document.getElementById('rb-location'),
    summary: document.getElementById('rb-summary'),
    education: document.getElementById('rb-education'),
    grad: document.getElementById('rb-grad'),
    experience: document.getElementById('rb-experience'),
    projects: document.getElementById('rb-projects'),
    skills: document.getElementById('rb-skills')
  };

  function loadFromUser(u) {
    const p = u.profile || {};
    fields.name.value = u.fullName || '';
    fields.email.value = u.email || '';
    fields.phone.value = p.phone || '';
    fields.location.value = p.location || '';
    fields.summary.value = p.jobPreference || 'Software & Product Engineering Candidate';
    fields.education.value = p.education || '';
    fields.grad.value = p.graduationYear || '';
    fields.experience.value = p.experience || '';
    fields.projects.value = p.projects || '';
    fields.skills.value = (p.skills || []).join(', ');
    renderPreview();
  }

  function renderPreview() {
    const skills = fields.skills.value.split(',').map(s => s.trim()).filter(Boolean);
    const projects = fields.projects.value.split(';').map(s => s.trim()).filter(Boolean);

    document.getElementById('resume-preview-sheet').innerHTML = `
      <div style="border-bottom:2px solid var(--primary);padding-bottom:12px;margin-bottom:16px;">
        <h2 style="margin:0 0 4px;font-size:24px;color:var(--text);">${escapeHtml(fields.name.value || 'Candidate Name')}</h2>
        <div class="caption">${escapeHtml(fields.email.value)} • ${escapeHtml(fields.phone.value)} • ${escapeHtml(fields.location.value)}</div>
      </div>

      <div style="margin-bottom:16px;">
        <h3 style="color:var(--primary);font-size:14px;text-transform:uppercase;letter-spacing:0.04em;">Career Focus</h3>
        <p style="margin:4px 0 0;font-size:14px;">${escapeHtml(fields.summary.value)}</p>
      </div>

      <div style="margin-bottom:16px;">
        <h3 style="color:var(--primary);font-size:14px;text-transform:uppercase;letter-spacing:0.04em;">Education &amp; Experience</h3>
        <p style="margin:4px 0 0;font-size:14px;"><strong>${escapeHtml(fields.education.value || 'Degree')}</strong> ${fields.grad.value ? `(${escapeHtml(fields.grad.value)})` : ''}</p>
        <p style="margin:4px 0 0;font-size:14px;">Experience: ${escapeHtml(fields.experience.value || 'Fresher')}</p>
      </div>

      <div style="margin-bottom:16px;">
        <h3 style="color:var(--primary);font-size:14px;text-transform:uppercase;letter-spacing:0.04em;">Key Projects</h3>
        ${projects.length
          ? `<ul style="margin:6px 0 0;padding-left:18px;font-size:14px;">${projects.map(pr => `<li>${escapeHtml(pr)}</li>`).join('')}</ul>`
          : '<p class="caption" style="margin:4px 0 0;">Add projects on the left to highlight your work.</p>'}
      </div>

      <div>
        <h3 style="color:var(--primary);font-size:14px;text-transform:uppercase;letter-spacing:0.04em;">Skills</h3>
        <div class="skills-row" style="margin-top:8px;">
          ${skills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('') || '<span class="caption">Add skills</span>'}
        </div>
      </div>
    `;
  }

  Object.values(fields).forEach(el => el.addEventListener('input', renderPreview));

  document.getElementById('resume-builder-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const skillList = fields.skills.value.split(',').map(s => s.trim()).filter(Boolean);
    const prev = user.profile || {};
    user = await window.SmartHireStore.updateProfile(user.id, {
      fullName: fields.name.value.trim() || user.fullName,
      email: fields.email.value.trim() || user.email,
      profile: {
        ...prev,
        phone: fields.phone.value.trim(),
        location: fields.location.value.trim(),
        jobPreference: fields.summary.value.trim(),
        education: fields.education.value.trim(),
        graduationYear: fields.grad.value.trim(),
        experience: fields.experience.value.trim(),
        projects: fields.projects.value.trim(),
        skills: skillList,
        resumeName: prev.resumeName || `${(fields.name.value.trim() || 'smart_hire').toLowerCase().replace(/\s+/g, '_')}_resume.pdf`
      }
    });
    renderAvatar(user);
    showToast('Structured resume saved to your profile!', 'success');
  });

  document.getElementById('rb-export-pdf-btn').addEventListener('click', () => {
    window.print();
  });

  document.getElementById('rb-analyze-btn').addEventListener('click', () => {
    window.SmartHireAI.openResumeAnalyzerModal(user, async (extracted) => {
      const currentSkills = fields.skills.value.split(',').map(s => s.trim()).filter(Boolean);
      const merged = [...new Set([...currentSkills, ...extracted.skills])];
      fields.skills.value = merged.join(', ');
      if (!fields.education.value) fields.education.value = extracted.education;
      if (!fields.experience.value) fields.experience.value = extracted.experience;
      renderPreview();
    });
  });

  loadFromUser(user);
})();
