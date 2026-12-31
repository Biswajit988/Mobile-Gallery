import type { PrintPayload, Settings } from '../types/pos';
import { formatDateTime, formatINR, formatShortDate } from '../lib/format';
import { BarcodeSvg } from './BarcodeSvg';

interface PrintPortalProps {
  payload: PrintPayload | null;
  settings: Settings;
}

export function PrintPortal({ payload, settings }: PrintPortalProps) {
  if (!payload) return null;

  if (payload.kind === 'receipt') {
    const { sale } = payload;
    const showDiscount = sale.discountTotal > 0;
    const showGst = sale.gstEnabled && sale.gstTotal > 0;
    const showDue = sale.dueAmount > 0;

    return (
      <div id="print-receipt-area">
        <div className="rcpt-center">
          <svg
            width="28"
            height="28"
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ margin: '0 auto 4px', display: 'block' }}
            aria-hidden="true"
          >
            <rect x="2" y="2" width="44" height="44" rx="12" stroke="#000000" strokeWidth="3.5" />
            <path
              d="M11 13C11 11.8954 11.8954 11 13 11H27C28.1046 11 29 11.8954 29 13V35L26.5 33L24 35L21.5 33L19 35L16.5 33L14 35L11 33V13Z"
              stroke="#000000"
              strokeWidth="2.5"
            />
            <rect x="15" y="16" width="10" height="2.4" rx="1" fill="#000000" />
            <rect x="15" y="21" width="7" height="2.4" rx="1" fill="#000000" />
            <circle cx="34" cy="33" r="9" fill="#000000" stroke="#FFFFFF" strokeWidth="2" />
            <rect x="29.5" y="31.8" width="9" height="2.4" rx="1.2" fill="#FFFFFF" />
            <rect x="32.8" y="28.5" width="2.4" height="9" rx="1.2" fill="#FFFFFF" />
          </svg>
          <div className="rcpt-shop-name" id="p-shop-name">
            {settings.shopName || 'POS Management Plus'}
          </div>
          {settings.address && <div id="p-shop-address">{settings.address}</div>}
          {settings.phone && (
            <div>
              Ph: <span id="p-shop-phone">{settings.phone}</span>
            </div>
          )}
          <div id="p-shop-gstin">
            {sale.gstEnabled && settings.gstin ? `GSTIN: ${settings.gstin}` : ''}
          </div>
        </div>

        <hr className="rcpt-divider" />

        <div className="rcpt-summary-row">
          <span>
            Bill: <b id="p-inv-no">{sale.invoiceNo}</b>
          </span>
          <span id="p-date">{new Date(sale.date).toLocaleDateString('en-IN')}</span>
        </div>
        <div className="rcpt-summary-row">
          <span>
            Cust: <span id="p-cust-name">{sale.customerName || 'Walk-in'}</span>
          </span>
          <span>
            Mode: <b id="p-pay-mode">{sale.paymentMode}</b>
          </span>
        </div>

        <table className="rcpt-table">
          <thead>
            <tr>
              <th className="rcpt-left">Item</th>
              <th className="rcpt-center">Qty</th>
              <th className="rcpt-right">Rate</th>
              <th className="rcpt-right">Amt</th>
            </tr>
          </thead>
          <tbody id="p-items-body">
            {sale.items.map((item, idx) => (
              <tr key={`${item.productId}-${idx}`}>
                <td className="rcpt-left">{item.name}</td>
                <td className="rcpt-center">{item.qty}</td>
                <td className="rcpt-right">{item.unitPrice.toFixed(0)}</td>
                <td className="rcpt-right">{item.lineTotal.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <hr className="rcpt-divider" />

        <div className="rcpt-summary-row">
          <span>Subtotal:</span>
          <span id="p-subtotal">₹{sale.subtotal.toFixed(2)}</span>
        </div>
        {showDiscount && (
          <div className="rcpt-summary-row" id="p-discount-row">
            <span>Discount:</span>
            <span id="p-discount">-₹{sale.discountTotal.toFixed(2)}</span>
          </div>
        )}
        {showGst && (
          <div className="rcpt-summary-row" id="p-gst-row">
            <span>GST:</span>
            <span id="p-gst">₹{sale.gstTotal.toFixed(2)}</span>
          </div>
        )}

        <div className="rcpt-summary-row rcpt-grand-total">
          <span>TOTAL:</span>
          <span id="p-grand-total">₹{sale.grandTotal.toFixed(2)}</span>
        </div>

        <div className="rcpt-summary-row">
          <span>Paid:</span>
          <span id="p-paid">₹{sale.amountPaid.toFixed(2)}</span>
        </div>
        {showDue && (
          <div className="rcpt-summary-row" id="p-due-row">
            <span>Balance Due:</span>
            <span id="p-due">₹{sale.dueAmount.toFixed(2)}</span>
          </div>
        )}

        <div className="rcpt-footer">
          {sale.status === 'Returned' && (
            <div className="rcpt-bold" style={{ marginBottom: '4px' }}>
              *** REFUNDED / RETURNED ***
            </div>
          )}
          <div id="p-footer-msg">{settings.receiptFooter || 'Thank you! Visit again.'}</div>
        </div>
      </div>
    );
  }

  if (payload.kind === 'khata-statement') {
    const { customer, entries } = payload;
    return (
      <div className="print-only print-a4-sheet bg-white p-6 font-sans text-black">
        <div className="border-b border-slate-400 pb-3">
          <h1 className="text-xl font-bold">{settings.shopName}</h1>
          <p className="text-xs text-slate-700">
            {settings.address} · Phone: {settings.phone}
          </p>
          <p className="mt-2 text-sm font-semibold">Customer Khata Statement</p>
        </div>

        <div className="mt-4 flex justify-between gap-4 text-xs">
          <div>
            <p className="font-bold">{customer.name}</p>
            <p>Phone: {customer.phone || '-'}</p>
            <p>{customer.address || ''}</p>
          </div>
          <div className="text-right font-mono tabular-nums">
            <p>Printed: {formatDateTime(new Date().toISOString())}</p>
            <p className="mt-1 text-sm font-bold text-red-700">
              Current Due: {formatINR(customer.dueBalance, true)}
            </p>
          </div>
        </div>

        <table className="mt-4 w-full border-collapse text-xs">
          <thead>
            <tr className="border-y border-slate-400 text-left">
              <th className="py-2 pr-2">Date</th>
              <th className="py-2 pr-2">Type</th>
              <th className="py-2 pr-2">Mode / Ref</th>
              <th className="py-2 pr-2">Note</th>
              <th className="py-2 pl-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td className="py-1.5 pr-2 font-sans">{formatShortDate(entry.date)}</td>
                <td className="py-1.5 pr-2 font-semibold">
                  {entry.type === 'DEBIT' ? 'UDHAR (DEBIT)' : 'JAMA (CREDIT)'}
                </td>
                <td className="py-1.5 pr-2 font-sans">
                  {entry.paymentMode}
                  {entry.invoiceId ? ` · ${entry.invoiceId}` : ''}
                </td>
                <td className="py-1.5 pr-2 font-sans">{entry.note}</td>
                <td className="py-1.5 pl-2 text-right font-semibold">
                  {entry.type === 'DEBIT' ? '+' : '-'}
                  {formatINR(entry.amount, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (payload.kind === 'barcodes') {
    const items = Array.from({ length: Math.min(Math.max(payload.quantity, 1), 120) });
    return (
      <div className="print-only print-a4-sheet bg-white p-4 text-black">
        <div className="grid grid-cols-3 gap-3">
          {items.map((_, idx) => (
            <div
              key={idx}
              className="barcode-sticker flex flex-col items-center justify-center rounded border border-dashed border-slate-400 p-2 text-center"
            >
              <p className="text-[10px] font-bold uppercase tracking-wide">{settings.shopName}</p>
              <p className="mt-0.5 line-clamp-1 text-[11px] font-semibold">
                {payload.product.name}
              </p>
              <BarcodeSvg
                value={payload.product.sku}
                height={34}
                width={1.3}
                fontSize={9}
                className="max-w-full"
              />
              <p className="font-mono text-xs font-bold tabular-nums">
                MRP {formatINR(payload.product.salePrice, true)}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="print-only print-a4-sheet bg-white p-6 font-sans text-black">
      <div className="border-b border-slate-400 pb-3">
        <h1 className="text-xl font-bold">{settings.shopName}</h1>
        <p className="text-sm font-semibold">{payload.title}</p>
        <p className="text-xs text-slate-600">
          Period: {payload.rangeLabel} · Printed: {formatDateTime(new Date().toISOString())}
        </p>
      </div>

      {payload.summary && payload.summary.length > 0 && (
        <div className="mt-4 grid grid-cols-4 gap-3 border-b border-slate-300 pb-4">
          {payload.summary.map((s) => (
            <div key={s.label} className="rounded border border-slate-300 p-2.5">
              <p className="text-[11px] text-slate-600">{s.label}</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <table className="mt-4 w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-400 text-left">
            {payload.headers.map((h) => (
              <th key={h} className="py-2 pr-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 tabular-nums">
          {payload.rows.map((row, idx) => (
            <tr key={idx}>
              {row.map((cell, ci) => (
                <td key={ci} className="py-1.5 pr-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
