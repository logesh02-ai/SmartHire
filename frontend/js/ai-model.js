(function () {
  function normalize(str) {
    return String(str || '').trim().toLowerCase();
  }

  function scoreCandidateForJob(user, job) {
    const profile = (user && user.profile) || {};
    const userSkills = (profile.skills || []).map(normalize);
    const jobSkills = (job && job.skills) || [];

    const matchedSkills = [];
    const missingSkills = [];

    jobSkills.forEach(skill => {
      const n = normalize(skill);
      const hit = userSkills.some(us => us === n || us.includes(n) || n.includes(us));
      if (hit) matchedSkills.push(skill);
      else missingSkills.push(skill);
    });

    const skillScore = jobSkills.length > 0
      ? (matchedSkills.length / jobSkills.length) * 60
      : 40;

    const userLoc = normalize(profile.location);
    const jobLoc = normalize(job.location);
    let locationScore = 10;
    if (jobLoc === 'remote' || (userLoc && jobLoc.includes(userLoc))) {
      locationScore = 20;
    }

    const pref = normalize(profile.jobPreference);
    const title = normalize(job.title);
    let roleScore = 5;
    if (pref && (title.includes(pref) || pref.includes(title) || pref.split(/\s+/).some(w => w.length > 2 && title.includes(w)))) {
      roleScore = 20;
    } else if (!pref) {
      roleScore = 10;
    }

    const totalScore = Math.min(99, Math.max(25, Math.round(skillScore + locationScore + roleScore)));

    let fitLabel = 'Fair Match';
    let badgeClass = 'badge-warning';
    if (totalScore >= 75) {
      fitLabel = 'Strong Match';
      badgeClass = 'badge-success';
    } else if (totalScore >= 55) {
      fitLabel = 'Good Match';
      badgeClass = 'badge-primary';
    }

    return {
      jobId: job.id,
      score: totalScore,
      fitLabel,
      badgeClass,
      matchedSkills,
      missingSkills,
      locationMatched: locationScore === 20,
      roleMatched: roleScore === 20
    };
  }

  function analyzeCandidateProfile(user, db) {
    const profile = (user && user.profile) || {};
    const userSkills = (profile.skills || []).map(normalize);
    const approvedJobs = (db.jobs || []).filter(j => j.status === 'Approved');

    const skillDemand = {};
    approvedJobs.forEach(job => {
      (job.skills || []).forEach(s => {
        const key = s.trim();
        skillDemand[key] = (skillDemand[key] || 0) + 1;
      });
    });

    const suggestedSkills = Object.entries(skillDemand)
      .filter(([skill]) => !userSkills.includes(normalize(skill)))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([skill, count]) => ({ skill, demandCount: count }));

    const jobMatches = approvedJobs
      .map(job => ({ job, analysis: scoreCandidateForJob(user, job) }))
      .sort((a, b) => b.analysis.score - a.analysis.score);

    const avgMatch = jobMatches.length > 0
      ? Math.round(jobMatches.reduce((acc, item) => acc + item.analysis.score, 0) / jobMatches.length)
      : 0;

    const completion = window.SmartHireStore.getProfileCompletion(user);
    const atsScore = Math.min(100, Math.round(completion.percent * 0.5 + avgMatch * 0.5));

    return {
      atsScore,
      avgMatch,
      completion,
      suggestedSkills,
      topMatches: jobMatches.slice(0, 4)
    };
  }

  function getInterviewPrepPlan(interview, job) {
    const skills = (job && job.skills) || ['Problem Solving', 'Communication'];
    return {
      title: `${interview.jobTitle} — ${interview.companyName}`,
      topics: skills.map(s => `Review core concepts and project examples for ${s}`),
      checklist: [
        `Prepare a 60-second walkthrough of your best project using ${skills.slice(0, 2).join(' & ')}`,
        `Test your ${interview.type.toLowerCase()} setup 10 minutes before ${interview.time}`,
        'Keep 2 thoughtful questions ready for the hiring panel'
      ]
    };
  }

  function openJobMatchModal(user, job, onUpdated) {
    const { escapeHtml, openModal, showToast } = window.SmartHireUI;
    const analysis = scoreCandidateForJob(user, job);
    const db = window.SmartHireStore.getDb();
    const alreadyApplied = user && db.applications.some(a => a.jobId === job.id && a.candidateId === user.id);

    openModal({
      title: `Smart Match Analysis — ${job.title}`,
      bodyHtml: `
        <div class="ai-score-banner">
          <div class="ai-score-ring">${analysis.score}%</div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
              <strong>${escapeHtml(analysis.fitLabel)}</strong>
              <span class="badge ${analysis.badgeClass}">${escapeHtml(job.companyName)}</span>
            </div>
            <div class="caption">${escapeHtml(job.location)} • Rs ${escapeHtml(job.salaryMin)}-${escapeHtml(job.salaryMax)} LPA • ${escapeHtml(job.employmentType)}</div>
          </div>
        </div>

        <div class="ai-breakdown-grid">
          <div class="ai-metric-box">
            <div class="caption">Matched skills (${analysis.matchedSkills.length})</div>
            <div class="skills-row" style="margin-top:8px;">
              ${analysis.matchedSkills.length
                ? analysis.matchedSkills.map(s => `<span class="skill-chip skill-chip-success">✓ ${escapeHtml(s)}</span>`).join('')
                : '<span class="caption">No direct skill overlap yet</span>'}
            </div>
          </div>
          <div class="ai-metric-box">
            <div class="caption">Missing skills (${analysis.missingSkills.length})</div>
            <div class="skills-row" style="margin-top:8px;">
              ${analysis.missingSkills.length
                ? analysis.missingSkills.map(s => `
                    <button type="button" class="skill-chip skill-chip-add" data-add-skill="${escapeHtml(s)}" title="Add to your profile">
                      + ${escapeHtml(s)}
                    </button>
                  `).join('')
                : '<span class="caption" style="color:var(--success);">You cover all listed skills!</span>'}
            </div>
          </div>
        </div>

        <div class="alert alert-info" style="margin-top:16px;margin-bottom:0;">
          ${analysis.locationMatched ? '✓ Location aligns with your profile.' : '• Location differs from your saved city.'}
          ${analysis.roleMatched ? ' ✓ Title matches your job preference.' : ''}
          ${analysis.missingSkills.length ? ' Click any missing skill chip above to add it to your profile if you know it.' : ''}
        </div>
      `,
      actionsHtml: `
        <button type="button" class="btn btn-ghost" id="ai-match-close">Close</button>
        ${alreadyApplied
          ? `<a href="applications.html" class="btn btn-primary">Track Application</a>`
          : `<button type="button" class="btn btn-primary" id="ai-match-apply">Quick Apply Now</button>`}
      `,
      onMount: (card, close) => {
        card.querySelector('#ai-match-close').addEventListener('click', close);

        card.querySelectorAll('button[data-add-skill]').forEach(btn => {
          btn.addEventListener('click', async () => {
            if (!user) return;
            const skill = btn.getAttribute('data-add-skill');
            const currentSkills = [...((user.profile && user.profile.skills) || [])];
            if (!currentSkills.some(s => normalize(s) === normalize(skill))) {
              currentSkills.push(skill);
              const updated = await window.SmartHireStore.updateProfile(user.id, {
                profile: { ...(user.profile || {}), skills: currentSkills }
              });
              showToast(`Added "${skill}" to your profile`, 'success');
              close();
              if (onUpdated) onUpdated(updated);
              openJobMatchModal(updated, job, onUpdated);
            }
          });
        });

        const applyBtn = card.querySelector('#ai-match-apply');
        if (applyBtn) {
          applyBtn.addEventListener('click', async () => {
            await window.SmartHireStore.applyToJob(job.id);
            showToast(`Applied to ${job.title} at ${job.companyName}!`, 'success');
            close();
            if (onUpdated) onUpdated();
          });
        }
      }
    });
  }

  function openCareerModelModal(user, onUpdated) {
    const { escapeHtml, openModal, showToast } = window.SmartHireUI;
    const db = window.SmartHireStore.getDb();
    const report = analyzeCandidateProfile(user, db);

    openModal({
      title: 'SmartHire AI Career & ATS Model',
      bodyHtml: `
        <div class="ai-score-banner">
          <div class="ai-score-ring">${report.atsScore}%</div>
          <div>
            <strong>Overall ATS Readiness Score</strong>
            <div class="caption">Profile: ${report.completion.percent}% complete • Avg job fit: ${report.avgMatch}% across active openings</div>
          </div>
        </div>

        <div style="margin-bottom:16px;">
          <h3 style="margin-bottom:8px;">High-demand skills to boost your matches</h3>
          <div class="skills-row">
            ${report.suggestedSkills.length
              ? report.suggestedSkills.map(item => `
                  <button type="button" class="skill-chip skill-chip-add" data-boost-skill="${escapeHtml(item.skill)}">
                    + ${escapeHtml(item.skill)} (${item.demandCount} jobs)
                  </button>
                `).join('')
              : '<span class="caption" style="color:var(--success);">Your skillset covers the top in-demand skills!</span>'}
          </div>
        </div>

        <div>
          <h3 style="margin-bottom:8px;">Top Ranked Job Matches</h3>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${report.topMatches.map(({ job, analysis }) => `
              <div class="ai-rank-row">
                <div>
                  <strong>${escapeHtml(job.title)}</strong>
                  <div class="caption">${escapeHtml(job.companyName)} • ${escapeHtml(job.location)}</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="badge ${analysis.badgeClass}">${analysis.score}% match</span>
                  <a href="job-details.html?id=${encodeURIComponent(job.id)}" class="link-btn">Open</a>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `,
      actionsHtml: `
        <a href="candidate-profile.html" class="btn btn-outline">Edit Profile</a>
        <button type="button" class="btn btn-primary" id="ai-career-close">Done</button>
      `,
      onMount: (card, close) => {
        card.querySelector('#ai-career-close').addEventListener('click', close);
        card.querySelectorAll('button[data-boost-skill]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const skill = btn.getAttribute('data-boost-skill');
            const currentSkills = [...((user.profile && user.profile.skills) || [])];
            currentSkills.push(skill);
            const updated = await window.SmartHireStore.updateProfile(user.id, {
              profile: { ...(user.profile || {}), skills: currentSkills }
            });
            showToast(`Added "${skill}" — Match scores recalculated!`, 'success');
            close();
            if (onUpdated) onUpdated(updated);
            openCareerModelModal(updated, onUpdated);
          });
        });
      }
    });
  }

  window.SmartHireAI = {
    scoreCandidateForJob,
    analyzeCandidateProfile,
    getInterviewPrepPlan,
    openJobMatchModal,
    openCareerModelModal
  };
})();
