'use strict';

/* =========================================================
   SMART MEDICAL LIBRARY & HRIS — V3.1 client
   live mode  : talks to the Cloudflare Worker (/api/*)
   demo mode  : offline preview, browser storage only
   ========================================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtDate = (d) => { if (!d) return '—'; const t = new Date(d); return isNaN(t) ? String(d) : t.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); };

/* ---------------------------------------------------------
   WORKPLACES — each has work fields (modules), duties, steps
   --------------------------------------------------------- */
const WORKPLACES = [
  {
    id: 'researcher', title: 'Researchers', tone: 'teal', icon: '◎', group: 'Academic lifecycle',
    summary: 'Doctoral and faculty researchers: profile, literature work, publications, references, guide interaction and thesis submission.',
    modules: [
      { key: 'profile', name: 'Profile Management', desc: 'Academic profile, department, guide, research area and contact details.', hint: 'Designation / research area' },
      { key: 'knowledge', name: 'Knowledge Resources', desc: 'Shared reading lists, guidelines, datasets and course material.', hint: 'Resource title', upload: true },
      { key: 'literature', name: 'Assistance for Literature Work', desc: 'Request literature searches, systematic review screening and appraisal support.', hint: 'Research question / topic', upload: true },
      { key: 'aggregation', name: 'Resource Aggregation', desc: 'Collect journals, databases, repositories and open-access sources for a topic.', hint: 'Resource / source title' },
      { key: 'publications', name: 'Publications (Workshops & Conferences)', desc: 'Record papers, conference presentations and workshop outputs.', hint: 'Paper / presentation title', upload: true },
      { key: 'reference', name: 'Reference Management', desc: 'Reference library, citation styles and bibliography exports.', hint: 'Reference / library name', upload: true },
      { key: 'interaction', name: 'Interaction with Guide', desc: 'Meeting requests, progress notes, clarifications and feedback threads.', hint: 'Subject' },
      { key: 'thesis', name: 'Thesis Submission', desc: 'Submit synopsis, chapters, plagiarism report and final thesis for review.', hint: 'Thesis / chapter title', upload: true }
    ],
    duties: ['Maintain an accurate researcher profile', 'Plan literature work with the library', 'Record publications and conference outputs', 'Meet the guide and log progress', 'Deposit the thesis with all annexures'],
    steps: ['Complete the researcher profile', 'Request literature and resource support', 'Submit proposal for institutional review', 'Coordinate with the guide', 'Apply for ethics clearance', 'Deposit thesis / publish the output']
  },
  {
    id: 'guide', title: 'Guides / Supervisors', tone: 'blue', icon: '◆', group: 'Academic lifecycle',
    summary: 'Supervisors who track researcher progress, approve milestones and maintain their own supervision record.',
    modules: [
      { key: 'dashboard', name: 'Dashboard', desc: 'Supervision load, pending approvals and researcher progress at a glance.', view: 'dashboard' },
      { key: 'profile', name: 'Profile Management', desc: 'Expertise, supervised scholars, publications and availability.', hint: 'Designation / expertise' },
      { key: 'progress', name: 'Work Progress Tracking', desc: 'Milestone completion, chapter status and review remarks.', hint: 'Researcher / milestone' },
      { key: 'interaction', name: 'Interaction with Researchers', desc: 'Meeting notes, guidance, corrections and sign-off threads.', hint: 'Subject' },
      { key: 'knowledge', name: 'Knowledge Resources', desc: 'Reading lists, methodology guides and templates for scholars.', hint: 'Resource title', upload: true }
    ],
    duties: ['Review and approve researcher milestones', 'Record supervision meetings', 'Sign off thesis submission', 'Maintain the expertise profile'],
    steps: ['Complete the guide profile', 'Accept assigned researchers', 'Set the milestone plan', 'Review progress each term', 'Recommend thesis submission']
  },
  {
    id: 'university', title: 'Universities', tone: 'violet', icon: '⌘', group: 'Academic lifecycle',
    summary: 'University administration: researcher and guide records, intimation, progress oversight and statutory reporting.',
    modules: [
      { key: 'dashboard', name: 'Dashboard', desc: 'Enrolments, active guides, pending approvals and report status.', view: 'dashboard' },
      { key: 'profile', name: 'Profile Management (Researcher & Guide)', desc: 'Verify, approve and maintain researcher and guide records.', hint: 'Researcher / guide name' },
      { key: 'communication', name: 'Communication / Intimation Module', desc: 'Notices and intimations among researchers, guides and the university.', hint: 'Intimation subject' },
      { key: 'progress', name: 'Work Progress View', desc: 'Institution-wide view of milestone completion by department and guide.', hint: 'Department / programme' },
      { key: 'reports', name: 'Report Generation', desc: 'Statutory, departmental and annual research reports.', hint: 'Report title', upload: true }
    ],
    duties: ['Verify researcher and guide records', 'Issue intimations and notices', 'Monitor progress across departments', 'Generate reports for competent authorities'],
    steps: ['Register the institution', 'Approve researcher and guide profiles', 'Configure programmes and milestones', 'Issue intimations', 'Generate and archive reports']
  },
  {
    id: 'library', title: 'Medical Library', tone: 'teal', icon: '❏', group: 'Library & knowledge',
    summary: 'Discovery, literature search support, repositories, bibliometrics and research training.',
    modules: [
      { key: 'catalogue', name: 'Catalogue & Discovery', desc: 'Books, journals, databases and licensed e-resources.', hint: 'Title / database' },
      { key: 'search', name: 'Literature Search Requests', desc: 'Queue of literature search and systematic review requests.', hint: 'Request subject' },
      { key: 'repository', name: 'Repository & Open Access', desc: 'Institutional repository deposits and open-access compliance.', hint: 'Deposit title', upload: true },
      { key: 'metrics', name: 'Bibliometrics', desc: 'Citation, altmetric and journal metrics support.', hint: 'Author / department' },
      { key: 'training', name: 'Training & Orientation', desc: 'Information literacy sessions and database training.', hint: 'Session title' }
    ],
    duties: ['Maintain subscriptions and discovery tools', 'Respond to literature search requests', 'Deposit outputs in the repository', 'Deliver information literacy training'],
    steps: ['Register the library', 'Publish the service menu', 'Configure discovery and databases', 'Accept research requests', 'Report usage and impact']
  },
  {
    id: 'institution', title: 'Institution / Medical College', tone: 'blue', icon: '⌫', group: 'Institutional governance',
    summary: 'Principal / Dean office: participation approvals, nodal officer coordination and institutional reporting.',
    modules: [
      { key: 'dashboard', name: 'Institutional Dashboard', desc: 'Research activity, approvals and participation status.', view: 'dashboard' },
      { key: 'profile', name: 'Institutional Profile', desc: 'Organisation master record, verification and last-verified date.', hint: 'Institution name' },
      { key: 'nodal', name: 'Nodal Officer Coordination', desc: 'Source owners, local approvals and onboarding tasks.', hint: 'Task / owner' },
      { key: 'approvals', name: 'Participation Approvals', desc: 'Review and authorise information-sharing requests.', hint: 'Approval subject' }
    ],
    duties: ['Approve institutional participation', 'Assign the nodal officer', 'Authorise information sharing', 'Review institutional reports'],
    steps: ['Register the institution', 'Assign the nodal officer', 'Map source owners', 'Configure data permissions', 'Begin approved services']
  },
  {
    id: 'supervisor', title: 'Workplace Supervisor', tone: 'gold', icon: '★', group: 'Institutional governance',
    summary: 'Approves accounts, assigns workplaces and monitors platform activity.',
    modules: [
      { key: 'users', name: 'User Approvals', desc: 'Approve, suspend or reset access for pending accounts.', view: 'users' },
      { key: 'assign', name: 'Workplace Assignment', desc: 'Assign or change the workplace of an approved account.', view: 'users' },
      { key: 'audit', name: 'Activity Overview', desc: 'Registers, uploads and progress across the platform.', view: 'dashboard' }
    ],
    duties: ['Verify every new account', 'Assign the correct workplace', 'Suspend access when required', 'Review platform activity'],
    steps: ['Review the pending queue', 'Verify institutional email', 'Approve and assign a workplace', 'Monitor activity', 'Report to the steering council']
  },
  {
    id: 'dac', title: 'DAC Member', tone: 'violet', icon: '⬡', group: 'Institutional governance',
    summary: 'Data Access Committee: review requests for research data and record the purpose and conditions of access.',
    modules: [
      { key: 'requests', name: 'Data Access Requests', desc: 'Incoming requests with purpose, lawful basis and ethics validity.', hint: 'Request title' },
      { key: 'review', name: 'Review & Conditions', desc: 'Decision, conditions and permitted-use restrictions.', hint: 'Review subject' },
      { key: 'register', name: 'Access Register', desc: 'Record of approvals, refusals and expiry dates.', hint: 'Register entry' }
    ],
    duties: ['Check purpose and lawful basis', 'Confirm ethics validity', 'Impose permitted-use conditions', 'Maintain the access register'],
    steps: ['Receive the data request', 'Verify ethics and legal basis', 'Assess minimisation and risk', 'Record the decision and conditions', 'Review at expiry']
  },
  {
    id: 'ethics', title: 'Ethics Committee', tone: 'violet', icon: '⚖', group: 'Compliance',
    summary: 'Institutional Ethics Committee review, approvals and continuing oversight.',
    modules: [
      { key: 'submissions', name: 'Submission Register', desc: 'New protocols, amendments and progress reports.', hint: 'Protocol title' },
      { key: 'review', name: 'Committee Review', desc: 'Agenda, minutes and decisions.', hint: 'Review subject' },
      { key: 'approvals', name: 'Approvals & Validity', desc: 'Approval references, validity dates and conditions.', hint: 'Approval reference' }
    ],
    duties: ['Review submitted protocols', 'Record decisions and conditions', 'Track approval validity', 'Require progress reports'],
    steps: ['Log the submission', 'Screen for completeness', 'Schedule committee review', 'Issue the decision', 'Monitor until closure']
  },
  {
    id: 'funding', title: 'Funding Agency', tone: 'gold', icon: '₹', group: 'Finance',
    summary: 'Calls, applications, grant decisions and utilisation monitoring.',
    modules: [
      { key: 'calls', name: 'Funding Calls', desc: 'Publish calls, eligibility and timelines.', hint: 'Call title' },
      { key: 'applications', name: 'Applications', desc: 'Received applications and review status.', hint: 'Application title' },
      { key: 'grants', name: 'Grant Management', desc: 'Sanction letters, instalments and utilisation.', hint: 'Grant reference' }
    ],
    duties: ['Publish calls and criteria', 'Manage peer review', 'Issue sanction letters', 'Monitor utilisation'],
    steps: ['Announce the call', 'Screen applications', 'Peer review', 'Sanction the grant', 'Monitor and close']
  },
  {
    id: 'monitoring', title: 'Monitoring & Evaluation', tone: 'blue', icon: '◷', group: 'Institutional governance',
    summary: 'Milestone tracking, site visits, indicator review and corrective action.',
    modules: [
      { key: 'milestones', name: 'Milestone Tracking', desc: 'Project milestones, delays and corrective actions.', hint: 'Project / milestone' },
      { key: 'visits', name: 'Site Visits', desc: 'Visit reports and follow-up actions.', hint: 'Visit title', upload: true },
      { key: 'indicators', name: 'Indicator Review', desc: 'Output and outcome indicators by institution.', hint: 'Indicator' }
    ],
    duties: ['Track project milestones', 'Conduct review visits', 'Compile indicator reports', 'Recommend corrective action'],
    steps: ['Set the monitoring plan', 'Collect progress data', 'Review indicators', 'Conduct visits', 'Publish the findings']
  },
  {
    id: 'events', title: 'CMREMS – Medical Research Events', tone: 'teal', icon: '◉', group: 'Events',
    summary: 'Centralized event management: directory, abstracts, speakers, QR attendance and certificates.',
    modules: [
      { key: 'directory', name: 'Event Directory', desc: 'Published events and participant registration.', view: 'events' },
      { key: 'abstracts', name: 'Abstracts & Papers', desc: 'Submission, review status and presentation slots.', hint: 'Abstract title' },
      { key: 'attendance', name: 'QR Attendance', desc: 'Token verification and attendance records.', hint: 'Registration token' },
      { key: 'reports', name: 'Reports & Certificates', desc: 'Participation totals and certificate issuance.', view: 'dashboard' }
    ],
    duties: ['Publish events', 'Coordinate abstracts and speakers', 'Verify attendance', 'Issue certificates'],
    steps: ['Create the event', 'Open registration', 'Collect abstracts', 'Verify attendance', 'Issue certificates and report']
  },
  {
    id: 'data', title: 'Research Data Steward', tone: 'blue', icon: '▤', group: 'Data',
    summary: 'Data management plans, metadata standards, retention and access control.',
    modules: [
      { key: 'plans', name: 'Data Management Plans', desc: 'Plans, storage and sharing arrangements.', hint: 'Project title', upload: true },
      { key: 'metadata', name: 'Metadata & Standards', desc: 'Schemas, identifiers and quality checks.', hint: 'Dataset / schema' },
      { key: 'retention', name: 'Retention & Disposal', desc: 'Retention schedule and disposal actions.', hint: 'Dataset name' }
    ],
    duties: ['Review data management plans', 'Enforce metadata standards', 'Apply retention schedules', 'Control access'],
    steps: ['Receive the plan', 'Assess risk and minimisation', 'Agree storage and access', 'Publish metadata', 'Review at retention date']
  },
  {
    id: 'clinical', title: 'Clinical Trial / Regulatory', tone: 'violet', icon: '✚', group: 'Compliance',
    summary: 'Trial registration, regulatory approvals, safety reporting and site oversight.',
    modules: [
      { key: 'registry', name: 'Trial Registration', desc: 'Registration references and public disclosure.', hint: 'Trial title' },
      { key: 'approvals', name: 'Regulatory Approvals', desc: 'Drug regulator and ethics approvals.', hint: 'Approval reference' },
      { key: 'safety', name: 'Safety Reporting', desc: 'Adverse event and progress reporting.', hint: 'Report reference' }
    ],
    duties: ['Register trials', 'Track approvals', 'Ensure safety reporting', 'Review site compliance'],
    steps: ['Register the trial', 'Verify approvals', 'Start enrolment', 'Report safety events', 'Close and publish']
  },
  {
    id: 'lab', title: 'Laboratory / Infrastructure', tone: 'teal', icon: '⚗', group: 'Infrastructure',
    summary: 'Equipment register, calibration, facility bookings and biosafety compliance.',
    modules: [
      { key: 'equipment', name: 'Equipment Register', desc: 'Instruments, custodians and service history.', hint: 'Equipment name' },
      { key: 'booking', name: 'Facility Booking', desc: 'Slots for instruments and lab space.', hint: 'Facility' },
      { key: 'safety', name: 'Biosafety & Compliance', desc: 'Certifications, inspections and corrective actions.', hint: 'Inspection title', upload: true }
    ],
    duties: ['Maintain the equipment register', 'Schedule facility use', 'Track calibration and servicing', 'Record safety compliance'],
    steps: ['Register facilities', 'List equipment', 'Open bookings', 'Track service dates', 'Record inspections']
  },
  {
    id: 'governance', title: 'Governance / State Coordination', tone: 'gold', icon: '⌘', group: 'Institutional governance',
    summary: 'State steering council and RMTU: policy, participation criteria, standards and stage-gate review.',
    modules: [
      { key: 'council', name: 'Council & Agenda', desc: 'Steering council agenda, minutes and decisions.', hint: 'Agenda item' },
      { key: 'participation', name: 'Participation Criteria', desc: 'Onboarding criteria, standards and agreements.', hint: 'Criterion / standard' },
      { key: 'review', name: 'Stage-Gate Review', desc: 'Phase approvals and risk review.', hint: 'Review item' }
    ],
    duties: ['Set participation criteria', 'Approve standards', 'Review risk and progress', 'Recommend stage gates'],
    steps: ['Convene the council', 'Approve criteria', 'Review onboarding requests', 'Monitor delivery', 'Approve the next stage']
  },
  {
    id: 'national', title: 'National / External Partner', tone: 'blue', icon: '◈', group: 'Partnership',
    summary: 'Ecosystem partners: ministries, regulators, funding bodies and digital infrastructure.',
    modules: [
      { key: 'profile', name: 'Partner Profile', desc: 'Mandate, focal point and interface details.', hint: 'Partner name' },
      { key: 'interfaces', name: 'Interface & Standards', desc: 'APIs, metadata standards and data-sharing purposes.', hint: 'Interface name' },
      { key: 'agreements', name: 'Agreements', desc: 'MoUs, approvals and review dates.', hint: 'Agreement title', upload: true }
    ],
    duties: ['Confirm the focal point', 'Agree interfaces and standards', 'Document agreements', 'Review information exchange'],
    steps: ['Exchange mandates', 'Agree the interface', 'Document the purpose', 'Test the exchange', 'Review annually']
  },
  {
    id: 'training', title: 'Training & Workshop Studio', tone: 'gold', icon: '◈', group: 'Capacity building',
    summary: 'Design and deliver training sessions, workshops and CME programmes with direct material upload.',
    modules: [
      { key: 'sessions', name: 'Session Planning', desc: 'Objectives, agenda, faculty and logistics.', hint: 'Session title', upload: true },
      { key: 'materials', name: 'Materials & Recordings', desc: 'Handouts, slides and recordings.', hint: 'Material title', upload: true },
      { key: 'participants', name: 'Participants & Certificates', desc: 'Registration, attendance and certificates.', hint: 'Participant / batch' }
    ],
    duties: ['Plan the session and agenda', 'Upload materials', 'Manage registration', 'Issue certificates'],
    steps: ['Create the session', 'Publish and invite', 'Upload materials', 'Run and record attendance', 'Issue certificates']
  }
];

