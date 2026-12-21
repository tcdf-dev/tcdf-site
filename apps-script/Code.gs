/**
 * TCDF website ⇄ Google Sheet.
 *
 * Every tab of this Sheet (except Instructions) is one part of the website. The "TCDF Website" menu:
 *   • Publish to website      → checks the wording rules, then commits data/content.json to GitHub (tcdf-dev/tcdf-site).
 *   • Check content           → runs the checks only; nothing is published.
 *   • Load current website    → overwrites the tabs with what is live on the website now (first-time setup / undo).
 *   • Set GitHub token        → stores the GitHub token in this script's private properties (never in a cell).
 *
 * This file is kept in the website repository for reference. It contains no secrets.
 */

var REPO = 'tcdf-dev/tcdf-site';
var BRANCH = 'main';
var PATH = 'data/content.json';
var COMMITTER = { name: 'tcdf-dev', email: 'info@tcdf.org.in' };
var SKIP_TABS = ['Instructions'];
var BANNED = ['scam', 'scams', 'fraud', 'frauds', 'fraudulent', 'fraudster', 'fraudsters', 'cheat', 'cheated', 'cheating', 'cheats', 'ponzi', 'criminal', 'criminals'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('TCDF Website')
    .addItem('Publish to website', 'publishToWebsite')
    .addItem('Check content (no publish)', 'checkContent')
    .addSeparator()
    .addItem('Load current website into this Sheet', 'loadFromWebsite')
    .addItem('Set GitHub token', 'setGithubToken')
    .addToUi();
}

/* ---------- collect & check ---------- */

function collectContent_() {
  var out = {};
  SpreadsheetApp.getActive().getSheets().forEach(function (sh) {
    var name = sh.getName();
    if (SKIP_TABS.indexOf(name) !== -1 || name.charAt(0) === '_') return;
    var range = sh.getDataRange();
    var values = range.getDisplayValues();
    // Trim trailing empty rows and columns.
    while (values.length && values[values.length - 1].every(function (v) { return String(v).trim() === ''; })) values.pop();
    var width = 0;
    values.forEach(function (r) { for (var i = r.length - 1; i >= 0; i--) if (String(r[i]).trim() !== '') { width = Math.max(width, i + 1); break; } });
    out[name] = values.map(function (r) { return r.slice(0, width).map(function (v) { return String(v); }); });
  });
  return out;
}

function findProblems_(content) {
  var problems = [];
  var re = new RegExp('\\b(' + BANNED.join('|') + ')\\b', 'i');
  Object.keys(content).forEach(function (tab) {
    content[tab].forEach(function (row, r) {
      row.forEach(function (cell, c) {
        var m = String(cell).match(re);
        if (m) problems.push(tab + '!' + columnLetter_(c + 1) + (r + 1) + ' contains "' + m[1] + '"');
      });
    });
  });
  ['Site', 'Sections'].forEach(function (t) { if (!content[t]) problems.push('Missing required tab: ' + t); });
  return problems;
}

function columnLetter_(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

function checkContent() {
  var ui = SpreadsheetApp.getUi();
  var problems = findProblems_(collectContent_());
  ui.alert(problems.length ? 'Fix these before publishing:\n\n' + problems.join('\n') : 'All checks passed. Nothing was published.');
}

/* ---------- publish ---------- */

function publishToWebsite() {
  var ui = SpreadsheetApp.getUi();
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) { ui.alert('No GitHub token is set. Use TCDF Website → Set GitHub token first.'); return; }

  var content = collectContent_();
  var problems = findProblems_(content);
  if (problems.length) { ui.alert('Not published. Fix these first:\n\n' + problems.join('\n')); return; }

  var api = 'https://api.github.com/repos/' + REPO + '/contents/' + PATH;
  var headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };

  var sha = null;
  var get = UrlFetchApp.fetch(api + '?ref=' + BRANCH, { headers: headers, muteHttpExceptions: true });
  if (get.getResponseCode() === 200) sha = JSON.parse(get.getContentText()).sha;
  else if (get.getResponseCode() !== 404) { ui.alert('GitHub error ' + get.getResponseCode() + ':\n' + get.getContentText().slice(0, 300)); return; }

  var json = JSON.stringify(content, null, 1);
  var body = {
    message: 'Update website content from Google Sheet',
    content: Utilities.base64Encode(json, Utilities.Charset.UTF_8),
    branch: BRANCH,
    committer: COMMITTER,
    author: COMMITTER
  };
  if (sha) body.sha = sha;

  var put = UrlFetchApp.fetch(api, { method: 'put', headers: headers, contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true });
  var code = put.getResponseCode();
  if (code === 200 || code === 201) {
    ui.alert('Published. The website updates in about 1–2 minutes.\n\nhttps://tcdf-dev.github.io/tcdf-site/');
  } else {
    ui.alert('Not published. GitHub error ' + code + ':\n' + put.getContentText().slice(0, 300));
  }
}

