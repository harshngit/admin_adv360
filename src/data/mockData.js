// Mock data for the Advo360 admin console.
// Replace with API calls (see src/services/api.js) once the backend is live.

let seed = 20261214;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const int = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pad = (n, len = 4) => String(n).padStart(len, '0');
const TODAY = new Date('2026-12-14T10:00:00');
const dateAgo = (days) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};
const dateAhead = (days) => dateAgo(-days);
const dateTimeAgo = (minutes) => {
  const d = new Date(TODAY.getTime() - minutes * 60000);
  return d.toISOString().slice(0, 16);
};

const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Rohan', 'Ishaan', 'Kabir', 'Arjun', 'Siddharth', 'Rahul', 'Nikhil',
  'Priya', 'Ananya', 'Sneha', 'Kavya', 'Meera', 'Pooja', 'Riya', 'Neha', 'Shruti', 'Aditi', 'Tanvi', 'Omkar',
  'Sanket', 'Prachi', 'Gauri', 'Vaibhav', 'Akshay', 'Swati', 'Harsh', 'Manasi'];
const LAST = ['Deshmukh', 'Patil', 'Kulkarni', 'Joshi', 'Shinde', 'Pawar', 'Jadhav', 'Gokhale', 'Naik', 'Sawant',
  'Kamat', 'Desai', 'Bhosale', 'Chavan', 'Mehta', 'Shah', 'Iyer', 'Rao', 'Fernandes', 'Dsouza', 'Gaikwad', 'Mane'];
const CITIES = ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane', 'Aurangabad', 'Kolhapur', 'Panaji', 'Margao', 'Solapur'];

const personName = () => `${pick(FIRST)} ${pick(LAST)}`;
const phone = () => `+91 ${int(70000, 99999)} ${int(10000, 99999)}`;
const emailOf = (n) =>
  `${n.toLowerCase().replace(/\s+/g, '.')}${int(1, 99)}@${pick(['gmail.com', 'yahoo.in', 'outlook.com'])}`;

/* ---------------- Advocates (verification queue) ---------------- */
export const advocates = Array.from({ length: 64 }, (_, i) => {
  const name = personName();
  return {
    id: `ADV-${pad(i + 1)}`,
    name,
    email: emailOf(name),
    phone: phone(),
    enrolmentNo: `MAH/${int(100, 9999)}/${int(1995, 2025)}`,
    barCouncil: rand() > 0.12 ? 'Maharashtra & Goa' : pick(['Delhi', 'Karnataka', 'Gujarat']),
    city: pick(CITIES),
    practiceArea: pick(['Criminal', 'Civil', 'Family', 'Corporate', 'Property', 'Consumer', 'Labour']),
    experience: int(1, 30),
    status: pick(['Pending', 'Pending', 'Verified', 'Verified', 'Verified', 'Rejected', 'On hold']),
    submittedOn: dateAgo(int(0, 60)),
  };
});

/* ---------------- Clients ---------------- */
export const clients = Array.from({ length: 87 }, (_, i) => {
  const name = personName();
  return {
    id: `CLT-${pad(i + 1)}`,
    name,
    email: emailOf(name),
    phone: phone(),
    city: pick(CITIES),
    plan: rand() > 0.7 ? 'Premium' : 'Free',
    activeCases: int(0, 5),
    joinedOn: dateAgo(int(1, 300)),
    status: rand() > 0.08 ? 'Active' : 'Suspended',
  };
});

/* ---------------- SOS alerts ---------------- */
const POLICE = ['Shivajinagar PS', 'Bandra PS', 'Dadar PS', 'Sitabuldi PS', 'Panaji PS', 'Kothrud PS',
  'Thane Nagar PS', 'Deccan PS', 'Margao Town PS', 'Cidco PS'];
export const sosAlerts = Array.from({ length: 52 }, (_, i) => {
  const minutesAgo = i < 4 ? int(2, 40) : int(60, 60 * 24 * 14);
  const status = i < 4 ? pick(['Active', 'Escalated']) : pick(['Resolved', 'Resolved', 'Resolved', 'Responded', 'False alarm']);
  return {
    id: `SOS-${pad(1052 - i)}`,
    advocate: personName(),
    category: pick(['A', 'A', 'B', 'C']),
    city: pick(CITIES),
    nearestPolice: pick(POLICE),
    triggeredAt: dateTimeAgo(minutesAgo),
    responseMins: status === 'Active' ? null : int(1, 18),
    contactsAlerted: int(1, 5),
    barAlerted: rand() > 0.5 ? 'Yes' : 'No',
    status,
  };
});

