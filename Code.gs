/**
 * Guest book backend for the wedding invitation (Google Apps Script).
 *
 * Every message is saved as a new row in the Google Sheet this script is
 * attached to, so the messages live in the couple's own Google account
 * (not on the website) and stay there for as long as the Sheet does.
 *
 * IMPORTANT: change ADMIN_PASSWORD inside the Apps Script editor only.
 * Never type the real password into this copy that lives in the website repo.
 */

const ADMIN_PASSWORD = 'CHANGE-THIS-PASSWORD';

const SHEET_NAME = 'Messages';
const MAX_NAME = 80;
const MAX_MESSAGE = 1000;


// The website sends plain-text JSON with POST (no CORS preflight needed).
function doPost(e) {
  let result;

  try {
    const data = JSON.parse(e.postData.contents);

    if (data.action === 'add') {
      result = addMessage_(data);
    } else if (data.action === 'list') {
      result = listMessages_(data);
    } else {
      result = { ok: false, error: 'bad_request' };
    }
  } catch (error) {
    result = { ok: false, error: 'server_error' };
  }

  return jsonOutput_(result);
}


// Opening the web app URL in a browser just shows that it is alive.
function doGet() {
  return jsonOutput_({ ok: true, service: 'wedding-guestbook' });
}


function addMessage_(data) {

  // Hidden field that only bots fill in: pretend it worked, save nothing.
  if (data.website) {
    return { ok: true };
  }

  const name = clean_(data.name, MAX_NAME);
  const message = clean_(data.message, MAX_MESSAGE);

  if (!name || !message) {
    return { ok: false, error: 'missing_fields' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const sheet = getSheet_();
    const row = sheet.getLastRow() + 1;
    const range = sheet.getRange(row, 1, 1, 3);

    // Plain text format: a message that starts with "=" is stored as text,
    // never run as a spreadsheet formula.
    range.setNumberFormat('@');
    range.setValues([[new Date().toISOString(), name, message]]);

    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return { ok: true };
}


function listMessages_(data) {

  if (ADMIN_PASSWORD === 'CHANGE-THIS-PASSWORD') {
    return { ok: false, error: 'password_not_set' };
  }

  if (String(data.password || '') !== ADMIN_PASSWORD) {
    Utilities.sleep(1500); // slows down password guessing
    return { ok: false, error: 'wrong_password' };
  }

  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return { ok: true, messages: [] };
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, 3).getValues();

  const messages = rows
    .map(function (row) {
      return {
        time: String(row[0]),
        name: String(row[1]),
        message: String(row[2])
      };
    })
    .reverse(); // newest first

  return { ok: true, messages: messages };
}


function getSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
    sheet.appendRow(['Time', 'Name', 'Message']);
    sheet.setFrozenRows(1);
  }

  return sheet;
}


function clean_(value, maxLength) {
  return String(value == null ? '' : value)
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLength);
}


function jsonOutput_(object) {
  return ContentService
    .createTextOutput(JSON.stringify(object))
    .setMimeType(ContentService.MimeType.JSON);
}
