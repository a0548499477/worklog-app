var assert = require('assert');
var Logic = require('../billing-logic.js');
var mock = require('../billing-mock.js');

var row4 = [
  'מזהה סעיף', 'אתר', 'תיאור', 'יחידה', 'כמות סה"כ (מחושב)', 'מחיר יחידה ₪', 'סה"כ ₪',
  '% ביצוע סה"כ (מחושב)', 'מגיע (בוצע) ₪', 'שולם ₪', 'יתרה לגבייה ₪', 'בהסכם', 'מקור', 'הערות',
  'כמות 13.10', '% 13.10', 'הערות 13.10',
  'כמות 31.10', '% 31.10', 'הערות 31.10',
  'כמות 12.11', '% 12.11', 'הערות 12.11',
  'מגיע השבוע ₪ · רק תוספת, הושלם=0',
  'מאז עדכון 31.10 · תאריך, מי דיווח, כמות, אחוז מוצע מצטבר',
  'חומר/תוספת ₪ (לא כמות/%)',
  'כמות 30.11', '% 30.11', 'הערות 30.11',
  'מגיע השבוע ₪ · רק תוספת מאז 12.11, הושלם=0',
  'מאז עדכון 12.11 · תאריך, מי דיווח, כמות. מחיר רק ממחירון קיים.',
  'חומר/תוספת ₪ (לא כמות/%)'
];
var row3 = new Array(row4.length).fill('');
row3[14] = 'שבוע קודם (13.10)';
row3[17] = 'שבוע קודם (31.10)';
row3[20] = 'השבוע (12.11)';
row3[26] = 'השבוע (30.11)';
row3[30] = 'הצעת AI מדיווחים — מה שחנוך ממלא קובע. סטטוס: לבדיקה';

var block = Logic.detectLatestBlock(row3, row4);
assert.strictEqual(block.label, '30.11');
assert.strictEqual(block.qtyCol, 27);
assert.strictEqual(block.pctCol, 28);
assert.strictEqual(block.notesCol, 29);
assert.strictEqual(block.amountCol, 30);
assert.strictEqual(block.proposalCol, 31);
assert.strictEqual(block.manualCol, 32);
assert.strictEqual(block.statusCol, 0);
assert.strictEqual(block.statusCandidate, 33);

var future4 = row4.concat(['כמות 15.12', '% 15.12', 'הערות 15.12', 'מגיע השבוע 15.12', 'מאז עדכון 30.11', 'חומר/תוספת ₪']);
var future = Logic.detectLatestBlock(row3, future4);
assert.strictEqual(future.label, '15.12');
assert.strictEqual(future.qtyCol, 33);
assert.ok(future.qtyCol > block.qtyCol);

assert.strictEqual(Logic.inferStatus({ notes: 'לבדיקה — חסר מחיר', status: '' }), 'לבדיקה');
assert.strictEqual(Logic.inferStatus({ notes: '✓ הושלם | תוספת דלת ב-N39, לבדיקה', status: '' }), '');
assert.strictEqual(Logic.inferStatus({ notes: 'לבדיקה — חסר מחיר', status: 'מאושר' }), 'מאושר');
assert.strictEqual(Logic.inferStatus({ notes: 'הושלם', agreement: 'לבדיקה', status: '' }), 'לבדיקה');
assert.strictEqual(Logic.explicitStatus({ status: 'מאושר' }), 'מאושר');
assert.strictEqual(Logic.explicitStatus({ status: 'לבדיקה' }), 'לבדיקה');
assert.strictEqual(Logic.explicitStatus({ status: 'לבדיקה\nמאושר' }), 'מאושר');
assert.strictEqual(Logic.inferStatus({ status: 'לבדיקה\nמאושר', notes: 'לבדיקה — חסר מחיר' }), 'מאושר');
assert.strictEqual(Logic.explicitStatus({ status: 'לא מאושר' }), '');
assert.strictEqual(Logic.explicitStatus({ status: 'מחיר לא מאושר' }), '');
assert.strictEqual(Logic.explicitStatus({ status: 'מאושר חלקית' }), '');
assert.strictEqual(Logic.explicitStatus({ status: 'לבדיקה — לא מאושר עדיין' }), '');
assert.strictEqual(Logic.inferStatus({ status: 'לא מאושר', notes: '' }), '');
assert.strictEqual(Logic.inferStatus({ status: 'מחיר לא מאושר', notes: '' }), '');
assert.strictEqual(Logic.inferStatus({ status: 'מאושר חלקית', notes: '' }), '');
assert.strictEqual(Logic.inferStatus({ status: 'לבדיקה — לא מאושר עדיין', notes: '' }), '');

