import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, IndianRupee, Printer, TrendingUp, Wallet } from 'lucide-react';
import { KpiCard } from '../KpiCard';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import type { Expense, PrintPayload, Product, Sale } from '../../types/pos';
import {
  exportToCsv,
  formatINR,
  formatShortDate,
  toDateInputValue,
} from '../../lib/format';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

interface ReportsModuleProps {
  sales: Sale[];
  expenses: Expense[];
  products: Product[];
  theme: 'dark' | 'light';
  onPrintReport: (payload: Extract<PrintPayload, { kind: 'report' }>) => void;
}

type DateRangePreset = 'today' | '7d' | 'month' | 'custom';
type ReportTab = 'sales' | 'paid-due' | 'pnl' | 'stock';

export function ReportsModule({
  sales,
  expenses,
  products,
  theme,
  onPrintReport,
}: ReportsModuleProps) {
  const [range, setRange] = useState<DateRangePreset>('7d');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateInputValue(d);
  });
  const [customEnd, setCustomEnd] = useState(toDateInputValue());
  const [tab, setTab] = useState<ReportTab>('sales');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const bounds = useMemo(() => {
    const today = toDateInputValue();
    if (range === 'today') return { start: today, end: today, label: 'Today' };
    if (range === '7d') {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      return { start: toDateInputValue(d), end: today, label: 'Last 7 Days' };
    }
    if (range === 'month') {
      const now = new Date();
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: toDateInputValue(first), end: today, label: 'This Month' };
    }
    return {
      start: customStart,
      end: customEnd,
      label: `${formatShortDate(customStart)} to ${formatShortDate(customEnd)}`,
    };
  }, [range, customStart, customEnd]);

  const inRange = (isoOrYmd: string) => {
    const ymd = isoOrYmd.length === 10 ? isoOrYmd : toDateInputValue(new Date(isoOrYmd));
    return ymd >= bounds.start && ymd <= bounds.end;
  };

  const filteredSales = useMemo(
    () => sales.filter((s) => s.status === 'Completed' && inRange(s.date)),
    [sales, bounds]
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => inRange(e.date)),
    [expenses, bounds]
  );

  const financials = useMemo(() => {
    const revenue = filteredSales.reduce((s, x) => s + x.grandTotal, 0);
    const cogs = filteredSales.reduce((s, x) => s + x.totalCost, 0);
    const expTotal = filteredExpenses.reduce((s, x) => s + x.amount, 0);
    const paid = filteredSales.reduce((s, x) => s + x.amountPaid, 0);
    const due = filteredSales.reduce((s, x) => s + x.dueAmount, 0);
    const gstTotal = filteredSales.reduce((s, x) => s + x.gstTotal, 0);
    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - expTotal;
    const stockCostValue = products.reduce((s, p) => s + p.costPrice * p.stock, 0);
    const stockRetailValue = products.reduce((s, p) => s + p.salePrice * p.stock, 0);
    return {
      revenue,
      cogs,
      expTotal,
      paid,
      due,
      gstTotal,
      grossProfit,
      netProfit,
      stockCostValue,
      stockRetailValue,
    };
  }, [filteredSales, filteredExpenses, products]);

  // Daily chart data inside range
  const chartSeries = useMemo(() => {
    const map = new Map<string, { sales: number; expenses: number }>();
    filteredSales.forEach((s) => {
      const k = toDateInputValue(new Date(s.date));
      const cur = map.get(k) || { sales: 0, expenses: 0 };
      cur.sales += s.grandTotal;
      map.set(k, cur);
    });
    filteredExpenses.forEach((e) => {
      const cur = map.get(e.date) || { sales: 0, expenses: 0 };
      cur.expenses += e.amount;
      map.set(e.date, cur);
    });
    const keys = Array.from(map.keys()).sort();
    return {
      labels: keys.map((k) => formatShortDate(k)),
      sales: keys.map((k) => map.get(k)!.sales),
      expenses: keys.map((k) => map.get(k)!.expenses),
    };
  }, [filteredSales, filteredExpenses]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (chartRef.current) chartRef.current.destroy();
    const isDark = theme === 'dark';
    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';

    chartRef.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: chartSeries.labels.length ? chartSeries.labels : [bounds.label],
        datasets: [
          {
            label: 'Sales (₹)',
            data: chartSeries.sales.length ? chartSeries.sales : [0],
            backgroundColor: '#2563eb',
            borderRadius: 5,
            maxBarThickness: 42,
          },
          {
            label: 'Expenses (₹)',
            data: chartSeries.expenses.length ? chartSeries.expenses : [0],
            backgroundColor: '#dc2626',
            borderRadius: 5,
            maxBarThickness: 42,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: { color: textColor, boxWidth: 10, boxHeight: 10 },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } },
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: { color: textColor, callback: (v) => `₹${v}` },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [chartSeries, bounds.label, theme]);

  const buildReportExport = (): Extract<PrintPayload, { kind: 'report' }> => {
    if (tab === 'sales') {
      return {
        kind: 'report',
        title: 'Sales Summary Report',
        rangeLabel: bounds.label,
        summary: [
          { label: 'Total Sales', value: formatINR(financials.revenue, true) },
          { label: 'Invoices', value: String(filteredSales.length) },
          { label: 'Incl. GST', value: formatINR(financials.gstTotal, true) },
          { label: 'Net Profit', value: formatINR(financials.netProfit, true) },
        ],
        headers: ['Invoice', 'Date', 'Customer', 'Mode', 'GST', 'Total'],
        rows: filteredSales.map((s) => [
          s.invoiceNo,
          formatShortDate(s.date),
          s.customerName,
          s.paymentMode,
          s.gstTotal.toFixed(2),
          s.grandTotal.toFixed(2),
        ]),
      };
    }
    if (tab === 'paid-due') {
      return {
        kind: 'report',
        title: 'Paid vs Due Report',
        rangeLabel: bounds.label,
        summary: [
          { label: 'Total Billed', value: formatINR(financials.revenue, true) },
          { label: 'Collected', value: formatINR(financials.paid, true) },
          { label: 'Due Pending', value: formatINR(financials.due, true) },
          { label: 'Invoices w/ Due', value: String(filteredSales.filter((s) => s.dueAmount > 0).length) },
        ],
        headers: ['Invoice', 'Customer', 'Mode', 'Paid', 'Due', 'Total'],
        rows: filteredSales.map((s) => [
          s.invoiceNo,
          s.customerName,
          s.paymentMode,
          s.amountPaid.toFixed(2),
          s.dueAmount.toFixed(2),
          s.grandTotal.toFixed(2),
        ]),
      };
    }
    if (tab === 'pnl') {
      return {
        kind: 'report',
        title: 'Profit & Loss Statement',
        rangeLabel: bounds.label,
        summary: [
          { label: 'Sales Revenue', value: formatINR(financials.revenue, true) },
          { label: 'COGS', value: formatINR(financials.cogs, true) },
          { label: 'Expenses', value: formatINR(financials.expTotal, true) },
          { label: 'Net Profit', value: formatINR(financials.netProfit, true) },
        ],
        headers: ['Line Item', 'Amount (INR)'],
        rows: [
          ['Total Sales Revenue', financials.revenue.toFixed(2)],
          ['Less: Cost of Goods Sold (COGS)', `-${financials.cogs.toFixed(2)}`],
          ['Gross Profit', financials.grossProfit.toFixed(2)],
          ['Less: Operating Expenses', `-${financials.expTotal.toFixed(2)}`],
          ['Net Profit / (Loss)', financials.netProfit.toFixed(2)],
          ['GST Included in Sales (Info)', financials.gstTotal.toFixed(2)],
        ],
      };
    }
    return {
      kind: 'report',
      title: 'Low Stock & Inventory Valuation Report',
      rangeLabel: bounds.label,
      summary: [
        { label: 'Total SKUs', value: String(products.length) },
        { label: 'Low Stock', value: String(products.filter((p) => p.stock <= p.lowStockLevel).length) },
        { label: 'Cost Valuation', value: formatINR(financials.stockCostValue) },
        { label: 'Retail Valuation', value: formatINR(financials.stockRetailValue) },
      ],
      headers: ['SKU', 'Product', 'Category', 'Stock', 'Alert', 'Cost Value', 'Retail Value'],
      rows: products.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.stock,
        p.lowStockLevel,
        (p.costPrice * p.stock).toFixed(2),
        (p.salePrice * p.stock).toFixed(2),
      ]),
    };
  };

  const handleExportCsv = () => {
    const rep = buildReportExport();
    exportToCsv(`pos-${tab}-${bounds.start}-to-${bounds.end}.csv`, rep.headers, rep.rows);
  };

  return (
    <div className="space-y-4">
      {/* Date Range Filters */}
      <div className="flex flex-wrap items-center gap-2 pro-card p-3 ">
        {(
          [
            ['today', 'Today'],
            ['7d', 'Last 7 Days'],
            ['month', 'This Month'],
            ['custom', 'Custom Range'],
          ] as [DateRangePreset, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setRange(key)}
            className={`h-8 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
              range === key
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}

        {range === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-8 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-8 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
        <KpiCard
          tone="blue"
          icon={IndianRupee}
          label="Total Sales"
          value={formatINR(financials.revenue)}
        />
        <KpiCard
          tone="violet"
          icon={Wallet}
          label="Paid / Due"
          value={
            <span className="text-[10px] sm:text-base">
              {formatINR(financials.paid)}{' '}
              <span className="opacity-70">/</span>{' '}
              {formatINR(financials.due)}
            </span>
          }
        />
        <KpiCard
          tone="amber"
          icon={Wallet}
          label="Expenses"
          value={formatINR(financials.expTotal)}
          action={
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-5 items-center justify-center gap-0.5 whitespace-nowrap rounded-md bg-white px-1.5 text-[9px] font-bold text-orange-600 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-orange-50 sm:h-8 sm:gap-1 sm:rounded-lg sm:px-2.5 sm:text-[11px]"
            >
              <Download className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              CSV
            </button>
          }
        />
        <KpiCard
          tone={financials.netProfit >= 0 ? 'emerald' : 'rose'}
          icon={TrendingUp}
          label="Net Profit"
          value={formatINR(financials.netProfit)}
          action={
            <button
              type="button"
              onClick={() => onPrintReport(buildReportExport())}
              className={`inline-flex h-5 items-center justify-center gap-0.5 whitespace-nowrap rounded-md bg-white px-1.5 text-[9px] font-bold shadow-sm transition-transform hover:-translate-y-0.5 sm:h-8 sm:gap-1 sm:rounded-lg sm:px-2.5 sm:text-[11px] ${
                financials.netProfit >= 0
                  ? 'text-emerald-600 hover:bg-emerald-50'
                  : 'text-rose-600 hover:bg-rose-50'
              }`}
            >
              <Printer className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              Print
            </button>
          }
        />
      </div>

      {/* Sales vs Expenses Chart */}
      <div className="pro-card p-5 ">
        <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Sales vs Expenses ({bounds.label})
        </h3>
        <div className="relative h-64 w-full">
          <canvas ref={canvasRef} />
        </div>
      </div>

      {/* Report tabs */}
      <div className="pro-card overflow-hidden">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 p-3 dark:border-slate-800">
          {(
            [
              ['sales', 'Sales Summary'],
              ['paid-due', 'Paid vs Due'],
              ['pnl', 'Profit & Loss'],
              ['stock', 'Low Stock / Valuation'],
            ] as [ReportTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
                tab === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          {tab === 'sales' && (
            <table className="w-full text-left text-xs">
              <thead className="navy-thead">
                <tr>
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Mode</th>
                  <th className="px-4 py-3 text-right font-medium">Incl. GST</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredSales.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{s.invoiceNo}</td>
                    <td className="px-4 py-2.5 text-slate-500">{formatShortDate(s.date)}</td>
                    <td className="px-4 py-2.5">{s.customerName}</td>
                    <td className="px-4 py-2.5 text-slate-500">{s.paymentMode}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500">
                      {formatINR(s.gstTotal, true)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatINR(s.grandTotal, true)}
                    </td>
                  </tr>
                ))}
                {filteredSales.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No sales in selected date range.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {tab === 'paid-due' && (
            <table className="w-full text-left text-xs">
              <thead className="navy-thead">
                <tr>
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Mode</th>
                  <th className="px-4 py-3 text-right font-medium">Paid</th>
                  <th className="px-4 py-3 text-right font-medium">Due</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredSales.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{s.invoiceNo}</td>
                    <td className="px-4 py-2.5">{s.customerName}</td>
                    <td className="px-4 py-2.5 text-slate-500">{s.paymentMode}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatINR(s.amountPaid, true)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                      {s.dueAmount > 0 ? formatINR(s.dueAmount, true) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatINR(s.grandTotal, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'pnl' && (
            <div className="divide-y divide-slate-100 p-4 text-sm dark:divide-slate-800">
              <div className="flex justify-between py-2.5">
                <span>Total Sales Revenue</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatINR(financials.revenue, true)}
                </span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-400">
                <span>Less: Cost of Goods Sold (COGS)</span>
                <span className="font-mono tabular-nums">-{formatINR(financials.cogs, true)}</span>
              </div>
              <div className="flex justify-between py-2.5 font-semibold">
                <span>Gross Profit</span>
                <span className="font-mono tabular-nums">
                  {formatINR(financials.grossProfit, true)}
                </span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-400">
                <span>Less: Operating Expenses</span>
                <span className="font-mono tabular-nums">
                  -{formatINR(financials.expTotal, true)}
                </span>
              </div>
              <div className="flex justify-between py-3 text-base font-bold">
                <span>Net Profit / (Loss)</span>
                <span
                  className={`font-mono tabular-nums ${
                    financials.netProfit >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {formatINR(financials.netProfit, true)}
                </span>
              </div>
              <div className="flex justify-between py-2.5 text-xs text-slate-500">
                <span>GST Summary (Total GST Included in Sales)</span>
                <span className="font-mono tabular-nums">
                  {formatINR(financials.gstTotal, true)}
                </span>
              </div>
            </div>
          )}

          {tab === 'stock' && (
            <table className="w-full text-left text-xs">
              <thead className="navy-thead">
                <tr>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 text-right font-medium">Stock</th>
                  <th className="px-4 py-3 text-right font-medium">Alert</th>
                  <th className="px-4 py-3 text-right font-medium">Cost Value</th>
                  <th className="px-4 py-3 text-right font-medium">Retail Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {[...products]
                  .sort((a, b) => a.stock - b.stock)
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-slate-500">{p.sku}</td>
                      <td className="px-4 py-2.5 font-medium">{p.name}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                          p.stock <= p.lowStockLevel
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {p.stock}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500">
                        {p.lowStockLevel}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {formatINR(p.costPrice * p.stock)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatINR(p.salePrice * p.stock)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
