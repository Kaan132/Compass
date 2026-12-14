/**
 * Varsity Bridge: builds both Google Forms and connects the booking form to Google Calendar.
 *
 * HOW TO USE (one time, about 5 minutes):
 * 1. Go to script.google.com while signed in to kaa9853@nyu.edu and click "New project".
 * 2. Delete the sample code, paste this whole file in, and click Save.
 * 3. Project Settings (gear icon): set the time zone to (GMT-05:00) Eastern Time - New York.
 * 4. Back in the editor, choose the function "setup" in the toolbar and click Run.
 * 5. Approve the permissions (Forms, Calendar, Sheets, Gmail). It runs once and you're done.
 *
 * After that, every booking automatically lands on your Google Calendar,
 * the parent gets a calendar invite, and every answer is saved in a Google Sheet.
 * Running setup again is safe: it rebuilds the questions without duplicating anything.
 */

const BOOKING_FORM_ID = '13C5HFqu2EPmrAzR0E3DezrN8Y1HCNBBEN01UjlnqmsI';
const EXPERT_FORM_ID = '1UqRu37jd3_6-Re5agJjoM8XLd6ktqc1bsxQYEZ8HtsM';
const TZ = 'America/New_York';
const CALL_MINUTES = 30;
const EARLIEST_HOUR = 9;   // 9 AM
const LATEST_HOUR = 21;    // calls must start before 9 PM

function setup() {
  buildBookingForm_();
  buildExpertForm_();
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onBookingSubmit').forForm(FormApp.openById(BOOKING_FORM_ID)).onFormSubmit().create();
  ScriptApp.newTrigger('onExpertSubmit').forForm(FormApp.openById(EXPERT_FORM_ID)).onFormSubmit().create();
  Logger.log('Done. Booking form: ' + FormApp.openById(BOOKING_FORM_ID).getPublishedUrl());
  Logger.log('Expert form: ' + FormApp.openById(EXPERT_FORM_ID).getPublishedUrl());
}

/* ---------- Booking form for families ---------- */

function buildBookingForm_() {
  const f = FormApp.openById(BOOKING_FORM_ID);
  clear_(f);
  f.setTitle('Book a Recruiting Call | Varsity Bridge')
   .setDescription('Tell us about your athlete and pick a time. Before the call, we review the film, grades and goals so we can give you an honest read on where your athlete stands and which expert fits. Takes about 4 minutes.')
   .setConfirmationMessage('You are booked. A calendar invite is on its way to your email. If the time does not work, we will reach out to find a new one. - Kaan, Varsity Bridge')
   .setAllowResponseEdits(false);

  const email = FormApp.createTextValidation().requireTextIsEmail().build();

  f.addSectionHeaderItem().setTitle('Parent or guardian');
  f.addTextItem().setTitle('Parent name').setRequired(true);
  f.addTextItem().setTitle('Parent email').setValidation(email).setRequired(true);
  f.addTextItem().setTitle('Parent phone').setRequired(true);

  f.addPageBreakItem().setTitle('Your athlete');
  f.addTextItem().setTitle('Athlete name').setRequired(true);
  f.addTextItem().setTitle('Athlete age').setRequired(true);
  f.addListItem().setTitle('Graduation year').setChoiceValues(['2027', '2028', '2029', '2030', '2031']).setRequired(true);
  f.addListItem().setTitle('Sport').setChoiceValues(['Soccer', 'Lacrosse', 'Volleyball', 'Tennis', 'Rugby', 'Other']).setRequired(true);
  f.addTextItem().setTitle('Position');
  f.addTextItem().setTitle('Club team and level').setHelpText('For example: ECNL, MLS NEXT, high school varsity').setRequired(true);
  f.addTextItem().setTitle('Highlight video link').setHelpText('Paste a link, or write "not yet"').setRequired(true);

  f.addPageBreakItem().setTitle('Academics');
  f.addTextItem().setTitle('GPA (unweighted)').setRequired(true);
  f.addTextItem().setTitle('SAT or ACT score').setHelpText('Leave blank if not taken yet');
  f.addParagraphTextItem().setTitle('AP, IB or honors courses taken or planned')
   .setHelpText('Some schools require specific courses just to be considered. We check this early.');

  f.addPageBreakItem().setTitle('Goals');
  f.addCheckboxItem().setTitle('Levels you are aiming for')
   .setChoiceValues(['Division I', 'Division II', 'Division III', 'Ivy League', 'NAIA', 'Not sure yet']).setRequired(true);
  f.addParagraphTextItem().setTitle('Schools you are interested in');
  f.addParagraphTextItem().setTitle('What has your athlete done for recruiting so far?')
   .setHelpText('Coach emails, ID camps, showcases, visits, offers');
  f.addParagraphTextItem().setTitle('Biggest worry about recruiting right now').setRequired(true);
  f.addListItem().setTitle('How did you hear about us?')
   .setChoiceValues(['Instagram or TikTok', 'Facebook', 'A friend or family', 'Club or coach', 'High school', 'Other']);

  f.addPageBreakItem().setTitle('Book your call')
   .setHelpText('Calls are 30 minutes over Zoom or phone. Times are Eastern Time. Pick a time between 9 AM and 9 PM.');
  f.addDateTimeItem().setTitle('Call date and time (Eastern Time)').setRequired(true);
  f.addMultipleChoiceItem().setTitle('How would you like to talk?').setChoiceValues(['Zoom', 'Phone']).setRequired(true);
  f.addCheckboxItem().setTitle('Consent')
   .setChoiceValues(['I am the parent or guardian, and I agree to share this information so Varsity Bridge can review it and recommend an expert.'])
   .setRequired(true);

  ensureSheet_(f, 'Varsity Bridge - Call Bookings');
  publish_(f);
}

