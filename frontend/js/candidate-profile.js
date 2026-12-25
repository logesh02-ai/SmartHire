(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['candidate']);
  if (!guard) return;
  if (guard.unauthorized) {
    window.location.href = window.SmartHireUI.getDashboardPath(guard.user.role);
    return;
  }

  const { escapeHtml, showToast, renderPortalSidebar, renderAvatar, openResumePreview } = window.SmartHireUI;
  renderPortalSidebar('candidate', 'profile');

  let currentUser = window.SmartHireStore.getCurrentUser();
  let skills = [...((currentUser.profile && currentUser.profile.skills) || [])];
  let resumeMeta = {
    resumeName: (currentUser.profile && currentUser.profile.resumeName) || '',
    resumeSizeKb: (currentUser.profile && currentUser.profile.resumeSizeKb) || 0,
    resumeDataUrl: (currentUser.profile && currentUser.profile.resumeDataUrl) || ''
  };

  function populateForm() {
    currentUser = window.SmartHireStore.getCurrentUser();
    renderAvatar(currentUser);
    const p = currentUser.profile || {};
    document.getElementById('prof-name').value = currentUser.fullName || '';
    document.getElementById('prof-email').value = currentUser.email || '';
    document.getElementById('prof-phone').value = p.phone || '';
    document.getElementById('prof-location').value = p.location || '';
    document.getElementById('prof-education').value = p.education || '';
    document.getElementById('prof-grad-year').value = p.graduationYear || '';
    document.getElementById('prof-experience').value = p.experience || '';
    document.getElementById('prof-preference').value = p.jobPreference || '';
    document.getElementById('prof-projects').value = p.projects || '';
    updateCompletionText();
    renderSkills();
    renderResumeRow();
  }

  function updateCompletionText() {
    const comp = window.SmartHireStore.getProfileCompletion(currentUser);
    const el = document.getElementById('profile-completion-badge');
    el.innerHTML = comp.missing.length > 0
      ? `Completion: <strong>${comp.percent}%</strong> — Missing: ${escapeHtml(comp.missing.join(', '))}`
      : `Completion: <strong style="color:var(--success);">100%</strong>`;
  }

  function renderSkills() {
    const container = document.getElementById('prof-skills-list');
    container.innerHTML = skills.map((s, idx) => `
      <span class="skill-chip">
        ${escapeHtml(s)}
        <button type="button" data-idx="${idx}" aria-label="Remove ${escapeHtml(s)}">×</button>
      </span>
    `).join('');
    container.querySelectorAll('button[data-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-idx'));
        skills.splice(idx, 1);
        renderSkills();
      });
    });
  }

  function renderResumeRow() {
    const row = document.getElementById('resume-status-row');
    if (!resumeMeta.resumeName) {
      row.innerHTML = `<span class="caption">No resume uploaded yet</span>`;
      return;
    }
    row.innerHTML = `
      <span style="color:var(--primary);font-weight:500;">${escapeHtml(resumeMeta.resumeName)}</span>
      <span>
        <button type="button" class="link-btn" id="view-resume-btn">View</button>
        <span style="color:var(--text-muted);margin:0 4px;">|</span>
        <button type="button" class="link-btn" id="replace-resume-btn">Replace</button>
      </span>
    `;
    document.getElementById('view-resume-btn').addEventListener('click', () => {
      openResumePreview(document.getElementById('prof-name').value || currentUser.fullName, {
        ...(currentUser.profile || {}),
        skills,
        ...resumeMeta
      });
    });
    document.getElementById('replace-resume-btn').addEventListener('click', () => {
      document.getElementById('resume-file-input').click();
    });
  }

  const skillInput = document.getElementById('prof-skill-input');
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

  const fileInput = document.getElementById('resume-file-input');
  document.getElementById('choose-resume-btn').addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      showToast('Please select a PDF file.', 'danger');
      fileInput.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Resume file must be 2 MB or smaller.', 'danger');
      fileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resumeMeta = {
        resumeName: file.name,
        resumeSizeKb: Math.max(1, Math.round(file.size / 1024)),
        resumeDataUrl: typeof reader.result === 'string' ? reader.result : ''
      };
      renderResumeRow();
      showToast(`Selected ${file.name}. Click Save changes to update your profile.`, 'success');
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pendingSkill = skillInput.value.trim();
    if (pendingSkill && !skills.some(s => s.toLowerCase() === pendingSkill.toLowerCase())) {
      skills.push(pendingSkill);
      skillInput.value = '';
    }
    const payload = {
      fullName: document.getElementById('prof-name').value.trim(),
      email: document.getElementById('prof-email').value.trim(),
      profile: {
        phone: document.getElementById('prof-phone').value.trim(),
        location: document.getElementById('prof-location').value.trim(),
        education: document.getElementById('prof-education').value.trim(),
        graduationYear: document.getElementById('prof-grad-year').value.trim(),
        experience: document.getElementById('prof-experience').value.trim(),
        jobPreference: document.getElementById('prof-preference').value.trim(),
        projects: document.getElementById('prof-projects').value.trim(),
        skills,
        ...resumeMeta
      }
    };
    currentUser = await window.SmartHireStore.updateProfile(currentUser.id, payload);
    updateCompletionText();
    renderAvatar(currentUser);
    showToast('Profile saved and job recommendations updated!', 'success');
  });

  document.getElementById('profile-analyze-resume-btn').addEventListener('click', () => {
    window.SmartHireAI.openResumeAnalyzerModal(currentUser, async (extracted) => {
      extracted.skills.forEach(s => {
        if (!skills.some(ex => ex.toLowerCase() === s.toLowerCase())) skills.push(s);
      });
      if (!document.getElementById('prof-education').value) {
        document.getElementById('prof-education').value = extracted.education;
      }
      if (!document.getElementById('prof-experience').value) {
        document.getElementById('prof-experience').value = extracted.experience;
      }
      renderSkills();
    });
  });

  populateForm();
})();
