(function () {
  const KNOWN_SKILLS = [
    'HTML', 'CSS', 'JavaScript', 'React', 'TypeScript', 'Node.js', 'Python', 'Django', 'Flask',
    'SQL', 'MySQL', 'Excel', 'Power BI', 'Tableau', 'Git', 'Docker', 'Redis', 'Linux',
    'Cloud', 'Figma', 'Wireframing', 'Prototyping', 'Accessibility', 'REST API', 'Playwright', 'API Testing'
  ];

  const ASSESSMENT_BANK = {
    'Frontend / JavaScript': [
      { q: 'Which HTML attribute improves accessibility for icon-only buttons?', opts: ['title-only', 'aria-label', 'data-icon', 'placeholder'], ans: 1 },
      { q: 'In CSS Flexbox, which property aligns items along the cross axis?', opts: ['justify-content', 'align-items', 'flex-direction', 'order'], ans: 1 },
      { q: 'Which JavaScript array method returns a new array of items matching a predicate?', opts: ['forEach', 'reduce', 'filter', 'splice'], ans: 2 }
    ],
    'Python / Backend': [
      { q: 'Which HTTP status code indicates a newly created resource?', opts: ['200', '201', '204', '302'], ans: 1 },
      { q: 'In SQL, which clause filters grouped aggregate rows?', opts: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], ans: 1 },
      { q: 'Why are parameterized SQL queries preferred over string concatenation?', opts: ['Faster DNS lookup', 'Prevents SQL injection', 'Reduces JSON size', 'Skips indexes'], ans: 1 }
    ],
    'Data & SQL Analytics': [
      { q: 'Which SQL JOIN returns all rows from the left table and matching rows from the right?', opts: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'SELF JOIN'], ans: 1 },
      { q: 'Which chart best compares category totals side-by-side?', opts: ['Bar chart', 'Scatter plot', 'Radar chart', 'Pie slice'], ans: 0 },
      { q: 'What does normalizing a dataset primarily prevent?', opts: ['Data redundancy & update anomalies', 'Browser caching', 'CSS overflow', 'API rate limits'], ans: 0 }
    ],
    'UI / UX Design': [
      { q: 'What is the recommended minimum touch target height for mobile buttons/inputs?', opts: ['24px', '32px', '44px', '64px'], ans: 2 },
      { q: 'Which spacing system keeps layouts consistent across components?', opts: ['Random margins', '8px spacing grid', 'Fixed 100px padding', 'Negative z-index'], ans: 1 },
      { q: 'Why show inline validation messages directly beneath form fields?', opts: ['To increase page height', 'So users immediately see what to fix in context', 'To hide submit buttons', 'To disable keyboard input'], ans: 1 }
    ]
  };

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

    const skillScore = jobSkills.length > 0 ? (matchedSkills.length / jobSkills.length) * 60 : 40;
    const userLoc = normalize(profile.location);
    const jobLoc = normalize(job.location);
    const locationScore = (jobLoc === 'remote' || (userLoc && jobLoc.includes(userLoc))) ? 20 : 10;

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

    return { atsScore, avgMatch, completion, suggestedSkills, topMatches: jobMatches.slice(0, 4) };
  }

  function analyzeResumeText(text, fallbackProfile = {}) {
    const raw = String(text || '');
    const lower = raw.toLowerCase();
    const detectedSkills = KNOWN_SKILLS.filter(skill => {
      const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(lower);
    });

    let education = fallbackProfile.education || '';
    const eduMatch = raw.match(/(B\.Tech[^,\n;]*|B\.E[^,\n;]*|MCA[^,\n;]*|M\.Tech[^,\n;]*|B\.Sc[^,\n;]*|BCA[^,\n;]*)/i);
    if (eduMatch) education = eduMatch[1].trim();

    let experience = fallbackProfile.experience || '';
    const expMatch = raw.match(/(\d+\s*[-–]\s*\d+\s*years?|\d+\+?\s*years?|fresher|intern)/i);
    if (expMatch) experience = expMatch[1].trim();

    const finalSkills = detectedSkills.length > 0
      ? detectedSkills
      : (fallbackProfile.skills && fallbackProfile.skills.length ? fallbackProfile.skills : ['Python', 'SQL', 'Git']);

    return {
      skills: finalSkills,
      education: education || 'B.Tech / Graduate',
      experience: experience || 'Fresher'
    };
  }

  function draftJobDescription({ title, skills, experienceLevel, employmentType, location }) {
    const cleanTitle = title || 'Software Engineer';
    const skillList = (skills && skills.length) ? skills : ['Problem Solving', 'Git', 'Communication'];
    const exp = experienceLevel || '0-2 years';
    const type = employmentType || 'Full-time';
    const loc = location || 'Chennai';

    return [
      `We are hiring a ${cleanTitle} (${type}) to join our team in ${loc}.`,
      `Key Responsibilities:\n• Design, build, and maintain reliable features using ${skillList.slice(0, 3).join(', ')}.\n• Collaborate across engineering, design, and QA to ship high-quality releases.\n• Write clean, well-documented code and participate in peer reviews.`,
      `Qualifications & Experience:\n• ${exp} experience with hands-on projects in ${skillList.join(', ')}.\n• Strong communication and analytical problem-solving skills.`
    ].join('\n\n');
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
        <a href="resume-builder.html" class="btn btn-outline">Resume Builder</a>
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

  function openResumeAnalyzerModal(user, onApplyExtracted) {
    const { escapeHtml, openModal, showToast } = window.SmartHireUI;
    const p = (user && user.profile) || {};
    const sampleText = `${p.education || 'B.Tech CSE'} | ${p.experience || 'Fresher'}\nSkills: ${(p.skills || ['Python', 'SQL']).join(', ')}, React, Git\nProjects: ${p.projects || 'SmartHire Web App'}`;

    openModal({
      title: 'AI Resume Analyzer',
      bodyHtml: `
        <p class="caption" style="margin-top:0;">Paste resume text or scan your uploaded file (${escapeHtml(p.resumeName || 'resume.pdf')}) to extract skills, education, and experience for review.</p>
        <div class="form-group">
          <label for="analyzer-text" class="form-label">Resume text to extract</label>
          <textarea id="analyzer-text" class="textarea" style="min-height:110px;">${escapeHtml(sampleText)}</textarea>
        </div>
        <div id="analyzer-output"></div>
      `,
      actionsHtml: `
        <button type="button" class="btn btn-outline" id="run-analyzer-btn">Extract Details</button>
        <button type="button" class="btn btn-primary" id="apply-analyzer-btn" style="display:none;">Apply to Profile</button>
      `,
      onMount: (card, close) => {
        let lastResult = null;
        const runExtract = () => {
          const txt = card.querySelector('#analyzer-text').value;
          lastResult = analyzeResumeText(txt, p);
          card.querySelector('#analyzer-output').innerHTML = `
            <div class="ai-metric-box" style="background:var(--hero-surface);">
              <div style="margin-bottom:8px;"><strong>Detected Education:</strong> ${escapeHtml(lastResult.education)}</div>
              <div style="margin-bottom:8px;"><strong>Detected Experience:</strong> ${escapeHtml(lastResult.experience)}</div>
              <div style="margin-bottom:6px;"><strong>Detected Skills (${lastResult.skills.length}):</strong></div>
              <div class="skills-row">${lastResult.skills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')}</div>
            </div>
          `;
          card.querySelector('#apply-analyzer-btn').style.display = 'inline-flex';
        };
        card.querySelector('#run-analyzer-btn').addEventListener('click', runExtract);
        card.querySelector('#apply-analyzer-btn').addEventListener('click', async () => {
          if (!lastResult) return;
          if (onApplyExtracted) {
            await onApplyExtracted(lastResult);
          } else if (user) {
            const merged = [...new Set([...(p.skills || []), ...lastResult.skills])];
            await window.SmartHireStore.updateProfile(user.id, {
              profile: { ...p, education: lastResult.education, experience: lastResult.experience, skills: merged }
            });
          }
          showToast('Extracted skills and details applied!', 'success');
          close();
        });
        runExtract();
      }
    });
  }

  function openSkillAssessmentModal(user, onCompleted) {
    const { escapeHtml, openModal, showToast } = window.SmartHireUI;
    const tracks = Object.keys(ASSESSMENT_BANK);
    let selectedTrack = tracks[0];

    openModal({
      title: 'Role Skill Assessment Quiz',
      bodyHtml: `
        <div class="form-group">
          <label for="quiz-track" class="form-label">Choose assessment track</label>
          <select id="quiz-track" class="select">
            ${tracks.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')}
          </select>
        </div>
        <div id="quiz-questions-box"></div>
        <div id="quiz-result-box"></div>
      `,
      actionsHtml: `
        <button type="button" class="btn btn-ghost" id="quiz-close-btn">Close</button>
        <button type="button" class="btn btn-primary" id="quiz-submit-btn">Submit Assessment</button>
      `,
      onMount: (card, close) => {
        const qBox = card.querySelector('#quiz-questions-box');
        const rBox = card.querySelector('#quiz-result-box');

        function renderQuestions() {
          const qs = ASSESSMENT_BANK[selectedTrack] || [];
          rBox.innerHTML = '';
          qBox.innerHTML = qs.map((item, idx) => `
            <div class="ai-metric-box" style="margin-bottom:10px;">
              <div style="font-weight:600;font-size:14px;margin-bottom:8px;">${idx + 1}. ${escapeHtml(item.q)}</div>
              ${item.opts.map((opt, oi) => `
                <label class="filter-option" style="min-height:30px;">
                  <input type="radio" name="quiz-q-${idx}" value="${oi}" ${oi === 0 ? 'checked' : ''} />
                  <span>${escapeHtml(opt)}</span>
                </label>
              `).join('')}
            </div>
          `).join('');
        }

        card.querySelector('#quiz-track').addEventListener('change', (e) => {
          selectedTrack = e.target.value;
          renderQuestions();
        });
        card.querySelector('#quiz-close-btn').addEventListener('click', close);
        card.querySelector('#quiz-submit-btn').addEventListener('click', async () => {
          const qs = ASSESSMENT_BANK[selectedTrack] || [];
          let correct = 0;
          qs.forEach((item, idx) => {
            const chosen = card.querySelector(`input[name="quiz-q-${idx}"]:checked`);
            if (chosen && Number(chosen.value) === item.ans) correct += 1;
          });
          const score = Math.round((correct / qs.length) * 100);
          const passed = score >= 67;
          if (user) {
            await window.SmartHireStore.recordAssessment(user.id, { track: selectedTrack, score, passed });
          }
          rBox.innerHTML = `
            <div class="alert ${passed ? 'alert-success' : 'alert-warning'}" style="margin-top:12px;margin-bottom:0;">
              <strong>Score: ${score}% (${correct}/${qs.length})</strong> — ${passed ? 'Badge earned & saved to your profile!' : 'Review the core concepts and try again anytime.'}
            </div>
          `;
          showToast(`Assessment completed: ${score}%`, passed ? 'success' : 'warning');
          if (onCompleted) onCompleted();
        });

        renderQuestions();
      }
    });
  }

  function openInterviewPracticeModal(user) {
    const { escapeHtml, openModal } = window.SmartHireUI;
    const db = window.SmartHireStore.getDb();
    const approvedJobs = db.jobs.filter(j => j.status === 'Approved');

    openModal({
      title: 'AI Interview Practice Assistant',
      bodyHtml: `
        <div class="form-group">
          <label for="prep-job-select" class="form-label">Select target role</label>
          <select id="prep-job-select" class="select">
            ${approvedJobs.map(j => `<option value="${escapeHtml(j.id)}">${escapeHtml(j.title)} — ${escapeHtml(j.companyName)}</option>`).join('')}
          </select>
        </div>
        <div id="prep-prompts-box" class="ai-metric-box" style="margin-bottom:12px;background:var(--hero-surface);"></div>
        <div class="form-group" style="margin-bottom:8px;">
          <label for="prep-answer-input" class="form-label">Practice your answer</label>
          <textarea id="prep-answer-input" class="textarea" style="min-height:95px;" placeholder="Draft your answer using Situation, Task, Action, and Result..."></textarea>
        </div>
        <div id="prep-feedback-box"></div>
      `,
      actionsHtml: `
        <button type="button" class="btn btn-ghost" id="prep-close-btn">Close</button>
        <button type="button" class="btn btn-primary" id="prep-review-btn">Get Learning Feedback</button>
      `,
      onMount: (card, close) => {
        const select = card.querySelector('#prep-job-select');
        const promptsBox = card.querySelector('#prep-prompts-box');
        const feedbackBox = card.querySelector('#prep-feedback-box');

        function updateQuestions() {
          const job = approvedJobs.find(j => j.id === select.value) || approvedJobs[0];
          const skills = (job && job.skills) || ['Problem Solving'];
          promptsBox.innerHTML = `
            <strong style="display:block;margin-bottom:6px;">Practice Questions for ${escapeHtml(job.title)}:</strong>
            <ol style="margin:0;padding-left:18px;font-size:14px;display:flex;flex-direction:column;gap:4px;">
              <li>Explain a real project where you applied <strong>${escapeHtml(skills.slice(0, 2).join(' and '))}</strong>.</li>
              <li>How would you debug or optimize a key workflow in a ${escapeHtml(job.title)} role?</li>
              <li>Why are you interested in ${escapeHtml(job.companyName)}?</li>
            </ol>
          `;
          feedbackBox.innerHTML = '';
        }

        select.addEventListener('change', updateQuestions);
        card.querySelector('#prep-close-btn').addEventListener('click', close);
        card.querySelector('#prep-review-btn').addEventListener('click', () => {
          const job = approvedJobs.find(j => j.id === select.value) || approvedJobs[0];
          const answer = card.querySelector('#prep-answer-input').value.trim();
          if (answer.length < 15) {
            feedbackBox.innerHTML = `<div class="alert alert-warning" style="margin:0;">Write at least a couple of sentences to receive structured feedback.</div>`;
            return;
          }
          const skills = job.skills || [];
          const mentioned = skills.filter(s => answer.toLowerCase().includes(s.toLowerCase()));
          const hasOutcome = /result|improv|built|reduc|increas|deliver|percent|%/i.test(answer);
          feedbackBox.innerHTML = `
            <div class="alert alert-info" style="margin:0;">
              <strong>Learning Feedback:</strong>
              <div>• Technical keywords referenced: ${mentioned.length ? escapeHtml(mentioned.join(', ')) : 'Try weaving in role skills like ' + escapeHtml(skills.slice(0, 2).join(', '))}.</div>
              <div>• Outcome / impact check: ${hasOutcome ? 'Great job highlighting measurable results!' : 'Tip: End with the measurable outcome or what you learned.'}</div>
            </div>
          `;
        });
        updateQuestions();
      }
    });
  }

  function initAssistantChatbot() {
    if (document.getElementById('sh-chatbot-fab')) return;
    const { escapeHtml } = window.SmartHireUI;

    const fab = document.createElement('button');
    fab.id = 'sh-chatbot-fab';
    fab.type = 'button';
    fab.className = 'chatbot-fab';
    fab.setAttribute('aria-label', 'Open SmartHire Assistant');
    fab.textContent = 'Ask SmartHire';

    const panel = document.createElement('div');
    panel.id = 'sh-chatbot-panel';
    panel.className = 'chatbot-panel';
    panel.innerHTML = `
      <div class="chatbot-header">
        <strong>SmartHire Assistant</strong>
        <button type="button" class="btn btn-ghost btn-sm" id="chatbot-close" style="color:white;border-color:rgba(255,255,255,0.25);">✕</button>
      </div>
      <div class="chatbot-messages" id="chatbot-messages">
        <div class="chat-msg bot">Hi! Ask me about open jobs, eligibility, how to apply, or your application status.</div>
      </div>
      <div class="chatbot-quick">
        <button type="button" class="skill-chip" data-q="What jobs are open?">Open jobs</button>
        <button type="button" class="skill-chip" data-q="How do I apply?">How to apply</button>
        <button type="button" class="skill-chip" data-q="Check my applications">My status</button>
      </div>
      <form class="chatbot-form" id="chatbot-form">
        <input type="text" id="chatbot-input" class="input" placeholder="Ask a question..." style="min-height:40px;" />
        <button type="submit" class="btn btn-primary btn-sm" style="min-height:40px;">Send</button>
      </form>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    fab.addEventListener('click', () => panel.classList.toggle('open'));
    panel.querySelector('#chatbot-close').addEventListener('click', () => panel.classList.remove('open'));

    const messagesEl = panel.querySelector('#chatbot-messages');
    const inputEl = panel.querySelector('#chatbot-input');

    function replyTo(query) {
      const q = query.toLowerCase();
      const db = window.SmartHireStore.getDb();
      const user = window.SmartHireStore.getCurrentUser();
      const approved = db.jobs.filter(j => j.status === 'Approved');

      if (q.includes('apply') || q.includes('step') || q.includes('how')) {
        return 'To apply: open Find Jobs, choose a role, review required skills, and click Apply Now (candidates log in or register first, then submit with their profile & resume).';
      }
      if (q.includes('status') || q.includes('application')) {
        if (!user) return 'Please log in as a Candidate first to check your application statuses.';
        const apps = db.applications.filter(a => a.candidateId === user.id);
        if (!apps.length) return 'You have not submitted any applications yet.';
        return `You have ${apps.length} applications: ` + apps.slice(0, 3).map(a => {
          const job = db.jobs.find(j => j.id === a.jobId);
          return `${job ? job.title : 'Role'} (${a.status})`;
        }).join(', ') + '.';
      }
      if (q.includes('eligib') || q.includes('fresher')) {
        const freshers = approved.filter(j => j.experienceLevel === 'Fresher');
        return `We currently have ${freshers.length} fresher-friendly openings including ${freshers.slice(0, 3).map(j => `${j.title} at ${j.companyName}`).join(', ')}.`;
      }
      return `There are ${approved.length} approved openings right now (${approved.slice(0, 4).map(j => `${j.title} - ${j.companyName}`).join(', ')}). Use Find Jobs to filter by salary, type, or location.`;
    }

    function sendUserMessage(text) {
      const trimmed = text.trim();
      if (!trimmed) return;
      messagesEl.innerHTML += `<div class="chat-msg user">${escapeHtml(trimmed)}</div>`;
      const ans = replyTo(trimmed);
      messagesEl.innerHTML += `<div class="chat-msg bot">${escapeHtml(ans)}</div>`;
      messagesEl.scrollTop = messagesEl.scrollHeight;
      inputEl.value = '';
    }

    panel.querySelector('#chatbot-form').addEventListener('submit', (e) => {
      e.preventDefault();
      sendUserMessage(inputEl.value);
    });
    panel.querySelectorAll('button[data-q]').forEach(btn => {
      btn.addEventListener('click', () => sendUserMessage(btn.getAttribute('data-q')));
    });
  }

  window.SmartHireAI = {
    scoreCandidateForJob,
    analyzeCandidateProfile,
    analyzeResumeText,
    draftJobDescription,
    getInterviewPrepPlan,
    openJobMatchModal,
    openCareerModelModal,
    openResumeAnalyzerModal,
    openSkillAssessmentModal,
    openInterviewPracticeModal,
    initAssistantChatbot
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (window.SmartHireUI) initAssistantChatbot();
    });
  } else if (window.SmartHireUI) {
    initAssistantChatbot();
  }
})();