const HRIS_MODULES = [
  ['Cluster I — Institutional Research Administration and Human Resources', ['Institutional Research Profile Management', 'Researcher and Faculty Management', 'Research Training and Capacity Building', 'Administrative Human Resource Management']],
  ['Cluster II — Research Project and Financial Management', ['Research Project and Proposal Management', 'Research Funding and Grant Management', 'Research Monitoring and Evaluation']],
  ['Cluster III — Research Ethics, Infrastructure and Data Management', ['Research Ethics and Regulatory Management', 'Clinical Trial Management', 'Research Infrastructure and Laboratory Management', 'Research Data Management']],
  ['Cluster IV — Library, Knowledge and Research Collaboration', ['Library and Information Resource Management', 'Scholarly Output Management', 'Research Collaboration Management', 'Knowledge Repository Management']],
  ['Cluster V — Research Intelligence, Interoperability and Governance', ['Research Analytics and Intelligence', 'Institutional Interoperability Management', 'Governance and Information Security', 'Institutional Reporting and Decision Support', 'Research Performance and Impact Assessment']]
];

const LIBRARY_SERVICES = ['Literature search and database guidance', 'Systematic and scoping review support', 'Reference and citation management', 'Research methodology referral', 'Proposal preparation support', 'Funding opportunity intelligence', 'Ethics and regulatory information', 'Research data management', 'Publication and journal selection', 'Bibliometrics and research impact', 'Institutional repository and open access', 'Research training and capacity building'];

