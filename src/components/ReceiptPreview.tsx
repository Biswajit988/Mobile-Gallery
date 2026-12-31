import type { Sale, Settings } from '../types/pos';
import { formatDateTime, formatINR } from '../lib/format';

interface ReceiptPreviewProps {
  sale: Sale;
  settings: Settings;
  compact?: boolean;
}

export function ReceiptPreview({ sale, settings, compact = false }: ReceiptPreviewProps) {
  const isA4 = settings.paperSize === 'A4';
  const is58 = settings.paperSize === '58mm';

  if (isA4 && !compact) {
    return (
      <div className="rounded-lg border border-slate-300 bg-white p-6 font-sans text-slate-900 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-300 pb-4">
          <div>
            <h3 className="text-xl font-bold tracking-tight text-slate-900">{settings.shopName}</h3>
            {settings.tagline && <p className="text-xs text-slate-600">{settings.tagline}</p>}
            <p className="mt-1 text-xs text-slate-700">{settings.address}</p>
            <p className="text-xs text-slate-700">Phone: {settings.phone}</p>
            {sale.gstEnabled && settings.gstin && (
              <p className="font-mono text-xs text-slate-700">GSTIN: {settings.gstin}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-slate-900">
              {sale.gstEnabled ? 'TAX INVOICE' : 'BILL OF SUPPLY'}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold">{sale.invoiceNo}</p>
            <p className="text-xs text-slate-600">{formatDateTime(sale.date)}</p>
            <p className="mt-2 text-xs text-slate-800">
              Customer: <span className="font-semibold">{sale.customerName}</span>
            </p>
            {sale.customerPhone && (
              <p className="text-xs text-slate-600">{sale.customerPhone}</p>
            )}
          </div>
        </div>

        <table className="mt-4 w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-300 text-left font-semibold text-slate-700">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 pr-2">Item Description</th>
              <th className="py-2 px-2 text-right">Qty</th>
              <th className="py-2 px-2 text-right">Rate</th>
              <th className="py-2 px-2 text-right">Disc</th>
              {sale.gstEnabled && <th className="py-2 px-2 text-right">GST</th>}
              <th className="py-2 pl-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
            {sale.items.map((item, idx) => (
              <tr key={`${item.productId}-${idx}`}>
                <td className="py-2 pr-2">{idx + 1}</td>
                <td className="py-2 pr-2 font-sans">
                  <div className="font-medium text-slate-900">{item.name}</div>
                  <div className="font-mono text-[10px] text-slate-500">{item.sku}</div>
                </td>
                <td className="py-2 px-2 text-right">{item.qty}</td>
                <td className="py-2 px-2 text-right">{formatINR(item.unitPrice, true)}</td>
                <td className="py-2 px-2 text-right">
                  {item.discountAmount > 0 ? formatINR(item.discountAmount, true) : '-'}
                </td>
                {sale.gstEnabled && (
                  <td className="py-2 px-2 text-right">
                    {item.gstRate}% ({formatINR(item.gstAmount, true)})
                  </td>
                )}
                <td className="py-2 pl-2 text-right font-semibold">
                  {formatINR(item.lineTotal, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex flex-wrap justify-between gap-4 border-t border-slate-300 pt-4 text-xs">
          <div className="space-y-1">
            <p>
              Payment Mode: <span className="font-semibold">{sale.paymentMode}</span>
            </p>
            <p className="font-mono tabular-nums text-slate-600">
              Cash: {formatINR(sale.cashPaid, true)} · UPI: {formatINR(sale.upiPaid, true)} · Card:{' '}
              {formatINR(sale.cardPaid, true)}
            </p>
            <p className="mt-2 max-w-sm text-[11px] text-slate-600">{settings.receiptFooter}</p>
          </div>
          <div className="w-60 space-y-1 font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="font-sans text-slate-600">Subtotal</span>
              <span>{formatINR(sale.subtotal, true)}</span>
            </div>
            {sale.discountTotal > 0 && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Discount</span>
                <span>-{formatINR(sale.discountTotal, true)}</span>
              </div>
            )}
            {sale.gstEnabled && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Incl. GST Total</span>
                <span>{formatINR(sale.gstTotal, true)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-slate-900">
              <span className="font-sans">Grand Total</span>
              <span>{formatINR(sale.grandTotal, true)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span className="font-sans">Paid</span>
              <span>{formatINR(sale.amountPaid, true)}</span>
            </div>
            {sale.dueAmount > 0 && (
              <div className="flex justify-between font-semibold text-red-700">
                <span className="font-sans">Balance Due</span>
                <span>{formatINR(sale.dueAmount, true)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mx-auto rounded-md border border-dashed border-slate-300 bg-white p-3.5 font-mono text-slate-900 ${
        is58 ? 'max-w-[235px] text-[10px]' : 'max-w-[300px] text-[11px]'
      }`}
    >
      <div className="border-b border-dashed border-slate-400 pb-2 text-center">
        <p className="font-sans text-sm font-bold tracking-tight text-slate-900">
          {settings.shopName}
        </p>
        {settings.tagline && <p className="font-sans text-[10px] text-slate-600">{settings.tagline}</p>}
        <p className="mt-0.5 text-[10px] text-slate-700">{settings.address}</p>
        <p className="text-[10px] text-slate-700">Tel: {settings.phone}</p>
        {sale.gstEnabled && settings.gstin && (
          <p className="text-[10px] text-slate-700">GSTIN: {settings.gstin}</p>
        )}
      </div>

      <div className="border-b border-dashed border-slate-400 py-2 text-[10px]">
        <div className="flex justify-between gap-2">
          <span>Bill: {sale.invoiceNo}</span>
          <span>{sale.gstEnabled ? 'GST' : 'NON-GST'}</span>
        </div>
        <div className="mt-0.5 text-slate-600">{formatDateTime(sale.date)}</div>
        <div className="mt-0.5 font-semibold">Cust: {sale.customerName}</div>
        {sale.customerPhone && <div className="text-slate-600">Mob: {sale.customerPhone}</div>}
      </div>

      <div className="border-b border-dashed border-slate-400 py-2">
        <div className="mb-1 flex justify-between text-[10px] font-bold">
          <span>ITEM</span>
          <span>AMT</span>
        </div>
        {sale.items.length === 0 ? (
          <p className="py-3 text-center font-sans text-[11px] text-slate-400">
            Add items to preview receipt
          </p>
        ) : (
          <div className="space-y-1.5 tabular-nums">
            {sale.items.map((item, idx) => (
              <div key={`${item.productId}-${idx}`}>
                <div className="flex justify-between gap-2 font-sans text-[11px] font-medium leading-tight">
                  <span className="truncate">{item.name}</span>
                  <span className="shrink-0 font-mono">{formatINR(item.lineTotal, true)}</span>
                </div>
                <div className="flex justify-between text-[9px] text-slate-600">
                  <span>
                    {item.qty} x {formatINR(item.unitPrice)}
                    {item.discountAmount > 0 ? ` (-${formatINR(item.discountAmount)})` : ''}
                  </span>
                  {sale.gstEnabled && item.gstRate > 0 && <span>GST {item.gstRate}%</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1 border-b border-dashed border-slate-400 py-2 tabular-nums">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatINR(sale.subtotal, true)}</span>
        </div>
        {sale.discountTotal > 0 && (
          <div className="flex justify-between">
            <span>Discount</span>
            <span>-{formatINR(sale.discountTotal, true)}</span>
          </div>
        )}
        {sale.gstEnabled && (
          <div className="flex justify-between text-slate-600">
            <span>Incl. GST</span>
            <span>{formatINR(sale.gstTotal, true)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-slate-300 pt-1 text-xs font-bold">
          <span>TOTAL</span>
          <span>{formatINR(sale.grandTotal, true)}</span>
        </div>
        <div className="flex justify-between">
          <span>Paid ({sale.paymentMode})</span>
          <span>{formatINR(sale.amountPaid, true)}</span>
        </div>
        {sale.dueAmount > 0 && (
          <div className="flex justify-between font-bold text-red-700">
            <span>Due (Khata)</span>
            <span>{formatINR(sale.dueAmount, true)}</span>
          </div>
        )}
      </div>

      <div className="pt-2 text-center font-sans text-[10px] leading-snug text-slate-600">
        {sale.status === 'Returned' && (
          <p className="mb-1 font-mono font-bold text-red-700">*** REFUNDED / RETURNED ***</p>
        )}
        <p>{settings.receiptFooter}</p>
      </div>
    </div>
  );
}