/* ---------- setup ---------- */

function loadFromWebsite() {
  var ui = SpreadsheetApp.getUi();
  var ok = ui.alert('Load current website', 'This replaces the contents of every website tab with what is live now. Continue?', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;

  var url = 'https://raw.githubusercontent.com/' + REPO + '/' + BRANCH + '/' + PATH + '?t=' + Date.now();
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) { ui.alert('Could not load the website content (' + res.getResponseCode() + ').'); return; }
  var content = JSON.parse(res.getContentText());
  var ss = SpreadsheetApp.getActive();

  writeInstructions_(ss);
  Object.keys(content).forEach(function (name) {
    var data = content[name];
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.clear();
    if (!data.length) return;
    var width = data.reduce(function (w, r) { return Math.max(w, r.length); }, 0);
    var grid = data.map(function (r) { var x = r.slice(); while (x.length < width) x.push(''); return x; });
    var range = sh.getRange(1, 1, grid.length, width);
    range.setNumberFormat('@').setValues(grid).setWrap(true).setVerticalAlignment('top');
    sh.getRange(1, 1, 1, width).setFontWeight('bold').setBackground('#e8eef5');
    sh.setFrozenRows(1);
    for (var c = 1; c <= width; c++) sh.setColumnWidth(c, c === width && width > 2 ? 520 : 220);
  });
  // Keep tab order the same as the website file.
  var order = ['Instructions'].concat(Object.keys(content));
  order.forEach(function (name, i) { var sh = ss.getSheetByName(name); if (sh) { ss.setActiveSheet(sh); ss.moveActiveSheet(i + 1); } });
  ss.setActiveSheet(ss.getSheetByName('Instructions'));
  ui.alert('Loaded ' + Object.keys(content).length + ' tabs from the website.');
}

function writeInstructions_(ss) {
  var sh = ss.getSheetByName('Instructions') || ss.insertSheet('Instructions');
  sh.clear();
  var rows = [
    ['Topic', 'What to know'],
    ['How it works', 'Each tab is one part of the website. Edit the text, then use the menu TCDF Website → Publish to website. The site updates in about 1–2 minutes.'],
    ['Do not rename', 'Do not rename tabs or the header row (row 1). The website looks them up by name.'],
    ['Site tab', 'Site-wide text: title, top notice, intro, buttons, footer, form links. Edit only the Value column.'],
    ['Sections tab', 'One row per section, in page order. ID must match a tab name. Show = FALSE hides a section. To add a section, add a row here and a tab with the same name and the columns Type | Heading | Text.'],
    ['Section tabs', 'Rows are shown top to bottom. Type is one of: heading, paragraph, bullet, callout, card, card_muted, fact, notice, source, disclaimer, button (Heading = label, Text = link), table (Text = tab name), accordion / accordion_open (Heading = title; following rows go inside), end_accordion, column_break, end_columns, metrics, updates_feed, form_button, form_embed.'],
    ['Text formatting', '**bold**, *italic*, [link text](https://example.com). Press Ctrl/Cmd+Enter inside a cell for a new line.'],
    ['Tracker_Metrics', 'Row 2: Total_Members (whole number), Total_Claimed_Amount (rupees, digits only), Last_Updated_Date (YYYY-MM-DD).'],
    ['Forum_Updates', 'One row per update, any order (newest shows first). Date as YYYY-MM-DD. Category: Regulatory Filing, Law Enforcement, Authority Response or Forum Notice. Reference_Link optional, must start with https://'],
    ['Wording rules', 'Facts only, from public records. No names of individuals, no phone numbers or personal emails. Never use: scam, fraud, fraudster, cheat, ponzi, criminal. Publishing is blocked if these words appear.'],
    ['Everything is public', 'Every tab except this one is published on the website. Never put member data or internal notes in any tab.'],
    ['Undo', 'TCDF Website → Load current website into this Sheet restores the tabs to what is live. Older versions are in the GitHub history of data/content.json.'],
    ['Check first', 'TCDF Website → Check content (no publish) runs the wording checks without publishing.']
  ];
  sh.getRange(1, 1, rows.length, 2).setValues(rows).setWrap(true).setVerticalAlignment('top');
  sh.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#e8eef5');
  sh.setColumnWidth(1, 180); sh.setColumnWidth(2, 760); sh.setFrozenRows(1);
}

function setGithubToken() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Set GitHub token', 'Paste the fine-grained token for tcdf-dev/tcdf-site (Contents: read and write). It is stored privately in this script, not in the Sheet.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var t = r.getResponseText().trim();
  if (!t) { ui.alert('Nothing was saved.'); return; }
  PropertiesService.getScriptProperties().setProperty('GITHUB_TOKEN', t);
  ui.alert('Token saved.');
}
