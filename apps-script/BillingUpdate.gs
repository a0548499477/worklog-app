/**
 * עדכון סעיפים — קריאה וכתיבה לגיליון.
 *
 * כתיבה רק מתוך המסך שמוגש ב-HtmlService, דרך google.script.run.
 * אין כתיבה ב-GET, ב-POST או ב-JSONP.
 *
 * פריסה נפרדת: Execute as = User accessing the web app, Who has access = Only myself.
 * אחרי בדיקת ההרשאה הקיימת של היומן (לא לפניה):
 *   var billingResponse = billingWebResponse_(e);
 *   if (billingResponse) return billingResponse;
 * billingWebResponse_ מגיב רק ל-page=billing / action=billingPage, לא קורא JSON,
 * ולא נוגע בבקשות היומן.
 *
 * מאפייני סקריפט (לא בקוד): BILLING_OWNER_EMAIL, ואם הסקריפט לא קשור לגיליון גם BILLING_SPREADSHEET_ID.
 */

var BILLING_SHEET_NAME = 'סעיפים';
var BILLING_LOG_SHEET_NAME = 'תיעוד שינויים – אפליקציה';

function getBillingUpdate() {
  billingAssertOwner_();
  return billingRead_();
}

function saveBillingRow(payload) {
  return billingMutate_('save', payload, 'נשמר בגיליון');
}

function approveBillingRow(payload) {
  return billingMutate_('approve', payload, 'הסעיף אושר');
}

function addBillingRow(payload) {
  return billingMutate_('add', payload, 'הסעיף נוסף');
}

function submitBillingProposal(payload) {
  return billingMutate_('propose', payload, 'ההצעה נרשמה לבדיקה');
}

/**
 * רק דף המסך. לא מפרש JSON ולא כותב.
 * כל פעולה אחרת, כולל saveBillingRow בפרמטרים, חוזרת null בלי לגעת בגוף הבקשה.
 */
function billingWebResponse_(e) {
  var params = (e && e.parameter) || {};
  var page = String(params.page || '');
  var action = String(params.action || '');
  if (page !== 'billing' && action !== 'billingPage') return null;
  try {
    return billingHtmlPage_();
  } catch (err) {
    return HtmlService.createHtmlOutput(
      '<!DOCTYPE html><html lang="he" dir="rtl"><meta charset="utf-8"><body style="font-family:Arial,sans-serif;padding:24px"><p>' +
      billingEscapeHtml_(err && err.message ? err.message : 'אין הרשאה') +
      '</p></body></html>'
    );
  }
}

function billingMutate_(action, payload, message) {
  billingAssertOwner_();
  payload = billingNormalizePayload_(payload);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = billingSpreadsheet_();
    var sheet = ss.getSheetByName(BILLING_SHEET_NAME);
    if (!sheet) throw new Error('לשונית סעיפים חסרה');
    var built = billingBuildModel_(sheet, action, payload);
    var plan = BillingLogic.planChange(action, built.model, payload);
    plan.updates.forEach(function (update) {
      if (update.col >= 15 && update.col < built.model.block.qtyCol) {
        throw new Error('סירוב: לא משנים עדכון ישן');
      }
    });
    if (!plan.updates.length) {
      return { ok: true, message: plan.duplicate ? 'הסעיף כבר קיים' : 'אין שינוי', data: billingReadFrom_(sheet) };
    }
    billingCommit_(ss, sheet, plan.updates, billingActionLabel_(action), built.logId, built.logRow);
    return { ok: true, message: message, data: billingReadFrom_(sheet) };
  } finally {
    lock.releaseLock();
  }
}

function billingRead_() {
  var ss = billingSpreadsheet_();
  var sheet = ss.getSheetByName(BILLING_SHEET_NAME);
  if (!sheet) throw new Error('לשונית סעיפים חסרה');
  return billingReadFrom_(sheet);
}

function billingReadFrom_(sheet) {
  var logic = billingLogic_();
  var grid = billingGrid_(sheet);
  var block = grid.block;
  var items = [];
  grid.records.forEach(function (record) {
    if (!record.id) return;
    items.push(billingItem_(record, block));
  });
  var dueNow = billingNumber_(sheet.getRange(2, 4).getValue());
  var contractTotal = billingNumber_(sheet.getRange(2, 2).getValue());
  var updateTotal = block.amountCol ? billingNumber_(sheet.getRange(2, block.amountCol).getValue()) : null;
  var manualTotal = block.manualCol ? billingNumber_(sheet.getRange(2, block.manualCol).getValue()) : null;
  if (updateTotal === null) updateTotal = logic.sumAmounts(items);
  if (dueNow === null) dueNow = 0;
  return {
    ok: true,
    updateLabel: block.label,
    site: logic.text(sheet.getRange(2, 1).getValue()) || 'A01',
    block: {
      label: block.label,
      qtyCol: block.qtyCol,
      pctCol: block.pctCol,
      notesCol: block.notesCol,
      amountCol: block.amountCol,
      proposalCol: block.proposalCol,
      manualCol: block.manualCol,
      statusCol: block.statusCol || 0
    },
    totals: {
      contractTotal: contractTotal,
      dueNow: dueNow,
      updateTotal: updateTotal,
      manualTotal: manualTotal,
      difference: updateTotal,
      dueAfter: Math.round((dueNow + updateTotal) * 100) / 100
    },
    items: items
  };
}

