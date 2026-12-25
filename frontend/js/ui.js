(function () {
  function isInPagesDir() {
    return window.location.pathname.includes('/pages/') || window.location.pathname.includes('\\pages\\');
  }

  function route(relPath) {
    const inPages = isInPagesDir();
    if (relPath === 'index.html') {
      return inPages ? '../index.html' : 'index.html';
    }
    return inPages ? relPath.replace(/^pages\//, '') : (relPath.startsWith('pages/') ? relPath : `pages/${relPath}`);
  }

  function getDashboardPath(role) {
    if (role === 'admin') return route('pages/admin-dashboard.html');
    if (role === 'recruiter') return route('pages/recruiter-dashboard.html');
    return route('pages/candidate-dashboard.html');
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusBadgeClass(status) {
    switch (status) {
      case 'Approved':
      case 'Shortlisted':
      case 'Selected':
      case 'Completed':
        return 'badge-success';
      case 'Pending':
      case 'Under review':
      case 'Paused':
        return 'badge-warning';
      case 'Rejected':
      case 'Suspended':
      case 'Cancelled':
      case 'Closed':
        return 'badge-danger';
      case 'Interview':
      case 'Applied':
      default:
        return 'badge-primary';
    }
  }

  function ensureToastContainer() {
    let el = document.getElementById('toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast-container';
      el.className = 'toast-container';
      document.body.appendChild(el);
    }
    return el;
  }

  function showToast(message, type = 'primary') {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  function openModal({ title, bodyHtml, actionsHtml = '', onMount }) {
    let backdrop = document.getElementById('sh-modal-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'sh-modal-backdrop';
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="sh-modal-title"></div>`;
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal();
      });
      document.body.appendChild(backdrop);
    }
    const card = backdrop.querySelector('.modal-card');
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;">
        <h2 id="sh-modal-title" style="margin:0;">${escapeHtml(title)}</h2>
        <button type="button" class="btn btn-ghost btn-sm" id="sh-modal-close" aria-label="Close modal">✕</button>
      </div>
      <div id="sh-modal-body">${bodyHtml}</div>
      ${actionsHtml ? `<div style="display:flex;gap:12px;justify-content:flex-end;margin-top:20px;">${actionsHtml}</div>` : ''}
    `;
    card.querySelector('#sh-modal-close').addEventListener('click', closeModal);
    backdrop.classList.add('open');
    if (onMount) onMount(card, closeModal);
  }

  function closeModal() {
    const backdrop = document.getElementById('sh-modal-backdrop');
    if (backdrop) backdrop.classList.remove('open');
  }

  function openResumePreview(candidateName, profile) {
    const resumeName = (profile && profile.resumeName) || 'resume.pdf';
    const dataUrl = profile && profile.resumeDataUrl;
    const skills = (profile && profile.skills) || [];
    const previewHtml = dataUrl
      ? `<iframe src="${dataUrl}" title="Resume Preview" style="width:100%;height:420px;border:1px solid var(--border);border-radius:8px;"></iframe>`
      : `
        <div style="border:1px solid var(--border);border-radius:8px;padding:24px;background:var(--surface);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <strong style="font-size:18px;">${escapeHtml(candidateName)}</strong>
            <span class="badge badge-primary">${escapeHtml(resumeName)}</span>
          </div>
          <p class="caption" style="margin:0 0 12px;">${escapeHtml((profile && profile.education) || 'B.Tech / Graduate')} • ${escapeHtml((profile && profile.location) || 'India')} • ${escapeHtml((profile && profile.experience) || 'Fresher')}</p>
          <p style="margin:0 0 12px;font-size:14px;"><strong>Objective:</strong> Seeking ${escapeHtml((profile && profile.jobPreference) || 'software and product engineering')} opportunities.</p>
          <div style="font-size:14px;margin-bottom:8px;"><strong>Key Skills:</strong></div>
          <div class="skills-row">${skills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('') || '<span class="caption">No skills listed</span>'}</div>
        </div>
      `;
    openModal({
      title: `Resume — ${resumeName}`,
      bodyHtml: previewHtml,
      actionsHtml: `<button type="button" class="btn btn-primary" id="resume-ok">Close</button>`,
      onMount: (card, close) => {
        card.querySelector('#resume-ok').addEventListener('click', close);
      }
    });
  }

  function renderPublicHeader(activeNav = 'home') {
    const header = document.getElementById('site-header');
    if (!header) return;
    const user = window.SmartHireStore.getCurrentUser();

    const authDesktop = user
      ? `
        <a href="${getDashboardPath(user.role)}" class="btn btn-outline">${escapeHtml(user.role.charAt(0).toUpperCase() + user.role.slice(1))} Dashboard</a>
        <button type="button" class="btn btn-primary" id="nav-logout-btn">Log out</button>
      `
      : `
        <a href="${route('pages/auth.html')}?mode=login" class="btn btn-outline">Log in</a>
        <a href="${route('pages/auth.html')}?mode=register" class="btn btn-primary">Sign up</a>
      `;

    const authMobile = user
      ? `
        <a href="${getDashboardPath(user.role)}" class="btn btn-outline btn-block">${escapeHtml(user.role.charAt(0).toUpperCase() + user.role.slice(1))} Dashboard</a>
        <button type="button" class="btn btn-primary btn-block" id="mobile-logout-btn">Log out</button>
      `
      : `
        <a href="${route('pages/auth.html')}?mode=login" class="btn btn-outline btn-block">Log in</a>
        <a href="${route('pages/auth.html')}?mode=register" class="btn btn-primary btn-block">Sign up</a>
      `;

    header.className = 'site-header';
    header.innerHTML = `
      <div class="container navbar">
        <a href="${route('index.html')}" class="brand-logo">SmartHire</a>
        <nav class="nav-links" aria-label="Primary Navigation">
          <a href="${route('index.html')}" class="nav-link ${activeNav === 'home' ? 'active' : ''}">Home</a>
          <a href="${route('pages/jobs.html')}" class="nav-link ${activeNav === 'jobs' ? 'active' : ''}">Find Jobs</a>
          <a href="${route('index.html')}#companies" class="nav-link ${activeNav === 'companies' ? 'active' : ''}">Companies</a>
          <a href="${route('index.html')}#about" class="nav-link ${activeNav === 'about' ? 'active' : ''}">About</a>
        </nav>
        <div class="nav-actions">${authDesktop}</div>
        <button type="button" class="hamburger-btn" id="public-menu-toggle" aria-label="Toggle navigation menu" aria-expanded="false">☰</button>
      </div>
      <div class="mobile-drawer" id="public-mobile-drawer">
        <a href="${route('index.html')}">Home</a>
        <a href="${route('pages/jobs.html')}">Find Jobs</a>
        <a href="${route('index.html')}#companies">Companies</a>
        <a href="${route('index.html')}#about">About</a>
        ${authMobile}
      </div>
    `;

    const toggle = header.querySelector('#public-menu-toggle');
    const drawer = header.querySelector('#public-mobile-drawer');
    toggle.addEventListener('click', () => {
      const open = drawer.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });

    const doLogout = () => {
      window.SmartHireStore.logout();
      showToast('Logged out successfully', 'success');
      window.location.href = route('index.html');
    };
    const btn1 = header.querySelector('#nav-logout-btn');
    const btn2 = header.querySelector('#mobile-logout-btn');
    if (btn1) btn1.addEventListener('click', doLogout);
    if (btn2) btn2.addEventListener('click', doLogout);
  }

  function renderPublicFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer) return;
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container">
        <div class="footer-brand">SmartHire</div>
        <div class="footer-links">
          <a href="${route('pages/jobs.html')}">Find Jobs</a>
          <a href="${route('pages/auth.html')}?mode=login&role=recruiter">Post a Job</a>
          <a href="#about" id="footer-contact-link">Contact</a>
          <a href="#about" id="footer-privacy-link">Privacy</a>
        </div>
      </div>
    `;
    const contact = footer.querySelector('#footer-contact-link');
    const privacy = footer.querySelector('#footer-privacy-link');
    contact.addEventListener('click', (e) => {
      e.preventDefault();
      openModal({
        title: 'Contact SmartHire',
        bodyHtml: '<p>Reach our recruitment support team at <strong>support@smarthire.com</strong> or visit our Chennai &amp; Bengaluru offices.</p>',
        actionsHtml: '<button type="button" class="btn btn-primary" id="ok-btn">Got it</button>',
        onMount: (c, close) => c.querySelector('#ok-btn').addEventListener('click', close)
      });
    });
    privacy.addEventListener('click', (e) => {
      e.preventDefault();
      openModal({
        title: 'Privacy & Data Policy',
        bodyHtml: '<p>Candidate profiles and uploaded PDF resumes are shared only with recruiters for positions you apply to, under role-based access control.</p>',
        actionsHtml: '<button type="button" class="btn btn-primary" id="ok-btn">Close</button>',
        onMount: (c, close) => c.querySelector('#ok-btn').addEventListener('click', close)
      });
    });
  }

  function renderPortalSidebar(role, activeKey, onSectionClick) {
    const sidebar = document.getElementById('portal-sidebar');
    if (!sidebar) return;

    const menus = {
      candidate: [
        { key: 'dashboard', label: 'Dashboard', href: route('pages/candidate-dashboard.html') },
        { key: 'profile', label: 'My Profile', href: route('pages/candidate-profile.html') },
        { key: 'resume-builder', label: 'Resume Builder', href: route('pages/resume-builder.html') },
        { key: 'applications', label: 'Applications', href: route('pages/applications.html') },
        { key: 'jobs', label: 'Find Jobs', href: route('pages/jobs.html') }
      ],
      recruiter: [
        { key: 'dashboard', label: 'Dashboard', href: route('pages/recruiter-dashboard.html') },
        { key: 'post-job', label: 'Post a Job', href: route('pages/post-job.html') },
        { key: 'applicants', label: 'Applicants', href: route('pages/applicants.html') },
        { key: 'interviews', label: 'Interviews', href: route('pages/interviews.html') }
      ],
      admin: [
        { key: 'dashboard', label: 'Dashboard', href: '#overview' },
        { key: 'users', label: 'Users', href: '#users-section' },
        { key: 'companies', label: 'Companies', href: '#companies-section' },
        { key: 'approvals', label: 'Job Approvals', href: '#approvals-section' },
        { key: 'applications', label: 'Applications', href: '#applications-section' }
      ]
    };

    const items = menus[role] || menus.candidate;
    sidebar.innerHTML = `
      <a href="${route('index.html')}" class="sidebar-brand">SmartHire</a>
      <nav class="sidebar-nav" aria-label="Portal Navigation">
        ${items.map(item => `
          <a href="${item.href}" data-nav-key="${item.key}" class="sidebar-link ${activeKey === item.key ? 'active' : ''}">${escapeHtml(item.label)}</a>
        `).join('')}
        <button type="button" class="sidebar-link" id="portal-logout-btn">Log out</button>
      </nav>
    `;

    // Mobile bar + backdrop
    if (!document.getElementById('portal-mobile-bar')) {
      const mobileBar = document.createElement('div');
      mobileBar.id = 'portal-mobile-bar';
      mobileBar.className = 'portal-mobile-bar';
      mobileBar.innerHTML = `
        <a href="${route('index.html')}" class="brand-logo">SmartHire</a>
        <button type="button" class="hamburger-btn" id="portal-menu-btn" aria-label="Open menu">☰</button>
      `;
      const shell = sidebar.parentElement;
      shell.parentElement.insertBefore(mobileBar, shell);

      const backdrop = document.createElement('div');
      backdrop.id = 'portal-sidebar-backdrop';
      backdrop.className = 'portal-sidebar-backdrop';
      document.body.appendChild(backdrop);

      const toggleMenu = (forceClose) => {
        const open = forceClose ? false : !sidebar.classList.contains('open');
        sidebar.classList.toggle('open', open);
        backdrop.classList.toggle('open', open);
      };
      mobileBar.querySelector('#portal-menu-btn').addEventListener('click', () => toggleMenu());
      backdrop.addEventListener('click', () => toggleMenu(true));
    }

    if (onSectionClick) {
      sidebar.querySelectorAll('a[data-nav-key]').forEach(a => {
        a.addEventListener('click', (e) => {
          const key = a.getAttribute('data-nav-key');
          sidebar.querySelectorAll('a[data-nav-key]').forEach(el => el.classList.remove('active'));
          a.classList.add('active');
          sidebar.classList.remove('open');
          const bd = document.getElementById('portal-sidebar-backdrop');
          if (bd) bd.classList.remove('open');
          onSectionClick(key, e);
        });
      });
    }

    sidebar.querySelector('#portal-logout-btn').addEventListener('click', () => {
      window.SmartHireStore.logout();
      showToast('Logged out successfully', 'success');
      window.location.href = route('pages/auth.html');
    });
  }

  function requireRole(allowedRoles) {
    const user = window.SmartHireStore.getCurrentUser();
    if (!user) {
      const target = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `${route('pages/auth.html')}?mode=login&role=${allowedRoles[0]}&returnUrl=${target}`;
      return null;
    }
    if (!allowedRoles.includes(user.role)) {
      return { unauthorized: true, user };
    }
    return { unauthorized: false, user };
  }

  function renderAvatar(user) {
    const el = document.getElementById('portal-avatar');
    if (!el || !user) return;
    const initials = user.fullName.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
    el.textContent = initials;
    el.title = `${user.fullName} (${user.role})`;
  }

  function formatInterviewDate(dateStr, timeStr) {
    if (!dateStr) return '';
    const d = new Date(`${dateStr}T00:00:00`);
    if (isNaN(d.getTime())) return `${dateStr} ${timeStr || ''}`;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getDate()} ${months[d.getMonth()]}, ${timeStr || ''}`.trim();
  }

  window.SmartHireUI = {
    route,
    getDashboardPath,
    escapeHtml,
    statusBadgeClass,
    showToast,
    openModal,
    closeModal,
    openResumePreview,
    renderPublicHeader,
    renderPublicFooter,
    renderPortalSidebar,
    requireRole,
    renderAvatar,
    formatInterviewDate
  };
})();