/* ---------------------------------------------------------
   STATE
   --------------------------------------------------------- */
const Store = {
  mode: 'demo',
  user: null,
  progress: {},          // workplace -> Set of done step indexes
  records: {},           // "workplace:module" -> [{id,title,detail,file_name,file_size,file_id,created_at}]
  data: { proposals: [], tickets: [], trainings: [], events: [], materials: {}, users: [] }
};

const DEMO_KEY = 'sm_v31_demo';
function saveDemo() {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify({ records: Store.records, data: Store.data, progress: Object.fromEntries(Object.entries(Store.progress).map(([k, v]) => [k, [...v]])) }));
  } catch { /* storage unavailable — memory only */ }
}
function loadDemo() {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    Store.records = d.records || {};
    Store.data = Object.assign(Store.data, d.data || {});
    Store.progress = Object.fromEntries(Object.entries(d.progress || {}).map(([k, v]) => [k, new Set(v)]));
  } catch { /* ignore */ }
}

/* ---------------------------------------------------------
   API + DEMO FACADE
   --------------------------------------------------------- */
async function api(path, { method = 'GET', body } = {}) {
  const init = { method, credentials: 'same-origin', headers: {} };
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await fetch(path, init);
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) throw new Error((data && data.error) || ('Request failed: ' + res.status));
  return data || {};
}