/* ---------------- Cases ---------------- */
const COURT_NAMES = ['Bombay High Court', 'City Civil Court, Mumbai', 'District Court, Pune', 'Family Court, Bandra',
  'Sessions Court, Nagpur', 'JMFC Court, Kothrud', 'District Court, North Goa', 'Consumer Forum, Thane'];
export const cases = Array.from({ length: 73 }, (_, i) => {
  const type = pick(['Civil', 'Criminal', 'Family', 'Consumer', 'Property', 'Cheque bounce']);
  return {
    id: `CASE-${pad(i + 1)}`,
    caseNo: `${pick(['RCS', 'SC', 'CC', 'MJ', 'WP', 'CRA'])}/${int(10, 999)}/${pick([2023, 2024, 2025, 2026])}`,
    title: `${pick(LAST)} vs ${pick(LAST)}`,
    type,
    court: pick(COURT_NAMES),
    advocate: personName(),
    client: personName(),
    nextHearing: dateAhead(int(-5, 90)),
    status: pick(['Open', 'Open', 'Adjourned', 'Reserved', 'Disposed']),
  };
});

/* ---------------- Courts ---------------- */
const DISTRICTS = [
  ['Mumbai', 'Maharashtra'], ['Pune', 'Maharashtra'], ['Nagpur', 'Maharashtra'], ['Nashik', 'Maharashtra'],
  ['Thane', 'Maharashtra'], ['Aurangabad', 'Maharashtra'], ['Kolhapur', 'Maharashtra'], ['North Goa', 'Goa'],
  ['South Goa', 'Goa'], ['Solapur', 'Maharashtra'],
];
const COURT_TYPES = ['High Court', 'District Court', 'Sessions Court', 'Civil Court (Sr. Div.)',
  'Civil Court (Jr. Div.)', 'Family Court', 'JMFC Court', 'Consumer Commission'];
export const courts = Array.from({ length: 46 }, (_, i) => {
  const [district, state] = pick(DISTRICTS);
  const type = i === 0 ? 'High Court' : pick(COURT_TYPES.slice(1));
  return {
    id: `CRT-${pad(i + 1)}`,
    name: i === 0 ? 'Bombay High Court' : `${type}, ${district}`,
    type,
    district,
    state,
    address: `${int(1, 200)}, Court Road, ${district}`,
    ecourtsCode: rand() > 0.25 ? `${state === 'Goa' ? 'GA' : 'MH'}${pad(int(1, 99), 2)}${pad(int(1, 999), 3)}` : '',
    status: rand() > 0.06 ? 'Active' : 'Inactive',
  };
});

/* ---------------- Court holidays 2027 ---------------- */
const HOLIDAYS = [
  ['2027-01-26', 'Republic Day'], ['2027-02-19', 'Chhatrapati Shivaji Maharaj Jayanti'], ['2027-03-06', 'Maha Shivratri'],
  ['2027-03-22', 'Holi'], ['2027-03-30', 'Gudi Padwa'], ['2027-04-14', 'Dr. Babasaheb Ambedkar Jayanti'],
  ['2027-04-15', 'Ram Navami'], ['2027-04-19', 'Mahavir Jayanti'], ['2027-05-01', 'Maharashtra Day'],
  ['2027-05-20', 'Buddha Purnima'], ['2027-05-10', 'Summer vacation begins'], ['2027-06-06', 'Summer vacation ends'],
  ['2027-06-17', 'Bakri Id'], ['2027-08-15', 'Independence Day'], ['2027-08-24', 'Parsi New Year'],
  ['2027-09-04', 'Ganesh Chaturthi'], ['2027-10-02', 'Gandhi Jayanti'], ['2027-10-20', 'Dussehra'],
  ['2027-11-08', 'Diwali (Lakshmi Pujan)'], ['2027-11-09', 'Diwali (Balipratipada)'], ['2027-11-15', 'Guru Nanak Jayanti'],
  ['2027-12-19', 'Goa Liberation Day'], ['2027-12-25', 'Christmas'], ['2027-12-27', 'Winter vacation begins'],
];
export const holidays = HOLIDAYS.map(([date, name], i) => ({
  id: `HOL-${pad(i + 1)}`,
  date,
  name,
  appliesTo: name.includes('Goa') ? 'Goa' : pick(['All courts', 'All courts', 'Maharashtra', 'Bombay High Court']),
  type: name.includes('vacation') ? 'Vacation' : 'Public holiday',
  status: rand() > 0.3 ? 'Confirmed' : 'Tentative',
}));