function onBookingSubmit(e) {
  const a = answers_(e.response);
  const when = a['Call date and time (Eastern Time)'];        // e.g. "2026-12-20 14:30"
  const start = Utilities.parseDate(when, TZ, 'yyyy-MM-dd HH:mm');
  const end = new Date(start.getTime() + CALL_MINUTES * 60000);

  const cal = CalendarApp.getDefaultCalendar();
  const busy = cal.getEvents(start, end).filter(ev => !ev.isAllDayEvent());
  const hour = Number(Utilities.formatDate(start, TZ, 'H'));
  const flags = [];
  if (busy.length) flags.push('CONFLICT with: ' + busy.map(ev => ev.getTitle()).join(', '));
  if (hour < EARLIEST_HOUR || hour >= LATEST_HOUR) flags.push('Outside 9 AM to 9 PM');

  const title = (flags.length ? '⚠ ' : '') + 'Recruiting call: ' + a['Athlete name'] +
                ' (' + a['Graduation year'] + ', ' + (a['Position'] || a['Sport']) + ')';
  const details = [
    flags.length ? 'CHECK: ' + flags.join(' | ') + '\n' : '',
    'Parent: ' + a['Parent name'] + ' | ' + a['Parent email'] + ' | ' + a['Parent phone'],
    'Talk by: ' + a['How would you like to talk?'],
    '',
    'Athlete: ' + a['Athlete name'] + ', age ' + a['Athlete age'] + ', class of ' + a['Graduation year'],
    'Sport / position: ' + a['Sport'] + ' / ' + (a['Position'] || '-'),
    'Club: ' + a['Club team and level'],
    'Film: ' + a['Highlight video link'],
    'GPA: ' + a['GPA (unweighted)'] + ' | Test: ' + (a['SAT or ACT score'] || '-'),
    'Courses: ' + (a['AP, IB or honors courses taken or planned'] || '-'),
    '',
    'Aiming for: ' + a['Levels you are aiming for'],
    'Schools: ' + (a['Schools you are interested in'] || '-'),
    'Done so far: ' + (a['What has your athlete done for recruiting so far?'] || '-'),
    'Biggest worry: ' + a['Biggest worry about recruiting right now'],
    'Heard about us: ' + (a['How did you hear about us?'] || '-'),
    '',
    'Before the call: watch 5 min of film, check GPA and courses, write 3 notes (strength, gap, next step).'
  ].join('\n');

  cal.createEvent(title, start, end, {
    description: details,
    guests: a['Parent email'],
    sendInvites: true
  });

  MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
    (flags.length ? '⚠ CHECK: ' : '') + 'New call booked: ' + a['Athlete name'] + ' on ' +
    Utilities.formatDate(start, TZ, 'EEE MMM d, h:mm a'), details);
}