function billingBuildModel_(sheet, action, payload) {
  var grid = billingGrid_(sheet);
  var logic = billingLogic_();
  var model = {
    block: grid.block,
    site: logic.text(sheet.getRange(2, 1).getValue()) || 'A01',
    statusHeaderFree: grid.statusHeaderFree,
    ids: grid.ids,
    nextId: logic.nextItemId(grid.ids),
    nextRow: grid.nextRow,
    template: grid.template,
    rows: grid.records.map(function (record) { return record.model; })
  };
  var logId = '';
  var logRow = '';

  if (action === 'propose' && !payload.row && !payload.id) {
    throw new Error('הצעה לא פותחת סעיף חדש');
  }
  if (action === 'add') {
    model.row = null;
    logId = model.nextId;
    logRow = grid.nextRow ? grid.nextRow.row : '';
    return { model: model, logId: logId, logRow: logRow };
  }

  var found = null;
  grid.records.forEach(function (record) {
    if (found) return;
    if (payload.row && record.sheetRow === Number(payload.row)) found = record;
    else if (!payload.row && payload.id && record.id === logic.text(payload.id)) found = record;
  });
  if (!found) throw new Error('השורה לא נמצאה');
  model.row = found.model;
  return { model: model, logId: found.id, logRow: found.sheetRow };
}

function billingGrid_(sheet) {
  var logic = billingLogic_();
  var lastCol = Math.max(sheet.getLastColumn(), 32);
  var width = Math.min(lastCol, sheet.getMaxColumns());
  var row3 = sheet.getRange(3, 1, 1, width).getValues()[0];
  var row4 = sheet.getRange(4, 1, 1, width).getValues()[0];
  var block = logic.detectLatestBlock(row3, row4);
  if (!block) throw new Error('לא נמצא בלוק עדכון שבועי');
  if (!block.proposalCol) throw new Error('לא נמצאה עמודת הצעה בעדכון האחרון');

  var candidate = block.statusCandidate;
  var statusHeaderFree = false;
  if (!block.statusCol && candidate) {
    if (candidate > sheet.getMaxColumns()) statusHeaderFree = true;
    else {
      var head3 = logic.text(sheet.getRange(3, candidate).getValue());
      var head4 = logic.text(sheet.getRange(4, candidate).getValue());
      statusHeaderFree = !head3 && !head4;
    }
  }

  var lastRow = Math.max(sheet.getLastRow(), logic.FIRST_ROW);
  var height = lastRow - logic.FIRST_ROW + 1;
  var values = sheet.getRange(logic.FIRST_ROW, 1, height, width).getValues();
  var formulas = sheet.getRange(logic.FIRST_ROW, 1, height, width).getFormulas();
  var records = [];
  var ids = [];
  var nextRow = null;
  var template = null;

  for (var i = 0; i < values.length; i++) {
    var sheetRow = logic.FIRST_ROW + i;
    var id = logic.text(values[i][0]);
    if (!id) {
      if (!nextRow && billingRowAvailable_(values[i], formulas[i], block)) {
        nextRow = billingRowModel_(sheetRow, '', values[i], formulas[i], block);
      }
      continue;
    }
    if (!/^N\d+$/.test(id)) continue;
    ids.push(id);
    var record = {
      id: id,
      sheetRow: sheetRow,
      values: values[i],
      formulas: formulas[i],
      model: billingRowModel_(sheetRow, id, values[i], formulas[i], block)
    };
    records.push(record);
    template = {
      row: sheetRow,
      formulas: record.model.formulas
    };
  }

  return {
    block: block,
    statusHeaderFree: statusHeaderFree,
    records: records,
    ids: ids,
    nextRow: nextRow,
    template: template
  };
}

function billingRowAvailable_(values, formulas, block) {
  return billingLogic_().rowIsFree(block, billingRowModel_(0, '', values, formulas, block));
}