var pendingGaps = Logic.missingFlags({ price: null, qty: null, notes: 'לבדיקה — חסרה כמות', manual: null, status: '' });
assert.deepStrictEqual(pendingGaps, { price: true, qty: true });
var pricedQty = Logic.missingFlags({ price: null, qty: 43, notes: 'לבדיקה — חסר מחיר', manual: null, status: '' });
assert.deepStrictEqual(pricedQty, { price: true, qty: false });
var manualRow = Logic.missingFlags({ price: null, qty: null, notes: 'לבדיקה', manual: 924.375, status: '' });
assert.deepStrictEqual(manualRow, { price: true, qty: false });
var doneRow = Logic.missingFlags({ price: null, qty: null, notes: '✓ הושלם', manual: null, status: '' });
assert.deepStrictEqual(doneRow, { price: false, qty: false });

assert.strictEqual(Logic.weekAmount(null, 43, null, 'לבדיקה — חסר מחיר', null), 0);
assert.strictEqual(Logic.weekAmount(350, 43, null, 'לבדיקה', null), 15050);
assert.strictEqual(Logic.weekAmount(350, 43, 50, 'לבדיקה', null), 7525);
assert.strictEqual(Logic.weekAmount(2000, null, null, '✓ הושלם', 0), 0);
assert.strictEqual(Logic.weekAmount(null, null, null, 'לבדיקה', 924.375), 924.375);
assert.strictEqual(Logic.weekAmount(null, null, null, '', null), null);

assert.strictEqual(Logic.toNumber('1,200'), 1200);
assert.strictEqual(Logic.toNumber('12,000.5'), 12000.5);
assert.strictEqual(Logic.toNumber('0.750'), 0.75);
assert.strictEqual(Logic.toNumber('1.250'), 1.25);
assert.strictEqual(Logic.toNumber('1.25'), 1.25);
assert.strictEqual(Logic.toNumber('0,750'), 0.75);
assert.strictEqual(Logic.toNumber('1.200'), 1.2);
assert.strictEqual(Logic.toNumber('1.200.000'), null);
assert.strictEqual(Logic.toNumber('10.50'), 10.5);
assert.strictEqual(Logic.toNumber('64,4'), null);
assert.strictEqual(Logic.toNumber('100%'), 100);
assert.strictEqual(Logic.toNumber(''), null);
assert.strictEqual(Logic.toNumber('לא מספר'), null);
assert.strictEqual(Logic.sheetLiteral('=1+1'), "'=1+1");
assert.strictEqual(Logic.sheetLiteral('+1'), "'+1");
assert.strictEqual(Logic.sheetLiteral('-הערה'), "'-הערה");
assert.strictEqual(Logic.sheetLiteral('@cmd'), "'@cmd");
assert.strictEqual(Logic.sheetLiteral('הערה'), 'הערה');
assert.strictEqual(Logic.sheetLiteral(12), 12);

var formula = '=IF(COUNTIFS($O$4:$W$4,"כמות*",$O49:$W49,"<>")=0,"",SUMIF($O$4:$W$4,"כמות*",$O49:$W49))';
var shifted = Logic.shiftFormulaRow(formula, 49, 50);
assert.strictEqual(shifted, '=IF(COUNTIFS($O$4:$W$4,"כמות*",$O50:$W50,"<>")=0,"",SUMIF($O$4:$W$4,"כמות*",$O50:$W50))');
assert.strictEqual(Logic.shiftFormulaRow('=AA49*N(F49)+100', 49, 50), '=AA50*N(F50)+100');
assert.strictEqual(Logic.nextItemId(['N1', 'N45', 'N9']), 'N46');

