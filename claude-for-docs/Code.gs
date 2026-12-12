/**
 * Mini Claude for Google Docs
 * A chat sidebar that can see your doc / selection and insert replies.
 *
 * Setup: Extensions > Apps Script, paste this file + Sidebar.html + appsscript.json,
 * then reload the doc and use the new "Claude" menu.
 */

var MODEL = 'claude-haiku-5-5'; // fast & cheap. Swap to 'claude-sonnet-5-5' for more power.
var MAX_TOKENS = 2048;
var MAX_DOC_CHARS = 60000;

function onOpen() {
  DocumentApp.getUi()
    .createMenu('Claude')
    .addItem('Open assistant', 'showSidebar')
    .addItem('Set API key', 'setApiKey')
    .addToUi();
}

function onInstall() { onOpen(); }

function showSidebar() {
  var html = HtmlService.createHtmlOutputFromFile('Sidebar').setTitle('Claude');
  DocumentApp.getUi().showSidebar(html);
}

function setApiKey() {
  var ui = DocumentApp.getUi();
  var res = ui.prompt('Anthropic API key', 'Paste your key (starts with sk-ant-). Stored privately in your script properties.', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() === ui.Button.OK && res.getResponseText().trim()) {
    PropertiesService.getUserProperties().setProperty('ANTHROPIC_API_KEY', res.getResponseText().trim());
    ui.alert('Saved.');
  }
}

/** Selected text, or '' if nothing selected. */
function getSelectionText() {
  var sel = DocumentApp.getActiveDocument().getSelection();
  if (!sel) return '';
  var out = [];
  sel.getRangeElements().forEach(function (re) {
    var el = re.getElement();
    if (!el.editAsText) return;
    var t = el.asText().getText();
    if (re.isPartial()) t = t.substring(re.getStartOffset(), re.getEndOffsetInclusive() + 1);
    out.push(t);
  });
  return out.join('\n');
}

/**
 * Called from the sidebar.
 * messages: [{role:'user'|'assistant', content:string}, ...]
 * scope: 'none' | 'selection' | 'document'
 */
function chat(messages, scope) {
  var key = PropertiesService.getUserProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('No API key yet. Use Claude > Set API key.');

  var doc = DocumentApp.getActiveDocument();
  var system = 'You are Claude, a concise writing and thinking assistant living in a sidebar inside Google Docs. ' +
    'Reply in plain text (no markdown headings or bold markers) unless asked, so your answer can be pasted straight into the document.';

  if (scope === 'selection') {
    var s = getSelectionText();
    if (s) system += '\n\nThe user has this text selected:\n<selection>\n' + s + '\n</selection>';
  } else if (scope === 'document') {
    var body = doc.getBody().getText();
    if (body.length > MAX_DOC_CHARS) body = body.substring(0, MAX_DOC_CHARS) + '\n[truncated]';
    system += '\n\nDocument title: ' + doc.getName() + '\n<document>\n' + body + '\n</document>';
  }

  var resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, system: system, messages: messages })
  });
  var data = JSON.parse(resp.getContentText());
  if (resp.getResponseCode() !== 200) {
    throw new Error((data.error && data.error.message) || ('HTTP ' + resp.getResponseCode()));
  }
  return data.content.filter(function (b) { return b.type === 'text'; })
    .map(function (b) { return b.text; }).join('');
}

/** Insert text at the cursor (or append to end if no cursor). */
function insertAtCursor(text) {
  var doc = DocumentApp.getActiveDocument();
  var cursor = doc.getCursor();
  if (cursor && cursor.insertText(text)) return;
  doc.getBody().appendParagraph(text);
}

/** Replace the current selection with text (falls back to insert). */
function replaceSelection(text) {
  var doc = DocumentApp.getActiveDocument();
  var sel = doc.getSelection();
  if (!sel) return insertAtCursor(text);
  var els = sel.getRangeElements();
  var first = true;
  for (var i = 0; i < els.length; i++) {
    var re = els[i], el = re.getElement();
    if (!el.editAsText) continue;
    var t = el.asText();
    var start = re.isPartial() ? re.getStartOffset() : 0;
    var end = re.isPartial() ? re.getEndOffsetInclusive() : t.getText().length - 1;
    if (end < start) continue;
    if (first) { t.deleteText(start, end); t.insertText(start, text); first = false; }
    else t.deleteText(start, end);
  }
}