function billingRowModel_(sheetRow, id, values, formulas, block) {
  var logic = billingLogic_();
  var map = {};
  var fmap = {};
  var i;
  for (i = 0; i < values.length; i++) {
    map[i + 1] = values[i];
    fmap[i + 1] = formulas[i] || '';
  }
  return {
    row: sheetRow,
    id: id,
    status: block.statusCol && block.statusCol - 1 < values.length ? logic.text(values[block.statusCol - 1]) : '',
    notes: block.notesCol ? logic.text(values[block.notesCol - 1]) : '',
    agreement: logic.text(values[11]),
    values: map,
    formulas: fmap
  };
}

function billingItem_(record, block) {
  var logic = billingLogic_();
  var values = record.values;
  var formulas = record.formulas;
  function at(col) {
    if (!col || col - 1 >= values.length) return '';
    return values[col - 1];
  }
  var explicit = block.statusCol ? logic.text(at(block.statusCol)) : '';
  if (explicit !== 'מאושר' && explicit !== 'לבדיקה') explicit = '';
  var item = {
    row: record.sheetRow,
    id: record.id,
    site: logic.text(at(2)),
    description: logic.text(at(3)),
    unit: logic.text(at(4)),
    price: billingInputNumber_(at(6)),
    cumulativeQty: billingInputNumber_(at(5)),
    cumulativeDue: billingInputNumber_(at(9)),
    agreement: logic.text(at(12)),
    qty: billingInputNumber_(at(block.qtyCol)),
    pct: billingInputNumber_(at(block.pctCol)),
    notes: logic.keepLines(at(block.notesCol)),
    amount: billingInputNumber_(at(block.amountCol)),
    manual: billingInputNumber_(at(block.manualCol)),
    manualIsFormula: block.manualCol ? logic.isFormula(formulas[block.manualCol - 1] || '') : false,
    proposal: block.proposalCol ? logic.keepLines(at(block.proposalCol)) : '',
    status: explicit
  };
  item.statusView = logic.inferStatus(item);
  item.missing = logic.missingFlags(item);
  return item;
}

function billingCommit_(ss, sheet, updates, actionLabel, id, rowNumber) {
  var logic = billingLogic_();
  var maxCol = 0;
  updates.forEach(function (update) {
    if (update.col > maxCol) maxCol = update.col;
  });
  var insertedAt = 0;
  var insertedCount = 0;
  var prepared = [];
  var written = [];
  try {
    if (maxCol > sheet.getMaxColumns()) {
      insertedAt = sheet.getMaxColumns();
      insertedCount = maxCol - insertedAt;
      sheet.insertColumnsAfter(insertedAt, insertedCount);
    }
    updates.forEach(function (update) {
      var cell = sheet.getRange(update.row, update.col);
      var formula = cell.getFormula();
      var value = cell.getValue();
      if (update.kind === 'formula') {
        if (formula || logic.text(value)) throw new Error('סירוב: לא דורסים נוסחה קיימת');
      } else if (formula) {
        throw new Error('סירוב: התא מכיל נוסחה (' + update.field + ')');
      } else if (update.kind === 'header' && logic.text(value)) {
        throw new Error('סירוב: כותרת הסטטוס כבר תפוסה');
      } else if (!logic.sameValue(value, update.previous === undefined || update.previous === null ? '' : update.previous)) {
        throw new Error('הנתון השתנה בגיליון. רעננו את המסך');
      }
      prepared.push({ update: update, cell: cell, formula: formula, value: value });
    });
    prepared.forEach(function (item) {
      billingWriteCell_(item.cell, item.update);
      written.push(item);
    });
    billingLog_(ss, updates, actionLabel, id, rowNumber);
    SpreadsheetApp.flush();
  } catch (err) {
    for (var i = written.length - 1; i >= 0; i--) billingRestoreCell_(written[i]);
    if (insertedCount) {
      try {
        sheet.deleteColumns(insertedAt + 1, insertedCount);
      } catch (undoErr) {
        try {
          billingLog_(ss, [{
            row: rowNumber,
            field: 'עמודות שנוספו',
            previous: String(insertedAt),
            value: 'נוספו ' + insertedCount + ' עמודות והביטול נכשל',
            kind: 'value'
          }], 'שגיאה', id, rowNumber);
        } catch (logErr) {}
      }
    }
    throw err;
  }
}

function billingWriteCell_(cell, update) {
  var logic = billingLogic_();
  if (update.kind === 'formula') {
    cell.setFormula(update.formula);
    return;
  }
  if (update.value === null || update.value === '') {
    cell.clearContent();
    return;
  }
  cell.setValue(logic.sheetLiteral(update.value));
}

function billingRestoreCell_(item) {
  if (item.formula) item.cell.setFormula(item.formula);
  else if (item.value === '' || item.value === null || item.value === undefined) item.cell.clearContent();
  else item.cell.setValue(item.value);
}