const localId = (p) => p + Math.random().toString(36).slice(2, 10);

const Backend = {
  async detect() {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const j = await res.json();
      Store.mode = j && j.ok ? 'live' : 'demo';
    } catch { Store.mode = 'demo'; }
  },

  async register(payload) {
    if (Store.mode === 'live') return api('/api/auth/register', { method: 'POST', body: payload });
    Store.user = { id: localId('usr_'), name: payload.name || payload.email, email: payload.email, role: 'supervisor', workplace: payload.workplace || 'researcher', status: 'approved' };
    return { ok: true, message: 'Demo account created locally.', status: 'approved' };
  },

  async login(payload) {
    if (Store.mode === 'live') return api('/api/auth/login', { method: 'POST', body: payload });
    Store.user = { id: localId('usr_'), name: payload.email.split('@')[0], email: payload.email, role: 'supervisor', workplace: 'researcher', status: 'approved' };
    return { ok: true, user: Store.user };
  },

  async logout() {
    if (Store.mode === 'live') { try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ } }
    Store.user = null;
  },

  async me() {
    if (Store.mode === 'live') return api('/api/auth/me');
    return { user: Store.user, progress: [] };
  },

  async setStep(workplace, index, done) {
    if (Store.mode === 'live') return api('/api/me/workspace/' + workplace + '/steps', { method: 'POST', body: { step_index: index, done } });
    const set = Store.progress[workplace] || (Store.progress[workplace] = new Set());
    done ? set.add(index) : set.delete(index);
    saveDemo();
    return { ok: true };
  },

  async records(workplace, module) {
    if (Store.mode === 'live') {
      const r = await api('/api/records?workplace=' + encodeURIComponent(workplace) + '&module=' + encodeURIComponent(module));
      return r.records || [];
    }
    return Store.records[workplace + ':' + module] || [];
  },

  async addRecord(workplace, module, title, detail, file) {
    if (Store.mode === 'live') {
      const r = await api('/api/records', { method: 'POST', body: { workplace, module_key: module, title, detail } });
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        await api('/api/records/' + r.id + '/file', { method: 'POST', body: fd });
      }
      return { ok: true };
    }
    const key = workplace + ':' + module;
    const list = Store.records[key] || (Store.records[key] = []);
    let fileId = null;
    if (file) { fileId = localId('mat_'); Store.data.materials[fileId] = file; }
    list.unshift({ id: localId('rec_'), title, detail, file_name: file ? file.name : null, file_size: file ? file.size : null, file_id: fileId, created_at: new Date().toISOString() });
    saveDemo();
    return { ok: true };
  },

  async list(kind) {
    if (Store.mode === 'live') {
      const r = await api('/api/' + kind);
      return r[kind] || [];
    }
    return Store.data[kind] || [];
  },

  async create(kind, payload) {
    if (Store.mode === 'live') return api('/api/' + kind, { method: 'POST', body: payload });
    const list = Store.data[kind] || (Store.data[kind] = []);
    const prefix = { proposals: 'HRIS-PR-', tickets: 'HRIS-SR-', trainings: 'TRN-', events: 'EVT-' }[kind] || 'REC-';
    const item = Object.assign({}, payload, { id: localId('rec_'), ref: prefix + (1001 + list.length), created_at: new Date().toISOString() });
    list.unshift(item);
    saveDemo();
    return { ok: true, item };
  },

  async materials(trainingId) {
    if (Store.mode === 'live') {
      const r = await api('/api/trainings/' + trainingId + '/materials');
      return r.materials || [];
    }
    return Store.data.materials[trainingId] || [];
  },

  async upload(trainingId, file) {
    if (Store.mode === 'live') {
      const fd = new FormData();
      fd.append('file', file);
      return api('/api/trainings/' + trainingId + '/materials', { method: 'POST', body: fd });
    }
    const list = Store.data.materials[trainingId] || (Store.data.materials[trainingId] = []);
    list.unshift({ id: localId('mat_'), name: file.name, size: file.size, upload: file });
    saveDemo();
    return { ok: true };
  },

  async users() {
    if (Store.mode !== 'live') return [];
    const r = await api('/api/admin/users');
    return r.users || [];
  },

  async setUserStatus(id, status) {
    if (Store.mode !== 'live') throw new Error('Account approval is available in live mode only.');
    return api('/api/admin/users/' + id + '/status', { method: 'POST', body: { status } });
  }
};

