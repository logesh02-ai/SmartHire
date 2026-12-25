(async function () {
  await window.SmartHireStore.initStore();
  window.SmartHireUI.renderPublicHeader('');

  const { getDashboardPath, showToast, escapeHtml } = window.SmartHireUI;
  const params = new URLSearchParams(window.location.search);
  const returnUrl = params.get('returnUrl');
  const initialRole = params.get('role');

  let loginRole = ['candidate', 'recruiter', 'admin'].includes(initialRole) ? initialRole : 'candidate';
  let registerRole = initialRole === 'recruiter' ? 'recruiter' : 'candidate';

  if (returnUrl) {
    document.getElementById('auth-return-banner').innerHTML = `
      <div class="alert alert-info">Please log in or create an account to continue to your requested action.</div>
    `;
  }

  function setupToggle(containerId, currentVal, onChange) {
    const container = document.getElementById(containerId);
    const buttons = container.querySelectorAll('button[data-role]');
    const sync = (val) => {
      buttons.forEach(b => b.classList.toggle('active', b.getAttribute('data-role') === val));
    };
    sync(currentVal);
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-role');
        sync(next);
        onChange(next);
      });
    });
  }

  setupToggle('login-role-toggle', loginRole, (r) => { loginRole = r; });
  setupToggle('register-role-toggle', registerRole, (r) => { registerRole = r; });

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function setFieldError(inputId, errId, message) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (input) input.classList.toggle('is-error', Boolean(message));
    if (err) err.textContent = message || '';
  }

  function redirectAfterAuth(user) {
    if (returnUrl) {
      window.location.href = decodeURIComponent(returnUrl);
      return;
    }
    window.location.href = getDashboardPath(user.role);
  }

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    document.getElementById('login-general-err').textContent = '';

    let valid = true;
    if (!isValidEmail(email)) {
      setFieldError('login-email', 'login-email-err', 'Please enter a valid email address.');
      valid = false;
    } else {
      setFieldError('login-email', 'login-email-err', '');
    }
    if (!password) {
      setFieldError('login-password', 'login-password-err', 'Password is required.');
      valid = false;
    } else {
      setFieldError('login-password', 'login-password-err', '');
    }
    if (!valid) return;

    try {
      const user = await window.SmartHireStore.login(email, password, loginRole);
      showToast(`Welcome back, ${user.fullName}!`, 'success');
      redirectAfterAuth(user);
    } catch (err) {
      document.getElementById('login-general-err').textContent = err.message;
    }
  });

  document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    document.getElementById('reg-general-err').textContent = '';

    let valid = true;
    if (fullName.length < 2) {
      setFieldError('reg-name', 'reg-name-err', 'Please enter your full name.');
      valid = false;
    } else {
      setFieldError('reg-name', 'reg-name-err', '');
    }
    if (!isValidEmail(email)) {
      setFieldError('reg-email', 'reg-email-err', 'Please enter a valid email address.');
      valid = false;
    } else {
      setFieldError('reg-email', 'reg-email-err', '');
    }
    if (password.length < 6) {
      setFieldError('reg-password', 'reg-password-err', 'Password must be at least 6 characters.');
      valid = false;
    } else {
      setFieldError('reg-password', 'reg-password-err', '');
    }
    if (!valid) return;

    try {
      const user = await window.SmartHireStore.register(fullName, email, password, registerRole);
      showToast('Account created successfully!', 'success');
      redirectAfterAuth(user);
    } catch (err) {
      document.getElementById('reg-general-err').textContent = err.message;
    }
  });

  document.getElementById('forgot-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgot-email').value.trim();
    const fb = document.getElementById('forgot-feedback');
    fb.innerHTML = '';

    if (!isValidEmail(email)) {
      setFieldError('forgot-email', 'forgot-email-err', 'Please enter your registered email address.');
      return;
    }
    setFieldError('forgot-email', 'forgot-email-err', '');

    try {
      const msg = await window.SmartHireStore.forgotPassword(email);
      fb.innerHTML = `<div class="alert alert-success" style="margin:0;">${escapeHtml(msg)}</div>`;
      showToast('Reset link sent', 'success');
    } catch (err) {
      setFieldError('forgot-email', 'forgot-email-err', err.message);
    }
  });

  document.getElementById('focus-forgot-btn').addEventListener('click', () => {
    const card = document.getElementById('forgot-card');
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('forgot-email').focus();
  });

  document.getElementById('demo-candidate-btn').addEventListener('click', async () => {
    const user = await window.SmartHireStore.quickLogin('candidate');
    redirectAfterAuth(user);
  });
  document.getElementById('demo-recruiter-btn').addEventListener('click', async () => {
    const user = await window.SmartHireStore.quickLogin('recruiter');
    redirectAfterAuth(user);
  });
  document.getElementById('demo-admin-btn').addEventListener('click', async () => {
    const user = await window.SmartHireStore.quickLogin('admin');
    redirectAfterAuth(user);
  });
})();