function billingLog_(ss, updates, actionLabel, id, rowNumber) {
  var sheet = billingLogSheet_(ss);
  if (!sheet) throw new Error('לשונית התיעוד חסרה');
  var who = billingActor_();
  var now = new Date();
  var rows = updates.map(function (update) {
    var label = update.kind === 'formula' ? 'העתקת נוסחה' : actionLabel;
    var nextValue = update.kind === 'formula' ? update.formula : update.value;
    return [now, who, BILLING_SHEET_NAME, update.row || rowNumber, id, update.field, billingLogValue_(update.previous), billingLogValue_(nextValue), billingLogValue_(label)];
  });
  if (!rows.length) return;
  var start = sheet.getLastRow() + 1;
  sheet.getRange(start, 1, rows.length, 9).setValues(rows);
  sheet.getRange(start, 1, rows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
}

function billingHtmlPage_() {
  billingAssertOwner_();
  try {
    return HtmlService.createHtmlOutputFromFile('BillingUpdate')
      .setTitle('עדכון סעיפים')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
  } catch (err) {
    return HtmlService.createHtmlOutput(
      '<!DOCTYPE html><html lang="he" dir="rtl"><meta charset="utf-8"><body style="font-family:Arial,sans-serif;padding:24px">' +
      '<p>חסר קובץ HTML בשם BillingUpdate. מעתיקים אליו את billing.html מהריפו, בלי לשנות את השם.</p></body></html>'
    );
  }
}

function billingLogSheet_(ss) {
  var exact = ss.getSheetByName(BILLING_LOG_SHEET_NAME);
  if (exact) return exact;
  var sheets = ss.getSheets();
  var i;
  for (i = 0; i < sheets.length; i++) {
    var name = sheets[i].getName();
    if (name.indexOf('תיעוד שינויים') !== -1 && name.indexOf('אפליקציה') !== -1) return sheets[i];
  }
  return null;
}

function billingSpreadsheet_() {
  var active = null;
  try { active = SpreadsheetApp.getActive(); } catch (err) { active = null; }
  if (active && active.getSheetByName(BILLING_SHEET_NAME)) return active;
  var id = billingScriptProperty_('BILLING_SPREADSHEET_ID', false);
  if (!id) throw new Error('הסקריפט לא מחובר לגיליון');
  return SpreadsheetApp.openById(id);
}

function billingAssertOwner_() {
  var owner = billingScriptProperty_('BILLING_OWNER_EMAIL', true);
  var email = billingActiveEmail_();
  if (!owner || !email || email !== owner) throw new Error('רק בעל היומן יכול לעדכן סעיפים');
}

function billingActor_() {
  var email = billingActiveEmail_();
  var owner = '';
  try { owner = billingScriptProperty_('BILLING_OWNER_EMAIL', true); } catch (err) { owner = ''; }
  if (email && owner && email === owner) return 'בעלים (' + email + ')';
  if (email) return email;
  return 'משתמש לא מזוהה';
}

function billingActiveEmail_() {
  try {
    return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  } catch (err) {
    return '';
  }
}

function billingScriptProperty_(key, lower) {
  var value = '';
  try {
    value = PropertiesService.getScriptProperties().getProperty(key) || '';
  } catch (err) {
    throw new Error('לא ניתן לקרוא הגדרות סקריפט');
  }
  value = String(value).trim();
  return lower ? value.toLowerCase() : value;
}

function billingLogic_() {
  if (typeof BillingLogic === 'undefined') throw new Error('חסר הקובץ BillingLogic');
  return BillingLogic;
}

function billingNormalizePayload_(payload) {
  if (!payload) return {};
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch (err) { throw new Error('בקשה לא תקינה'); }
  }
  ['row', 'price', 'qty', 'pct'].forEach(function (key) {
    if (!Object.prototype.hasOwnProperty.call(payload, key)) return;
    if (payload[key] === '' || payload[key] === 'null') payload[key] = null;
    else if (typeof payload[key] === 'string' && billingLogic_().text(payload[key]) && isFinite(Number(payload[key]))) {
      payload[key] = Number(payload[key]);
    }
  });
  return payload;
}

function billingNumber_(value) {
  if (typeof value === 'number' && isFinite(value)) return value;
  if (value === '' || value === null || value === undefined) return null;
  var number = Number(String(value).replace(/,/g, ''));
  return isFinite(number) ? number : null;
}

function billingInputNumber_(value) {
  if (typeof value === 'number' && isFinite(value)) return value;
  if (value === '' || value === null || value === undefined) return null;
  return null;
}

function billingLogValue_(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return billingLogic_().sheetLiteral(value);
  return value;
}

function billingEscapeHtml_(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function billingActionLabel_(action) {
  if (action === 'approve') return 'אישור סעיף';
  if (action === 'add') return 'סעיף חדש';
  if (action === 'propose') return 'הצעת דיווח';
  return 'עדכון סעיף';
}

function billingJson_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