/* ---------------------------------------------------------
   TOASTS
   --------------------------------------------------------- */
function toast(message, tone = 'ok') {
  const wrap = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + tone;
  el.textContent = message;
  wrap.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3600);
}

/* ---------------------------------------------------------
   NAVIGATION
   --------------------------------------------------------- */
function go(section) {
  $$('.page').forEach((p) => p.classList.toggle('active', p.id === section));
  $$('.nav-link').forEach((a) => a.classList.toggle('active', a.dataset.section === section));
  if (window.innerWidth <= 900) $('#rail').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (section === 'workspace') renderWorkspace();
}

/* ---------------------------------------------------------
   RENDER: WORKPLACE CARDS
   --------------------------------------------------------- */
function workplaceCard(w) {
  return `<article class="card wcard" data-workplace="${w.id}">
    <div class="wcard-top"><span class="w-ico ${w.tone}">${w.icon}</span><span class="w-group">${esc(w.group)}</span></div>
    <h3>${esc(w.title)}</h3>
    <p>${esc(w.summary)}</p>
    <div class="wcard-foot"><span>${w.modules.length} work fields</span><span class="go">Open →</span></div>
  </article>`;
}

function renderWorkplaces(filter = '') {
  const q = filter.trim().toLowerCase();
  const list = WORKPLACES.filter((w) => !q || (w.title + ' ' + w.summary + ' ' + w.group).toLowerCase().includes(q));
  $('#workplace-grid').innerHTML = list.length ? list.map(workplaceCard).join('') : '<div class="empty-list">No workplace matches that search.</div>';
  $('#workplace-count').textContent = list.length + ' of ' + WORKPLACES.length + ' workplaces';
}

/* ---------------------------------------------------------
   RENDER: MY WORKPLACE
   --------------------------------------------------------- */
function currentWorkplace() {
  const id = (Store.user && Store.user.workplace) || 'researcher';
  return WORKPLACES.find((w) => w.id === id) || WORKPLACES[0];
}

function renderWorkspace() {
  const w = currentWorkplace();
  const empty = $('#workspace-empty');
  const content = $('#workspace-content');
  if (!Store.user) { empty.hidden = false; content.hidden = true; return; }
  empty.hidden = true; content.hidden = false;

  const done = Store.progress[w.id] || new Set();
  const pct = Math.round((done.size / w.steps.length) * 100);

  content.innerHTML = `
    <div class="welcome">
      <div><span class="welcome-label">SIGNED IN AS ${esc((Store.user.email || '').toUpperCase())}</span>
        <h2>${esc(w.title)}</h2><p>${esc(w.summary)}</p></div>
      <span class="welcome-badge">${esc(Store.user.role || 'member')}</span>
    </div>
    <div class="wstats">
      <div><small>Workplace</small><strong>${esc(w.title)}</strong></div>
      <div><small>Work fields</small><strong>${w.modules.length}</strong></div>
      <div><small>Workflow steps</small><strong>${w.steps.length}</strong></div>
      <div><small>Progress</small><strong>${pct}%</strong></div>
    </div>
    <div class="work-cols">
      <div class="work-panel">
        <div class="panel-head"><div><span class="kicker">STEP-BY-STEP WORKFLOW</span><h3>Your tasks</h3></div><span class="pct">${pct}%</span></div>
        <div class="ring-track"><span style="width:${pct}%"></span></div>
        <div class="steps">${w.steps.map((s, i) => `
          <div class="step ${done.has(i) ? 'done' : ''}" data-step="${i}">
            <span class="step-n">${String(i + 1).padStart(2, '0')}</span>
            <div class="step-copy"><strong>${esc(s)}</strong></div>
            <button class="step-btn" data-step-btn="${i}">${done.has(i) ? 'Undo' : 'Mark done'}</button>
          </div>`).join('')}</div>
        <div class="role-note"><strong>Key duties</strong><ul>${w.duties.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>
      </div>
      <div class="work-panel">
        <div class="panel-head"><div><span class="kicker">WORK FIELDS</span><h3>Available modules</h3></div></div>
        <div class="field-grid">${w.modules.map((m) => `
          <button class="field" data-field="${m.key}">
            <strong>${esc(m.name)}</strong><small>${esc(m.desc)}</small>
          </button>`).join('')}</div>
      </div>
    </div>
    <div id="workbench"></div>`;

  // step toggles
  $$('[data-step-btn]', content).forEach((btn) => {
    btn.addEventListener('click', async () => {
      const i = Number(btn.dataset.stepBtn);
      const set = Store.progress[w.id] || (Store.progress[w.id] = new Set());
      const next = !set.has(i);
      set[next ? 'add' : 'delete'](i);
      try { await Backend.setStep(w.id, i, next); } catch (e) { toast(e.message, 'err'); }
      renderWorkspace();
    });
  });

  // work field openers
  $$('[data-field]', content).forEach((btn) => {
    btn.addEventListener('click', () => openField(w, btn.dataset.field));
  });
}

/* ---------------------------------------------------------
   WORK FIELD (workbench)
   --------------------------------------------------------- */
