(async function () {
  await window.SmartHireStore.initStore();
  window.SmartHireUI.renderPublicHeader('home');
  window.SmartHireUI.renderPublicFooter();

  const { escapeHtml } = window.SmartHireUI;

  function renderHome() {
    const db = window.SmartHireStore.getDb();
    const approvedJobs = db.jobs.filter(j => j.status === 'Approved');
    const featured = approvedJobs.filter(j => j.featured).slice(0, 4);
    const displayJobs = featured.length >= 4 ? featured : approvedJobs.slice(0, 4);

    const grid = document.getElementById('featured-jobs-grid');
    grid.innerHTML = displayJobs.map(job => `
      <a href="pages/job-details.html?id=${encodeURIComponent(job.id)}" class="job-card">
        <h3 class="job-title">${escapeHtml(job.title)}</h3>
        <div class="job-meta">${escapeHtml(job.companyName)} - ${escapeHtml(job.location)}</div>
        <span class="badge badge-primary">${escapeHtml(job.employmentType)}</span>
        <div class="job-salary">Rs ${escapeHtml(job.salaryMin)}-${escapeHtml(job.salaryMax)} LPA</div>
      </a>
    `).join('');

    const compGrid = document.getElementById('popular-companies-grid');
    const activeCompanies = db.companies.filter(c => c.status === 'Approved').slice(0, 5);
    compGrid.innerHTML = activeCompanies.map(c => {
      const openCount = approvedJobs.filter(j => j.companyId === c.id || j.companyName === c.name).length;
      return `
        <a href="pages/jobs.html?company=${encodeURIComponent(c.name)}" class="company-card">
          <span style="font-size:17px;">${escapeHtml(c.name)}</span>
          <span class="caption">${openCount} open ${openCount === 1 ? 'role' : 'roles'}</span>
        </a>
      `;
    }).join('');
  }

  document.getElementById('hero-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('hero-q').value.trim();
    const loc = document.getElementById('hero-loc').value.trim();
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (loc) params.set('loc', loc);
    const qs = params.toString();
    window.location.href = `pages/jobs.html${qs ? '?' + qs : ''}`;
  });

  renderHome();
  window.SmartHireStore.onSync(renderHome);
})();
