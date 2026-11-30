/**
 * נתונים מומצאים להדגמת המסך. אין כאן סכומים, תיאורים או מזהים מהגיליון.
 */
(function (root) {
  function item(fields) {
    return {
      row: fields.row,
      id: fields.id,
      site: 'דוגמה',
      description: fields.description,
      unit: fields.unit || '',
      price: fields.price === undefined ? null : fields.price,
      cumulativeQty: null,
      cumulativeDue: null,
      agreement: 'לא',
      qty: fields.qty === undefined ? null : fields.qty,
      pct: fields.pct === undefined ? null : fields.pct,
      notes: fields.notes || '',
      amount: fields.amount === undefined ? 0 : fields.amount,
      manual: null,
      manualIsFormula: false,
      proposal: fields.proposal || '',
      status: fields.status || ''
    };
  }

  var dueNow = 10000;
  var updateTotal = 500;
  var mock = {
    ok: true,
    demo: true,
    updateLabel: '1.1',
    site: 'דוגמה',
    block: {
      label: '1.1',
      qtyCol: 27,
      pctCol: 28,
      notesCol: 29,
      amountCol: 30,
      proposalCol: 31,
      manualCol: 32,
      statusCol: 0
    },
    totals: {
      contractTotal: 12000,
      dueNow: dueNow,
      updateTotal: updateTotal,
      manualTotal: 0,
      difference: updateTotal,
      dueAfter: dueNow + updateTotal
    },
    items: [
      item({ row: 5, id: 'N1', description: 'דוגמה: עבודה שהושלמה', unit: 'יח׳', price: 100, notes: '✓ הושלם' }),
      item({
        row: 6, id: 'N2', description: 'דוגמה: סעיף בלי כמות',
        notes: 'לבדיקה — חסרה כמות',
        proposal: 'הצעה לדוגמה. זה טקסט מומצא, לא דיווח מהגיליון.'
      }),
      item({
        row: 7, id: 'N3', description: 'דוגמה: סעיף בלי מחיר', unit: 'יח׳', qty: 4,
        notes: 'לבדיקה — חסר מחיר',
        proposal: 'הצעה לדוגמה: 4 יחידות, בלי מחיר.'
      }),
      item({
        row: 8, id: 'N4', description: 'דוגמה: סעיף עם סכום', unit: 'יח׳', price: 250, qty: 2, pct: 100,
        notes: 'לבדיקה', amount: 500
      }),
      item({ row: 9, id: 'N5', description: 'דוגמה: אין שינוי', unit: 'יח׳', price: 80, notes: 'אין שינוי' })
    ]
  };

  root.BILLING_MOCK = mock;
  if (typeof module === 'object' && module && module.exports) module.exports = mock;
})(typeof globalThis !== 'undefined' ? globalThis : this);