async function openField(w, key) {
  const mod = w.modules.find((m) => m.key === key);
  if (!mod) return;
  const host = $('#workbench');
  host.innerHTML = `<article class="work-panel field-panel">
    <div class="panel-head"><div><span class="kicker">WORK FIELD</span><h3>${esc(mod.name)}</h3></div><button class="btn btn-soft" id="field-close">Close</button></div>
    <p class="muted">${esc(mod.desc)}</p>
    <div id="field-body"><p class="muted">Loading…</p></div>
  </article>`;
  host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('#field-close').addEventListener('click', () => { host.innerHTML = ''; });

  const body = $('#field-body');

  if (mod.view === 'dashboard') { body.innerHTML = dashboardHtml(); return; }
  if (mod.view === 'users') { await renderUserAdmin(body); return; }
  if (mod.view === 'events') { body.innerHTML = '<p class="muted">Open the Research events section from the navigation to manage the event directory.</p>'; return; }

  body.innerHTML = `<form class="form" id="field-form">
      <label>${esc(mod.hint || 'Title')}<input name="title" required></label>
      <label>Details<textarea name="detail" rows="3" placeholder="Add a short note or description"></textarea></label>
      ${mod.upload ? '<label>Attachment<input type="file" name="file"></label>' : ''}
      <button class="btn btn-primary" type="submit">Save record →</button>
    </form>
    <div id="field-records" class="record-list"></div>`;

  const form = $('#field-form');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const file = mod.upload ? (form.querySelector('input[type=file]').files[0] || null) : null;
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      await Backend.addRecord(w.id, mod.key, fd.get('title'), fd.get('detail'), file);
      toast('Record saved');
      form.reset();
      await renderFieldRecords(w, mod);
    } catch (e) { toast(e.message, 'err'); }
    btn.disabled = false; btn.textContent = 'Save record →';
  });

  await renderFieldRecords(w, mod);
}

async function renderFieldRecords(w, mod) {
  const host = $('#field-records');
  if (!host) return;
  try {
    const list = await Backend.records(w.id, mod.key);
    host.innerHTML = list.length ? list.map((r) => `
      <div class="record">
        <div><strong>${esc(r.title)}</strong>${r.detail ? `<p>${esc(r.detail)}</p>` : ''}</div>
        <div class="record-meta">${r.file_name ? `<a href="${Store.mode === 'live' ? '/api/files/' + esc(r.id) : '#'}" class="file-link" data-file="${esc(r.file_id || '')}">${esc(r.file_name)}</a>` : ''}
          <small>${fmtDate(r.created_at)}</small></div>
      </div>`).join('') : '<div class="empty-list">No records yet — add the first one above.</div>';

    $$('.file-link', host).forEach((a) => {
      if (Store.mode === 'demo') {
        a.addEventListener('click', (ev) => {
          ev.preventDefault();
          const blob = Store.data.materials[a.dataset.file];
          if (!blob) { toast('Demo file is no longer in memory.', 'err'); return; }
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url; link.download = a.textContent; link.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        });
      }
    });
  } catch (e) { host.innerHTML = '<div class="empty-list">' + esc(e.message) + '</div>'; }
}

function dashboardHtml() {
  return `<div class="wstats">
    <div><small>Proposals</small><strong>${Store.data.proposals.length}</strong></div>
    <div><small>Support requests</small><strong>${Store.data.tickets.length}</strong></div>
    <div><small>Training sessions</small><strong>${Store.data.trainings.length}</strong></div>
    <div><small>Events</small><strong>${Store.data.events.length}</strong></div>
  </div><p class="muted">Summary refreshes as records are added across the platform.</p>`;
}

async function renderUserAdmin(host) {
  if (Store.mode !== 'live') {
    host.innerHTML = '<div class="empty-list">Account approval runs in live mode against Cloudflare D1. In demo mode you are signed in locally.</div>';
    return;
  }
  try {
    const users = await Backend.users();
    host.innerHTML = users.length ? users.map((u) => `
      <div class="record">
        <div><strong>${esc(u.name)}</strong><p>${esc(u.email)} · ${esc(u.institution_name || '—')}</p></div>
        <div class="record-meta"><span class="status ${esc(u.status)}">${esc(u.status)}</span>
          <div class="admin-actions">
            <button class="mini-btn" data-u="${u.id}" data-s="approved">Approve</button>
            <button class="mini-btn warn" data-u="${u.id}" data-s="suspended">Suspend</button>
          </div></div>
      </div>`).join('') : '<div class="empty-list">No accounts yet.</div>';

    $$('[data-u]', host).forEach((b) => b.addEventListener('click', async () => {
      try { await Backend.setUserStatus(b.dataset.u, b.dataset.s); toast('Account ' + b.dataset.s); await renderUserAdmin(host); }
      catch (e) { toast(e.message, 'err'); }
    }));
  } catch (e) { host.innerHTML = '<div class="empty-list">' + esc(e.message) + '</div>'; }
}

/* ---------------------------------------------------------
   TRAINING STUDIO
   --------------------------------------------------------- */
async function renderTrainings() {
  const list = await Backend.list('trainings');
  Store.data.trainings = list;
  $('#kpi-train').textContent = list.length;
  const target = $('#upload-target');
  const prev = target.value;
  target.innerHTML = list.length ? list.map((t) => `<option value="${t.id}">${esc(t.title)}</option>`).join('') : '<option value="">Create a session first</option>';
  if (prev) target.value = prev;

  $('#training-list').innerHTML = list.length ? list.map((t) => `
    <article class="card">
      <div class="wcard-top"><span class="badge">${esc(t.kind || 'Training')}</span><span class="w-group">${esc(t.mode || 'In person')}</span></div>
      <h3>${esc(t.title)}</h3>
      <p>${esc(t.description || '')}</p>
      <div class="meta"><span>◷ ${fmtDate(t.start_at)}</span><span>⌖ ${esc(t.venue || '—')}</span></div>
    </article>`).join('') : '<div class="empty-list">No sessions yet. Create the first training or workshop.</div>';

  await renderMaterials();
}

async function renderMaterials() {
  const id = $('#upload-target').value;
  const host = $('#material-list');
  if (!id) { host.innerHTML = ''; return; }
  try {
    const list = await Backend.materials(id);
    host.innerHTML = list.length ? list.map((m) => `
      <div class="record"><div><strong>${esc(m.name)}</strong><p>${Math.round((m.size || 0) / 1024)} KB</p></div>
        <div class="record-meta">${Store.mode === 'live' ? `<a class="file-link" href="/api/files/${esc(m.id)}">Download</a>` : '<button class="mini-btn" data-demo-dl="' + esc(m.id) + '">Download</button>'}</div></div>`).join('')
      : '<div class="empty-list">No materials uploaded for this session.</div>';

    $$('[data-demo-dl]', host).forEach((b) => b.addEventListener('click', () => {
      const list2 = Store.data.materials[id] || [];
      const item = list2.find((x) => x.id === b.dataset.demoDl);
      if (!item || !item.upload) { toast('File not in memory.', 'err'); return; }
      const url = URL.createObjectURL(item.upload);
      const a = document.createElement('a'); a.href = url; a.download = item.name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }));
  } catch (e) { host.innerHTML = '<div class="empty-list">' + esc(e.message) + '</div>'; }
}

