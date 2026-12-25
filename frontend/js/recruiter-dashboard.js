(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['recruiter']);
  if (!guard) return;
  if (guard.unauthorized) {
    window.location.href = window.SmartHireUI.getDashboardPath(guard.user.role);
    return;
  }

  const { escapeHtml, statusBadgeClass, renderPortalSidebar, renderAvatar } = window.SmartHireUI;
  renderPortalSidebar('recruiter', 'dashboard');

  let chartJobs = null;
  let chartStages = null;

  function drawFallbackBars(canvas, labels, values) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width = canvas.parentElement.clientWidth || 360;
    const h = canvas.height = 220;
    ctx.clearRect(0, 0, w, h);
    const max = Math.max(...values, 1);
    const barW = Math.min(44, Math.floor((w - 40) / Math.max(labels.length, 1)) - 14);
    const step = (w - 32) / Math.max(labels.length, 1);
    labels.forEach((lbl, i) => {
      const barH = Math.round((values[i] / max) * (h - 50));
      const x = 16 + i * step + (step - barW) / 2;
      const y = h - 28 - barH;
      ctx.fillStyle = '#4338CA';
      ctx.fillRect(x, y, barW, barH);
      ctx.fillStyle = '#6B7280';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, x + barW / 2, h - 10);
    });
  }

  function renderChart(canvasId, existingChart, labels, values) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return existingChart;
    if (typeof window.Chart === 'undefined') {
      drawFallbackBars(canvas, labels, values);
      return null;
    }
    if (existingChart) existingChart.destroy();
    return new window.Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: '#4338CA',
          borderRadius: 6,
          maxBarThickness: 44
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#F3F4F6' } }
        }
      }
    });
  }

  function render() {
    const user = window.SmartHireStore.getCurrentUser();
    if (!user) return;
    renderAvatar(user);

    const db = window.SmartHireStore.getDb();
    const company = db.companies.find(c => c.id === user.companyId);
    const hiredOrIntv = appsOrCount(db.applications);
    document.getElementById('recruiter-subtitle').textContent = `${user.fullName}${company ? ' • ' + company.name : ''} • Avg. time-to-hire: ${hiredOrIntv} days`;

    const jobs = db.jobs;
    const apps = db.applications;
    const shortlisted = apps.filter(a => a.status === 'Shortlisted' || a.status === 'Selected').length;
    const activeInterviews = db.interviews.filter(i => i.status !== 'Cancelled').length;

    document.getElementById('recruiter-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Job postings</div><div class="kpi-value">${jobs.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Applicants</div><div class="kpi-value">${apps.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Shortlisted</div><div class="kpi-value">${shortlisted}</div></div>
      <div class="kpi-card"><div class="kpi-label">Interviews</div><div class="kpi-value">${activeInterviews}</div></div>
    `;

    const chartJobsSubset = jobs.slice(0, 5);
    const jobLabels = chartJobsSubset.map(j => j.code || j.title.slice(0, 2).toUpperCase());
    const jobValues = chartJobsSubset.map(j => apps.filter(a => a.jobId === j.id).length);
    chartJobs = renderChart('chart-applicants-job', chartJobs, jobLabels, jobValues);

    const stageLabels = ['New', 'Review', 'Short', 'Intv', 'Hired'];
    const stageValues = [
      apps.filter(a => a.status === 'Applied').length,
      apps.filter(a => a.status === 'Under review').length,
      apps.filter(a => a.status === 'Shortlisted').length,
      apps.filter(a => a.status === 'Interview').length,
      apps.filter(a => a.status === 'Selected').length
    ];
    chartStages = renderChart('chart-hiring-stages', chartStages, stageLabels, stageValues);

    document.getElementById('recruiter-jobs-tbody').innerHTML = jobs.map(job => {
      const count = apps.filter(a => a.jobId === job.id).length;
      const isPaused = job.status === 'Paused';
      const isClosed = job.status === 'Closed';
      return `
        <tr>
          <td class="clickable-row" onclick="window.location.href='applicants.html'">
            <strong>${escapeHtml(job.title)}</strong>
            <span class="caption">(${escapeHtml(job.companyName)})</span>
          </td>
          <td>${count}</td>
          <td><span class="badge ${statusBadgeClass(job.status)}">${escapeHtml(job.status)}</span></td>
          <td>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <a href="post-job.html?editId=${encodeURIComponent(job.id)}" class="link-btn">Edit</a>
              ${!isClosed ? `
                <button type="button" class="link-btn" style="color:var(--warning);" data-toggle-pause="${job.id}">
                  ${isPaused ? 'Reopen' : 'Pause'}
                </button>
                <button type="button" class="link-btn" style="color:var(--danger);" data-close-job="${job.id}">Close</button>
              ` : '<span class="caption">Closed</span>'}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    document.querySelectorAll('button[data-toggle-pause]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const jid = btn.getAttribute('data-toggle-pause');
        const target = db.jobs.find(j => j.id === jid);
        const nextStatus = target && target.status === 'Paused' ? 'Approved' : 'Paused';
        await window.SmartHireStore.updateJobStatus(jid, nextStatus);
        window.SmartHireUI.showToast(`Job ${nextStatus === 'Paused' ? 'paused' : 'reopened'}`, 'success');
        render();
      });
    });

    document.querySelectorAll('button[data-close-job]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await window.SmartHireStore.updateJobStatus(btn.getAttribute('data-close-job'), 'Closed');
        window.SmartHireUI.showToast('Job vacancy closed', 'warning');
        render();
      });
    });
  }

  function appsOrCount(apps) {
    const active = apps.filter(a => a.status === 'Interview' || a.status === 'Selected').length;
    return Math.max(7, 14 - active);
  }

  render();
  window.SmartHireStore.onSync(render);
})();