/* ---------- Application form for recruiting experts ---------- */

function buildExpertForm_() {
  const f = FormApp.openById(EXPERT_FORM_ID);
  clear_(f);
  f.setTitle('Expert Application | Varsity Bridge')
   .setDescription('For college recruiting consultants, former college coaches, admissions counselors and trainers. We send pre-screened families to a small group of experts we have checked and can personally vouch for.')
   .setConfirmationMessage('Thanks for applying. We will reach out within 3 days to set up a 20-minute call. - Kaan, Varsity Bridge');

  const email = FormApp.createTextValidation().requireTextIsEmail().build();
  f.addTextItem().setTitle('Full name').setRequired(true);
  f.addTextItem().setTitle('Email').setValidation(email).setRequired(true);
  f.addTextItem().setTitle('Phone').setRequired(true);
  f.addTextItem().setTitle('Business name and website or social');
  f.addListItem().setTitle('What do you do?').setChoiceValues([
    'Independent recruiting consultant', 'Former college coach', 'Athlete-focused admissions counselor',
    'NCAA eligibility specialist', 'Highlight video producer', 'Private skills coach', 'Strength and speed coach', 'Other'
  ]).setRequired(true);
  f.addTextItem().setTitle('Sports you work with').setRequired(true);
  f.addTextItem().setTitle('Years of experience').setRequired(true);
  f.addParagraphTextItem().setTitle('Recent placements')
   .setHelpText('List 5 to 10: athlete name or initials, college, and year. We check these against college rosters.').setRequired(true);
  f.addParagraphTextItem().setTitle('3 references (ideally parents)').setHelpText('Name, relationship and phone or email').setRequired(true);
  f.addMultipleChoiceItem().setTitle('SafeSport Trained certificate').setChoiceValues(['Current', 'Expired', 'Never taken']).setRequired(true);
  f.addMultipleChoiceItem().setTitle('Do you carry liability insurance?').setChoiceValues(['Yes', 'No']).setRequired(true);
  f.addParagraphTextItem().setTitle('Your packages and prices').setRequired(true);
  f.addTextItem().setTitle('How many new families could you take each month?').setRequired(true);
  f.addCheckboxItem().setTitle('Agreements').setChoiceValues([
    'I agree to a background check.',
    'I never promise scholarships, roster spots or admission.',
    'I am open to a few weeks working alongside Varsity Bridge before being recommended to families.'
  ]).setRequired(true);

  ensureSheet_(f, 'Varsity Bridge - Expert Applications');
  publish_(f);
}

function onExpertSubmit(e) {
  const a = answers_(e.response);
  const body = Object.keys(a).map(k => k + ': ' + a[k]).join('\n');
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
    'New expert application: ' + a['Full name'] + ' (' + a['What do you do?'] + ')', body);
}

/* ---------- Helpers ---------- */

function answers_(response) {
  const out = {};
  response.getItemResponses().forEach(r => {
    const v = r.getResponse();
    out[r.getItem().getTitle()] = Array.isArray(v) ? v.join(', ') : v;
  });
  return out;
}

function clear_(form) {
  form.getItems().forEach(item => form.deleteItem(item));
}

function ensureSheet_(form, name) {
  try { form.getDestinationId(); return; } catch (err) { /* no sheet yet */ }
  const ss = SpreadsheetApp.create(name);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
}

function publish_(form) {
  try { form.setPublished(true); } catch (err) { /* older forms are published by default */ }
  form.setAcceptingResponses(true);
}