async function handleFiles(files) {
  const id = $('#upload-target').value;
  if (!id) { toast('Create a session first.', 'err'); return; }
  const bar = $('#upload-progress');
  bar.hidden = false;
  bar.innerHTML = '';
  for (const file of files) {
    const row = document.createElement('div');
    row.className = 'up-row';
    row.innerHTML = `<span>${esc(file.name)}</span><i>uploading…</i>`;
    bar.appendChild(row);
    try {
      await Backend.upload(id, file);
      row.querySelector('i').textContent = 'done';
      row.classList.add('ok');
    } catch (e) {
      row.querySelector('i').textContent = e.message;
      row.classList.add('err');
    }
  }
  toast('Upload finished');
  await renderMaterials();
}

/* ---------------------------------------------------------
   SIMPLE REGISTERS
   --------------------------------------------------------- */
async function renderProposals() {
  const list = await Backend.list('proposals');
  Store.data.proposals = list;
  $('#proposal-list').innerHTML = list.length ? list.map((p) => `
    <article class="card"><div class="toolbar-row"><span class="ref">${esc(p.ref || p.id)}</span><span class="status">${esc(p.status || 'Draft')}</span></div>
      <h3>${esc(p.title)}</h3><p class="muted">${esc(p.researcher || '')} · ${esc(p.institution || '')}</p></article>`).join('')
    : '<div class="empty-list">No proposals recorded yet.</div>';
}

async function renderTickets() {
  const list = await Backend.list('tickets');
  Store.data.tickets = list;
  $('#ticket-list').innerHTML = list.length ? list.map((t) => `
    <div class="record"><div><strong>${esc(t.ref || '')} · ${esc(t.service || t.request_type || '')}</strong><p>${esc(t.details || '')}</p></div>
      <div class="record-meta"><span class="status">${esc(t.status || 'Submitted')}</span></div></div>`).join('')
    : '<div class="empty-list">No requests yet.</div>';
}

async function renderEvents() {
  const list = await Backend.list('events');
  Store.data.events = list;
  $('#kpi-events').textContent = list.length;
  $('#event-list').innerHTML = list.length ? list.map((e) => `
    <article class="card"><span class="badge">${esc(e.type || 'Event')}</span><h3>${esc(e.title)}</h3>
      <p class="muted">${esc(e.institution || '')}</p><div class="meta"><span>◷ ${fmtDate(e.start_at)}</span><span>⌖ ${esc(e.venue || '—')}</span></div></article>`).join('')
    : '<div class="empty-list">No events published yet.</div>';
}

/* ---------------------------------------------------------
   AUTH UI
   --------------------------------------------------------- */
let authMode = 'signin';

