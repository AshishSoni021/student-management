/* Student Attendance System — Client-Side Logic */

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = 'toast toast--visible toast--' + type;
  setTimeout(() => { toast.className = 'toast'; }, 3500);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ── Dashboard init ────────────────────────────────────────── */
(function initDashboard() {
  const tableContainer = document.getElementById('table-container');
  if (!tableContainer) return;

  const datePicker = document.getElementById('date-picker');
  const today = new Date().toISOString().slice(0, 10);
  datePicker.value = today;

  loadDashboard(today);
  loadStudents('');

  datePicker.addEventListener('change', () => {
    loadDashboard(datePicker.value);
  });
})();

async function loadDashboard(date) {
  loadSummary(date);
  loadAttendance(date);
}

async function loadSummary(date) {
  try {
    const res = await fetch(`/api/attendance/summary?date=${date}`);
    if (!res.ok) throw new Error('Failed');
    const data = await res.json();

    const el = id => document.getElementById(id);
    el('stat-total').textContent = data.total;
    el('stat-present').textContent = data.present;
    el('stat-absent').textContent = data.absent;
    el('stat-late').textContent = data.late;
  } catch (err) {
    console.error('Summary error:', err);
  }
}

async function loadAttendance(date) {
  const container = document.getElementById('table-container');
  try {
    const res = await fetch(`/api/attendance?date=${date}`);
    if (!res.ok) throw new Error('Failed to load attendance');
    const data = await res.json();

    const marked = data.records.filter(r => r.status);
    const badge = document.getElementById('results-badge');
    if (badge) badge.textContent = marked.length + ' of ' + data.records.length + ' marked';

    if (data.records.length === 0) {
      container.innerHTML = '<div style="text-align:center; padding:24px; color:#6b7280;">No students registered yet.</div>';
      return;
    }

    if (marked.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:24px; color:#6b7280;">
          <p style="margin-bottom:12px;">No attendance marked for this date yet.</p>
          <a class="btn btn--primary" href="/attendance/mark">Mark Attendance</a>
        </div>`;
      return;
    }

    let html = `
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>#</th><th>Name</th><th>Department</th><th>Year</th><th>Status</th></tr></thead>
          <tbody>`;

    marked.forEach((r, i) => {
      const statusClass = r.status === 'present' ? 'badge--green'
        : r.status === 'absent' ? 'badge--red'
        : 'badge--amber';
      html += `
            <tr>
              <td>${i + 1}</td>
              <td><strong>${escapeHtml(r.full_name)}</strong></td>
              <td>${escapeHtml(r.department)}</td>
              <td>${r.year_level}</td>
              <td><span class="badge ${statusClass}">${r.status.charAt(0).toUpperCase() + r.status.slice(1)}</span></td>
            </tr>`;
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
  } catch (err) {
    container.innerHTML = `<p style="color:#dc2626; text-align:center; padding:24px;">${err.message}</p>`;
  }
}

/* ── Student list ──────────────────────────────────────────── */
async function loadStudents(search) {
  const container = document.getElementById('student-container');
  if (!container) return;

  try {
    const url = search
      ? `/api/students?search=${encodeURIComponent(search)}`
      : '/api/students';
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to load students');
    const data = await res.json();

    if (data.students.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:24px; color:#6b7280;">
          <p style="margin-bottom:12px;">No students found.</p>
          <a class="btn btn--primary" href="/students/new">+ Add Student</a>
        </div>`;
      return;
    }

    let html = `
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Department</th><th>Year</th><th>Actions</th></tr></thead>
          <tbody>`;

    data.students.forEach(s => {
      html += `
            <tr>
              <td>${s.id}</td>
              <td><strong>${escapeHtml(s.full_name)}</strong></td>
              <td>${escapeHtml(s.email)}</td>
              <td>${escapeHtml(s.phone)}</td>
              <td><span class="badge">${escapeHtml(s.department)}</span></td>
              <td>${s.year_level}</td>
              <td class="actions-cell">
                <a class="btn btn--sm" href="/students/new?edit=${s.id}">Edit</a>
                <button class="btn btn--sm btn--danger" onclick="deleteStudent(${s.id})">Delete</button>
              </td>
            </tr>`;
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
  } catch (err) {
    container.innerHTML = `<p style="color:#dc2626; text-align:center; padding:24px;">${err.message}</p>`;
  }
}

async function deleteStudent(id) {
  if (!confirm('Delete this student? All their attendance records will also be deleted.')) return;
  try {
    const res = await fetch(`/api/students/${id}`, { method: 'DELETE' });
    if (!res.ok) { const e = await res.json(); throw new Error(e.error); }
    showToast('Student deleted', 'success');
    setTimeout(() => location.reload(), 600);
  } catch (err) {
    showToast(err.message, 'error');
  }
}