function modelFor(row) {
  return {
    block: block,
    statusHeaderFree: true,
    row: {
      row: row.row,
      id: row.id,
      status: row.status || '',
      notes: row.notes,
      agreement: row.agreement,
      values: {
        6: row.price === null || row.price === undefined ? '' : row.price,
        27: row.qty === null || row.qty === undefined ? '' : row.qty,
        28: row.pct === null || row.pct === undefined ? '' : row.pct,
        29: row.notes || '',
        31: row.proposal || '',
        32: row.manual === null || row.manual === undefined ? '' : row.manual
      },
      formulas: row.formulas || { 30: '=IF(A' + row.row + '="","",1)', 32: row.manualIsFormula ? '=SUM(Z1:Z2)' : '' }
    }
  };
}

var n3 = mock.items.filter(function (item) { return item.id === 'N3'; })[0];
var save = Logic.planChange('save', modelFor(n3), {
  row: 7,
  id: 'N3',
  changes: { price: { from: null, to: 100 } }
});
assert.deepStrictEqual(save.updates.map(function (update) { return update.col; }), [6]);
assert.strictEqual(save.updates[0].value, 100);
assert.ok(save.updates.every(function (update) { return update.col < 15 || update.col >= 27; }));

assert.throws(function () {
  Logic.planChange('save', modelFor(n3), { row: 7, id: 'N3', price: null });
}, /אין שדות/);
assert.throws(function () {
  Logic.planChange('save', modelFor(n3), { row: 7, id: 'N3', changes: { price: { from: null, to: 'לא' } } });
}, /לא נמחק/);
assert.throws(function () {
  Logic.planChange('save', modelFor(n3), { row: 7, id: 'N3', changes: { price: { from: 80, to: 100 } } });
}, /השתנה/);
assert.throws(function () {
  Logic.planChange('approve', modelFor(n3), { row: 7, id: 'N3' });
}, /בלי מחיר/);

var ready = modelFor(n3);
ready.row.values[6] = 100;
ready.row.values[27] = 4;
var approve = Logic.planChange('approve', ready, { row: 7, id: 'N3' });
var approveCols = approve.updates.map(function (update) { return update.col; });
assert.ok(approveCols.indexOf(33) !== -1);
assert.ok(approveCols.indexOf(30) === -1);
assert.ok(approveCols.indexOf(21) === -1);
assert.ok(approve.updates.some(function (update) { return update.row === 4 && update.value === 'סטטוס 30.11'; }));
assert.ok(approve.updates.some(function (update) { return update.value === 'מאושר'; }));

var notesOnly = Logic.planChange('save', modelFor(n3), {
  row: 7,
  id: 'N3',
  changes: { notes: { from: n3.notes, to: 'עודכן' } }
});
assert.deepStrictEqual(notesOnly.updates.map(function (update) { return update.col; }), [29]);

assert.throws(function () {
  var locked = modelFor(n3);
  locked.row.formulas[6] = '=F40';
  Logic.planChange('save', locked, { row: 7, id: 'N3', changes: { price: { from: null, to: 10 } } });
}, /נוסחה/);