function setAuthMode(mode) {
  authMode = mode;
  $$('#auth-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.mode === mode));
  $('#register-fields').hidden = mode !== 'register';
  $('#auth-title').textContent = mode === 'register' ? 'Create account' : 'Sign in';
  $('#auth-intro').textContent = mode === 'register'
    ? 'Register with your institutional email. The first account becomes the supervisor; all others need approval.'
    : 'Use your institutional email and password.';
  $('#auth-submit').textContent = mode === 'register' ? 'Create account' : 'Sign in';
  $('#auth-note').textContent = Store.mode === 'demo' ? 'Demo mode: no server detected, this creates a browser-local preview account.' : '';
}

function openAuth(mode) {
  $('#auth-modal').hidden = false;
  $('#demo-picker').hidden = Store.mode !== 'demo';
  $('#auth-form').hidden = false;
  setAuthMode(mode || 'signin');
}
function closeAuth() { $('#auth-modal').hidden = true; }

async function refreshSession() {
  try {
    const r = await Backend.me();
    Store.user = r.user || null;
  } catch { Store.user = null; }

  const pill = $('#mode-pill');
  pill.innerHTML = '<i></i> ' + (Store.mode === 'live' ? 'live · Cloudflare' : 'offline demo');
  pill.classList.toggle('live', Store.mode === 'live');

  const w = Store.user ? currentWorkplace() : null;
  $('#who-name').textContent = Store.user ? (Store.user.name || Store.user.email) : 'Guest';
  $('#who-role').textContent = w ? w.title : 'Not signed in';
  $('#who-avatar').textContent = Store.user ? (Store.user.name || 'U').charAt(0).toUpperCase() : 'G';
  $('#rail-signout').hidden = !Store.user;
  $('#header-signin').hidden = !!Store.user;
  $('#header-register').hidden = !!Store.user;
  $('#rail-note-text').textContent = Store.mode === 'live'
    ? 'Live deployment connected to Cloudflare D1 and R2. Never upload identifiable patient data.'
    : 'Offline demo: records are stored in this browser only.';
  $('#workspace-subtitle').textContent = Store.user ? 'Signed in as ' + (Store.user.email || '') : 'Sign in to open your role dashboard.';

  renderWorkspace();
}

/* ---------------------------------------------------------
   EVENTS / BINDINGS
   --------------------------------------------------------- */
function bind() {
  $$('.nav-link').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(a.dataset.section); }));
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  $$('[data-open]').forEach((b) => b.addEventListener('click', () => openAuth(b.dataset.open)));

  $('#header-signin').addEventListener('click', () => openAuth('signin'));
  $('#header-register').addEventListener('click', () => openAuth('register'));
  $('#auth-close').addEventListener('click', closeAuth);
  $('#auth-modal').addEventListener('click', (e) => { if (e.target.id === 'auth-modal') closeAuth(); });
  $$('#auth-tabs .tab').forEach((t) => t.addEventListener('click', () => setAuthMode(t.dataset.mode)));
  $('#menu-toggle').addEventListener('click', () => { const r = $('#rail'); r.classList.toggle('open'); $('#menu-toggle').setAttribute('aria-expanded', r.classList.contains('open')); });

  $('#rail-signout').addEventListener('click', async () => { await Backend.logout(); Store.user = null; await refreshSession(); toast('Signed out'); go('overview'); });

  // auth submit
  $('#auth-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const payload = Object.fromEntries(new FormData(form).entries());
    const btn = $('#auth-submit');
    btn.disabled = true;
    try {
      const res = authMode === 'register' ? await Backend.register(payload) : await Backend.login(payload);
      toast(res.message || 'Signed in');
      closeAuth();
      await refreshSession();
      if (Store.user) {
      await loadPrivateData();
}

go('workspace');
    } catch (e) { toast(e.message, 'err'); }
    btn.disabled = false;
  });

  // demo workplace picker
  $('#demo-workplace').innerHTML = WORKPLACES.map((w) => `<option value="${w.id}">${esc(w.title)}</option>`).join('');
  $('#demo-enter').addEventListener('click', async () => {
    const id = $('#demo-workplace').value;
    if (!Store.user) Store.user = { id: localId('usr_'), name: 'Demo user', email: 'demo@local', role: 'supervisor', workplace: id, status: 'approved' };
    else Store.user.workplace = id;
    closeAuth(); await refreshSession(); go('workspace');
  });

  // workplaces search
  $('#workplace-search').addEventListener('input', (e) => renderWorkplaces(e.target.value));
  $('#workplace-grid').addEventListener('click', async (e) => {
    const card = e.target.closest('[data-workplace]');
    if (!card) return;
    const id = card.dataset.workplace;
    if (Store.user) {
      Store.user.workplace = id;
      if (Store.mode === 'demo') Toast('Workplace switched');
      await refreshSession();
      go('workspace');
    } else {
      $('#demo-workplace').value = id;
      openAuth('signin');
    }
  });

  // training
  $('#training-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const payload = Object.fromEntries(new FormData(ev.target).entries());
    try { await Backend.create('trainings', payload); toast('Session created'); ev.target.reset(); await renderTrainings(); }
    catch (e) { toast(e.message, 'err'); }
  });
  $('#upload-target').addEventListener('change', renderMaterials);
  const dz = $('#dropzone'), input = $('#file-input');
  dz.addEventListener('click', () => input.click());
  dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { if (input.files.length) handleFiles(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files); });

  // proposals
  $('#new-proposal').addEventListener('click', () => { const w = $('#proposal-form-wrap'); w.hidden = !w.hidden; });
  $('#proposal-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await Backend.create('proposals', Object.fromEntries(new FormData(ev.target).entries())); toast('Proposal saved'); ev.target.reset(); $('#proposal-form-wrap').hidden = true; await renderProposals(); }
    catch (e) { toast(e.message, 'err'); }
  });
  $('#proposal-track-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ref = $('#proposal-track-id').value.trim();
    const box = $('#proposal-track-result');
    const list = await Backend.list('proposals');
    const p = list.find((x) => (x.ref || '').toLowerCase() === ref.toLowerCase());
    box.hidden = false;
    box.innerHTML = p ? `<h4>${esc(p.ref)}</h4><p>${esc(p.title)}</p><p><b>Status:</b> ${esc(p.status || 'Draft')}</p><p><b>Next:</b> ${esc(p.next_action || 'Awaiting review')}</p>` : '<p>No proposal found with that reference.</p>';
  });

  // support
  $('#support-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await Backend.create('tickets', Object.fromEntries(new FormData(ev.target).entries())); toast('Request submitted'); ev.target.reset(); await renderTickets(); }
    catch (e) { toast(e.message, 'err'); }
  });

  // events
  $('#event-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await Backend.create('events', Object.fromEntries(new FormData(ev.target).entries())); toast('Event published'); ev.target.reset(); await renderEvents(); }
    catch (e) { toast(e.message, 'err'); }
  });
}

/* ---------------------------------------------------------
   STATIC CONTENT
   --------------------------------------------------------- */
function renderStatic() {
  $('#m-workplaces').textContent = WORKPLACES.length;
  $('#register-workplace').innerHTML = WORKPLACES.map((w) => `<option value="${w.id}">${esc(w.title)}</option>`).join('');

  $('#module-clusters').innerHTML = HRIS_MODULES.map(([title, items]) => `
    <section class="cluster"><div class="cluster-head"><span>${esc(title.split('—')[0].trim())}</span><h2>${esc(title.split('—')[1].trim())}</h2></div>
      <div class="grid-2">${items.map((name, i) => `<article class="card module-card"><span class="mnum">${String(i + 1).padStart(2, '0')}</span><h3>${esc(name)}</h3><p>Proposed functional section with defined owner, key functions and a step-by-step workflow.</p></article>`).join('')}</div>
    </section>`).join('');
  $('#module-count').textContent = '20 of 20 modules';

  $('#library-grid').innerHTML = LIBRARY_SERVICES.map((s, i) => `
    <article class="card"><span class="mnum">${String(i + 1).padStart(2, '0')}</span><h3>${esc(s)}</h3>
      <p>Delivered by medical librarians and information specialists with qualified professional oversight.</p></article>`).join('');
}


/* ---------------------------------------------------------
   BOOT
   --------------------------------------------------------- */

async function loadPrivateData() {
  if (!Store.user || Store.mode !== 'live') return;

  const results = await Promise.allSettled([
    renderTrainings(),
    renderProposals(),
    renderTickets(),
    renderEvents()
  ]);

  results.forEach((result) => {
    if (result.status === 'rejected') {
      console.error('Module loading failed:', result.reason);
    }
  });
}

(async function init() {
  loadDemo();

  await Backend.detect();

  renderStatic();
  renderWorkplaces();
  bind();

  await refreshSession();

  if (Store.user) {
    await loadPrivateData();
  }

  $('#kpi-users').textContent =
    Store.mode === 'live' ? '…' : '1';

  $('#kpi-records').textContent =
    Object.values(Store.records)
      .reduce((n, l) => n + l.length, 0);
})();