/* ---------------- Bar associations ---------------- */
export const barAssociations = [
  'Bombay Bar Association', 'Advocates Association of Western India', 'Pune Bar Association',
  'Nagpur District Bar Association', 'Nashik Bar Association', 'Thane District Bar Association',
  'Aurangabad Bar Association', 'Kolhapur District Bar Association', 'North Goa Bar Association',
  'South Goa Advocates Association', 'Solapur Bar Association', 'Bandra Bar Association',
  'Kalyan Bar Association', 'Satara District Bar Association', 'Sangli Bar Association',
  'Ahmednagar Bar Association', 'Amravati Bar Association', 'Latur Bar Association',
].map((name, i) => ({
  id: `BAR-${pad(i + 1)}`,
  name,
  city: name.split(' ')[0] === 'Advocates' ? 'Mumbai' : name.split(' ')[0],
  secretary: personName(),
  secretaryPhone: phone(),
  sosNumber: rand() > 0.2 ? phone() : '',
  members: int(120, 4200),
  status: rand() > 0.15 ? 'Active' : 'Pending',
}));

/* ---------------- Limitation rules (draft list of 16) ---------------- */
export const limitationRules = [
  ['Art. 19', 'Recovery of money lent', '3 years', 'When the loan is made', 'Limitation Act, 1963'],
  ['Art. 54', 'Specific performance of a contract', '3 years', 'Date fixed for performance / refusal', 'Limitation Act, 1963'],
  ['Art. 65', 'Possession of immovable property based on title', '12 years', 'When possession becomes adverse', 'Limitation Act, 1963'],
  ['Art. 113', 'Any suit not otherwise provided for', '3 years', 'When the right to sue accrues', 'Limitation Act, 1963'],
  ['Art. 114', 'Appeal against acquittal', '90 days', 'Date of the order', 'Limitation Act, 1963'],
  ['Art. 116', 'Appeal to the High Court from a decree', '90 days', 'Date of the decree', 'Limitation Act, 1963'],
  ['Art. 116', 'Appeal to any other court from a decree', '30 days', 'Date of the decree', 'Limitation Act, 1963'],
  ['Art. 122', 'Restoration of a suit dismissed for default', '30 days', 'Date of dismissal', 'Limitation Act, 1963'],
  ['Art. 124', 'Review of a judgment', '30 days', 'Date of the decree or order', 'Limitation Act, 1963'],
  ['Art. 136', 'Execution of a decree', '12 years', 'When the decree becomes enforceable', 'Limitation Act, 1963'],
  ['Art. 137', 'Applications not otherwise provided for', '3 years', 'When the right to apply accrues', 'Limitation Act, 1963'],
  ['S. 142(b)', 'Cheque bounce complaint', '1 month', 'Expiry of 15-day notice period', 'NI Act, 1881'],
  ['S. 34(3)', 'Setting aside an arbitral award', '3 months', 'Receipt of the award', 'Arbitration Act, 1996'],
  ['S. 69', 'Consumer complaint', '2 years', 'When the cause of action arises', 'Consumer Protection Act, 2019'],
  ['O. VIII R. 1', 'Filing written statement', '30 days', 'Service of summons', 'CPC, 1908'],
  ['O. XXXVII R. 3', 'Leave to defend a summary suit', '10 days', 'Service of summons for judgment', 'CPC, 1908'],
].map(([article, description, period, startsFrom, act], i) => ({
  id: `LIM-${pad(i + 1)}`,
  article,
  description,
  period,
  startsFrom,
  act,
  reviewStatus: i < 5 ? 'Approved' : i < 7 ? 'Needs change' : 'Draft',
}));

