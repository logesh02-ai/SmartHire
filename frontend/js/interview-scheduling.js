(async function () {
  await window.SmartHireStore.initStore();
  const guard = window.SmartHireUI.requireRole(['recruiter']);
  if (!guard) return;
  if (guard.unauthorized) {
    window.location.href = window.SmartHireUI.getDashboardPath(guard.user.role);
    return;
  }

  const { escapeHtml, statusBadgeClass, showToast, openModal, renderPortalSidebar, renderAvatar, formatInterviewDate } = window.SmartHireUI;
  renderPortalSidebar('recruiter', 'interviews');
  renderAvatar(window.SmartHireStore.getCurrentUser());

  const dateInput = document.getElementById('int-date');
  const timeInput = document.getElementById('int-time');
  dateInput.value = '2027-01-06';

  function checkClash() {
    const date = dateInput.value;
    const time = timeInput.value;
    const clash = window.SmartHireStore.checkInterviewClash(date, time);
    const box = document.getElementById('clash-warning-box');
    if (clash) {
      box.innerHTML = `<div class="alert alert-warning">Time slot clash detected with <strong>${escapeHtml(clash.candidateName)}</strong> (${escapeHtml(formatInterviewDate(clash.date, clash.time))}). Consider picking another slot.</div>`;
    } else {
      box.innerHTML = '';
    }
  }

  function populateCandidates() {
    const db = window.SmartHireStore.getDb();
    const select = document.getElementById('int-candidate');
    const apps = db.applications;
    select.innerHTML = apps.map(app => {
      const cand = db.users.find(u => u.id === app.candidateId);
      const job = db.jobs.find(j => j.id === app.jobId);
      if (!cand) return '';
      return `<option value="${app.id}" data-cand-id="${cand.id}" data-cand-name="${escapeHtml(cand.fullName)}" data-job-title="${escapeHtml(job ? job.title : 'Role')}" data-company-name="${escapeHtml(job ? job.companyName : 'SmartHire')}">${escapeHtml(cand.fullName)} — ${escapeHtml(job ? job.title : 'Role')}</option>`;
    }).join('');
  }

  function renderTable() {
    const db = window.SmartHireStore.getDb();
    const tbody = document.getElementById('interviews-tbody');
    if (db.interviews.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="caption">No interviews scheduled yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = db.interviews.map(intv => `
      <tr>
        <td>
          <strong>${escapeHtml(intv.candidateName)}</strong>
          <div class="caption">${escapeHtml(intv.jobTitle)} • ${escapeHtml(intv.type)} • ${escapeHtml(intv.interviewer || 'Hiring Panel')}</div>
        </td>
        <td>${escapeHtml(formatInterviewDate(intv.date, intv.time))}</td>
        <td><span class="badge ${statusBadgeClass(intv.status)}">${escapeHtml(intv.status)}</span></td>
        <td>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="link-btn" data-reschedule="${intv.id}">Reschedule</button>
            ${intv.status !== 'Completed' && intv.status !== 'Cancelled' ? `<button type="button" class="link-btn" style="color:var(--success);" data-complete="${intv.id}">Complete</button>` : ''}
            ${intv.status !== 'Cancelled' ? `<button type="button" class="link-btn" style="color:var(--danger);" data-cancel="${intv.id}">Cancel</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('button[data-complete]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await window.SmartHireStore.updateInterview(btn.getAttribute('data-complete'), { status: 'Completed' });
        showToast('Interview marked as Completed', 'success');
        renderTable();
        checkClash();
      });
    });

    tbody.querySelectorAll('button[data-cancel]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await window.SmartHireStore.updateInterview(btn.getAttribute('data-cancel'), { status: 'Cancelled' });
        showToast('Interview cancelled', 'warning');
        renderTable();
        checkClash();
      });
    });

    tbody.querySelectorAll('button[data-reschedule]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-reschedule');
        const db2 = window.SmartHireStore.getDb();
        const item = db2.interviews.find(i => i.id === id);
        if (!item) return;

        openModal({
          title: `Reschedule — ${item.candidateName}`,
          bodyHtml: `
            <div class="form-group">
              <label for="resc-date" class="form-label">New Date</label>
              <input type="date" id="resc-date" class="input" value="${escapeHtml(item.date)}" />
            </div>
            <div class="form-group">
              <label for="resc-time" class="form-label">New Time</label>
              <input type="time" id="resc-time" class="input" value="${escapeHtml(item.time)}" />
            </div>
            <div id="resc-clash"></div>
          `,
          actionsHtml: `
            <button type="button" class="btn btn-ghost" id="resc-cancel">Close</button>
            <button type="button" class="btn btn-primary" id="resc-save">Save new slot</button>
          `,
          onMount: (card, close) => {
            const dEl = card.querySelector('#resc-date');
            const tEl = card.querySelector('#resc-time');
            const cEl = card.querySelector('#resc-clash');
            const checkModalClash = () => {
              const c = window.SmartHireStore.checkInterviewClash(dEl.value, tEl.value, id);
              cEl.innerHTML = c ? `<div class="alert alert-warning">Clashes with ${escapeHtml(c.candidateName)}</div>` : '';
            };
            dEl.addEventListener('change', checkModalClash);
            tEl.addEventListener('change', checkModalClash);
            card.querySelector('#resc-cancel').addEventListener('click', close);
            card.querySelector('#resc-save').addEventListener('click', async () => {
              await window.SmartHireStore.updateInterview(id, { date: dEl.value, time: tEl.value, status: 'Approved' });
              close();
              showToast('Interview rescheduled', 'success');
              renderTable();
              checkClash();
            });
          }
        });
      });
    });
  }

  dateInput.addEventListener('change', checkClash);
  timeInput.addEventListener('change', checkClash);

  document.getElementById('schedule-interview-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const select = document.getElementById('int-candidate');
    const opt = select.options[select.selectedIndex];
    const date = dateInput.value;
    const time = timeInput.value;
    const type = document.getElementById('int-type').value;
    const meetingLink = document.getElementById('int-link').value.trim();

    document.getElementById('int-date-err').textContent = !date ? 'Date is required.' : '';
    document.getElementById('int-time-err').textContent = !time ? 'Time is required.' : '';
    document.getElementById('int-link-err').textContent = !meetingLink ? 'Meeting link or venue is required.' : '';
    if (!date || !time || !meetingLink || !opt) return;

    await window.SmartHireStore.scheduleInterview({
      applicationId: opt.value,
      candidateId: opt.getAttribute('data-cand-id'),
      candidateName: opt.getAttribute('data-cand-name'),
      jobTitle: opt.getAttribute('data-job-title'),
      companyName: opt.getAttribute('data-company-name'),
      date,
      time,
      type,
      meetingLink,
      interviewer: document.getElementById('int-interviewer').value.trim() || 'Hiring Panel'
    });

    showToast('Interview scheduled and synced to candidate!', 'success');
    document.getElementById('int-link').value = '';
    document.getElementById('int-interviewer').value = '';
    renderTable();
    checkClash();
  });

  populateCandidates();
  renderTable();
  checkClash();
  window.SmartHireStore.onSync(() => {
    populateCandidates();
    renderTable();
    checkClash();
  });
})();