var added = Logic.planChange('add', {
  block: block,
  statusHeaderFree: true,
  site: 'דוגמה',
  nextId: 'N6',
  ids: ['N5'],
  nextRow: { row: 50, id: '', values: {}, formulas: {} },
  template: { row: 49, formulas: { 5: formula, 30: '=AA49*N(F49)' } }
}, { description: 'סעיף בדיקה', unit: 'יח׳', qty: 2, price: '1,200', pct: 100, notes: 'שורה\nשנייה' });
var addCols = added.updates.map(function (update) { return update.col; });
assert.ok(addCols.indexOf(1) !== -1);
assert.ok(addCols.every(function (col) { return col < 15 || col >= 27; }));
assert.ok(added.updates.some(function (update) { return update.col === 6 && update.value === 1200; }));
assert.ok(added.updates.some(function (update) { return update.col === 29 && update.value === 'שורה\nשנייה'; }));
assert.ok(added.updates.some(function (update) { return update.kind === 'formula' && update.col === 30 && update.formula === '=AA50*N(F50)'; }));
assert.ok(added.updates.some(function (update) { return update.kind === 'formula' && update.formula.indexOf('$O$4') !== -1 && update.formula.indexOf('$O50') !== -1; }));
assert.ok(!added.updates.some(function (update) { return update.col === 32 || update.col === 27 && update.kind === 'formula'; }));
assert.strictEqual(Logic.rowIsFree(block, { values: {}, formulas: { 5: '=E49' } }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: { 7: 1 }, formulas: {} }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: {}, formulas: { 11: '=K49' } }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: {}, formulas: { 30: '=AD49' } }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: { 32: 5 }, formulas: {} }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: { 6: 10 }, formulas: {} }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: { 14: 'הערה' }, formulas: {} }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: { 15: 1 }, formulas: {} }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: { 26: 'ישן' }, formulas: {} }), false);
assert.strictEqual(Logic.rowIsFree(block, { values: { 33: 'סטטוס' }, formulas: {} }), false);
var standardTemplate = { row: 49, formulas: { 5: '=IF(A49="",E49)', 7: '=G49', 11: '=K49', 30: '=AA49*F49' } };
assert.strictEqual(Logic.rowIsFree(block, {
  row: 50,
  values: { 5: 0, 7: 8, 30: 3 },
  formulas: { 5: '=IF(A50="",E50)', 7: '=G50', 11: '=K50', 30: '=AA50*F50' }
}, standardTemplate), true);
assert.strictEqual(Logic.rowIsFree(block, { row: 50, values: { 5: 9 }, formulas: {} }, standardTemplate), false);
assert.strictEqual(Logic.rowIsFree(block, { row: 50, values: {}, formulas: { 5: '=SUM(Z1)' } }, standardTemplate), false);

assert.throws(function () {
  Logic.planChange('add', {
    block: block,
    statusHeaderFree: true,
    nextId: 'N6',
    nextRow: { row: 10, id: '', values: { 6: 10 }, formulas: {} },
    template: { row: 9, formulas: {} }
  }, { description: 'אחר' });
}, /לא ריקה/);

var emptyProposal = modelFor(n3);
emptyProposal.row.values[31] = '';
var proposal = Logic.planChange('propose', emptyProposal, { row: 7, id: 'N3', qty: 99, price: 350, proposal: 'דיווח חדש' });
assert.deepStrictEqual(proposal.updates.map(function (update) { return update.col; }), [31]);
assert.strictEqual(proposal.updates[0].value, 'דיווח חדש');

assert.throws(function () {
  Logic.planChange('propose', { block: block, row: null }, { proposal: 'חדש' });
}, /לא פותחת/);
assert.throws(function () {
  var noProposal = modelFor(n3);
  noProposal.block = Object.assign({}, block, { proposalCol: 0 });
  Logic.planChange('propose', noProposal, { row: 7, id: 'N3', proposal: 'חדש' });
}, /עמודת הצעה/);
assert.throws(function () {
  var filled = modelFor(n3);
  filled.row.values[31] = 'כבר יש';
  Logic.planChange('propose', filled, { row: 7, id: 'N3', proposal: 'עוד' });
}, /לא דורסים/);

var approved = modelFor(n3);
approved.row.status = 'מאושר';
assert.throws(function () {
  Logic.planChange('propose', approved, { row: 7, id: 'N3', proposal: 'עוד' });
}, /כבר מאושר/);
var appendedRead = modelFor(n3);
appendedRead.row.status = 'לבדיקה\nמאושר';
assert.throws(function () {
  Logic.planChange('propose', appendedRead, { row: 7, id: 'N3', proposal: 'אחרי אישור' });
}, /כבר מאושר/);

