(async function () {
  await window.SmartHireStore.initStore();
  window.SmartHireUI.renderPublicHeader('jobs');
  window.SmartHireUI.renderPublicFooter();

  const { escapeHtml } = window.SmartHireUI;
  const params = new URLSearchParams(window.location.search);

  const state = {
    q: params.get('q') || '',
    loc: params.get('loc') || '',
    company: params.get('company') || '',
    sort: 'newest',
    filters: new Set()
  };

  const FILTER_OPTIONS = [
    { id: 'sal-3-6', label: 'Salary: 3-6 LPA' },
    { id: 'sal-6-10', label: 'Salary: 6-10 LPA' },
    { id: 'sal-10-plus', label: 'Salary: 10+ LPA' },
    { id: 'type-Full-time', label: 'Full-time' },
    { id: 'type-Internship', label: 'Internship' },
    { id: 'type-Remote', label: 'Remote' },
    { id: 'exp-Fresher', label: 'Fresher' },
    { id: 'exp-1-3 years', label: '1-3 years' }
  ];

  const qInput = document.getElementById('filter-q');
  const locInput = document.getElementById('filter-loc');
  qInput.value = state.q;
  locInput.value = state.loc;

  function renderFilterMarkup(prefix) {
    return FILTER_OPTIONS.map(opt => `
      <label class="filter-option">
        <input type="checkbox" data-filter-id="${opt.id}" id="${prefix}-${opt.id}" ${state.filters.has(opt.id) ? 'checked' : ''} />
        <span>${escapeHtml(opt.label)}</span>
      </label>
    `).join('');
  }

  function syncCheckboxes() {
    document.querySelectorAll('input[data-filter-id]').forEach(cb => {
      cb.checked = state.filters.has(cb.getAttribute('data-filter-id'));
    });
  }

  function bindFilterBoxes(containerId) {
    const container = document.getElementById(containerId);
    container.innerHTML = renderFilterMarkup(containerId);
    container.querySelectorAll('input[data-filter-id]').forEach(cb => {
      cb.addEventListener('change', () => {
        const fid = cb.getAttribute('data-filter-id');
        if (cb.checked) state.filters.add(fid);
        else state.filters.delete(fid);
        syncCheckboxes();
        renderJobs();
      });
    });
  }

  function matchesSalary(job, salFilters) {
    if (salFilters.length === 0) return true;
    return salFilters.some(f => {
      if (f === 'sal-3-6') return job.salaryMin <= 6 && job.salaryMax >= 3;
      if (f === 'sal-6-10') return job.salaryMin <= 10 && job.salaryMax >= 6;
      if (f === 'sal-10-plus') return job.salaryMax >= 10;
      return true;
    });
  }

  function clearAllFilters() {
    state.q = '';
    state.loc = '';
    state.company = '';
    state.filters.clear();
    qInput.value = '';
    locInput.value = '';
    syncCheckboxes();
    renderJobs();
  }

  function renderJobs() {
    const db = window.SmartHireStore.getDb();
    let jobs = db.jobs.filter(j => j.status === 'Approved');

    if (state.q.trim()) {
      const needle = state.q.trim().toLowerCase();
      jobs = jobs.filter(j =>
        j.title.toLowerCase().includes(needle) ||
        j.companyName.toLowerCase().includes(needle) ||
        (j.skills || []).some(s => s.toLowerCase().includes(needle))
      );
    }

    if (state.loc.trim()) {
      const locNeedle = state.loc.trim().toLowerCase();
      jobs = jobs.filter(j => j.location.toLowerCase().includes(locNeedle));
    }

    if (state.company.trim()) {
      const compNeedle = state.company.trim().toLowerCase();
      jobs = jobs.filter(j => j.companyName.toLowerCase() === compNeedle);
    }

    const salFilters = [...state.filters].filter(f => f.startsWith('sal-'));
    const typeFilters = [...state.filters].filter(f => f.startsWith('type-')).map(f => f.replace('type-', ''));
    const expFilters = [...state.filters].filter(f => f.startsWith('exp-')).map(f => f.replace('exp-', ''));

    jobs = jobs.filter(j => matchesSalary(j, salFilters));
    if (typeFilters.length > 0) {
      jobs = jobs.filter(j => typeFilters.includes(j.employmentType) || (typeFilters.includes('Remote') && j.location.toLowerCase() === 'remote'));
    }
    if (expFilters.length > 0) {
      jobs = jobs.filter(j => expFilters.includes(j.experienceLevel));
    }

    const currentUser = window.SmartHireStore.getCurrentUser();
    const isCandidate = currentUser && currentUser.role === 'candidate';

    if (state.sort === 'best-match' && isCandidate) {
      jobs.sort((a, b) => window.SmartHireAI.scoreCandidateForJob(currentUser, b).score - window.SmartHireAI.scoreCandidateForJob(currentUser, a).score);
    } else if (state.sort === 'salary-desc') {
      jobs.sort((a, b) => b.salaryMax - a.salaryMax);
    } else if (state.sort === 'salary-asc') {
      jobs.sort((a, b) => a.salaryMin - b.salaryMin);
    } else {
      jobs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    document.getElementById('results-count').textContent = `${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'} found`;
    const companyPill = document.getElementById('active-company-pill');
    companyPill.innerHTML = state.company
      ? `<span class="skill-chip">Company: ${escapeHtml(state.company)} <button type="button" id="clear-company-btn" aria-label="Remove company filter">×</button></span>`
      : '';
    const clearCompBtn = document.getElementById('clear-company-btn');
    if (clearCompBtn) {
      clearCompBtn.addEventListener('click', () => {
        state.company = '';
        renderJobs();
      });
    }

    const grid = document.getElementById('jobs-results-grid');
    if (jobs.length === 0) {
      grid.innerHTML = `
        <div class="card" style="grid-column:1 / -1;text-align:center;padding:40px 24px;">
          <h3>No matching jobs found</h3>
          <p class="caption" style="margin-bottom:16px;">Try adjusting your search keywords, location, or active filters.</p>
          <button type="button" class="btn btn-primary" id="empty-clear-btn">Clear filters</button>
        </div>
      `;
      document.getElementById('empty-clear-btn').addEventListener('click', clearAllFilters);
      return;
    }

    grid.innerHTML = jobs.map(job => {
      const matchBadge = isCandidate
        ? (() => {
            const m = window.SmartHireAI.scoreCandidateForJob(currentUser, job);
            return `<span class="badge ${m.badgeClass}">${m.score}% match</span>`;
          })()
        : '';
      return `
        <a href="job-details.html?id=${encodeURIComponent(job.id)}" class="job-card">
          <div class="ai-card-header">
            <h3 class="job-title">${escapeHtml(job.title)}</h3>
            ${matchBadge}
          </div>
          <div class="job-meta">${escapeHtml(job.companyName)} - ${escapeHtml(job.location)}</div>
          <span class="badge badge-primary">${escapeHtml(job.employmentType)}</span>
          <div class="job-salary">Rs ${escapeHtml(job.salaryMin)}-${escapeHtml(job.salaryMax)} LPA</div>
        </a>
      `;
    }).join('');
  }

  bindFilterBoxes('desktop-filters-body');
  bindFilterBoxes('mobile-filters-body');

  document.getElementById('listing-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.q = qInput.value;
    state.loc = locInput.value;
    renderJobs();
  });

  document.getElementById('sort-select').addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderJobs();
  });

  document.getElementById('desktop-clear-filters').addEventListener('click', clearAllFilters);

  const sheet = document.getElementById('mobile-filters-sheet');
  document.getElementById('open-mobile-filters').addEventListener('click', () => sheet.classList.add('open'));
  document.getElementById('close-mobile-filters').addEventListener('click', () => sheet.classList.remove('open'));
  document.getElementById('mobile-apply-filters').addEventListener('click', () => sheet.classList.remove('open'));
  document.getElementById('mobile-clear-filters').addEventListener('click', () => {
    clearAllFilters();
    sheet.classList.remove('open');
  });
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) sheet.classList.remove('open');
  });

  renderJobs();
  window.SmartHireStore.onSync(renderJobs);
})();
