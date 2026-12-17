(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const d = DB.data;
  const state = {
    page: 'dashboard',
    query: '',
    filters: {},
    attDate: new Date().toISOString().slice(0, 10),
    attClass: '',
    pageNo: 1,
  };
  const escape = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (char) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[char],
    );
  const initials = (name) =>
    String(name || '')
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || '')
      .join('')
      .toUpperCase();
  const today = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  };
  const currentMonth = () => today().slice(0, 7);
  const dateDayNumber = (date) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
    if (!match) return null;
    const [year, month, day] = match.slice(1).map(Number);
    const timestamp = Date.UTC(year, month - 1, day);
    return new Date(timestamp).toISOString().slice(0, 10) === date
      ? Math.floor(timestamp / 86400000)
      : null;
  };
  const dateFromDayNumber = (dayNumber) =>
    new Date(dayNumber * 86400000).toISOString().slice(0, 10);
  const monthLabel = (month) => {
    const date = new Date(`${month}-01T00:00:00`);
    return Number.isNaN(date.getTime())
      ? month
      : date.toLocaleDateString('en', { month: 'long', year: 'numeric' });
  };
  const paymentDaysUntil = (dueDate) => {
    const dueDay = dateDayNumber(dueDate);
    const todayDay = dateDayNumber(today());
    return dueDay === null || todayDay === null ? null : dueDay - todayDay;
  };
  const paymentTotal = (due) =>
    (due.payments || []).reduce((total, payment) => total + Number(payment.amount || 0), 0);
  const paymentBalance = (due) => Math.max(0, Number(due.amount) - paymentTotal(due));
  const paymentStatus = (due) => {
    if (paymentBalance(due) <= 0) return 'Paid';
    const daysUntil = paymentDaysUntil(due.dueDate);
    if (daysUntil !== null && daysUntil < 0)
      return `Overdue by ${Math.abs(daysUntil)} day${daysUntil === -1 ? '' : 's'}`;
    if (daysUntil === 0) return 'Due today';
    if (daysUntil > 0 && daysUntil <= 3)
      return `Due in ${daysUntil} day${daysUntil === 1 ? '' : 's'}`;
    return paymentTotal(due) > 0 ? 'Partial' : 'Unpaid';
  };
  const paymentStatusClass = (due) => {
    if (paymentBalance(due) <= 0) return 'paid';
    const daysUntil = paymentDaysUntil(due.dueDate);
    if (daysUntil !== null && daysUntil < 0) return 'overdue';
    if (daysUntil === 0) return 'duetoday';
    if (daysUntil > 0 && daysUntil <= 3) return 'duesoon';
    return paymentTotal(due) > 0 ? 'partial' : 'unpaid';
  };
  const paymentNeedsAlert = (due) => {
    const daysUntil = paymentDaysUntil(due.dueDate);
    return paymentBalance(due) > 0 && daysUntil !== null && daysUntil <= 3;
  };
  function ensureRecurringDues() {
    const todayDay = dateDayNumber(today());
    if (todayDay === null) return 0;
    const existing = new Set(
      d.monthlyPayments.map((due) => `${due.studentId}|${due.dueDate}`),
    );
    const generated = [];
    d.students.forEach((student) => {
      if (student.status !== 'Active') return;
      const enrollmentDay = dateDayNumber(student.enrollmentDate);
      const cls = d.classes.find((item) => item.id === student.classId);
      const fee = Number(cls?.monthlyFee);
      if (
        enrollmentDay === null ||
        !cls ||
        !Number.isFinite(fee) ||
        fee <= 0
      )
        return;
      for (let dueDay = enrollmentDay + 30; dueDay <= todayDay + 3; dueDay += 30) {
        const dueDate = dateFromDayNumber(dueDay);
        const key = `${student.id}|${dueDate}`;
        if (existing.has(key)) continue;
        generated.push({
          id: DB.id('monthly'),
          studentId: student.id,
          classId: student.classId,
          month: dueDate.slice(0, 7),
          amount: fee,
          currency: 'KHR',
          dueDate,
          payments: [],
        });
        existing.add(key);
      }
    });
    if (!generated.length) return 0;
    d.monthlyPayments.push(...generated);
    try {
      DB.save();
      return generated.length;
    } catch (error) {
      d.monthlyPayments.splice(d.monthlyPayments.length - generated.length, generated.length);
      toast(error.message, true);
      return 0;
    }
  }
  const iconPaths = {
    search: '<circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle>',
    edit: '<path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path>',
    delete: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"></path>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 19v2h16v-2"></path>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 18v3h16v-3"></path>',
    plus: '<path d="M12 5v14m-7-7h14"></path>',
    check: '<path d="m5 12 4 4L19 6"></path>',
    chart: '<path d="M4 19V5m0 14h17M8 15l4-4 3 3 6-7"></path>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18"></path>',
    wallet:
      '<rect x="3" y="5" width="18" height="15" rx="2"></rect><path d="M3 9h18m-5 5h2"></path>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"></path>',
    more: '<circle cx="5" cy="12" r="1"></circle><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle>',
  };
  function svgIcon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.more}</svg>`;
  }
  function replaceIconMarker(element, marker, name) {
    const node = [...element.childNodes].find(
      (child) => child.nodeType === Node.TEXT_NODE && child.nodeValue.includes(marker),
    );
    if (!node) return;
    const [before, ...after] = node.nodeValue.split(marker);
    const icon = document.createElement('span');
    icon.className = 'ui-icon';
    icon.innerHTML = svgIcon(name);
    const fragment = document.createDocumentFragment();
    if (before) fragment.append(document.createTextNode(before));
    fragment.append(icon);
    if (after.length) fragment.append(document.createTextNode(after.join('?')));
    node.replaceWith(fragment);
  }
  function replaceQuestionMark(element, name) {
    replaceIconMarker(element, '?', name);
  }
  function hydrateIcons(root) {
    $$('.icon-only', root).forEach((button) => {
      const action = Object.keys(button.dataset).find((key) =>
        ['view', 'edit', 'delete'].some((prefix) => key.startsWith(prefix)),
      );
      const name = action?.startsWith('view')
        ? 'eye'
        : action?.startsWith('edit')
          ? 'edit'
          : action?.startsWith('delete')
            ? 'delete'
            : 'more';
      button.innerHTML = svgIcon(name);
      const label =
        button.title ||
        (name === 'eye'
          ? 'View record'
          : name === 'edit'
            ? 'Edit record'
            : name === 'delete'
              ? 'Delete record'
              : name === 'history'
                ? 'View history'
                : button.dataset.page
                  ? `Open ${button.dataset.page}`
                  : 'More actions');
      button.setAttribute('aria-label', label);
    });
    $$('.stat-icon', root).forEach((element) => {
      const symbol = element.textContent.trim();
      element.innerHTML = svgIcon(symbol === '៛' ? 'wallet' : 'chart');
    });
    $$('.search-box', root).forEach((element) => replaceQuestionMark(element, 'search'));
    $$('.list-bullet', root).forEach((element) => replaceQuestionMark(element, 'bell'));
    $$('.quick-link', root).forEach((element) => {
      if (element.textContent.trim().startsWith('៛')) replaceIconMarker(element, '៛', 'wallet');
    });
    $$('.quick-link, [data-action], .btn', root).forEach((element) => {
      const text = element.textContent.toLowerCase();
      const name = text.includes('attendance')
        ? 'calendar'
        : text.includes('result') || text.includes('report')
          ? 'chart'
          : text.includes('backup') || text.includes('export') || text.includes('csv')
            ? 'download'
            : text.includes('restore')
              ? 'upload'
              : text.includes('present')
                ? 'check'
                : 'plus';
      replaceQuestionMark(element, name);
    });
  }

  function toast(message, isError = false) {
    const element = document.createElement('div');
    element.className = `toast${isError ? ' error' : ''}`;
    element.textContent = message;
    $('#toast-root').append(element);
    setTimeout(() => element.remove(), 3000);
  }

  function persist(message = 'Changes saved') {
    try {
      DB.save();
      render();
      toast(message);
    } catch (error) {
      toast(error.message, true);
    }
  }
  function modal(title, body, opts = {}) {
    $('#modal-root').innerHTML =
      `<div class="modal-backdrop"><section class="modal ${opts.large ? 'large' : ''}"><div class="modal-head"><div><h2>${escape(title)}</h2>${opts.subtitle ? `<p>${escape(opts.subtitle)}</p>` : ''}</div><button class="modal-close" aria-label="Close">×</button></div><div class="modal-body">${body}</div>${opts.footer === false ? '' : `<div class="modal-foot">${opts.buttons || '<button class="btn" data-close>Cancel</button>'}</div>`}</section></div>`;
    const root = $('#modal-root');
    hydrateIcons(root);
    $('.modal-close', root).onclick = closeModal;
    $('.modal-backdrop', root).onclick = (e) => {
      if (e.target === e.currentTarget) closeModal();
    };
    $$('[data-close]', root).forEach((b) => (b.onclick = closeModal));
    return root;
  }
  function closeModal() {
    $('#modal-root').innerHTML = '';
  }
  function confirmAction(message, cb) {
    if (confirm(message)) cb();
  }
  function pageHeading(title, subtitle, actions = '') {
    return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`;
  }
  function card(title, body, action = '', desc = '') {
    return `<section class="card"><div class="card-head"><div><h3>${title}</h3>${desc ? `<p>${desc}</p>` : ''}</div>${action}</div>${body}</section>`;
  }
  function empty(text = 'Nothing here yet') {
    return `<div class="empty"><strong>${text}</strong>Add a record to get started.</div>`;
  }
  function pill(s, className = '') {
    const c = className || String(s)
      .toLowerCase()
      .replace(/[^a-z]/g, '');
    return `<span class="pill ${c}">${escape(s)}</span>`;
  }
  function initialsAvatar(name, photo = '') {
    return `<span class="mini-avatar">${photo ? `<img src="${photo}" alt="">` : escape(initials(name))}</span>`;
  }
  function classOptions(sel = '', all = false) {
    const allowedClasses = visibleClasses();
    return (
      (all ? '<option value="">All classes</option>' : '<option value="">Select class</option>') +
      allowedClasses
        .map(
          (c) =>
            `<option value="${c.id}" ${sel === c.id ? 'selected' : ''}>${escape(c.name)}</option>`,
        )
        .join('')
    );
  }
  function teacherOptions(sel = '') {
    return (
      '<option value="">Unassigned</option>' +
      d.teachers
        .map(
          (t) =>
            `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${escape(t.firstName + ' ' + t.lastName)}</option>`,
        )
        .join('')
    );
  }
  function subjectOptions(sel = '') {
    return (
      '<option value="">Select study skill</option>' +
      d.subjects
        .map(
          (s) =>
            `<option value="${s.id}" ${sel === s.id ? 'selected' : ''}>${escape(s.name)}</option>`,
        )
        .join('')
    );
  }
  function visibleClassIds() {
    const user = DB.session;
    return user?.role === 'Teacher' ? new Set(user.classes || []) : null;
  }
  function visibleClasses() {
    const ids = visibleClassIds();
    return d.classes.filter((item) => !ids || ids.has(item.id));
  }
  function studentTable(rows) {
    return `<div class="table-wrap"><table><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>CLASS</th><th>GENDER</th><th>ENROLLED</th><th>STATUS</th><th></th></tr></thead><tbody>${rows.map((s) => `<tr><td><div class="person-cell">${initialsAvatar(s.firstName + ' ' + s.lastName, s.photo)}<span><b>${escape(s.firstName + ' ' + s.lastName)}</b><small>${escape(s.email || 'No email')}</small></span></div></td><td>${escape(s.id)}</td><td>${escape(DB.className(s.classId))}</td><td>${escape(s.gender || '—')}</td><td>${escape(s.enrollmentDate || '—')}</td><td>${pill(s.status || 'Active')}</td><td><div class="row-actions"><button class="icon-only" title="View profile" data-view-student="${s.id}">?</button>${DB.session?.role === 'Teacher' ? '' : `<button class="icon-only" title="Edit" data-edit-student="${s.id}">?</button><button class="icon-only danger" title="Delete" data-delete-student="${s.id}">×</button>`}</div></td></tr>`).join('')}</tbody></table></div>`;
  }
  function recentStudentTable(rows) {
    return `<div class="table-wrap"><table><thead><tr><th>STUDENT</th><th>CLASS</th><th>ENROLLED</th><th></th></tr></thead><tbody>${rows.map((s) => `<tr><td><div class="person-cell">${initialsAvatar(s.firstName + ' ' + s.lastName, s.photo)}<span><b>${escape(s.firstName + ' ' + s.lastName)}</b><small>${escape(s.id)}</small></span></div></td><td>${escape(DB.className(s.classId))}</td><td>${escape(s.enrollmentDate || '—')}</td><td><button class="icon-only" title="View profile" data-view-student="${s.id}">?</button></td></tr>`).join('')}</tbody></table></div>`;
  }
  function teacherTable(rows) {
    return `<div class="table-wrap"><table><thead><tr><th>TEACHER</th><th>CONTACT</th><th>SUBJECTS</th><th>CLASSES</th><th>STATUS</th><th></th></tr></thead><tbody>${rows.map((t) => `<tr><td><div class="person-cell">${initialsAvatar(t.firstName + ' ' + t.lastName, t.photo)}<span><b>${escape(t.firstName + ' ' + t.lastName)}</b><small>${escape(t.gender || 'Teacher')}</small></span></div></td><td>${escape(t.email || '—')}<br><small>${escape(t.phone || '')}</small></td><td>${(t.subjectIds || []).map(DB.subjectName).map(escape).join(', ') || '—'}</td><td>${(t.classIds || []).map(DB.className).map(escape).join(', ') || '—'}</td><td>${pill(t.status || 'Active')}</td><td><div class="row-actions"><button class="icon-only" title="View" data-view-teacher="${t.id}">?</button><button class="icon-only" title="Edit" data-edit-teacher="${t.id}">?</button><button class="icon-only danger" data-delete-teacher="${t.id}">×</button></div></td></tr>`).join('')}</tbody></table></div>`;
  }
  function dashboard() {
    const classIds = visibleClassIds();
    const students = d.students.filter((s) => !classIds || classIds.has(s.classId));
    let active = students.filter((s) => s.status === 'Active').length,
      countToday = d.attendance.filter(
        (a) => a.date === today() && (!classIds || classIds.has(a.classId)),
      ),
      present = countToday.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    let newStudents = [...students]
      .sort((a, b) => (b.enrollmentDate || '').localeCompare(a.enrollmentDate || ''))
      .slice(0, 5);
    let events = [...d.events]
      .filter((e) => e.date >= today())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3);
    const unpaidDues = d.monthlyPayments
      .filter(paymentNeedsAlert)
      .filter((due) => !classIds || classIds.has(due.classId))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const overdueCount = unpaidDues.filter(
      (due) => paymentDaysUntil(due.dueDate) < 0,
    ).length;
    return (
      pageHeading(
        `Hello, ${escape(DB.session?.role === 'Administrator' ? 'Touch' : (DB.session?.name?.split(/\s+/)[0] || 'there'))} 👋`,
        `Here’s what’s happening at ${escape(d.settings.schoolName)} today.`,
        `<button class="btn" data-action="export-backup">? Export data</button><button class="btn primary" data-action="add-student">+ Add student</button>`,
      ) +
      `<div class="stats-grid">${[
      ['Total students', active, '?', 'teal', 'Active enrollments'],
        ['Teaching staff', d.teachers.length, '?', 'blue', 'Across all departments'],
        ['Active classes', d.classes.length, '?', 'amber', 'This academic year'],
        [
          'Today’s attendance',
          countToday.length ? Math.round((present / countToday.length) * 100) + '%' : '—',
          '?',
          'violet',
          countToday.length
            ? present + ' present · ' + (countToday.length - present) + ' absent'
            : 'No register submitted',
        ],
      ]
        .map(
          ([label, val, icon, color, foot]) =>
            `<div class="stat-card"><div class="stat-top">${label}<span class="stat-icon ${color}">${icon}</span></div><div class="stat-value">${val}</div><div class="stat-foot">${foot}</div></div>`,
        )
        .join('')}</div>
<div class="dashboard-grid"><div>${card('Enrollment overview', `<div class="chart-wrap"><canvas id="enrollment-chart"></canvas></div>`, `<select class="control" id="enrollment-period"><option>Last 6 months</option><option>Last 12 months</option></select>`, 'Student registrations by month')}${card('Recent registrations', recentStudentTable(newStudents), '<button class="btn small" data-page="students">View all</button>')}</div><div>${card('Attendance snapshot', `<div class="chart-wrap" style="height:190px"><canvas id="attendance-chart"></canvas></div><div class="card-body" style="padding-top:0"><div class="chart-legend"><span><i class="legend-dot" style="background:#159b91"></i>Present</span><span><i class="legend-dot" style="background:#e9b656"></i>Late</span><span><i class="legend-dot" style="background:#e78989"></i>Absent</span></div></div>`, '', 'Today’s recorded attendance')}${card('Upcoming events', events.length ? events.map((e) => `<div class="list-item"><div class="event-date"><b>${new Date(e.date + 'T00:00:00').getDate()}</b>${new Date(e.date + 'T00:00:00').toLocaleString('en', { month: 'short' }).toUpperCase()}</div><div><b>${escape(e.title)}</b><small>${escape(e.type)} · ${new Date(e.date + 'T00:00:00').toLocaleDateString('en', { weekday: 'long' })}</small></div></div>`).join('') : empty('No upcoming events'), ' <button class="icon-only" data-page="announcements">?</button>')}</div></div>
<div class="dashboard-grid">${card(
        'Monthly payment reminders',
        unpaidDues.length
          ? `<div class="card-body">${unpaidDues
              .slice(0, 5)
              .map((due) => {
                const daysUntil = paymentDaysUntil(due.dueDate);
                const marker = daysUntil < 0 ? Math.abs(daysUntil) : daysUntil === 0 ? '!' : daysUntil;
                return `<div class="list-item"><span class="list-bullet payment-alert ${paymentStatusClass(due)}">${marker}</span><div><b>${escape(DB.studentName(due.studentId))} · ${escape(monthLabel(due.month))}</b><small>${escape(paymentStatus(due))} · Due ${escape(due.dueDate)} · Balance ${DB.currency(paymentBalance(due), due.currency)}</small></div></div>`;
              })
              .join(
                '',
              )}<button class="btn small" data-page="monthly-payments">View payment alerts</button></div>`
          : `<div class="card-body"><div class="empty"><strong>All caught up</strong>No payments are due in the next 3 days or overdue.</div><button class="btn small" data-page="monthly-payments">Manage monthly payments</button></div>`,
        '',
        overdueCount
          ? `${overdueCount} overdue payment${overdueCount === 1 ? '' : 's'}`
          : `${unpaidDues.length} payment alert${unpaidDues.length === 1 ? '' : 's'}`,
      )}</div>
<div class="dashboard-grid single-column">${card('Quick actions', `<div class="card-body"><div class="quick-row"><button class="quick-link" data-page="attendance">? &nbsp; Take attendance</button><button class="quick-link" data-page="monthly-payments">? &nbsp; Monthly payments</button><button class="quick-link" data-page="exams">? &nbsp; Enter results</button><button class="quick-link" data-page="reports">? &nbsp; View reports</button></div></div>`)}</div>`
    );
  }
  function monthlyPaymentsPage() {
    const month = state.paymentMonth || currentMonth();
    const query = state.query.toLowerCase();
    const classId = state.filters.paymentClass || '';
    const billedClassId = (due) =>
      due.classId || d.students.find((student) => student.id === due.studentId)?.classId;
    const activeStudents = d.students.filter((student) => student.status === 'Active');
    const missingEnrollmentDates = activeStudents.filter(
      (student) => dateDayNumber(student.enrollmentDate) === null,
    ).length;
    const missingClasses = activeStudents.filter(
      (student) => !d.classes.some((item) => item.id === student.classId),
    ).length;
    const missingFees = activeStudents.filter((student) => {
      const cls = d.classes.find((item) => item.id === student.classId);
      return cls && !(Number(cls.monthlyFee) > 0);
    }).length;
    const dues = d.monthlyPayments
      .filter(
        (due) =>
          (due.month === month || paymentNeedsAlert(due)) &&
          (!classId || billedClassId(due) === classId) &&
          (!query ||
            `${DB.studentName(due.studentId)} ${due.studentId}`.toLowerCase().includes(query)),
      )
      .sort(
        (a, b) =>
          a.dueDate.localeCompare(b.dueDate) ||
          DB.studentName(a.studentId).localeCompare(DB.studentName(b.studentId)),
      );
    const totals = dues.reduce(
      (result, due) => {
        result.due += Number(due.amount);
        result.paid += paymentTotal(due);
        return result;
      },
      { due: 0, paid: 0 },
    );
    const unpaid = dues.filter((due) => paymentBalance(due) > 0).length;
    const includesOtherMonthAlerts = dues.some((due) => due.month !== month);
    const scheduleNotice =
      missingEnrollmentDates || missingClasses || missingFees
        ? `<div class="notice-strip" style="margin-bottom:12px">Automatic dues need an enrollment date, class assignment, and a class monthly fee. Missing: ${missingEnrollmentDates} enrollment date${missingEnrollmentDates === 1 ? '' : 's'}, ${missingClasses} class assignment${missingClasses === 1 ? '' : 's'}, ${missingFees} class fee${missingFees === 1 ? '' : 's'}. Update student profiles or class fees to enable their schedules.</div>`
        : '';
    const rows = dues
      .map((due) => {
        const status = paymentStatus(due);
        const balance = paymentBalance(due);
        const hasPayment = (due.payments || []).length > 0;
        return `<tr><td><div class="person-cell">${initialsAvatar(DB.studentName(due.studentId))}<span><b>${escape(DB.studentName(due.studentId))}</b><small>${escape(due.studentId)}</small></span></div></td><td>${escape(DB.className(billedClassId(due)))}</td><td>${DB.currency(due.amount, due.currency)}</td><td>${DB.currency(paymentTotal(due), due.currency)}</td><td><b>${DB.currency(balance, due.currency)}</b></td><td>${pill(status, paymentStatusClass(due))}</td><td>${escape(due.dueDate)}</td><td><div class="row-actions">${balance > 0 ? `<button class="btn small primary" data-monthly-payment="${escape(due.id)}" ${hasPayment ? 'disabled title="A payment has already been recorded for this cycle"' : ''}>${hasPayment ? 'Payment recorded' : 'Record payment'}</button>` : ''}<button class="btn small" data-monthly-history="${escape(due.id)}">Receipts (${(due.payments || []).length})</button></div></td></tr>`;
      })
      .join('');
    return (
      pageHeading(
        'Monthly payments',
        'Automatic 30-day payment cycles start 30 days after enrollment. Record one full payment per cycle.',
      ) +
      `<div class="stats-grid">${[
        ['Students billed', dues.length, 'teal'],
        ['Amount due', DB.currency(totals.due), 'blue'],
        ['Collected', DB.currency(totals.paid), 'green'],
        ['Unpaid accounts', unpaid, 'amber'],
      ]
        .map(
          ([label, value, color]) =>
            `<div class="stat-card"><div class="stat-top">${label}<span class="stat-icon ${color}">${label === 'Unpaid accounts' ? '!' : '៛'}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${escape(monthLabel(month))}${includesOtherMonthAlerts ? ' · includes due alerts' : ''}</div></div>`,
        )
        .join(
          '',
        )}</div>${scheduleNotice}<section class="card"><div class="card-body"><div class="table-toolbar"><label class="search-box">?<input id="page-search" placeholder="Search students..." value="${escape(state.query)}"></label><label class="field"><span class="muted">Payment month</span><input id="payment-month" class="control" type="month" value="${escape(month)}"></label><label class="field"><span class="muted">Class</span><select id="payment-class" class="control">${classOptions(classId, true)}</select></label><span class="muted">${unpaid} unpaid of ${dues.length}</span></div>${dues.length ? `<div class="table-wrap monthly-payments-table"><table><thead>        <tr><th>STUDENT</th><th>CLASS</th><th>AMOUNT DUE</th><th>PAID</th><th>BALANCE</th><th>STATUS</th><th>DUE DATE</th><th>ACTIONS</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty"><strong>No monthly dues or active payment alerts match these filters</strong>Check another month or class.</div>`}<div class="stat-foot">Dues in the selected month are shown with all upcoming (within 3 days) and overdue balances. Receipt buttons open a print-ready receipt.</div></div></section>`
    );
  }

  function recordMonthlyPayment(due) {
    const balance = paymentBalance(due);
    if (balance <= 0) {
      toast('This monthly payment is already paid.', true);
      return;
    }
    if ((due.payments || []).length > 0) {
      toast('A payment has already been recorded for this month.', true);
      return;
    }
    const root = modal(
      'Record monthly payment',
      `<div class="inline-note">${escape(DB.studentName(due.studentId))} · ${escape(monthLabel(due.month))} · One-time payment: ${DB.currency(due.amount, due.currency)}</div><form id="monthly-payment-form" class="form-grid" style="margin-top:14px"><div class="field"><label>Payment date *</label><input name="date" type="date" value="${today()}" required></div><div class="field"><label>Payment method</label><select name="method"><option>Cash</option><option>Bank transfer</option><option>Card</option><option>Mobile payment</option><option>Other</option></select></div><div class="field full"><label>Receipt number</label><input name="reference" value="RC-${String(Date.now()).slice(-6)}" required></div></form>`,
      {
        buttons:
          '<button class="btn" data-close>Cancel</button><button class="btn primary" form="monthly-payment-form">Save payment &amp; print receipt</button>',
      },
    );
    $('#monthly-payment-form', root).onsubmit = (event) => {
      event.preventDefault();
      if ((due.payments || []).length > 0 || paymentBalance(due) <= 0) {
        closeModal();
        toast('A payment has already been recorded for this month.', true);
        return;
      }
      const payment = Object.fromEntries(new FormData(event.currentTarget));
      payment.amount = Number(due.amount);
      payment.id = DB.id('payment');
      due.payments = due.payments || [];
      due.payments.push(payment);
      closeModal();
      persist('Monthly payment recorded');
      printMonthlyReceipt(due, payment);
    };
  }

  async function downloadReceiptPdf(due, payment) {
    const templateUrl = new URL('assets/receipt-template.webp', location.href).href;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = templateUrl;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Receipt template could not be loaded.'));
    });

    const canvas = document.createElement('canvas');
    canvas.width = 765;
    canvas.height = 1024;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    context.fillStyle = '#071f5c';
    context.textBaseline = 'middle';
    context.font = '700 18px Arial';
    context.fillText(due.studentId, 160, 325);
    context.fillText(payment.date, 596, 325);
    context.fillText(DB.studentName(due.studentId), 160, 365);
    context.fillText(monthLabel(due.month), 596, 365);
    context.fillText(`Monthly payment · ${payment.method}`, 99, 489);
    context.textAlign = 'center';
    context.fillText(DB.currency(payment.amount, due.currency), 504, 489);
    context.fillText(payment.reference, 659, 489);
    context.fillText(DB.currency(payment.amount, due.currency), 504, 717);

    const jpeg = canvas.toDataURL('image/jpeg', 0.95).split(',')[1];
    const binary = atob(jpeg);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const offsets = [0];
    const parts = [];
    let byteLength = 0;
    const textEncoder = new TextEncoder();

    function appendText(text) {
      const encoded = textEncoder.encode(text);
      parts.push(encoded);
      byteLength += encoded.length;
    }
    function appendBytes(value) {
      parts.push(value);
      byteLength += value.length;
    }
    function addObject(number, content) {
      offsets.push(byteLength);
      appendText(`${number} 0 obj\n${content}\nendobj\n`);
    }
    appendText('%PDF-1.4\n');

    addObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
    addObject(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    addObject(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 765 1024] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>');
    addObject(4, '<< /Length 43 >>\nstream\nq\n765 0 0 1024 0 0 cm\n/Im0 Do\nQ\nendstream');
    offsets.push(byteLength);
    appendText(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width 765 /Height 1024 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);
    appendBytes(bytes);
    appendText('\nendstream\nendobj\n');

    const xrefOffset = byteLength;
    appendText(`xref\n0 6\n0000000000 65535 f \n`);
    for (let index = 1; index <= 5; index += 1) {
      appendText(`${String(offsets[index]).padStart(10, '0')} 00000 n \n`);
    }
    appendText('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n');
    appendText(`${xrefOffset}\n%%EOF`);

    const pdfBlob = new Blob(parts, { type: 'application/pdf' });
    download(`receipt-${payment.reference || today()}.pdf`, pdfBlob, 'application/pdf');
  }

  function printMonthlyReceipt(due, payment, mode = 'print') {
    if (mode === 'download') {
      downloadReceiptPdf(due, payment).catch(() => toast('Could not create the PDF receipt.', true));
      return;
    }
    const receiptWindow = window.open('', '_blank', 'width=900,height=1200');
    if (!receiptWindow) {
      toast('Payment saved. Allow pop-ups to print or save the receipt as PDF.', true);
      return;
    }
    window.downloadReceiptPdf = () => downloadReceiptPdf(due, payment);
    const templateUrl = new URL('assets/receipt-template.webp', location.href).href;
    receiptWindow.document.write(
      `<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Receipt ${escape(payment.reference)}</title>
          <style>
            @page { size: A4 portrait; margin: 8mm; }
            * { box-sizing: border-box; }
            body { margin: 0; padding: 18px; background: #edf1f7; color: #102a69; font: 15px/1.35 Arial, sans-serif; }
            .receipt-actions { display: flex; justify-content: center; gap: 10px; width: min(100%, 760px); margin: 0 auto 12px; }
            .receipt-actions button { border: 0; border-radius: 8px; padding: 9px 16px; background: #1b6678; color: #fff; font: 700 14px Arial, sans-serif; cursor: pointer; }
            .receipt-actions button:last-child { background: #c18a2b; }
            .receipt-sheet { position: relative; width: min(100%, 760px); aspect-ratio: 765 / 1024; margin: 0 auto; background: #fff; break-inside: avoid; }
            .template { position: absolute; inset: 0; z-index: 0; display: block; width: 100%; height: 100%; object-fit: fill; }
            .value { position: absolute; z-index: 2; overflow: visible; color: #071f5c; font-size: clamp(12px, 1.9vw, 18px); font-weight: 800; line-height: 1.2; text-align: left; white-space: nowrap; }
            .student-id { top: 31.7%; left: 21%; width: 19%; }
            .payment-date { top: 31.7%; left: 78%; width: 19%; }
            .student-name { top: 35.6%; left: 21%; width: 34%; }
            .payment-month { top: 35.6%; left: 78%; width: 19%; }
            .description { top: 47.8%; left: 13%; width: 42%; }
            .amount { top: 47.8%; left: 56%; width: 20%; display: flex; align-items: center; justify-content: center; text-align: center; }
            .reference { top: 47.8%; left: 76%; width: 20%; display: flex; align-items: center; justify-content: center; text-align: center; }
            .total { top: 70%; left: 56%; width: 20%; display: flex; align-items: center; justify-content: center; text-align: center; }
            @media print {
              body { padding: 0; background: #fff; }
              .receipt-actions { display: none !important; }
              .receipt-sheet { width: 194mm; margin: 0 auto; }
              .receipt-sheet { height: 259mm; aspect-ratio: auto; break-inside: avoid; }
              .template { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
              .value { font-size: 13pt; line-height: 1.25; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
            }
          </style>
        </head>
        <body>
          <div class="receipt-actions">
            <button type="button" id="receipt-print">Print</button>
            <button type="button" id="receipt-download">Download PDF</button>
          </div>
          <main class="receipt-sheet">
            <img class="template" src="${escape(templateUrl)}" alt="Brilliant International School payment receipt">
            <span class="value student-id">${escape(due.studentId)}</span>
            <span class="value payment-date">${escape(payment.date)}</span>
            <span class="value student-name">${escape(DB.studentName(due.studentId))}</span>
            <span class="value payment-month">${escape(monthLabel(due.month))}</span>
            <span class="value description">Monthly payment · ${escape(payment.method)}</span>
            <span class="value amount">${escape(DB.currency(payment.amount, due.currency))}</span>
            <span class="value reference">${escape(payment.reference)}</span>
            <span class="value total">${escape(DB.currency(payment.amount, due.currency))}</span>
          </main>
          <script>
            document.getElementById('receipt-print').onclick = () => window.print();
            document.getElementById('receipt-download').onclick = () => {
              if (window.opener && window.opener.downloadReceiptPdf) window.opener.downloadReceiptPdf();
            };
            window.onload = () => window.print();
          <\/script>
        </body>
      </html>`,
    );
    receiptWindow.document.close();
  }
  function studentsPage() {
    const classIds = visibleClassIds();
    const q = state.query.toLowerCase(),
      cls = state.filters.class || '',
      gender = state.filters.gender || '',
      status = state.filters.status || '';
    let rows = d.students.filter(
      (s) =>
        (!classIds || classIds.has(s.classId)) &&
        (!q || `${s.id} ${s.firstName} ${s.lastName} ${s.email}`.toLowerCase().includes(q)) &&
        (!cls || s.classId === cls) &&
        (!gender || s.gender === gender) &&
        (!status || s.status === status),
    );
    return (
      pageHeading(
        'Students',
        'Manage student records, enrollment and contact details.',
        `<button class="btn" data-action="export-students">? Export Excel</button><button class="btn primary" data-action="add-student">+ Add student</button>`,
      ) +
      `<section class="card"><div class="card-body"><div class="table-toolbar"><label class="search-box">?<input id="page-search" placeholder="Search by name, ID or email..." value="${escape(state.query)}"></label><select id="filter-class" class="control">${classOptions(cls, true)}</select><select id="filter-gender" class="control"><option value="">All genders</option>${['Female', 'Male', 'Other'].map((g) => `<option ${gender === g ? 'selected' : ''}>${g}</option>`)}</select><select id="filter-status" class="control"><option value="">All statuses</option>${['Active', 'Inactive', 'Graduated'].map((x) => `<option ${status === x ? 'selected' : ''}>${x}</option>`)}</select></div>${rows.length ? studentTable(rows) : empty('No students match your filters')}<div class="pagination"><span>Showing ${rows.length} of ${d.students.length} students</span><span><button disabled>‹</button> &nbsp; 1 &nbsp; <button disabled>›</button></span></div></div></section>`
    );
  }
  function teachersPage() {
    const q = state.query.toLowerCase(),
      rows = d.teachers.filter(
        (t) => !q || `${t.firstName} ${t.lastName} ${t.email}`.toLowerCase().includes(q),
      );
    return (
      pageHeading(
        'Teachers',
        'Manage teaching staff, English subject assignments and contact information.',
        `<button class="btn" data-action="export-teachers">? Export Excel</button><button class="btn primary" data-action="add-teacher">+ Add teacher</button>`,
      ) +
      `<section class="card"><div class="card-body"><div class="table-toolbar"><label class="search-box">?<input id="page-search" placeholder="Search teachers..." value="${escape(state.query)}"></label><select class="control" id="teacher-filter"><option value="">All statuses</option><option>Active</option><option>Inactive</option></select></div>${rows.length ? teacherTable(rows) : empty('No teachers found')}</div></section>`
    );
  }
  function classesPage() {
    return (
      pageHeading(
        'Classes',
        'Organize classrooms, class teachers and student rosters.',
        `<button class="btn primary" data-action="add-class">+ Create class</button>`,
      ) +
      `<div class="stats-grid">${d.classes.map((c) => `<section class="stat-card"><div class="stat-top">${escape(c.level)}<span class="stat-icon teal">?</span></div><div class="stat-value" style="font-size:19px">${escape(c.name)}</div><div class="stat-foot">${d.students.filter((s) => s.classId === c.id).length} students · ${escape(c.room || 'No room')}<br>Monthly fee per student: ${Number(c.monthlyFee) > 0 ? DB.currency(c.monthlyFee) : 'Not set'}</div><div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center"><small>${escape(DB.teacherName(c.teacherId))}</small><span><button class="icon-only" data-view-class="${c.id}">?</button><button class="icon-only" data-edit-class="${c.id}">?</button><button class="icon-only danger" data-delete-class="${c.id}">×</button></span></div></section>`).join('')}</div>${!d.classes.length ? empty('No classes created') : ''}`
    );
  }
  function subjectsPage() {
    return (
      pageHeading(
        'Subject',
        'Add subjects and set their full scores. Exam percentages use total earned divided by the combined full scores.',
        `<button class="btn primary" data-action="add-subject">+ Add subject</button>`,
      ) +
      `<section class="card"><div class="card-body"><div class="table-wrap"><table><thead><tr><th>SUBJECT</th><th>FULL SCORE</th><th></th></tr></thead><tbody>${d.subjects.map((s) => `<tr><td><b>${escape(s.name)}</b></td><td>${s.maxMarks}</td><td><button class="btn small" data-edit-subject="${s.id}">Edit full score</button></td></tr>`).join('')}</tbody></table></div></div></section>`
    );
  }
  function attendancePage() {
    const cls = state.attClass || visibleClasses()[0]?.id,
      date = state.attDate;
    const students = d.students.filter((s) => s.classId === cls && s.status === 'Active');
    const record = d.attendance.filter((a) => a.classId === cls && a.date === date);
    const byId = Object.fromEntries(record.map((x) => [x.studentId, x.status]));
    const statuses = ['Present', 'Absent', 'Late', 'Excused'];
    return (
      pageHeading(
        'Attendance',
        'Take a class register and review attendance history.',
        `<button class="btn" data-action="attendance-history">View history</button><button class="btn primary" data-action="save-attendance">Save register</button>`,
      ) +
      `<div class="card"><div class="card-body"><div class="attendance-toolbar"><label class="attendance-class-picker"><span>Class</span><select id="attendance-class" class="control">${classOptions(cls)}</select></label><label class="attendance-date-picker"><span>Date</span><input id="attendance-date" type="date" class="control" value="${date}"></label><button class="btn soft" data-action="mark-all-present">? Mark all present</button><span class="attendance-student-count">${students.length} students</span></div>${students.length ? `<div class="table-wrap"><table><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>ATTENDANCE STATUS</th></tr></thead><tbody>${students.map((s) => `<tr><td><div class="person-cell attendance-person">${initialsAvatar(s.firstName + ' ' + s.lastName)}<b>${escape(s.firstName + ' ' + s.lastName)}</b></div></td><td>${escape(s.id)}</td><td><div class="attendance-options" role="group" aria-label="Attendance for ${escape(s.firstName + ' ' + s.lastName)}">${statuses.map((status) => `<label class="attendance-option attendance-${status.toLowerCase()}"><input class="attendance-status" type="radio" name="attendance-${escape(s.id)}" data-student="${escape(s.id)}" value="${status}" ${(!byId[s.id] && status === 'Present') || byId[s.id] === status ? 'checked' : ''}>${status}</label>`).join('')}</div></td></tr>`).join('')}</tbody></table></div>` : empty('No active students in this class')}</div></div>`
    );
  }
  function attendanceHistoryModal() {
    const selectedClass = state.attClass || visibleClasses()[0]?.id || '',
      root = modal(
        'Attendance history',
        `<div class="attendance-history-filters"><label class="attendance-class-picker"><span>Class</span><select id="attendance-history-class" class="control">${classOptions(selectedClass, true)}</select></label><label class="attendance-date-picker"><span>Start date</span><input id="attendance-history-start" class="control" type="date"></label><label class="attendance-date-picker"><span>End date</span><input id="attendance-history-end" class="control" type="date"></label><button id="attendance-history-save-report" class="btn primary" type="button" title="Download the filtered attendance history as a formatted Excel report">Save Excel report</button></div><div id="attendance-history-results"></div>`,
        { large: true, footer: false },
      );
    const filteredRows = () => {
      const classId = $('#attendance-history-class', root).value,
        startDate = $('#attendance-history-start', root).value,
        endDate = $('#attendance-history-end', root).value,
        rows = d.attendance.filter(
          (entry) =>
            (!visibleClassIds() || visibleClassIds().has(entry.classId)) &&
            (!classId || entry.classId === classId) &&
            (!startDate || entry.date >= startDate) &&
            (!endDate || entry.date <= endDate),
        );
      return rows.sort((a, b) => b.date.localeCompare(a.date));
    };
    const updateResults = () => {
      const rows = filteredRows();
      $('#attendance-history-results', root).innerHTML = rows.length
        ? `<div class="table-wrap"><table><thead><tr><th>DATE</th><th>STUDENT</th><th>CLASS</th><th>STATUS</th></tr></thead><tbody>${rows.map((entry) => `<tr><td>${escape(entry.date)}</td><td>${escape(DB.studentName(entry.studentId))}</td><td>${escape(DB.className(entry.classId))}</td><td>${pill(entry.status)}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="empty"><strong>No attendance records match these filters</strong>Try changing the class or date range.</div>';
      $('#attendance-history-save-report', root).disabled = rows.length === 0;
    };
    ['#attendance-history-class', '#attendance-history-start', '#attendance-history-end'].forEach(
      (selector) => {
        $(selector, root).onchange = updateResults;
      },
    );
    $('#attendance-history-save-report', root).onclick = () => {
      const rows = filteredRows();
      if (!rows.length) return;
      const classId = $('#attendance-history-class', root).value,
        startDate = $('#attendance-history-start', root).value,
        endDate = $('#attendance-history-end', root).value,
        className = classId ? DB.className(classId) : 'All classes',
        classSlug = className
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
        reportRows = [
          ['Attendance history report'],
          ['Class', className],
          ['Start date', startDate || 'All'],
          ['End date', endDate || 'All'],
          [],
          ['Date', 'Student', 'Class', 'Status'],
          ...rows.map((entry) => [
            entry.date,
            DB.studentName(entry.studentId),
            DB.className(entry.classId),
            entry.status,
          ]),
        ];
      download(
        `attendance-history-${classSlug}-${startDate || 'all'}-${endDate || 'all'}.xls`,
        excelHtml(reportRows, 'Attendance history', 4),
        'application/vnd.ms-excel',
      );
      toast('Attendance report downloaded');
    };
    updateResults();
  }
  const standardExamKeys = {
    'sub-1': 'grammar',
    'sub-2': 'vocabulary',
    'sub-3': 'reading',
    'sub-4': 'writing',
    'sub-5': 'listening',
    'sub-6': 'speaking',
  };
  function examSkills() {
    return d.subjects.map((subject) => ({
      key: standardExamKeys[subject.id] || `subject_${subject.id}`,
      label: subject.name,
      subjectId: subject.id,
    }));
  }
  function examSkillMax(skill) {
    return Number(d.subjects.find((subject) => subject.id === skill.subjectId)?.maxMarks) || 100;
  }
  function examMaxTotal() {
    return examSkills().reduce((sum, skill) => sum + examSkillMax(skill), 0);
  }
  function examResultStats(ex, result) {
    if (typeof result === 'number') {
      const max = Number(ex.maxMarks) || 100;
      return {
        components: null,
        total: result,
        max,
        percentage: (result / max) * 100,
        legacy: true,
      };
    }
    const components = examSkills().map((skill) =>
      result?.[skill.key] == null ? null : Number(result[skill.key]),
    );
    const complete = components.every((score) => Number.isFinite(score));
    const total = complete ? components.reduce((sum, score) => sum + score, 0) : null;
    const max = examMaxTotal();
    return {
      components,
      total,
      max,
      percentage: complete ? (total / max) * 100 : null,
      legacy: false,
    };
  }
  function examResultScoreCells(stats) {
    return examSkills()
      .map((_, index) => `<td>${stats.components?.[index] ?? '—'}</td>`)
      .join('');
  }
  function examResultTotal(stats) {
    return stats.total == null
      ? '—'
      : stats.legacy
        ? `${stats.total} / ${stats.max}<br><small>Legacy total</small>`
        : `${stats.total} / ${stats.max}`;
  }
  function examResultPercentage(stats) {
    return stats.percentage == null ? '—' : `${stats.percentage.toFixed(1)}%`;
  }
  function examResultGrade(stats) {
    return stats.percentage == null ? '—' : grade(stats.percentage);
  }
  function examsPage() {
    const classIds = visibleClassIds();
    return (
      pageHeading(
        'Exams & results',
        `Record scores for all subjects with editable maximums (total full score: ${examMaxTotal()}).`,
        `<button class="btn primary" data-action="add-exam">+ Create exam</button>`,
      ) +
        d.exams
          .filter((exam) => !classIds || classIds.has(exam.classId))
          .map((e) => {
            const cls = d.classes.find((c) => c.id === e.classId),
              results = Object.entries(e.results || {});
            return `<section class="card" style="margin-bottom:13px"><div class="card-head"><div><h3>${escape(e.name)}</h3><p>${escape(cls?.name || 'All classes')} · ${escape(e.date)}</p></div><div><button class="btn small" data-exam-print="${e.id}">Print results</button> <button class="icon-only" data-edit-exam="${e.id}">?</button><button class="icon-only danger" data-delete-exam="${e.id}">×</button></div></div><div class="card-body">${
              results.length
                ? `<div class="table-wrap"><table><thead><tr><th>STUDENT</th>${examSkills()
                    .map(
                      (skill) =>
                        `<th>${escape(skill.label.toUpperCase())} / ${examSkillMax(skill)}</th>`,
                    )
                    .join(
                      '',
                    )}<th>TOTAL / ${examMaxTotal()}</th><th>PERCENT</th><th>GRADE</th><th></th></tr></thead><tbody>${results
                    .map(([sid, score]) => {
                      const stats = examResultStats(e, score);
                      return `<tr><td>${escape(DB.studentName(sid))}</td>${examResultScoreCells(stats)}<td>${examResultTotal(stats)}</td><td>${examResultPercentage(stats)}</td><td>${examResultGrade(stats)}</td><td><button class="btn small" data-result="${e.id}" data-student="${sid}">Edit scores</button></td></tr>`;
                    })
                    .join('')}</tbody></table></div>`
                : `<div class="empty">No results recorded <button class="btn small primary" data-result="${e.id}">Enter scores</button></div>`
            }</div></section>`;
          })
          .join('') || empty('No examinations created')
    );
  }
  function grade(p) {
    return p >= 90 ? 'A' : p >= 80 ? 'B' : p >= 70 ? 'C' : p >= 60 ? 'D' : 'F';
  }
  function announcementsPage() {
    return (
      pageHeading(
        'Announcements',
        'Share news with the school community or selected classes.',
        `<button class="btn primary" data-action="add-announcement">+ New announcement</button>`,
      ) +
      `<div class="dashboard-grid">${d.announcements.map((a) => card(escape(a.title), `<div class="card-body"><p style="font-size:11px;color:#607286;line-height:1.7">${escape(a.body)}</p><div class="stat-foot">Published ${escape(a.date)} · ${escape(a.target)} · ${escape(a.author || 'Administrator')}</div></div>`, `<button class="icon-only" data-edit-announcement="${a.id}">?</button><button class="icon-only danger" data-delete-announcement="${a.id}">×</button>`)).join('')}</div>${d.announcements.length ? '' : empty('No announcements yet')}`
    );
  }
  function reportsPage() {
    return (
      pageHeading('Reports', 'Explore school records and export printable or formatted Excel reports.') +
      `<div class="dashboard-grid">${['Student directory', 'Enrollment report', 'Attendance report', 'Teacher directory', 'Exam results', 'Monthly payments'].map((name, i) => card(name, `<div class="card-body"><p class="stat-foot">${['Current student roster and contact details', 'Enrollment by class and enrollment date', 'Daily and class attendance summary', 'Teaching staff and study-skill assignments', 'Examination scores, percentages and grades', 'Monthly amounts, payments and unpaid balances'][i]}</p><div class="table-toolbar" style="margin:10px 0 0"><input class="control report-from" type="date"><input class="control report-to" type="date"><button class="btn small primary" data-report="${i}">Generate</button></div></div>`)).join('')}</div><section id="report-output"></section>`
    );
  }
  function settingsPage() {
    const users = d.users || [];
    return (
      pageHeading(
        'Settings & backup',
        'Manage local accounts, school preferences and portable data backups.',
      ) +
      `<div class="dashboard-grid"><div>${card('School preferences', `<div class="card-body"><form id="settings-form" class="form-grid"><div class="field full"><label>School name</label><input name="schoolName" value="${escape(d.settings.schoolName)}" required></div><div class="field"><label>Academic year</label><input name="academicYear" value="${escape(d.settings.academicYear)}"></div><div class="field"><label>Currency</label><input value="Cambodian Riel (KHR)" readonly><small class="field-help">All amounts in this project use Cambodian Riel.</small></div><div class="field full"><button class="btn primary">Save preferences</button></div></form></div>`)}${card('Change password', `<div class="card-body"><form id="password-form" class="form-grid"><div class="field full"><label>Current password</label><input name="current" type="password" required></div><div class="field"><label>New password</label><input name="next" type="password" minlength="6" required></div><div class="field"><label>Confirm new password</label><input name="confirm" type="password" minlength="6" required></div><div class="field full"><button class="btn primary">Update password</button></div></form></div>`)}${card('Backup & restore', `<div class="card-body"><p class="stat-foot">Export your full school database—including uploaded photos and monthly payment records—as a JSON file.</p><div class="quick-row" style="margin-top:12px"><button class="btn primary" data-action="export-backup">? Download backup</button><label class="btn" for="backup-file">? Restore backup</label><input type="file" id="backup-file" accept="application/json,.json" hidden></div><p class="stat-foot" style="margin-top:12px">Restore replaces the current records after confirmation.</p></div>`)}${card('Local accounts', `<div class="card-body"><div class="table-wrap"><table><thead><tr><th>NAME</th><th>EMAIL</th><th>ROLE</th><th></th></tr></thead><tbody>${users.map((u) => `<tr><td>${escape(u.name)}</td><td>${escape(u.email)}</td><td>${pill(u.role)}</td><td><button class="icon-only" data-edit-user="${u.id}">?</button>${u.id !== 'usr-admin' ? `<button class="icon-only danger" data-delete-user="${u.id}">×</button>` : ''}</td></tr>`).join('')}</tbody></table></div><button class="btn small" data-action="add-user" style="margin-top:10px">+ Add local account</button></div>`)}</div></div><div class="notice-strip" style="margin-top:15px">Local browser accounts are for demonstration and convenience. They are not a security boundary; anyone with access to this browser profile can inspect or change local data.</div>`
    );
  }
  function helpPage() {
    return (
      pageHeading(
        'Quick start guide',
        'A few notes to help you get started with Brilliant International School.',
      ) +
      `<div class="dashboard-grid">${card('Getting started', `<div class="card-body"><div class="list-item"><div class="list-bullet">1</div><div><b>Explore the sample school</b><small>Dashboard, students, classes and attendance are preloaded with demonstration records.</small></div></div><div class="list-item"><div class="list-bullet">2</div><div><b>Record today’s attendance</b><small>Choose a class and date, mark each status and save the register.</small></div></div><div class="list-item"><div class="list-bullet">3</div><div><b>Track monthly payments</b><small>Dues are scheduled every 30 days from enrollment; record payments and print receipts from Monthly payments.</small></div></div><div class="list-item"><div class="list-bullet">4</div><div><b>Make regular backups</b><small>Open Settings & backup and download the JSON backup to a safe location.</small></div></div></div>`)}${card('About local data', `<div class="card-body"><p class="stat-foot">Brilliant International School stores your data in this browser’s local storage. Data remains on this device and is not sent to a server. Clearing browser storage removes the data, so keep backups. Browsers may restrict storage behavior when opened from a local file; if persistence is unreliable, use the included start.bat which opens a local-only browser session using your default browser.</p><p class="stat-foot">The included demonstration login is Touch Bunchhim / admin123. The login and roles are local convenience features, not production security.</p></div>`)}</div>`
    );
  }
  function render() {
    const user = DB.session;
    const generatedDues =
      user && d.users.some((item) => item.id === user.id) ? ensureRecurringDues() : 0;
    const page = state.page;
    const pageNames = {
      dashboard: 'Dashboard',
      students: 'Students',
      teachers: 'Teachers',
      classes: 'Classes',
      subjects: 'Subject',
      attendance: 'Attendance',
      exams: 'Exams & results',
      'monthly-payments': 'Monthly payments',
      announcements: 'Announcements',
      reports: 'Reports',
      settings: 'Settings & backup',
      help: 'Quick start guide',
    };
    const pages = {
      dashboard,
      students: studentsPage,
      teachers: teachersPage,
      classes: classesPage,
      subjects: subjectsPage,
      attendance: attendancePage,
      exams: examsPage,
      'monthly-payments': monthlyPaymentsPage,
      announcements: announcementsPage,
      reports: reportsPage,
      settings: settingsPage,
      help: helpPage,
    };

    $('#crumb').textContent = pageNames[page] || page;
    const signedInUser = DB.session;
    if (signedInUser) {
      $$('.user-mini b, .top-user b').forEach((item) => (item.textContent = signedInUser.name));
      $$('.user-mini small, .top-user small').forEach(
        (item) => (item.textContent = signedInUser.role),
      );
      $$('.user-mini .avatar, .top-user .avatar').forEach(
        (item) => (item.textContent = initials(signedInUser.name)),
      );
    }
    $$('.nav-item').forEach((item) => {
      item.classList.toggle('active', item.dataset.page === page);
    });
    $('#page-content').innerHTML = (pages[page] || dashboard)();
    hydrateIcons($('#page-content'));
    wirePage();
    if (generatedDues)
      toast(`Automatically scheduled ${generatedDues} upcoming payment${generatedDues === 1 ? '' : 's'}.`);

    if (page === 'dashboard') {
      drawCharts();
      $('#enrollment-period').onchange = drawCharts;
    }
  }
  function drawCharts() {
    const c = $('#enrollment-chart');
    if (!c) return;
    function chart(canvas, labels, sets) {
      const ctx = canvas.getContext('2d'),
        w = canvas.clientWidth,
        h = canvas.clientHeight,
        ratio = window.devicePixelRatio || 1;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.scale(ratio, ratio);
      ctx.clearRect(0, 0, w, h);
      const peak = Math.max(5, ...sets.flatMap((x) => x.data)),
        scale = Math.ceil(peak / 5) * 5,
        pad = { l: 34, r: 12, t: 15, b: 28 },
        cw = w - pad.l - pad.r,
        ch = h - pad.t - pad.b;
      ctx.font = '10px Segoe UI';
      ctx.strokeStyle = '#e9eef2';
      ctx.fillStyle = '#8695a3';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        let y = pad.t + (ch * i) / 4;
        ctx.beginPath();
        ctx.moveTo(pad.l, y);
        ctx.lineTo(w - pad.r, y);
        ctx.stroke();
        ctx.fillText(String(Math.round((scale * (4 - i)) / 4)), 3, y + 3);
      }
      labels.forEach((l, i) =>
        ctx.fillText(l, pad.l + (i * cw) / Math.max(1, labels.length - 1) - 12, h - 7),
      );
      sets.forEach((set) => {
        ctx.strokeStyle = set.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        set.data.forEach((v, i) => {
          let x = pad.l + (i * cw) / Math.max(1, set.data.length - 1),
            y = pad.t + ch * (1 - v / scale);
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.stroke();
        set.data.forEach((v, i) => {
          let x = pad.l + (i * cw) / Math.max(1, set.data.length - 1),
            y = pad.t + ch * (1 - v / scale);
          ctx.fillStyle = set.color;
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
        });
      });
    }
    const months = [],
      keys = [],
      span = $('#enrollment-period')?.value.startsWith('Last 12') ? 12 : 6;
    for (let i = span - 1; i >= 0; i--) {
      let dt = new Date();
      dt.setDate(1);
      dt.setMonth(dt.getMonth() - i);
      months.push(dt.toLocaleString('en', { month: 'short' }));
      keys.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
    }
    const vals = keys.map(
      (key) => d.students.filter((s) => (s.enrollmentDate || '').slice(0, 7) === key).length,
    );
    chart(c, months, [{ data: vals, color: '#159b91' }]);
    const a = $('#attendance-chart');
    if (a) {
      let rec = d.attendance.filter((x) => x.date === today()),
        counts = ['Present', 'Late', 'Absent'].map((x) => rec.filter((r) => r.status === x).length),
        ctx = a.getContext('2d'),
        w = a.clientWidth,
        h = a.clientHeight,
        ratio = devicePixelRatio || 1;
      a.width = w * ratio;
      a.height = h * ratio;
      ctx.scale(ratio, ratio);
      ctx.clearRect(0, 0, w, h);
      let colors = ['#159b91', '#e9b656', '#e78989'],
        sum = counts.reduce((a, b) => a + b, 0) || 1,
        start = -Math.PI / 2;
      counts.forEach((n, i) => {
        let end = start + (Math.PI * 2 * n) / sum;
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 2);
        ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.38, start, end);
        ctx.closePath();
        ctx.fillStyle = colors[i];
        ctx.fill();
        start = end;
      });
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#20394d';
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px Segoe UI';
      ctx.fillText(String(rec.length), w / 2, h / 2 + 5);
      ctx.font = '10px Segoe UI';
      ctx.fillStyle = '#82909d';
      ctx.fillText('students', w / 2, h / 2 + 20);
    }
  }
  function photoField(photo = '') {
    return `<div class="field full"><label>Profile photo</label><input name="photo" type="file" accept="image/*"><span class="field-help">Optional. Keep images under 500 KB for browser storage.</span>${photo ? `<input type="hidden" name="existingPhoto" value="${photo}">` : ''}</div>`;
  }
  function readPhoto(file) {
    return new Promise((resolve, reject) => {
      if (!file || file.size === 0) return resolve('');
      if (!file.type.startsWith('image/')) return reject(Error('Choose an image file.'));
      if (file.size > 700000) return reject(Error('Photo must be smaller than 700 KB.'));
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(Error('Could not read this image.'));
      r.readAsDataURL(file);
    });
  }
  function studentForm(s = {}) {
    const edit = !!s.id;
    const root = modal(
      edit ? 'Edit student' : 'Add student',
      `<form id="student-form" class="form-grid"><div class="field"><label>First name *</label><input name="firstName" value="${escape(s.firstName || '')}" required></div><div class="field"><label>Last name *</label><input name="lastName" value="${escape(s.lastName || '')}" required></div><div class="field"><label>Gender</label><select name="gender"><option value="">Select</option>${['Female', 'Male', 'Other'].map((x) => `<option ${s.gender === x ? 'selected' : ''}>${x}</option>`)}</select></div><div class="field"><label>Date of birth</label><input type="date" name="dob" value="${escape(s.dob || '')}"></div><div class="field"><label>Email</label><input type="email" name="email" value="${escape(s.email || '')}"></div><div class="field"><label>Phone</label><input name="phone" value="${escape(s.phone || '')}"></div><div class="field full"><label>Address</label><input name="address" value="${escape(s.address || '')}"></div><div class="field"><label>Parent/guardian</label><input name="guardian" value="${escape(s.guardian || '')}"></div><div class="field"><label>Guardian phone</label><input name="guardianPhone" value="${escape(s.guardianPhone || '')}"></div><div class="field"><label>Class *</label><select name="classId" required>${classOptions(s.classId)}</select></div><div class="field"><label>Enrollment date *</label><input type="date" name="enrollmentDate" value="${escape(s.enrollmentDate || today())}" required><small class="field-help">The first payment is due 30 days after enrollment, then every 30 days.</small></div><div class="field"><label>Status</label><select name="status">${['Active', 'Inactive', 'Graduated'].map((x) => `<option ${s.status === x ? 'selected' : ''}>${x}</option>`)}</select></div>${photoField(s.photo || '')}</form>`,
      {
        buttons: `<button class="btn" data-close>Cancel</button><button class="btn primary" form="student-form">${edit ? 'Save changes' : 'Add student'}</button>`,
      },
    );
    $('#student-form', root).onsubmit = async (e) => {
      e.preventDefault();
      const f = e.currentTarget,
        fd = new FormData(f);
      try {
        let photo = await readPhoto(fd.get('photo'));
        if (!photo) photo = fd.get('existingPhoto') || s.photo || '';
        let obj = Object.fromEntries(fd);
        delete obj.photo;
        delete obj.existingPhoto;
        obj.photo = photo;
        obj.id = s.id || `STU-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
        const email = obj.email;
        if (
          email &&
          d.students.some((x) => x.email.toLowerCase() === email.toLowerCase() && x.id !== s.id)
        ) {
          toast('A student with this email already exists.', true);
          return;
        }
        if (edit) Object.assign(s, obj);
        else d.students.unshift(obj);
        closeModal();
        persist(edit ? 'Student updated' : 'Student added');
      } catch (err) {
        toast(err.message, true);
      }
    };
  }
  function profileStudent(s) {
    modal(
      `${s.firstName} ${s.lastName}`,
      `<div class="person-cell" style="margin-bottom:15px">${initialsAvatar(s.firstName + ' ' + s.lastName, s.photo)}<div><b>${escape(s.id)}</b><small>${pill(s.status || 'Active')}</small></div></div><div class="form-grid">${[
        ['Class', DB.className(s.classId)],
        ['Gender', s.gender || '—'],
        ['Date of birth', s.dob || '—'],
        ['Enrollment', s.enrollmentDate || '—'],
        ['Email', s.email || '—'],
        ['Phone', s.phone || '—'],
        ['Address', s.address || '—'],
        ['Guardian', s.guardian || '—'],
        ['Guardian phone', s.guardianPhone || '—'],
      ]
        .map(([a, b]) => `<div><small class="muted">${a}</small><div>${escape(b)}</div></div>`)
        .join('')}</div>`,
    );
  }
  function teacherForm(t = {}) {
    const edit = !!t.id,
      root = modal(
        edit ? 'Edit teacher' : 'Add teacher',
        `<form id="teacher-form" class="form-grid"><div class="field"><label>First name *</label><input name="firstName" value="${escape(t.firstName || '')}" required></div><div class="field"><label>Last name *</label><input name="lastName" value="${escape(t.lastName || '')}" required></div><div class="field"><label>Gender</label><select name="gender"><option></option>${['Female', 'Male', 'Other'].map((x) => `<option ${t.gender === x ? 'selected' : ''}>${x}</option>`)}</select></div><div class="field"><label>Status</label><select name="status">${['Active', 'Inactive'].map((x) => `<option ${t.status === x ? 'selected' : ''}>${x}</option>`)}</select></div><div class="field"><label>Email</label><input type="email" name="email" value="${escape(t.email || '')}"></div><div class="field"><label>Phone</label><input name="phone" value="${escape(t.phone || '')}"></div><div class="field"><label>Subjects</label><select name="subjectIds" multiple size="6">${d.subjects.map((s) => `<option value="${s.id}" ${(t.subjectIds || []).includes(s.id) ? 'selected' : ''}>${escape(s.name)}</option>`).join('')}</select></div><div class="field"><label>Classes</label><select name="classIds" multiple size="3">${d.classes.map((c) => `<option value="${c.id}" ${(t.classIds || []).includes(c.id) ? 'selected' : ''}>${escape(c.name)}</option>`).join('')}</select></div>${photoField(t.photo || '')}</form>`,
        {
          buttons: `<button class="btn" data-close>Cancel</button><button class="btn primary" form="teacher-form">${edit ? 'Save changes' : 'Add teacher'}</button>`,
        },
      );
    $('#teacher-form', root).onsubmit = async (e) => {
      e.preventDefault();
      const f = e.currentTarget,
        fd = new FormData(f),
        obj = Object.fromEntries(fd);
      obj.subjectIds = $$('select[name=subjectIds] option:checked', f).map((x) => x.value);
      obj.classIds = $$('select[name=classIds] option:checked', f).map((x) => x.value);
      obj.photo = await readPhoto(fd.get('photo')).catch((err) => {
        toast(err.message, true);
        return null;
      });
      if (obj.photo === null) return;
      if (!obj.photo) obj.photo = fd.get('existingPhoto') || t.photo || '';
      obj.id = t.id || DB.id('t');
      if (edit) Object.assign(t, obj);
      else d.teachers.unshift(obj);
      closeModal();
      persist(edit ? 'Teacher updated' : 'Teacher added');
    };
  }
  function classForm(c = {}) {
    const edit = !!c.id,
      root = modal(
        edit ? 'Edit class' : 'Create class',
        `<form id="class-form" class="form-grid"><div class="field"><label>Class name *</label><input name="name" value="${escape(c.name || '')}" required placeholder="e.g. Grade 8A"></div><div class="field"><label>Grade / level</label><input name="level" value="${escape(c.level || '')}"></div><div class="field"><label>Classroom</label><input name="room" value="${escape(c.room || '')}"></div><div class="field"><label>Capacity</label><input name="capacity" type="number" min="1" value="${c.capacity || 30}"></div><div class="field"><label>Monthly fee per student (៛) *</label><input name="monthlyFee" type="number" min="1" step="1" value="${Number(c.monthlyFee) > 0 ? c.monthlyFee : ''}" required><small class="field-help">Required. Used for automatic student payments every 30 days.</small></div><div class="field full"><label>Class teacher</label><select name="teacherId">${teacherOptions(c.teacherId)}</select></div></form>`,
        {
          buttons: `<button class="btn" data-close>Cancel</button><button class="btn primary" form="class-form">${edit ? 'Save changes' : 'Create class'}</button>`,
        },
      );
    $('#class-form', root).onsubmit = (e) => {
      e.preventDefault();
      let obj = Object.fromEntries(new FormData(e.currentTarget));
      obj.capacity = Number(obj.capacity);
      obj.monthlyFee = Number(obj.monthlyFee || 0);
      if (!Number.isFinite(obj.monthlyFee) || obj.monthlyFee <= 0) {
        toast('Enter a monthly fee greater than zero.', true);
        return;
      }
      obj.id = c.id || DB.id('cls');
      if (edit) Object.assign(c, obj);
      else d.classes.push(obj);
      closeModal();
      persist(edit ? 'Class updated' : 'Class created');
    };
  }
  function subjectForm(subject) {
    const root = modal(
      `Edit full score · ${subject.name}`,
      `<form id="subject-form" class="form-grid"><div class="field full"><label>Full score for ${escape(subject.name)} *</label><input name="maxMarks" type="number" min="1" step="0.5" value="${subject.maxMarks}" required><p class="field-help">This maximum is used for this subject in all examinations.</p></div></form>`,
      {
        buttons:
          '<button class="btn" data-close>Cancel</button><button class="btn primary" form="subject-form">Save full score</button>',
      },
    );
    $('#subject-form', root).onsubmit = (e) => {
      e.preventDefault();
      const maxMarks = Number(new FormData(e.currentTarget).get('maxMarks'));
      if (!Number.isFinite(maxMarks) || maxMarks < 1) {
        toast('The full score must be at least 1.', true);
        return;
      }
      const skill = examSkills().find((item) => item.subjectId === subject.id);
      const hasHigherExistingScore =
        skill &&
        d.exams.some((exam) =>
          Object.values(exam.results || {}).some(
            (result) =>
              result &&
              typeof result === 'object' &&
              result[skill.key] != null &&
              Number.isFinite(Number(result[skill.key])) &&
              Number(result[skill.key]) > maxMarks,
          ),
        );
      if (hasHigherExistingScore) {
        toast('A saved exam score is higher than this full score. Update that result first.', true);
        return;
      }
      subject.maxMarks = maxMarks;
      closeModal();
      persist(`${subject.name} full score updated`);
    };
  }
  function addSubjectForm() {
    const root = modal(
      'Add subject',
      '<form id="add-subject-form" class="form-grid"><div class="field full"><label>Subject name *</label><input name="name" required maxlength="80" placeholder="e.g. Phonics"></div><div class="field full"><label>Full score *</label><input name="maxMarks" type="number" min="1" step="0.5" value="100" required><p class="field-help">This subject and its full score will be used in all examinations.</p></div></form>',
      {
        buttons:
          '<button class="btn" data-close>Cancel</button><button class="btn primary" form="add-subject-form">Add subject</button>',
      },
    );
    $('#add-subject-form', root).onsubmit = (e) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget),
        name = String(formData.get('name') || '').trim(),
        maxMarks = Number(formData.get('maxMarks'));
      if (!name || !Number.isFinite(maxMarks) || maxMarks < 1) {
        toast('Enter a subject name and a full score of at least 1.', true);
        return;
      }
      if (d.subjects.some((subject) => subject.name.toLowerCase() === name.toLowerCase())) {
        toast('A subject with this name already exists.', true);
        return;
      }
      d.subjects.push({ id: DB.id('sub'), name, maxMarks });
      closeModal();
      persist('Subject added');
    };
  }
  function examForm(ex = {}) {
    const edit = !!ex.id,
      root = modal(
        edit ? 'Edit examination' : 'Create examination',
        `<form id="exam-form" class="form-grid"><div class="field full"><label>Examination name *</label><input name="name" required value="${escape(ex.name || '')}"></div><div class="field"><label>Class *</label><select name="classId" required>${classOptions(ex.classId)}</select></div><div class="field"><label>Exam date</label><input type="date" name="date" value="${ex.date || today()}"></div><div class="field full"><p class="stat-foot">Each subject score uses its configured full score. The current total full score is ${examMaxTotal()}.</p></div></form>`,
        {
          buttons: `<button class="btn" data-close>Cancel</button><button class="btn primary" form="exam-form">${edit ? 'Save examination' : 'Create examination'}</button>`,
        },
      );
    $('#exam-form', root).onsubmit = (e) => {
      e.preventDefault();
      const obj = Object.fromEntries(new FormData(e.currentTarget));
      obj.results = ex.results || {};
      obj.id = ex.id || DB.id('exam');
      if (edit) Object.assign(ex, obj);
      else d.exams.unshift(obj);
      closeModal();
      persist('Examination saved');
    };
  }
  function resultForm(ex, sid) {
    let cls = d.students.filter((s) => s.classId === ex.classId),
      root = modal(
        `Enter scores · ${ex.name}`,
        `<form id="scores-form"><p class="stat-foot">Enter a score for every subject for each student, within each subject's full score, or leave that student's row blank. Older single-score results are preserved until replaced.</p><div class="table-wrap"><table><thead><tr><th>STUDENT</th>${examSkills()
          .map((skill) => `<th>${escape(skill.label)} / ${examSkillMax(skill)}</th>`)
          .join('')}</tr></thead><tbody>${cls
          .map((s) => {
            const existing = ex.results[s.id],
              components = existing && typeof existing === 'object' ? existing : {};
            return `<tr><td>${escape(s.firstName + ' ' + s.lastName)}</td>${examSkills()
              .map(
                (skill) =>
                  `<td><input class="control score-input" type="number" min="0" max="${examSkillMax(skill)}" step="0.5" data-student="${escape(s.id)}" data-skill="${escape(skill.key)}" value="${components[skill.key] ?? ''}" ${sid && sid !== s.id ? 'disabled' : ''}></td>`,
              )
              .join('')}</tr>`;
          })
          .join('')}</tbody></table></div></form>`,
        {
          large: true,
          buttons: `<button class="btn" data-close>Cancel</button><button class="btn primary" form="scores-form">Save scores</button>`,
        },
      );
    $('#scores-form', root).onsubmit = (e) => {
      e.preventDefault();
      const pending = new Map();
      for (const inp of $$('.score-input', root)) {
        if (inp.disabled) continue;
        if (!pending.has(inp.dataset.student)) pending.set(inp.dataset.student, {});
        if (inp.value === '') continue;
        const v = Number(inp.value);
        const skill = examSkills().find((item) => item.key === inp.dataset.skill);
        if (!skill || !Number.isFinite(v) || v < 0 || v > examSkillMax(skill)) {
          toast('Each score must be between 0 and its subject full score.', true);
          return;
        }
        pending.get(inp.dataset.student)[inp.dataset.skill] = v;
      }
      const completed = [];
      for (const [studentId, scores] of pending) {
        const count = Object.keys(scores).length;
        if (count === 0) continue;
        if (count !== examSkills().length) {
          toast('Enter a score for every subject or leave the row blank.', true);
          return;
        }
        completed.push([studentId, scores]);
      }
      if (!ex.results) ex.results = {};
      completed.forEach(([studentId, scores]) => {
        ex.results[studentId] = scores;
      });
      closeModal();
      persist('Results saved');
    };
  }
  function announcementForm(a = {}) {
    const edit = !!a.id,
      root = modal(
        edit ? 'Edit announcement' : 'New announcement',
        `<form id="ann-form" class="form-grid"><div class="field full"><label>Title *</label><input name="title" required value="${escape(a.title || '')}"></div><div class="field full"><label>Announcement *</label><textarea name="body" required>${escape(a.body || '')}</textarea></div><div class="field"><label>Publication date</label><input name="date" type="date" value="${a.date || today()}"></div><div class="field"><label>Target audience</label><select name="target"><option>All classes</option>${d.classes.map((c) => `<option ${a.target === c.name ? 'selected' : ''}>${escape(c.name)}</option>`).join('')}</select></div></form>`,
        {
          buttons: `<button class="btn" data-close>Cancel</button><button class="btn primary" form="ann-form">${edit ? 'Save changes' : 'Publish announcement'}</button>`,
        },
      );
    $('#ann-form', root).onsubmit = (e) => {
      e.preventDefault();
      const obj = Object.fromEntries(new FormData(e.currentTarget));
      obj.author = DB.session?.name || 'Administrator';
      obj.id = a.id || DB.id('ann');
      if (edit) Object.assign(a, obj);
      else d.announcements.unshift(obj);
      closeModal();
      persist(edit ? 'Announcement updated' : 'Announcement published');
    };
  }
  function userForm(u = {}) {
    const edit = !!u.id,
      root = modal(
        edit ? 'Edit local account' : 'Add local account',
        `<form id="user-form" class="form-grid"><div class="field"><label>Full name *</label><input name="name" required value="${escape(u.name || '')}"></div><div class="field"><label>Email *</label><input name="email" type="email" required value="${escape(u.email || '')}"></div><div class="field"><label>Role</label><select name="role">${['Administrator', 'Teacher', 'Accountant'].map((x) => `<option ${u.role === x ? 'selected' : ''}>${x}</option>`)}</select></div><div class="field"><label>${edit ? 'New password (optional)' : 'Password *'}</label><input name="password" type="password" ${edit ? '' : 'required'} minlength="6"></div><div class="field full"><label>Assigned classes (teacher role)</label><select name="classes" multiple size="3">${d.classes.map((c) => `<option value="${c.id}" ${(u.classes || []).includes(c.id) ? 'selected' : ''}>${escape(c.name)}</option>`).join('')}</select></div></form>`,
        {
          buttons: `<button class="btn" data-close>Cancel</button><button class="btn primary" form="user-form">Save account</button>`,
        },
      );
    $('#user-form', root).onsubmit = (e) => {
      e.preventDefault();
      const f = e.currentTarget,
        obj = Object.fromEntries(new FormData(f));
      const pass = obj.password;
      obj.classes = $$('select[name=classes] option:checked', f).map((x) => x.value);
      obj.id = u.id || DB.id('usr');
      if (edit) {
        if (!pass) obj.password = u.password;
        Object.assign(u, obj);
      } else d.users.push(obj);
      closeModal();
      persist(edit ? 'Account updated' : 'Account created');
    };
  }
  function download(name, content, type = 'text/plain') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  function csv(rows) {
    return rows
      .map((row) => row.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','))
      .join('\r\n');
  }
  function excelHtml(rows, title = 'Report', headerRowIndex = 0) {
    const statusColors = {
      present: '#dff3e7',
      absent: '#fde8e7',
      late: '#fff1d6',
      excused: '#e9effa',
      active: '#dff3e7',
      inactive: '#fde8e7',
      graduated: '#e9effa',
      paid: '#dff3e7',
      unpaid: '#fde8e7',
      partial: '#fff1d6',
    };
    const tableRows = rows
      .map((row, rowIndex) => {
        if (row.length === 0) return '<tr><td colspan="100" height="16"></td></tr>';
        const isHeader = rowIndex === headerRowIndex;
        const cells = row
          .map((value, columnIndex) => {
            const text = escape(String(value ?? ''));
            if (isHeader) {
              return `<th style="background:#1b6678;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #b9cbd3;padding:10px;">${text}</th>`;
            }
            const header = String(rows[headerRowIndex]?.[columnIndex] || '').toLowerCase();
            const status = String(value ?? '').trim().toLowerCase();
            const fill = statusColors[header.includes('status') ? status : ''] || '';
            const statusStyle = fill
              ? `background:${fill};font-weight:bold;text-align:center;color:#29445a;`
              : '';
            const alternate =
              rowIndex % 2 === 0 ? 'background:#f7fafb;' : 'background:#ffffff;';
            return `<td style="${alternate}${statusStyle}border:1px solid #dfe7ec;padding:8px;vertical-align:middle;">${text}</td>`;
          })
          .join('');
        return `<tr>${cells}</tr>`;
      })
      .join('');
    return `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="utf-8"><title>${escape(title)}</title>
<style>
body { font-family:Calibri,Arial,sans-serif; color:#29445a; }
h1 { color:#173e50; font-size:18pt; margin-bottom:6px; }
.meta { color:#64788a; margin-bottom:12px; font-size:10pt; }
table { border-collapse:collapse; width:100%; font-size:11pt; }
</style></head>
<body>
<h1>${escape(title)}</h1>
<div class="meta">${escape(d.settings.schoolName)} - Exported ${escape(today())}</div>
<table>${tableRows}</table>
</body></html>`;
  }
  function exportCsv(type) {
    let rows;
    if (type === 'students')
      rows = [
        [
          'Student ID',
          'First name',
          'Last name',
          'Gender',
          'Date of birth',
          'Phone',
          'Email',
          'Address',
          'Guardian',
          'Guardian phone',
          'Class',
          'Enrollment date',
          'Status',
        ],
        ...d.students.map((s) => [
          s.id,
          s.firstName,
          s.lastName,
          s.gender,
          s.dob,
          s.phone,
          s.email,
          s.address,
          s.guardian,
          s.guardianPhone,
          DB.className(s.classId),
          s.enrollmentDate,
          s.status,
        ]),
      ];
    else
      rows = [
        ['Name', 'Email', 'Phone', 'Subjects', 'Classes', 'Status'],
        ...d.teachers.map((t) => [
          t.firstName + ' ' + t.lastName,
          t.email,
          t.phone,
          (t.subjectIds || []).map(DB.subjectName).join('; '),
          (t.classIds || []).map(DB.className).join('; '),
          t.status,
        ]),
      ];
    download(
      `educore-${type}-${today()}.xls`,
      excelHtml(rows, type === 'students' ? 'Student directory' : 'Teacher directory'),
      'application/vnd.ms-excel',
    );
  }
  function backup() {
    download(`educore-backup-${today()}.json`, DB.export(), 'application/json');
  }
  function printHtml(title, body) {
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) {
      toast('Allow pop-ups to print.', true);
      return;
    }
    w.document.write(
      `<html><head><title>${escape(title)}</title><style>body{font:12px Arial;padding:24px;color:#253b50}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin:15px 0}th,td{text-align:left;padding:8px;border-bottom:1px solid #ddd}th{background:#f3f6f8}.muted{color:#789}</style></head><body><h1>${escape(title)}</h1><p class="muted">${escape(d.settings.schoolName)} · ${today()}</p>${body}<script>window.onload=()=>window.print()<\/script></body></html>`,
    );
    w.document.close();
  }
  function genReport(idx, from, to) {
    let body = '',
      title = 'Report';
    const range = (val) => !from || val >= from;
    const end = (val) => !to || val <= to;
    if (idx === 0 || idx === 1) {
      title = idx ? 'Enrollment report' : 'Student directory';
      let rows = d.students.filter(
        (s) => idx === 0 || (range(s.enrollmentDate || '') && end(s.enrollmentDate || '')),
      );
      body = `<table><thead><tr><th>ID</th><th>Student</th><th>Class</th><th>Gender</th><th>Enrollment</th><th>Status</th></tr></thead><tbody>${rows.map((s) => `<tr><td>${escape(s.id)}</td><td>${escape(s.firstName + ' ' + s.lastName)}</td><td>${escape(DB.className(s.classId))}</td><td>${escape(s.gender || '')}</td><td>${escape(s.enrollmentDate || '')}</td><td>${escape(s.status)}</td></tr>`).join('')}</tbody></table>`;
      download(
        `educore-${idx ? 'enrollment' : 'students'}-${today()}.xls`,
        excelHtml([
          ['ID', 'Student', 'Class', 'Gender', 'Enrollment', 'Status'],
          ...rows.map((s) => [
            s.id,
            s.firstName + ' ' + s.lastName,
            DB.className(s.classId),
            s.gender,
            s.enrollmentDate,
            s.status,
          ]),
        ], title),
        'application/vnd.ms-excel',
      );
    } else if (idx === 2) {
      title = 'Attendance report';
      let rows = d.attendance.filter((a) => range(a.date) && end(a.date));
      body = `<table><thead><tr><th>Date</th><th>Student</th><th>Class</th><th>Status</th></tr></thead><tbody>${rows.map((a) => `<tr><td>${a.date}</td><td>${escape(DB.studentName(a.studentId))}</td><td>${escape(DB.className(a.classId))}</td><td>${escape(a.status)}</td></tr>`).join('')}</tbody></table>`;
      download(
        `educore-attendance-${today()}.xls`,
        excelHtml([
          ['Date', 'Student', 'Class', 'Status'],
          ...rows.map((a) => [
            a.date,
            DB.studentName(a.studentId),
            DB.className(a.classId),
            a.status,
          ]),
        ], title),
        'application/vnd.ms-excel',
      );
    } else if (idx === 3) {
      title = 'Teacher directory';
      body = `<table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Subjects</th><th>Classes</th></tr></thead><tbody>${d.teachers.map((t) => `<tr><td>${escape(t.firstName + ' ' + t.lastName)}</td><td>${escape(t.email || '')}</td><td>${escape(t.phone || '')}</td><td>${escape((t.subjectIds || []).map(DB.subjectName).join(', '))}</td><td>${escape((t.classIds || []).map(DB.className).join(', '))}</td></tr>`).join('')}</tbody></table>`;
    } else if (idx === 4) {
      title = 'Examination results';
      body = `<table><thead><tr><th>Exam</th><th>Student</th>${examSkills()
        .map((skill) => `<th>${escape(skill.label)} / ${examSkillMax(skill)}</th>`)
        .join(
          '',
        )}<th>Total / ${examMaxTotal()}</th><th>Percent</th><th>Grade</th></tr></thead><tbody>${d.exams
        .flatMap((e) =>
          Object.entries(e.results || {}).map(([id, result]) => {
            const stats = examResultStats(e, result);
            return `<tr><td>${escape(e.name)}</td><td>${escape(DB.studentName(id))}</td>${examResultScoreCells(stats)}<td>${examResultTotal(stats)}</td><td>${examResultPercentage(stats)}</td><td>${examResultGrade(stats)}</td></tr>`;
          }),
        )
        .join('')}</tbody></table>`;
    } else if (idx === 5) {
      title = 'Monthly payments';
      const rows = d.monthlyPayments.filter((due) => range(due.dueDate) && end(due.dueDate));
      body = `<table><thead><tr><th>Student</th><th>Month</th><th>Due date</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead><tbody>${rows.map((due) => `<tr><td>${escape(DB.studentName(due.studentId))}</td><td>${escape(monthLabel(due.month))}</td><td>${escape(due.dueDate)}</td><td>${DB.currency(due.amount, due.currency)}</td><td>${DB.currency(paymentTotal(due), due.currency)}</td><td>${DB.currency(paymentBalance(due), due.currency)}</td><td>${paymentStatus(due)}</td></tr>`).join('')}</tbody></table>`;
      download(
        `educore-monthly-payments-${today()}.xls`,
        excelHtml([
          ['Student', 'Student ID', 'Month', 'Due date', 'Amount', 'Paid', 'Balance', 'Status'],
          ...rows.map((due) => [
            DB.studentName(due.studentId),
            due.studentId,
            monthLabel(due.month),
            due.dueDate,
            due.amount,
            paymentTotal(due),
            paymentBalance(due),
            paymentStatus(due),
          ]),
        ], title),
        'application/vnd.ms-excel',
      );
    }
    $('#report-output').innerHTML = card(
      title,
      `<div class="card-body">${body}<button class="btn small" data-print-report>Print report</button></div>`,
    );
    $('#report-output [data-print-report]').onclick = () => printHtml(title, body);
  }
  function wirePage() {
    const q = $('#page-search');
    if (q)
      q.oninput = () => {
        state.query = q.value;
        const pos = q.selectionStart;
        render();
        const nq = $('#page-search');
        if (nq) {
          nq.focus();
          nq.setSelectionRange(pos, pos);
        }
      };
    const fc = $('#filter-class');
    if (fc)
      fc.onchange = () => {
        state.filters.class = fc.value;
        render();
      };
    const fg = $('#filter-gender');
    if (fg)
      fg.onchange = () => {
        state.filters.gender = fg.value;
        render();
      };
    const fs = $('#filter-status');
    if (fs)
      fs.onchange = () => {
        state.filters.status = fs.value;
        render();
      };
    const cls = $('#attendance-class');
    if (cls)
      cls.onchange = () => {
        state.attClass = cls.value;
        render();
      };
    const date = $('#attendance-date');
    if (date)
      date.onchange = () => {
        state.attDate = date.value;
        render();
      };
    const paymentMonth = $('#payment-month');
    if (paymentMonth)
      paymentMonth.onchange = () => {
        state.paymentMonth = paymentMonth.value || currentMonth();
        render();
      };
    const paymentClass = $('#payment-class');
    if (paymentClass)
      paymentClass.onchange = () => {
        state.filters.paymentClass = paymentClass.value;
        render();
      };
    const sf = $('#settings-form');
    if (sf)
      sf.onsubmit = (e) => {
        e.preventDefault();
        Object.assign(d.settings, Object.fromEntries(new FormData(sf)));
        persist('Preferences saved');
      };
    const pf = $('#password-form');
    if (pf)
      pf.onsubmit = (e) => {
        e.preventDefault();
        let fd = new FormData(pf),
          user = DB.session;
        if (fd.get('current') !== user.password) {
          toast('Current password is incorrect.', true);
          return;
        }
        if (fd.get('next') !== fd.get('confirm')) {
          toast('New passwords do not match.', true);
          return;
        }
        let u = d.users.find((x) => x.id === user.id);
        u.password = fd.get('next');
        DB.setSession(u);
        persist('Password updated');
      };
    const bf = $('#backup-file');
    if (bf)
      bf.onchange = async () => {
        try {
          const text = await bf.files[0].text();
          if (confirm('Restore this backup and replace all current application data?')) {
            DB.import(text);
            location.reload();
          }
        } catch (e) {
          toast('Backup could not be restored: ' + e.message, true);
        }
        bf.value = '';
      };
  }
  function navigate(page) {
    if (!roleAllowsPage(page)) {
      toast('Your account role cannot open this section.', true);
      return;
    }
    state.page = page;
    state.query = '';
    state.filters = {};
    render();
    $('.sidebar').classList.remove('open');
    window.scrollTo(0, 0);
  }
  function wireGlobal() {
    document.addEventListener('click', (e) => {
      let pg = e.target.closest('[data-page]');
      if (pg) {
        if (!roleAllowsPage(pg.dataset.page)) {
          toast('Your account role cannot open this section.', true);
          return;
        }
        navigate(pg.dataset.page);
        return;
      }
      let act = e.target.closest('[data-action]')?.dataset.action;
      if (act) {
        if (!roleAllowsAction(act)) {
          toast('Your account role cannot perform this action.', true);
          return;
        }
        const map = {
          'add-student': () => studentForm(),
          'add-teacher': () => teacherForm(),
          'add-class': () => classForm(),
          'add-subject': addSubjectForm,
          'add-exam': () => examForm(),
          'add-announcement': () => announcementForm(),
          'add-user': () => userForm(),
          'export-backup': backup,
          'export-students': () => exportCsv('students'),
          'export-teachers': () => exportCsv('teachers'),
          'mark-all-present': () =>
            $$('.attendance-status').forEach((input) => {
              input.checked = input.value === 'Present';
            }),
          'save-attendance': () => {
            const cls = $('#attendance-class')?.value,
              date = $('#attendance-date')?.value;
            if (!cls || !date) return toast('Choose a class and date.', true);
            const inputs = $$('.attendance-status:checked');
            d.attendance = d.attendance.filter((a) => !(a.classId === cls && a.date === date));
            inputs.forEach((x) =>
              d.attendance.push({
                id: DB.id('att'),
                classId: cls,
                studentId: x.dataset.student,
                date,
                status: x.value,
              }),
            );
            persist('Attendance register saved');
          },
          'attendance-history': () => {
            attendanceHistoryModal();
          },
        };
        map[act]?.();
        return;
      }
      const userRole = DB.session?.role;
      const adminRecordAction = e.target.closest(
        '[data-edit-student], [data-delete-student], [data-edit-teacher], [data-delete-teacher], [data-edit-class], [data-delete-class], [data-edit-subject], [data-delete-subject], [data-edit-announcement], [data-delete-announcement], [data-edit-user], [data-delete-user], [data-edit-fee]',
      );
      if (adminRecordAction && userRole !== 'Administrator') {
        toast('Only administrators can change school records.', true);
        return;
      }
      const paymentAction = e.target.closest(
        '[data-monthly-payment], [data-monthly-history], [data-monthly-receipt]',
      );
      if (paymentAction && !['Administrator', 'Accountant'].includes(userRole)) {
        toast('Only administrators and accountants can manage payments.', true);
        return;
      }
      let el = e.target.closest('[data-view-student]');
      if (el) {
        let s = d.students.find((x) => x.id === el.dataset.viewStudent);
        if (s) profileStudent(s);
        return;
      }
      el = e.target.closest('[data-edit-student]');
      if (el) {
        studentForm(d.students.find((x) => x.id === el.dataset.editStudent));
        return;
      }
      el = e.target.closest('[data-delete-student]');
      if (el) {
        let id = el.dataset.deleteStudent;
        confirmAction('Delete this student and their attendance records?', () => {
          d.students = d.students.filter((x) => x.id !== id);
          d.attendance = d.attendance.filter((x) => x.studentId !== id);
          persist('Student deleted');
        });
        return;
      }
      el = e.target.closest('[data-edit-teacher]');
      if (el) {
        teacherForm(d.teachers.find((x) => x.id === el.dataset.editTeacher));
        return;
      }
      el = e.target.closest('[data-view-teacher]');
      if (el) {
        let t = d.teachers.find((x) => x.id === el.dataset.viewTeacher);
        if (t)
          modal(
            t.firstName + ' ' + t.lastName,
            `<p>${escape(t.email || '')} · ${escape(t.phone || '')}</p><p>Subjects: ${escape((t.subjectIds || []).map(DB.subjectName).join(', '))}</p><p>Classes: ${escape((t.classIds || []).map(DB.className).join(', '))}</p>`,
          );
        return;
      }
      el = e.target.closest('[data-delete-teacher]');
      if (el) {
        let id = el.dataset.deleteTeacher;
        confirmAction('Delete this teacher?', () => {
          d.teachers = d.teachers.filter((x) => x.id !== id);
          d.classes.forEach((c) => {
            if (c.teacherId === id) c.teacherId = '';
          });
          persist('Teacher deleted');
        });
        return;
      }
      el = e.target.closest('[data-edit-class]');
      if (el) {
        classForm(d.classes.find((x) => x.id === el.dataset.editClass));
        return;
      }
      el = e.target.closest('[data-view-class]');
      if (el) {
        let c = d.classes.find((x) => x.id === el.dataset.viewClass);
        let students = d.students.filter((s) => s.classId === c.id);
        modal(
          c.name,
          `<p>${escape(c.level || '')} · ${escape(c.room || '')} · Class teacher: ${escape(DB.teacherName(c.teacherId))}</p>${studentTable(students)}`,
          { large: true, footer: false },
        );
        return;
      }
      el = e.target.closest('[data-delete-class]');
      if (el) {
        let id = el.dataset.deleteClass;
        if (d.students.some((s) => s.classId === id)) {
          toast('Reassign or remove the students before deleting this class.', true);
          return;
        }
        confirmAction('Delete this class?', () => {
          d.classes = d.classes.filter((c) => c.id !== id);
          persist('Class deleted');
        });
        return;
      }
      el = e.target.closest('[data-edit-subject]');
      if (el) {
        const subject = d.subjects.find((item) => item.id === el.dataset.editSubject);
        if (subject) subjectForm(subject);
        return;
      }
      el = e.target.closest('[data-edit-exam]');
      if (el) {
        examForm(d.exams.find((x) => x.id === el.dataset.editExam));
        return;
      }
      el = e.target.closest('[data-delete-exam]');
      if (el) {
        let id = el.dataset.deleteExam;
        confirmAction('Delete this examination and its results?', () => {
          d.exams = d.exams.filter((x) => x.id !== id);
          persist('Examination deleted');
        });
        return;
      }
      el = e.target.closest('[data-result]');
      if (el) {
        let ex = d.exams.find((x) => x.id === el.dataset.result);
        resultForm(ex, el.dataset.student);
        return;
      }
      el = e.target.closest('[data-exam-print]');
      if (el) {
        let ex = d.exams.find((x) => x.id === el.dataset.examPrint);
        printHtml(
          ex.name,
          `<h3>${escape(DB.className(ex.classId))} · ${escape(ex.date)}</h3><table><tr><th>Student</th>${examSkills()
            .map((skill) => `<th>${escape(skill.label)} / ${examSkillMax(skill)}</th>`)
            .join(
              '',
            )}<th>Total / ${examMaxTotal()}</th><th>Percent</th><th>Grade</th></tr>${Object.entries(
            ex.results || {},
          )
            .map(([id, result]) => {
              const stats = examResultStats(ex, result);
              return `<tr><td>${escape(DB.studentName(id))}</td>${examResultScoreCells(stats)}<td>${examResultTotal(stats)}</td><td>${examResultPercentage(stats)}</td><td>${examResultGrade(stats)}</td></tr>`;
            })
            .join('')}</table>`,
        );
        return;
      }
      el = e.target.closest('[data-monthly-payment]');
      if (el) {
        const due = d.monthlyPayments.find((item) => item.id === el.dataset.monthlyPayment);
        if (due) recordMonthlyPayment(due);
        return;
      }
      el = e.target.closest('[data-monthly-history]');
      if (el) {
        const due = d.monthlyPayments.find((item) => item.id === el.dataset.monthlyHistory);
        if (!due) return;
        modal(
          'Monthly payment receipts',
          `<p>${escape(DB.studentName(due.studentId))} · ${escape(monthLabel(due.month))} · ${DB.currency(due.amount, due.currency)}</p>${due.payments?.length ? `<div class="table-wrap"><table><thead><tr><th>DATE</th><th>RECEIPT</th><th>METHOD</th><th>AMOUNT</th><th>ACTIONS</th></tr></thead><tbody>${due.payments.map((payment) => `<tr><td>${escape(payment.date)}</td><td>${escape(payment.reference)}</td><td>${escape(payment.method)}</td><td>${DB.currency(payment.amount, due.currency)}</td><td><div class="row-actions"><button class="btn small" data-monthly-receipt="${escape(due.id)}" data-payment-id="${escape(payment.id)}" data-receipt-action="print">Print</button><button class="btn small primary" data-monthly-receipt="${escape(due.id)}" data-payment-id="${escape(payment.id)}" data-receipt-action="download">Download PDF</button></div></td></tr>`).join('')}</tbody></table></div>` : empty('No payments recorded yet')}`,
          { large: true, footer: false },
        );
        return;
      }
      el = e.target.closest('[data-monthly-receipt]');
      if (el) {
        const due = d.monthlyPayments.find((item) => item.id === el.dataset.monthlyReceipt);
        const payment = due?.payments?.find((item) => item.id === el.dataset.paymentId);
        if (due && payment) {
          printMonthlyReceipt(due, payment, el.dataset.receiptAction === 'download' ? 'download' : 'print');
        }
        return;
      }
      el = e.target.closest('[data-edit-announcement]');
      if (el) {
        announcementForm(d.announcements.find((x) => x.id === el.dataset.editAnnouncement));
        return;
      }
      el = e.target.closest('[data-delete-announcement]');
      if (el) {
        let id = el.dataset.deleteAnnouncement;
        confirmAction('Delete this announcement?', () => {
          d.announcements = d.announcements.filter((a) => a.id !== id);
          persist('Announcement deleted');
        });
        return;
      }
      el = e.target.closest('[data-edit-user]');
      if (el) {
        userForm(d.users.find((x) => x.id === el.dataset.editUser));
        return;
      }
      el = e.target.closest('[data-delete-user]');
      if (el) {
        let id = el.dataset.deleteUser;
        confirmAction('Delete this local account?', () => {
          d.users = d.users.filter((x) => x.id !== id);
          persist('Account deleted');
        });
        return;
      }
      el = e.target.closest('[data-report]');
      if (el) {
        let box = el.closest('.card-body');
        genReport(
          Number(el.dataset.report),
          $('.report-from', box).value,
          $('.report-to', box).value,
        );
        return;
      }
      el = e.target.closest('[data-delete-entry]');
      if (el) return;
    });
    document.addEventListener('change', (e) => {
      if (e.target.id === 'backup-file') return;
    });
    $('#global-search').onkeydown = (e) => {
      if (e.key === 'Enter') {
        state.query = e.target.value;
        const q = state.query;
        let target = d.students.find((s) =>
          `${s.id} ${s.firstName} ${s.lastName} ${s.email}`.toLowerCase().includes(q.toLowerCase()),
        );
        if (target) {
          navigate('students');
          state.query = q;
          render();
        } else {
          navigate('students');
          state.query = q;
          render();
        }
      }
    };
    $('#menu-toggle').onclick = () => $('.sidebar').classList.toggle('open');
    $('#logout').onclick = () => {
      DB.clearSession();
      $('#login-screen').classList.remove('hidden');
    };
    $('#login-form').onsubmit = (e) => {
      e.preventDefault();
      let fd = new FormData(e.currentTarget),
        u = d.users.find(
          (x) =>
            x.email.toLowerCase() === String(fd.get('email')).toLowerCase() &&
            x.password === fd.get('password'),
        );
      if (!u) {
        toast('Email or password is incorrect.', true);
        return;
      }
      DB.setSession(u);
      $('#login-screen').classList.add('hidden');
      applyRole(u);
      toast('Signed in');
    };
    $('#notifications').onclick = () => {
      modal(
        'Notifications',
        d.announcements.length || d.monthlyPayments.some((due) => paymentBalance(due) > 0)
          ? [
              ...d.monthlyPayments
                .filter((due) => paymentBalance(due) > 0)
                .map(
                  (due) =>
                    `<div class="list-item"><span class="list-bullet">!</span><div><b>${escape(DB.studentName(due.studentId))} · ${escape(monthLabel(due.month))}</b><small>${paymentStatus(due)} · Balance ${DB.currency(paymentBalance(due), due.currency)} · Due ${escape(due.dueDate)}</small></div></div>`,
                ),
              ...d.announcements.map(
                (a) =>
                  `<div class="list-item"><span class="list-bullet">?</span><div><b>${escape(a.title)}</b><small>${escape(a.date)} · ${escape(a.target)}</small></div></div>`,
              ),
            ].join('')
          : empty('You’re all caught up'),
        { footer: false },
      );
    };
  }
  function applyRole(u) {
    const allowed =
      u.role === 'Administrator'
        ? null
        : u.role === 'Accountant'
          ? ['dashboard', 'monthly-payments', 'reports', 'settings']
          : ['dashboard', 'students', 'attendance', 'exams'];
    $$('.nav-item').forEach((b) => (b.hidden = !!allowed && !allowed.includes(b.dataset.page)));
    if (allowed && !allowed.includes(state.page)) state.page = 'dashboard';
    render();
  }
  function roleAllowsPage(page) {
    const role = DB.session?.role;
    if (role === 'Administrator') return true;
    if (role === 'Accountant')
      return ['dashboard', 'monthly-payments', 'reports', 'settings'].includes(page);
    if (role === 'Teacher')
      return ['dashboard', 'students', 'attendance', 'exams'].includes(page);
    return false;
  }
  function roleAllowsAction(action) {
    const role = DB.session?.role;
    if (role === 'Administrator') return true;
    if (role === 'Teacher')
      return ['add-exam', 'mark-all-present', 'save-attendance', 'attendance-history'].includes(
        action,
      );
    if (role === 'Accountant') return action === 'export-backup';
    return false;
  }
  function init() {
    wireGlobal();
    const user = DB.session;
    if (user && d.users.some((x) => x.id === user.id)) {
      applyRole(d.users.find((x) => x.id === user.id));
      $('#login-screen').classList.add('hidden');
    } else {
      $('#login-screen').classList.remove('hidden');
      render();
    }
    window.addEventListener('resize', () => {
      if (state.page === 'dashboard') drawCharts();
    });
    let renderedDate = today();
    setInterval(() => {
      const currentDate = today();
      if (currentDate === renderedDate) return;
      renderedDate = currentDate;
      const currentUser = DB.session;
      if (currentUser && d.users.some((item) => item.id === currentUser.id)) render();
    }, 60000);
  }
  init();
})();