/* ---------------- Bare acts ---------------- */
export const bareActs = [
  ['Bharatiya Nyaya Sanhita', 'BNS', 2023, 'Indian Penal Code, 1860', 358, 'Published'],
  ['Bharatiya Nagarik Suraksha Sanhita', 'BNSS', 2023, 'Code of Criminal Procedure, 1973', 531, 'Published'],
  ['Bharatiya Sakshya Adhiniyam', 'BSA', 2023, 'Indian Evidence Act, 1872', 170, 'Published'],
  ['Constitution of India', 'COI', 1950, '', 448, 'Published'],
  ['Code of Civil Procedure', 'CPC', 1908, '', 158, 'Published'],
  ['Limitation Act', 'LA', 1963, '', 32, 'Published'],
  ['Negotiable Instruments Act', 'NI Act', 1881, '', 147, 'Published'],
  ['Indian Contract Act', 'ICA', 1872, '', 238, 'Published'],
  ['Specific Relief Act', 'SRA', 1963, '', 44, 'Draft'],
  ['Arbitration and Conciliation Act', 'A&C Act', 1996, '', 87, 'Published'],
  ['Consumer Protection Act', 'CPA', 2019, 'Consumer Protection Act, 1986', 107, 'Published'],
  ['Digital Personal Data Protection Act', 'DPDP', 2023, '', 44, 'Draft'],
  ['Information Technology Act', 'IT Act', 2000, '', 94, 'Published'],
  ['Transfer of Property Act', 'TPA', 1882, '', 137, 'Draft'],
  ['Hindu Marriage Act', 'HMA', 1955, '', 30, 'Published'],
  ['Indian Penal Code', 'IPC', 1860, '', 511, 'Repealed (reference)'],
  ['Code of Criminal Procedure', 'CrPC', 1973, '', 484, 'Repealed (reference)'],
  ['Indian Evidence Act', 'IEA', 1872, '', 167, 'Repealed (reference)'],
].map(([name, shortName, year, replaces, sections, status], i) => ({
  id: `ACT-${pad(i + 1)}`,
  name,
  shortName,
  year,
  replaces,
  sections,
  pdf: `${shortName.toLowerCase().replace(/[^a-z0-9]/g, '-')}.pdf`,
  status,
}));

/* ---------------- Subscriptions ---------------- */
export const subscriptions = Array.from({ length: 58 }, (_, i) => {
  const plan = rand() > 0.45 ? 'Yearly' : 'Monthly';
  const start = int(1, 330);
  return {
    id: `SUB-${pad(i + 1)}`,
    subscriber: personName(),
    plan,
    platform: rand() > 0.35 ? 'Android' : 'iOS',
    amount: plan === 'Yearly' ? 2499 : 299,
    startDate: dateAgo(start),
    renewsOn: dateAhead(plan === 'Yearly' ? 365 - start : int(1, 30)),
    status: pick(['Active', 'Active', 'Active', 'Active', 'Cancelled', 'Grace period', 'Expired']),
  };
});

/* ---------------- Reported content (moderation) ---------------- */
const POSTS = [
  'Anyone has the latest cause list for court no. 12?', 'Selling my old law books, DM me',
  'This judge is completely biased against…', 'Need proxy counsel tomorrow at Pune district court',
  'Best advocate in Mumbai, lowest fees guaranteed!', 'Sharing the new BNSS section mapping chart',
  'Contact me for bail in 24 hours, 100% success', 'Webinar on DPDP Act compliance this Saturday',
];
export const reports = Array.from({ length: 31 }, (_, i) => ({
  id: `RPT-${pad(i + 1)}`,
  excerpt: pick(POSTS),
  author: personName(),
  reportedBy: personName(),
  reason: pick(['Advertising', 'Advertising', 'Abusive', 'Spam', 'Misinformation', 'Contempt risk']),
  reports: int(1, 9),
  reportedOn: dateAgo(int(0, 20)),
  status: pick(['Open', 'Open', 'Removed', 'Dismissed']),
}));

