export function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDateDDMMYYYY(dateInput) {
  if (!dateInput) return '—';
  const str = String(dateInput).slice(0, 10);
  const parts = str.split('-');
  if (parts.length !== 3) return str;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export function formatMonthYear(dateInput) {
  if (!dateInput) return '—';
  const str = String(dateInput).slice(0, 10);
  const parts = str.split('-');
  if (parts.length < 2) return str;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function exportToCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvLines = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function printReceiptWindow({ payment, tenantName, phone, propertyName, city, unitType }) {
  const win = window.open('', '_blank', 'width=720,height=780');
  if (!win) return;
  const monthLabel = formatMonthYear(payment.pay_month);
  const receiptNo = `RE-${String(payment.payment_id).padStart(5, '0')}`;
  const html = `<!doctype html>
<html>
<head>
  <title>RentEase Rent Receipt ${receiptNo}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 32px; color: #0f172a; }
    .card { max-width: 620px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0b1f3a; padding-bottom: 16px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 700; color: #0b1f3a; }
    .tag { font-size: 11px; color: #10b981; font-weight: 600; }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: ${payment.status === 'Paid' ? '#d1fae5' : '#fee2e2'}; color: ${payment.status === 'Paid' ? '#065f46' : '#991b1b'}; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    td { padding: 10px 6px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
    td.label { color: #475569; width: 42%; }
    td.val { font-weight: 600; text-align: right; }
    .total { font-size: 18px; color: #0b1f3a; }
    .footer { margin-top: 24px; font-size: 12px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="brand">RentEase</div>
        <div class="tag">Official Rent Payment Receipt</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:13px;color:#475569;">Receipt #${receiptNo}</div>
        <span class="badge">${payment.status}</span>
      </div>
    </div>
    <table>
      <tr><td class="label">Tenant Name</td><td class="val">${tenantName || payment.tenant_name || '—'}</td></tr>
      <tr><td class="label">Phone Number</td><td class="val">${phone || payment.tenant_phone || '—'}</td></tr>
      <tr><td class="label">Property</td><td class="val">${propertyName || payment.property_name || '—'}${city ? `, ${city}` : ''}</td></tr>
      <tr><td class="label">Unit Type</td><td class="val">${unitType || payment.unit_type || '—'}</td></tr>
      <tr><td class="label">Billing Month</td><td class="val">${monthLabel} (${formatDateDDMMYYYY(payment.pay_month)})</td></tr>
      <tr><td class="label">Generated On</td><td class="val">${formatDateDDMMYYYY(new Date().toISOString().slice(0, 10))}</td></tr>
      <tr><td class="label total">Rent Amount</td><td class="val total">${formatINR(payment.amount)}</td></tr>
    </table>
    <div class="footer">
      Generated via RentEase — Manage Properties. Track Rent. Simplify Living.<br/>
      This is a computer-generated receipt for academic and record-keeping demonstration.
    </div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;
  win.document.write(html);
  win.document.close();
}
