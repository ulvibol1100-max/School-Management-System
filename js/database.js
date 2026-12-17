/* EDUCORE local data layer. All records are stored in localStorage so the app works from file://. */
(() => {
  const KEY = 'educore-school-data-v1',
    SESSION = 'educore-session-v1';
  const LEGACY_USD_TO_RIEL_RATE = 4000;
  const studySkills = [
    { id: 'sub-1', name: 'Grammar', maxMarks: 100 },
    { id: 'sub-2', name: 'Vocabulary', maxMarks: 100 },
    { id: 'sub-3', name: 'Reading', maxMarks: 100 },
    { id: 'sub-4', name: 'Writing', maxMarks: 100 },
    { id: 'sub-5', name: 'Listening', maxMarks: 100 },
    { id: 'sub-6', name: 'Speaking', maxMarks: 100 },
  ];
  const sample = {
    version: 1,
    settings: {
      schoolName: 'Brilliant International School',
      currency: 'KHR',
      academicYear: '2026–27',
    },
    users: [
      {
        id: 'usr-admin',
        name: 'Touch Bunchhim',
        email: 'Touch Bunchhim',
        password: 'admin123',
        role: 'Administrator',
        classes: [],
      },
    ],
    classes: [
      {
        id: 'cls-1',
        name: 'Grade 8A',
        level: 'Grade 8',
        room: 'Room 204',
        teacherId: 't-1',
        capacity: 30,
        monthlyFee: 450000,
      },
      {
        id: 'cls-2',
        name: 'Grade 7B',
        level: 'Grade 7',
        room: 'Room 108',
        teacherId: 't-2',
        capacity: 28,
        monthlyFee: 420000,
      },
      {
        id: 'cls-3',
        name: 'Grade 9A',
        level: 'Grade 9',
        room: 'Room 301',
        teacherId: 't-1',
        capacity: 32,
        monthlyFee: 480000,
      },
    ],
    teachers: [
      {
        id: 't-1',
        firstName: 'Sarah',
        lastName: 'Johnson',
        gender: 'Female',
        email: 'sarah.johnson@northstar.edu',
        phone: '+1 (555) 018-2040',
        subjectIds: ['sub-1', 'sub-2'],
        classIds: ['cls-1', 'cls-3'],
        status: 'Active',
        photo: '',
      },
      {
        id: 't-2',
        firstName: 'David',
        lastName: 'Chen',
        gender: 'Male',
        email: 'david.chen@northstar.edu',
        phone: '+1 (555) 018-1098',
        subjectIds: ['sub-3'],
        classIds: ['cls-2'],
        status: 'Active',
        photo: '',
      },
      {
        id: 't-3',
        firstName: 'Maya',
        lastName: 'Patel',
        gender: 'Female',
        email: 'maya.patel@northstar.edu',
        phone: '+1 (555) 018-7311',
        subjectIds: ['sub-4'],
        classIds: ['cls-1'],
        status: 'Active',
        photo: '',
      },
    ],
    students: [
      {
        id: 'STU-2025-001',
        firstName: 'Olivia',
        lastName: 'Williams',
        gender: 'Female',
        dob: '2012-04-17',
        phone: '+1 (555) 010-2201',
        email: 'olivia.w@example.edu',
        address: '18 Oak Street',
        guardian: 'Emily Williams',
        guardianPhone: '+1 (555) 010-2200',
        classId: 'cls-1',
        enrollmentDate: '2025-08-18',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-002',
        firstName: 'Ethan',
        lastName: 'Brown',
        gender: 'Male',
        dob: '2012-09-02',
        phone: '+1 (555) 010-2203',
        email: 'ethan.b@example.edu',
        address: '62 Pine Avenue',
        guardian: 'Marcus Brown',
        guardianPhone: '+1 (555) 010-2202',
        classId: 'cls-1',
        enrollmentDate: '2025-08-18',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-003',
        firstName: 'Ava',
        lastName: 'Garcia',
        gender: 'Female',
        dob: '2013-01-29',
        phone: '+1 (555) 010-2205',
        email: 'ava.g@example.edu',
        address: '4 Maple Court',
        guardian: 'Daniel Garcia',
        guardianPhone: '+1 (555) 010-2204',
        classId: 'cls-2',
        enrollmentDate: '2025-08-19',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-004',
        firstName: 'Noah',
        lastName: 'Miller',
        gender: 'Male',
        dob: '2011-11-12',
        phone: '+1 (555) 010-2207',
        email: 'noah.m@example.edu',
        address: '9 Lake Road',
        guardian: 'Sofia Miller',
        guardianPhone: '+1 (555) 010-2206',
        classId: 'cls-3',
        enrollmentDate: '2025-08-20',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-005',
        firstName: 'Isabella',
        lastName: 'Davis',
        gender: 'Female',
        dob: '2012-06-05',
        phone: '+1 (555) 010-2209',
        email: 'isabella.d@example.edu',
        address: '25 Cedar Lane',
        guardian: 'Robert Davis',
        guardianPhone: '+1 (555) 010-2208',
        classId: 'cls-1',
        enrollmentDate: '2025-09-03',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-006',
        firstName: 'Liam',
        lastName: 'Wilson',
        gender: 'Male',
        dob: '2013-03-14',
        phone: '+1 (555) 010-2211',
        email: 'liam.w@example.edu',
        address: '76 Hill Street',
        guardian: 'Grace Wilson',
        guardianPhone: '+1 (555) 010-2210',
        classId: 'cls-2',
        enrollmentDate: '2025-09-05',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-007',
        firstName: 'Sophia',
        lastName: 'Martinez',
        gender: 'Female',
        dob: '2011-08-30',
        phone: '+1 (555) 010-2213',
        email: 'sophia.m@example.edu',
        address: '31 Birch Way',
        guardian: 'Carlos Martinez',
        guardianPhone: '+1 (555) 010-2212',
        classId: 'cls-3',
        enrollmentDate: '2025-09-09',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-008',
        firstName: 'James',
        lastName: 'Anderson',
        gender: 'Male',
        dob: '2012-12-21',
        phone: '+1 (555) 010-2215',
        email: 'james.a@example.edu',
        address: '11 Willow Drive',
        guardian: 'Laura Anderson',
        guardianPhone: '+1 (555) 010-2214',
        classId: 'cls-1',
        enrollmentDate: '2025-09-12',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-009',
        firstName: 'Mia',
        lastName: 'Taylor',
        gender: 'Female',
        dob: '2013-05-09',
        phone: '+1 (555) 010-2217',
        email: 'mia.t@example.edu',
        address: '5 Aspen Circle',
        guardian: 'Peter Taylor',
        guardianPhone: '+1 (555) 010-2216',
        classId: 'cls-2',
        enrollmentDate: '2025-09-15',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-010',
        firstName: 'Lucas',
        lastName: 'Thomas',
        gender: 'Male',
        dob: '2011-10-24',
        phone: '+1 (555) 010-2219',
        email: 'lucas.t@example.edu',
        address: '90 Elm Street',
        guardian: 'Nina Thomas',
        guardianPhone: '+1 (555) 010-2218',
        classId: 'cls-3',
        enrollmentDate: '2025-10-01',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-011',
        firstName: 'Amelia',
        lastName: 'Jackson',
        gender: 'Female',
        dob: '2012-02-11',
        phone: '+1 (555) 010-2221',
        email: 'amelia.j@example.edu',
        address: '14 Park Avenue',
        guardian: 'Henry Jackson',
        guardianPhone: '+1 (555) 010-2220',
        classId: 'cls-1',
        enrollmentDate: '2025-10-04',
        status: 'Active',
        photo: '',
      },
      {
        id: 'STU-2025-012',
        firstName: 'Benjamin',
        lastName: 'White',
        gender: 'Male',
        dob: '2013-07-18',
        phone: '+1 (555) 010-2223',
        email: 'ben.w@example.edu',
        address: '39 Forest Road',
        guardian: 'Olivia White',
        guardianPhone: '+1 (555) 010-2222',
        classId: 'cls-2',
        enrollmentDate: '2025-10-07',
        status: 'Active',
        photo: '',
      },
    ],
    subjects: studySkills.map((skill) => ({ ...skill })),
    attendance: [],
    exams: [
      {
        id: 'exam-1',
        name: 'Mid-Term Assessment',
        date: '2025-11-12',
        classId: 'cls-1',
        results: {
          'STU-2025-001': { grammar: 88, vocabulary: 84, reading: 86, writing: 85, listening: 87, speaking: 86 },
          'STU-2025-002': { grammar: 76, vocabulary: 72, reading: 74, writing: 73, listening: 75, speaking: 74 },
          'STU-2025-005': { grammar: 95, vocabulary: 90, reading: 93, writing: 91, listening: 92, speaking: 91 },
          'STU-2025-008': { grammar: 70, vocabulary: 66, reading: 68, writing: 67, listening: 69, speaking: 68 },
          'STU-2025-011': { grammar: 90, vocabulary: 86, reading: 88, writing: 87, listening: 89, speaking: 88 },
        },
      },
    ],
    fees: [
      {
        id: 'fee-1',
        studentId: 'STU-2025-001',
        title: 'Term 1 Tuition',
        amount: 1800000,
        currency: 'KHR',
        dueDate: '2025-09-01',
        payments: [
          {
            id: 'pay-1',
            amount: 1800000,
            date: '2025-08-23',
            method: 'Cash',
            reference: 'RC-001',
          },
        ],
      },
      {
        id: 'fee-2',
        studentId: 'STU-2025-002',
        title: 'Term 1 Tuition',
        amount: 1800000,
        currency: 'KHR',
        dueDate: '2025-09-01',
        payments: [
          {
            id: 'pay-2',
            amount: 1000000,
            date: '2025-09-02',
            method: 'Bank transfer',
            reference: 'RC-002',
          },
        ],
      },
      {
        id: 'fee-3',
        studentId: 'STU-2025-003',
        title: 'Term 1 Tuition',
        amount: 1680000,
        currency: 'KHR',
        dueDate: '2025-09-01',
        payments: [],
      },
      {
        id: 'fee-4',
        studentId: 'STU-2025-005',
        title: 'Term 1 Tuition',
        amount: 1800000,
        currency: 'KHR',
        dueDate: '2025-09-01',
        payments: [
          {
            id: 'pay-3',
            amount: 1800000,
            date: '2025-08-25',
            method: 'Cash',
            reference: 'RC-003',
          },
        ],
      },
    ],
    monthlyPayments: [],
    announcements: [
      {
        id: 'ann-1',
        title: 'Parent–Teacher Conference',
        body: 'Appointments are open for the November parent–teacher conference. Please contact the office to reserve a time.',
        date: '2026-11-20',
        target: 'All classes',
        author: 'Touch Bunchhim',
      },
      {
        id: 'ann-2',
        title: 'Science Fair Registration',
        body: 'Student projects for the annual science fair should be registered by November 24.',
        date: '2026-11-24',
        target: 'Grade 8A',
        author: 'Touch Bunchhim',
      },
    ],
    events: [
      { id: 'ev-1', title: 'Parent–Teacher Conference', date: '2026-11-20', type: 'Community' },
      { id: 'ev-2', title: 'Science Fair', date: '2026-11-24', type: 'Academic' },
      { id: 'ev-3', title: 'Winter Break begins', date: '2026-12-20', type: 'Holiday' },
    ],
  };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  let migratedSchoolName = false;
  let migratedCurrency = false;
  let migratedSubjects = false;
  let migratedIdentity = false;
  function migrateSubjects(data) {
    const previous = Array.isArray(data.subjects) ? data.subjects : [],
      idMap = new Map(),
      previousBySkill = new Map(),
      customSubjects = [];
    previous.forEach((subject, index) => {
      const byName = studySkills.find(
          (skill) => skill.name.toLowerCase() === String(subject.name || '').trim().toLowerCase(),
        ),
        byId = studySkills.find((skill) => skill.id === subject.id),
        target = byName || byId || studySkills[index];
      if (target) {
        if (subject.id) idMap.set(subject.id, target.id);
        if (!previousBySkill.has(target.id)) previousBySkill.set(target.id, subject);
      } else if (subject?.id && String(subject.name || '').trim()) {
        const id = String(subject.id),
          maxMarks = Number(subject.maxMarks);
        customSubjects.push({
          ...subject,
          id,
          name: String(subject.name).trim(),
          maxMarks: Number.isFinite(maxMarks) && maxMarks > 0 ? maxMarks : 100,
        });
        idMap.set(id, id);
      }
    });
    const subjectIds = new Set([...studySkills, ...customSubjects].map((subject) => subject.id));
    const remap = (id) => idMap.get(id) || (subjectIds.has(id) ? id : null);
    const next = studySkills.map((skill) => {
      const previousMaximum = Number(previousBySkill.get(skill.id)?.maxMarks);
      return {
        ...skill,
        maxMarks:
          Number.isFinite(previousMaximum) && previousMaximum > 0
            ? previousMaximum
            : skill.maxMarks,
      };
    });
    let migrated = JSON.stringify(previous) !== JSON.stringify(next);

    (data.teachers || []).forEach((teacher) => {
      if (!Array.isArray(teacher.subjectIds)) return;
      const subjectIds = [
        ...new Set(teacher.subjectIds.map(remap).filter((id) => id !== null)),
      ];
      if (JSON.stringify(subjectIds) !== JSON.stringify(teacher.subjectIds)) migrated = true;
      teacher.subjectIds = subjectIds;
    });
    if (Object.hasOwn(data, 'timetable')) {
      delete data.timetable;
      migrated = true;
    }
    data.subjects = [...next, ...customSubjects];
    return migrated;
  }
  function migrateCurrencyToRiel(data) {
    let migrated = data.settings?.currency !== 'KHR';
    const previousCurrency = data.settings?.currency || 'KHR';
    data.settings = { ...sample.settings, ...data.settings, currency: 'KHR' };

    ['fees', 'monthlyPayments'].forEach((collection) => {
      if (!Array.isArray(data[collection])) return;
      data[collection].forEach((record) => {
        const currency = record.currency || previousCurrency;
        if (currency === 'USD') {
          record.amount = Math.round(Number(record.amount) * LEGACY_USD_TO_RIEL_RATE);
          (record.payments || []).forEach((payment) => {
            payment.amount = Math.round(Number(payment.amount) * LEGACY_USD_TO_RIEL_RATE);
          });
        }
        if (record.currency !== 'KHR') migrated = true;
        record.currency = 'KHR';
      });
    });
    return migrated;
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return clone(sample);
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.students)) throw Error('Invalid data');
      const merged = { ...clone(sample), ...d };
      if (!Array.isArray(merged.monthlyPayments)) merged.monthlyPayments = [];
      if (merged.settings?.schoolName === 'Northstar Academy') {
        merged.settings.schoolName = 'Brilliant International School';
        migratedSchoolName = true;
      }
      if (Array.isArray(merged.users)) {
        merged.users.forEach((user) => {
          if (user.id === 'usr-admin') {
            if (user.name !== 'Touch Bunchhim' || user.email !== 'Touch Bunchhim') {
              user.name = 'Touch Bunchhim';
              user.email = 'Touch Bunchhim';
              migratedIdentity = true;
            }
          }
        });
      }
      if (Array.isArray(merged.announcements)) {
        merged.announcements.forEach((announcement) => {
          if (announcement.author === 'Alex Morgan') {
            announcement.author = 'Touch Bunchhim';
            migratedIdentity = true;
          }
        });
      }
      migratedSubjects = migrateSubjects(merged);
      migratedCurrency = migrateCurrencyToRiel(merged);
      return merged;
    } catch (e) {
      console.warn('EDUCORE data could not be read; restoring sample data.', e);
      return clone(sample);
    }
  }
  let data = load();
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error(e);
      throw new Error('Storage is full. Export a backup or remove large uploaded images.');
    }
  }
  if (
    !localStorage.getItem(KEY) ||
    migratedSchoolName ||
    migratedCurrency ||
    migratedSubjects ||
    migratedIdentity
  )
    save();
  const api = {
    get data() {
      return data;
    },
    get session() {
      try {
        const session = JSON.parse(sessionStorage.getItem(SESSION) || 'null');
        if (
          session &&
          (session.id === 'usr-admin' ||
            session.name === 'Alex Morgan' ||
            session.email === 'admin@educore.local')
        ) {
          session.name = 'Touch Bunchhim';
          session.email = 'Touch Bunchhim';
          sessionStorage.setItem(SESSION, JSON.stringify(session));
        }
        return session;
      } catch {
        return null;
      }
    },
    setSession(user) {
      sessionStorage.setItem(SESSION, JSON.stringify(user));
    },
    clearSession() {
      sessionStorage.removeItem(SESSION);
    },
    save,
    reset() {
      data = clone(sample);
      save();
    },
    export() {
      return JSON.stringify(data, null, 2);
    },
    import(json) {
      const parsed = typeof json === 'string' ? JSON.parse(json) : json;
      if (
        !parsed ||
        !Array.isArray(parsed.students) ||
        !Array.isArray(parsed.teachers) ||
        !Array.isArray(parsed.classes) ||
        (parsed.monthlyPayments !== undefined && !Array.isArray(parsed.monthlyPayments))
      )
        throw Error('This file is not a valid EDUCORE backup.');
      data = { ...clone(sample), ...parsed };
      migrateSubjects(data);
      migrateCurrencyToRiel(data);
      save();
    },
    id(prefix) {
      return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    },
    className(id) {
      return data.classes.find((x) => x.id === id)?.name || 'Unassigned';
    },
    teacherName(id) {
      const t = data.teachers.find((x) => x.id === id);
      return t ? t.firstName + ' ' + t.lastName : 'Unassigned';
    },
    subjectName(id) {
      return data.subjects.find((x) => x.id === id)?.name || '—';
    },
    studentName(id) {
      const s = data.students.find((x) => x.id === id);
      return s ? s.firstName + ' ' + s.lastName : 'Unknown student';
    },
    currency(n) {
      return Math.round(Number(n || 0)).toLocaleString() + '៛';
    },
  };
  window.DB = api;
})();
