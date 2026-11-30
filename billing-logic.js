/**
 * Pure rules for the weekly billing update («עדכון סעיפים»).
 *
 * Safe to paste into the Apps Script project as BillingLogic.gs.
 * No SpreadsheetApp calls live here — the sheet I/O is in BillingUpdate.gs.
 *
 * Write rules (enforced by planChange):
 * - Only the latest update block's input cells, plus unit price (column F),
 *   because the block has no price column and the week-amount formula reads F.
 * - A new row may also fill empty identity cells (A–D, L, M) and empty formula
 *   cells that belong to the master columns or the latest amount column.
 * - Older update blocks (columns O through the column before the latest quantity)
 *   are never written. Formula cells are never overwritten. Rows are never deleted.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  root.BillingLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var COL = {
    ID: 1,
    SITE: 2,
    DESC: 3,
    UNIT: 4,
    QTY_TOTAL: 5,
    PRICE: 6,
    TOTAL: 7,
    PCT_TOTAL: 8,
    DUE: 9,
    PAID: 10,
    BALANCE: 11,
    AGREEMENT: 12,
    SOURCE: 13
  };

  var FIRST_ROW = 5;
  var LAST_ROW = 504;
  var OLDER_BLOCK_START = 15; // column O — first weekly block

  function text(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\s+/g, ' ').trim();
  }

  function keepLines(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }

  function isBlank(value) {
    return text(value) === '';
  }

  function isFormula(value) {
    return typeof value === 'string' && value.charAt(0) === '=';
  }

  function toNumber(value) {
    if (typeof value === 'number' && isFinite(value)) return value;
    if (typeof value !== 'string') return null;
    var raw = value.replace(/%/g, '').replace(/\s/g, '');
    if (!raw || raw === '-' || raw === '+' || raw === '.') return null;
    // Israel: '.' is the decimal point, ',' is only a thousands separator.
    // A leading 0 before a comma cannot be thousands (0,750 is 0.75).
    if (/^[-+]?0,/.test(raw)) {
      raw = raw.replace(',', '.');
      if (raw.indexOf(',') !== -1) return null;
    } else if (raw.indexOf(',') !== -1) {
      if (!/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) return null;
      raw = raw.replace(/,/g, '');
    }
    if (!/^[-+]?\d+(\.\d+)?$/.test(raw)) return null;
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }

  function sheetLiteral(value) {
    if (typeof value !== 'string') return value;
    if (/^[=+\-@]/.test(value)) return "'" + value;
    return value;
  }

  function sameValue(current, next) {
    if (isBlank(current) && (next === null || next === '')) return true;
    if (typeof next === 'number') {
      var currentNumber = toNumber(current);
      return currentNumber !== null && Math.abs(currentNumber - next) < 1e-9;
    }
    return keepLines(current) === keepLines(next);
  }

  /**
   * Find the rightmost "כמות <date>" header in row 4 and the input/formula
   * columns that belong to that block. Arrays are 0-based from column A.
   */
  function detectLatestBlock(row3, row4) {
    var headers = row4 || [];
    var above = row3 || [];
    var qtyIndex = -1;
    var i;
    for (i = 0; i < headers.length; i++) {
      if (/^כמות(\s|$)/.test(text(headers[i]))) qtyIndex = i;
    }
    if (qtyIndex < 0) return null;

    var block = {
      qtyCol: qtyIndex + 1,
      pctCol: 0,
      notesCol: 0,
      amountCol: 0,
      proposalCol: 0,
      manualCol: 0,
      statusCol: 0,
      label: ''
    };
    var dated = /(\d{1,2}\.\d{1,2})/.exec(text(headers[qtyIndex])) || /(\d{1,2}\.\d{1,2})/.exec(text(above[qtyIndex]));
    block.label = dated ? dated[1] : text(headers[qtyIndex]);

    var last = Math.min(headers.length, qtyIndex + 1 + 8);
    for (i = qtyIndex + 1; i < last; i++) {
      var header = text(headers[i]);
      var group = text(above[i]);
      if (!header && !group) continue;
      if (/^%/.test(header)) block.pctCol = i + 1;
      else if (/^הערות/.test(header)) block.notesCol = i + 1;
      else if (/מגיע/.test(header)) block.amountCol = i + 1;
      else if (/מאז עדכון|הצעת AI|הצעת דיווח/.test(header) || /הצעת AI|הצעת דיווח/.test(group)) block.proposalCol = i + 1;
      else if (/^סטטוס/.test(header)) block.statusCol = i + 1;
      else if (/^חומר/.test(header) || /^סכום ידני/.test(header) || /^סכום ידני/.test(group)) block.manualCol = i + 1;
    }

    if (!block.notesCol || !block.amountCol || !block.pctCol) return null;
    block.statusCandidate = block.manualCol ? block.manualCol + 1 : block.proposalCol + 1;
    return block;
  }

  function explicitStatus(item) {
    var raw = keepLines(item && item.status);
    if (!raw) return '';
    var lines = raw.split('\n');
    var i;
    for (i = lines.length - 1; i >= 0; i--) {
      var line = lines[i].replace(/^\s+|\s+$/g, '');
      if (!line) continue;
      if (line === 'מאושר') return 'מאושר';
      if (line === 'לבדיקה') return 'לבדיקה';
      return '';
    }
    return '';
  }

  function inferStatus(item) {
    var status = explicitStatus(item);
    if (status) return status;
    var notes = text(item && item.notes);
    // A mention of לבדיקה inside a completed note is not the row's status.
    if (/^לבדיקה(\b|[\s—\-–:,.]|$)/.test(notes)) return 'לבדיקה';
    if (text(item && item.agreement) === 'לבדיקה') return 'לבדיקה';
    return '';
  }

  /**
   * Highlight a missing price whenever this row is part of the review
   * (pending, has a quantity, or already has a manual amount).
   * Highlight a missing quantity only on pending rows that also have no amount.
   * Historical "הושלם" rows with an empty week cell stay quiet.
   */
  function missingFlags(item) {
    var priceNumber = item ? toNumber(item.price) : null;
    var priceMissing = item == null || item.price === null || item.price === undefined || isBlank(item.price) || priceNumber === 0;
    if (priceNumber !== null && priceNumber > 0) priceMissing = false;

    var qtyNumber = item ? toNumber(item.qty) : null;
    var qtyMissing = qtyNumber === null;
    var manualNumber = item ? toNumber(item.manual) : null;
    var hasManual = manualNumber !== null && Math.abs(manualNumber) > 1e-9;
    if (hasManual) qtyMissing = false;

    var pending = inferStatus(item) === 'לבדיקה';
    return {
      price: priceMissing && (pending || qtyNumber !== null || hasManual),
      qty: qtyMissing && pending && !hasManual
    };
  }

  /**
   * Mirrors the week-amount formula in the latest block:
   * blank row → null, "הושלם" without numbers → 0,
   * no unit price → manual amount, otherwise qty × price × percent + manual.
   * An empty percent counts as 100, matching the sheet.
   */
  function weekAmount(price, qty, pct, notes, manual) {
    var manualNumber = toNumber(manual);
    var af = manualNumber === null ? 0 : manualNumber;
    var qtyNumber = toNumber(qty);
    var pctBlank = pct === null || pct === undefined || isBlank(pct);
    var notesBlank = isBlank(notes);
    if (qtyNumber === null && pctBlank && notesBlank && af === 0 && (qty === null || qty === undefined || isBlank(qty))) {
      return null;
    }
    if (qtyNumber === null && pctBlank && af === 0 && /הושלם/.test(text(notes))) return 0;
    var priceNumber = toNumber(price);
    var f = priceNumber === null ? 0 : priceNumber;
    if (f === 0) return af;
    if (qtyNumber !== null) {
      var p = pctBlank ? 100 : toNumber(pct);
      if (p === null) p = 100;
      return qtyNumber * f * p / 100 + af;
    }
    return af;
  }

  function shiftFormulaRow(formula, fromRow, toRow) {
    if (!isFormula(formula)) return '';
    var from = String(fromRow);
    var to = String(toRow);
    return String(formula).replace(/(\$?[A-Z]{1,3})(\$?)(\d+)/g, function (all, col, abs, num) {
      if (abs === '$') return all;
      if (num !== from) return all;
      return col + to;
    });
  }

  function nextItemId(ids) {
    var max = 0;
    (ids || []).forEach(function (id) {
      var match = /^N(\d+)$/.exec(text(id));
      if (match) max = Math.max(max, parseInt(match[1], 10));
    });
    return 'N' + (max + 1);
  }

  function fieldLabel(block, col) {
    if (col === block.qtyCol) return 'כמות ' + block.label;
    if (col === block.pctCol) return '% ביצוע ' + block.label;
    if (col === block.notesCol) return 'הערות ' + block.label;
    if (col === block.statusCol || col === block.statusCandidate) return 'סטטוס ' + block.label;
    if (col === block.proposalCol) return 'הצעת דיווח ' + block.label;
    if (col === block.manualCol) return 'סכום ידני ' + block.label;
    if (col === block.amountCol) return 'נוסחת מגיע ' + block.label;
    if (col === COL.PRICE) return 'מחיר יחידה';
    if (col === COL.ID) return 'מזהה סעיף';
    if (col === COL.SITE) return 'אתר';
    if (col === COL.DESC) return 'תיאור';
    if (col === COL.UNIT) return 'יחידה';
    if (col === COL.AGREEMENT) return 'בהסכם';
    if (col === COL.SOURCE) return 'מקור';
    if (col === COL.QTY_TOTAL) return 'נוסחת כמות כוללת';
    if (col === COL.TOTAL) return 'נוסחת סה״כ';
    if (col === COL.PCT_TOTAL) return 'נוסחת אחוז כולל';
    if (col === COL.DUE) return 'נוסחת מגיע';
    if (col === COL.PAID) return 'נוסחת שולם';
    if (col === COL.BALANCE) return 'נוסחת יתרה';
    return 'עמודה ' + col;
  }

  function inOlderBlock(block, col) {
    return col >= OLDER_BLOCK_START && col < block.qtyCol;
  }

  function assertNoOlderBlock(block, updates) {
    updates.forEach(function (update) {
      if (inOlderBlock(block, update.col)) {
        throw new Error('סירוב: לא משנים עדכון ישן');
      }
    });
  }

  function cell(row, col) {
    if (!row) return '';
    var values = row.values || {};
    if (Object.prototype.hasOwnProperty.call(values, col)) return values[col];
    if (Object.prototype.hasOwnProperty.call(values, String(col))) return values[String(col)];
    return '';
  }

  function formulaAt(row, col) {
    if (!row) return '';
    var formulas = row.formulas || {};
    var value = formulas[col];
    if (value === undefined) value = formulas[String(col)];
    return value || '';
  }

  function pushValue(updates, rowNumber, col, value, field, previous) {
    updates.push({
      row: rowNumber,
      col: col,
      value: value,
      field: field,
      previous: previous === undefined || previous === null ? '' : previous,
      kind: 'value'
    });
  }

  function guardedValue(block, row, col, value, updates, label) {
    if (inOlderBlock(block, col)) throw new Error('סירוב: לא משנים עדכון ישן');
    if (isFormula(formulaAt(row, col))) throw new Error('סירוב: התא מכיל נוסחה (' + label + ')');
    if (sameValue(cell(row, col), value)) return;
    pushValue(updates, row.row, col, value, label, cell(row, col));
  }

  function optionalNumber(value, label, min, max) {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    var number = typeof value === 'number' ? value : toNumber(value);
    if (number === null || !isFinite(number)) throw new Error(label + ' צריך להיות מספר');
    if (number < min || number > max) throw new Error(label + ' מחוץ לטווח');
    return number;
  }

  function optionalText(value, max) {
    if (value === undefined) return undefined;
    if (value === null) return '';
    var cleaned = keepLines(value);
    if (cleaned.length > max) throw new Error('הטקסט ארוך מדי');
    return cleaned;
  }

  function statusHeaders(block, col) {
    return [
      { row: 3, col: col, value: 'סטטוס עדכון ' + block.label, field: 'כותרת סטטוס', previous: '', kind: 'header' },
      { row: 4, col: col, value: 'סטטוס ' + block.label, field: 'כותרת סטטוס', previous: '', kind: 'header' }
    ];
  }

  function ensureStatusColumn(block, model, updates) {
    if (block.statusCol) return block.statusCol;
    if (!model || !model.statusHeaderFree) throw new Error('אין עמודת סטטוס פנויה ליד העדכון האחרון');
    var col = block.statusCandidate;
    if (!col || inOlderBlock(block, col) || col <= block.manualCol) {
      throw new Error('אין עמודת סטטוס פנויה ליד העדכון האחרון');
    }
    statusHeaders(block, col).forEach(function (header) { updates.push(header); });
    return col;
  }

  function planFormulaCopies(block, targetRow, template, updates) {
    if (!template || !template.formulas) return;
    var formulaCols = [COL.QTY_TOTAL, COL.TOTAL, COL.PCT_TOTAL, COL.DUE, COL.PAID, COL.BALANCE, block.amountCol];
    formulaCols.forEach(function (col) {
      if (!col || inOlderBlock(block, col)) return;
      var source = template.formulas[col] || template.formulas[String(col)] || '';
      if (!isFormula(source)) return;
      if (isFormula(formulaAt(targetRow, col)) || !isBlank(cell(targetRow, col))) return;
      var shifted = shiftFormulaRow(source, template.row, targetRow.row);
      if (!isFormula(shifted)) return;
      updates.push({
        row: targetRow.row,
        col: col,
        formula: shifted,
        field: 'נוסחה: ' + fieldLabel(block, col),
        previous: '',
        kind: 'formula'
      });
    });
  }

  function applyEditable(block, row, payload, updates, statusCol) {
    if (Object.prototype.hasOwnProperty.call(payload, 'price') && payload.price !== undefined) {
      guardedValue(block, row, COL.PRICE, payload.price, updates, fieldLabel(block, COL.PRICE));
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'qty') && payload.qty !== undefined) {
      guardedValue(block, row, block.qtyCol, payload.qty, updates, fieldLabel(block, block.qtyCol));
    }
    if (payload.pct !== undefined && block.pctCol) {
      guardedValue(block, row, block.pctCol, payload.pct, updates, fieldLabel(block, block.pctCol));
    }
    if (payload.notes !== undefined && block.notesCol) {
      guardedValue(block, row, block.notesCol, payload.notes, updates, fieldLabel(block, block.notesCol));
    }
    if (payload.status && statusCol) {
      guardedValue(block, row, statusCol, payload.status, updates, fieldLabel(block, statusCol));
    }
  }

  function freeColumns(block) {
    var cols = [COL.ID, COL.SITE, COL.DESC, COL.UNIT, COL.QTY_TOTAL, COL.PRICE, COL.AGREEMENT, COL.SOURCE, 14, 30, 32, 33];
    var c;
    for (c = COL.TOTAL; c <= COL.BALANCE; c++) cols.push(c);
    for (c = OLDER_BLOCK_START; c <= 26; c++) cols.push(c);
    [block.qtyCol, block.pctCol, block.notesCol, block.amountCol, block.proposalCol, block.manualCol, block.statusCol, block.statusCandidate].forEach(function (col) {
      if (col) cols.push(col);
    });
    return cols;
  }

  function standardFormulaColumns(block) {
    var cols = [COL.QTY_TOTAL];
    var c;
    for (c = COL.TOTAL; c <= COL.BALANCE; c++) cols.push(c);
    if (block && block.amountCol) cols.push(block.amountCol);
    return cols;
  }

  function isStandardRowFormula(formula, template, targetRow, col) {
    if (!isFormula(formula) || !template || !template.formulas || !targetRow || !template.row) return false;
    var source = template.formulas[col];
    if (source === undefined) source = template.formulas[String(col)];
    if (!isFormula(source)) return false;
    return formula === shiftFormulaRow(source, template.row, targetRow);
  }

  function assertFreeRow(block, target, template) {
    var standard = {};
    standardFormulaColumns(block).forEach(function (col) { standard[col] = true; });
    freeColumns(block).forEach(function (col) {
      var formula = formulaAt(target, col);
      if (standard[col] && isStandardRowFormula(formula, template, target.row, col)) return;
      if (!isBlank(cell(target, col)) || formula) {
        throw new Error('השורה הפנויה לא ריקה. לא נדרס תוכן קיים');
      }
    });
  }

  function rowIsFree(block, target, template) {
    try {
      assertFreeRow(block, target, template);
      return true;
    } catch (err) {
      return false;
    }
  }

  function changeOf(payload, key) {
    if (!payload.changes || typeof payload.changes !== 'object') return undefined;
    if (!Object.prototype.hasOwnProperty.call(payload.changes, key)) return undefined;
    return payload.changes[key];
  }

  function assertUnchanged(current, expected, label) {
    var from = expected === undefined ? null : expected;
    if (from === null || from === '') {
      if (!isBlank(current)) throw new Error('הנתון השתנה בגיליון (' + label + '). רעננו את המסך');
      return;
    }
    if (!sameValue(current, from)) throw new Error('הנתון השתנה בגיליון (' + label + '). רעננו את המסך');
  }

  function numberChange(change, label, min, max) {
    if (!change) return undefined;
    if (change.to === null || change.to === undefined || change.to === '') {
      throw new Error(label + ' לא מספר. התא לא נמחק');
    }
    var number = typeof change.to === 'number' ? change.to : toNumber(change.to);
    if (number === null || !isFinite(number)) throw new Error(label + ' צריך להיות מספר. התא לא נמחק');
    if (number < min || number > max) throw new Error(label + ' מחוץ לטווח');
    return number;
  }

  function textChange(change, max) {
    if (!change) return undefined;
    if (change.to === undefined || change.to === null) throw new Error('הטקסט לא תקין');
    var cleaned = keepLines(change.to);
    if (cleaned.length > max) throw new Error('הטקסט ארוך מדי');
    return cleaned;
  }

  function numberKey(value) {
    if (value === undefined || value === null || value === '') return '';
    var n = toNumber(value);
    return n === null ? '' : String(n);
  }

  function addKey(fields) {
    return [
      text(fields.site),
      text(fields.description),
      text(fields.unit),
      numberKey(fields.price),
      numberKey(fields.qty),
      numberKey(fields.pct),
      keepLines(fields.notes || '')
    ].join('\u0001');
  }

  function rowAddKey(block, row) {
    return addKey({
      site: cell(row, COL.SITE),
      description: cell(row, COL.DESC),
      unit: cell(row, COL.UNIT),
      price: cell(row, COL.PRICE),
      qty: cell(row, block.qtyCol),
      pct: cell(row, block.pctCol),
      notes: cell(row, block.notesCol)
    });
  }

  /**
   * Plan sheet writes for one action. Throws in Hebrew when the write is illegal.
   * Does not plan any delete, and never targets an older update block.
   */
  function planChange(action, model, payload) {
    payload = payload || {};
    var block = model && model.block;
    if (!block || !block.qtyCol) throw new Error('לא נמצא בלוק עדכון שבועי');
    var updates = [];

    if (action === 'save' || action === 'approve') {
      var row = model.row;
      if (!row || row.row < FIRST_ROW || row.row > LAST_ROW) throw new Error('השורה לא נמצאה');
      if (!text(row.id) || text(row.id) !== text(payload.id)) throw new Error('המזהה בשורה לא תואם. רעננו את המסך');
      if (action === 'approve') {
        var priceNow = toNumber(cell(row, COL.PRICE));
        var qtyNow = toNumber(cell(row, block.qtyCol));
        if (!(priceNow > 0) || !(qtyNow > 0)) throw new Error('אי אפשר לאשר סעיף בלי מחיר ובלי כמות');
        var statusCol = ensureStatusColumn(block, model, updates);
        if (isFormula(formulaAt(row, statusCol))) throw new Error('סירוב: התא מכיל נוסחה (סטטוס)');
        var currentStatus = cell(row, statusCol);
        var existingStatus = keepLines(currentStatus).replace(/\s+$/g, '');
        var nextStatus = !existingStatus ? 'מאושר' : (/(^|\n)מאושר$/.test(existingStatus) ? existingStatus : existingStatus + '\nמאושר');
        if (existingStatus !== nextStatus) {
          pushValue(updates, row.row, statusCol, nextStatus, fieldLabel(block, statusCol), currentStatus);
        }
      } else {
        if (!payload.changes || typeof payload.changes !== 'object') throw new Error('אין שדות לשינוי');
        var price = numberChange(changeOf(payload, 'price'), 'מחיר', 0, 100000000);
        var qty = numberChange(changeOf(payload, 'qty'), 'כמות', 0, 100000000);
        var pct = numberChange(changeOf(payload, 'pct'), 'אחוז ביצוע', 0, 100);
        var notes = textChange(changeOf(payload, 'notes'), 2000);
        if (price !== undefined) assertUnchanged(cell(row, COL.PRICE), changeOf(payload, 'price').from, 'מחיר');
        if (qty !== undefined) assertUnchanged(cell(row, block.qtyCol), changeOf(payload, 'qty').from, 'כמות');
        if (pct !== undefined) assertUnchanged(cell(row, block.pctCol), changeOf(payload, 'pct').from, 'אחוז ביצוע');
        if (notes !== undefined) assertUnchanged(cell(row, block.notesCol), changeOf(payload, 'notes').from, 'הערות');
        applyEditable(block, row, { price: price, qty: qty, pct: pct, notes: notes }, updates, 0);
      }
    } else if (action === 'add') {
      var description = text(optionalText(payload.description, 300));
      var site = text(payload.site || model.site || 'דוגמה') || 'דוגמה';
      var notesText = optionalText(payload.notes, 2000) || '';
      if (description) {
        var duplicateKey = addKey({
          site: site,
          description: description,
          unit: text(optionalText(payload.unit, 40) || ''),
          price: payload.price,
          qty: payload.qty,
          pct: payload.pct,
          notes: notesText
        });
        var existingRows = model.rows || [];
        var r;
        for (r = 0; r < existingRows.length; r++) {
          if (rowAddKey(block, existingRows[r]) === duplicateKey) {
            return { ok: true, action: 'add', updates: [], duplicate: true };
          }
        }
      }
      var target = model.nextRow;
      if (!target || target.row < FIRST_ROW || target.row > LAST_ROW) throw new Error('אין שורה פנויה לסעיף חדש');
      assertFreeRow(block, target, model.template);
      if (!description) throw new Error('חסר תיאור לסעיף');
      var id = model.nextId || nextItemId(model.ids || []);
      if (!/^N\d+$/.test(id)) throw new Error('מזהה סעיף לא תקין');
      var addPrice = payload.price === undefined || payload.price === null || payload.price === ''
        ? undefined
        : numberChange({ to: payload.price }, 'מחיר', 0, 100000000);
      var addQty = payload.qty === undefined || payload.qty === null || payload.qty === ''
        ? undefined
        : numberChange({ to: payload.qty }, 'כמות', 0, 100000000);
      var addPct = payload.pct === undefined || payload.pct === null || payload.pct === ''
        ? undefined
        : numberChange({ to: payload.pct }, 'אחוז ביצוע', 0, 100);
      guardedValue(block, target, COL.ID, id, updates, fieldLabel(block, COL.ID));
      guardedValue(block, target, COL.SITE, site, updates, fieldLabel(block, COL.SITE));
      guardedValue(block, target, COL.DESC, description, updates, fieldLabel(block, COL.DESC));
      var unit = optionalText(payload.unit, 40);
      if (unit) guardedValue(block, target, COL.UNIT, text(unit), updates, fieldLabel(block, COL.UNIT));
      guardedValue(block, target, COL.AGREEMENT, 'לא', updates, fieldLabel(block, COL.AGREEMENT));
      guardedValue(block, target, COL.SOURCE, 'אפליקציה – עדכון סעיפים', updates, fieldLabel(block, COL.SOURCE));
      var statusColAdd = ensureStatusColumn(block, model, updates);
      applyEditable(block, target, {
        price: addPrice,
        qty: addQty,
        pct: addPct,
        notes: notesText,
        status: 'לבדיקה'
      }, updates, statusColAdd);
      planFormulaCopies(block, target, model.template, updates);
    } else if (action === 'propose') {
      if (!model.row) throw new Error('הצעה לא פותחת סעיף חדש');
      if (!block.proposalCol) throw new Error('לא נמצאה עמודת הצעה. ההצעה לא נשמרה');
      var existing = model.row;
      if (text(existing.id) !== text(payload.id)) throw new Error('המזהה בשורה לא תואם. רעננו את המסך');
      if (explicitStatus(existing) === 'מאושר') throw new Error('הסעיף כבר מאושר ולא שונה מהדיווח');
      var proposalText = text(optionalText(payload.proposal, 5000));
      if (!proposalText) throw new Error('חסר טקסט להצעה');
      if (!isBlank(cell(existing, block.proposalCol)) || isFormula(formulaAt(existing, block.proposalCol))) {
        throw new Error('כבר יש הצעה בסעיף. לא דורסים אותה');
      }
      guardedValue(block, existing, block.proposalCol, proposalText, updates, fieldLabel(block, block.proposalCol));
    } else {
      throw new Error('פעולה לא מוכרת');
    }

    assertNoOlderBlock(block, updates);
    updates.forEach(function (update) {
      if (update.kind === 'formula' && inOlderBlock(block, update.col)) {
        throw new Error('סירוב: לא משנים עדכון ישן');
      }
      if (update.col === block.amountCol && update.kind !== 'formula') {
        throw new Error('סירוב: עמודת הסכום היא נוסחה');
      }
      if (update.col === block.manualCol) throw new Error('סירוב: סכום ידני לא נכתב מהמסך');
    });

    return {
      ok: true,
      action: action,
      updates: updates
    };
  }

  function sumAmounts(items) {
    var sum = 0;
    (items || []).forEach(function (item) {
      var amount = toNumber(item.amount);
      if (amount !== null) sum += amount;
    });
    return Math.round(sum * 100) / 100;
  }

  return {
    COL: COL,
    FIRST_ROW: FIRST_ROW,
    LAST_ROW: LAST_ROW,
    text: text,
    keepLines: keepLines,
    isBlank: isBlank,
    isFormula: isFormula,
    toNumber: toNumber,
    detectLatestBlock: detectLatestBlock,
    inferStatus: inferStatus,
    explicitStatus: explicitStatus,
    missingFlags: missingFlags,
    weekAmount: weekAmount,
    shiftFormulaRow: shiftFormulaRow,
    nextItemId: nextItemId,
    fieldLabel: fieldLabel,
    planChange: planChange,
    sumAmounts: sumAmounts,
    sheetLiteral: sheetLiteral,
    sameValue: sameValue,
    rowIsFree: rowIsFree
  };
});