var noted = modelFor(n3);
noted.row.values[29] = 'שורה\nראשונה';
var kept = Logic.planChange('save', noted, {
  row: 7,
  id: 'N3',
  changes: { notes: { from: 'שורה\nראשונה', to: 'שורה\nשנייה' } }
});
assert.strictEqual(kept.updates[0].value, 'שורה\nשנייה');

var withNote = modelFor(n3);
withNote.row.values[33] = 'הערה קיימת';
withNote.block = Object.assign({}, block, { statusCol: 33 });
withNote.row.values[6] = 100;
withNote.row.values[27] = 4;
var appended = Logic.planChange('approve', withNote, { row: 7, id: 'N3' });
assert.ok(appended.updates.some(function (update) { return update.col === 33 && update.value === 'הערה קיימת\nמאושר'; }));

var reportHeaders = new Array(32).fill('');
reportHeaders[26] = 'כמות 1.1';
reportHeaders[27] = '% 1.1';
reportHeaders[28] = 'הערות 1.1';
reportHeaders[29] = 'מגיע השבוע';
reportHeaders[30] = 'הצעת דיווח';
reportHeaders[31] = 'חומר/תוספת';
assert.strictEqual(Logic.detectLatestBlock([], reportHeaders).proposalCol, 31);

var firstAdd = Logic.planChange('add', {
  block: block,
  statusHeaderFree: true,
  site: 'דוגמה',
  nextId: 'N6',
  nextRow: { row: 50, id: '', values: {}, formulas: {} },
  rows: [],
  template: { row: 49, formulas: {} }
}, { description: 'דוגמה: אותו סעיף', unit: 'יח׳', qty: 2, price: 10, notes: 'שורה\nאחת' });
assert.ok(firstAdd.updates.length > 0);
var again = Logic.planChange('add', {
  block: block,
  statusHeaderFree: true,
  site: 'דוגמה',
  nextId: 'N7',
  nextRow: null,
  rows: [{
    row: 50,
    id: 'N6',
    values: { 2: 'דוגמה', 3: 'דוגמה: אותו סעיף', 4: 'יח׳', 6: 10, 27: 2, 29: 'שורה\nאחת' },
    formulas: {}
  }]
}, { description: 'דוגמה: אותו סעיף', site: 'דוגמה', unit: 'יח׳', qty: 2, price: 10, notes: 'שורה\nאחת' });
assert.strictEqual(again.duplicate, true);
assert.strictEqual(again.updates.length, 0);

assert.strictEqual(Logic.sumAmounts(mock.items), 500);
assert.strictEqual(mock.items.length, 5);
assert.ok(mock.items.every(function (item) { return item.description.indexOf('דוגמה') === 0; }));
var pending = mock.items.filter(function (item) { return Logic.inferStatus(item) === 'לבדיקה'; }).map(function (item) { return item.id; });
assert.deepStrictEqual(pending, ['N2', 'N3', 'N4']);

var fs = require('fs');
var html = fs.readFileSync(require('path').join(__dirname, '../billing.html'), 'utf8');
function embedded(name, file) {
  var start = '/* ' + name + '_START */';
  var end = '/* ' + name + '_END */';
  var body = html.slice(html.indexOf(start) + start.length, html.indexOf(end)).trim();
  assert.strictEqual(body, fs.readFileSync(require('path').join(__dirname, '../' + file), 'utf8').trim());
}
embedded('BILLING_LOGIC', 'billing-logic.js');
embedded('BILLING_MOCK', 'billing-mock.js');
assert.strictEqual(html.indexOf('script.google.com'), -1);
assert.strictEqual(html.indexOf('jsonp') + html.indexOf('JSONP') + html.indexOf('callback='), -3);

console.log('billing logic tests passed');