/* ---------------- DLT message templates ---------------- */
export const templates = [
  ['Login code (OTP)', 'SMS', 'Your Advo360 login code is {#var#}. Do not share it with anyone. -ADVSOS', 'Phase 1: login'],
  ['SOS alert to trusted contact', 'SMS', 'SOS: {#var#} needs help near {#var#}. Live location: {#var#} -ADVSOS', 'SOS alerts'],
  ['SOS alert to Bar Association', 'SMS', 'SOS from Adv. {#var#} (Enrol. {#var#}) near {#var#}. Location: {#var#} -ADVSOS', 'SOS alerts'],
  ['SOS ended', 'SMS', '{#var#} has marked the SOS as safe. Thank you for responding. -ADVSOS', 'SOS alerts'],
  ['Case invite to client', 'SMS', 'Adv. {#var#} has invited you to follow case {#var#} on Advo360: {#var#} -ADVSOS', 'Cases'],
  ['Trusted-contact consent notice', 'SMS', '{#var#} added you as a trusted contact on Advo360 for SOS alerts. Reply STOP to opt out. -ADVSOS', 'SOS alerts'],
  ['Email verification', 'Email', 'Confirm your email address to finish signing up for Advo360.', 'Phase 1: sign-up'],
  ['Password reset', 'Email', 'Use this link to reset your Advo360 password. It expires in 30 minutes.', 'Phase 1: sign-up'],
].map(([name, channel, content, usedFor], i) => ({
  id: `TPL-${pad(i + 1)}`,
  name,
  channel,
  senderId: channel === 'SMS' ? 'ADVSOS' : 'Advo360 <no-reply@advo360.in>',
  dltTemplateId: '',
  content,
  usedFor,
  status: channel === 'Email' ? 'Approved' : 'Draft',
}));

/* ---------------- Integrations / accounts (from the backend checklist) ---------------- */
export const integrations = [
  ['SMS gateway (MSG91)', 'Account linked to DLT registration and approved templates', 'Phase 1: sign-up and login'],
  ['Email (Postmark)', 'Account; verify the advo360.in domain for sending', 'Phase 1: email sign-up, password reset'],
  ['Google Sign-In (Google Cloud)', 'Google Cloud project with an OAuth consent screen', 'Phase 1: login'],
  ['Sign in with Apple', 'Turned on in the Apple Developer account', 'Phase 1: login'],
  ['Push notifications (Firebase)', 'Firebase project for the Android and iOS apps', 'Phase 1: notifications and SOS alerts'],
  ['File storage (AWS, Mumbai)', 'AWS account with billing enabled', 'Phase 1: documents and verification files'],
  ['Google Maps', 'Geocoding and Places APIs enabled, with billing', 'SOS: address and nearest police station'],
  ['Domain and DNS (advo360.in)', "Domain registered in the company's name", 'Launch'],
  ['Server hosting in India', 'Cloud account in the Mumbai region or an India VPS', 'Launch'],
  ['App Store subscriptions', 'Monthly and yearly Premium in App Store Connect', 'Premium'],
  ['Google Play subscriptions', 'Monthly and yearly Premium in Play Console', 'Premium'],
  ['SMS DLT registration', 'Sender ID ADVSOS and six message templates', 'All SMS (1–2 weeks)'],
  ['Apple Developer Program', 'Organisation account (needs D-U-N-S number)', 'Apple sign-in, push, subscriptions'],
  ['Apple Critical Alerts', 'Approval for SOS alerts in silent / Focus mode', 'SOS on iPhone (several weeks)'],
].map(([service, setup, neededFor], i) => ({
  id: `INT-${pad(i + 1, 2)}`,
  service,
  setup,
  neededFor,
  owner: i < 3 ? 'Client' : pick(['Client', 'ASYNK']),
  status: i < 2 ? 'In progress' : 'Not started',
}));

/* ---------------- Admin console users ---------------- */
export const adminUsers = [
  ['Aniket Deshmukh', 'Super Admin'], ['Priya Kulkarni', 'Verifier'], ['Rohan Patil', 'Verifier'],
  ['Sneha Joshi', 'Moderator'], ['Omkar Shinde', 'Moderator'], ['Meera Naik', 'Super Admin'],
  ['Kabir Mehta', 'Verifier'], ['Tanvi Sawant', 'Moderator'], ['Harsh Desai', 'Verifier'],
  ['Gauri Pawar', 'Moderator'], ['Nikhil Rao', 'Verifier'], ['Swati Iyer', 'Moderator'],
].map(([name, role], i) => ({
  id: `USR-${pad(i + 1, 3)}`,
  name,
  email: `${name.split(' ')[0].toLowerCase()}@advo360.in`,
  phone: phone(),
  role,
  nightSosDuty: role !== 'Moderator' && rand() > 0.5 ? 'Yes' : 'No',
  lastActive: dateAgo(int(0, 14)),
  status: rand() > 0.15 ? 'Active' : 'Invited',
}));
