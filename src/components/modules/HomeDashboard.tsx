import { useEffect, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  Barcode,
  BookOpen,
  Calculator,
  ClipboardList,
  IndianRupee,
  Package,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import type {
  Customer,
  Expense,
  NavTab,
  OrderKhata,
  Product,
  Sale,
  Supplier,
} from '../../types/pos';
import { formatINR, formatShortDate, isSameDay, toDateInputValue } from '../../lib/format';

Chart.register(
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

interface HomeDashboardProps {
  sales: Sale[];
  products: Product[];
  expenses: Expense[];
  customers: Customer[];
  suppliers: Supplier[];
  orders: OrderKhata[];
  theme: 'dark' | 'light';
  onNavigate: (tab: NavTab) => void;
}

const BADGE_PASTELS = [
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
];

export function HomeDashboard({
  sales,
  products,
  expenses,
  customers,
  suppliers,
  orders,
  theme,
  onNavigate,
}: HomeDashboardProps) {
  const barCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const barChartRef = useRef<Chart | null>(null);
  const donutCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const donutChartRef = useRef<Chart | null>(null);

  const todayYmd = toDateInputValue();

  const metrics = useMemo(() => {
    const completedSales = sales.filter((s) => s.status === 'Completed');
    const todaySalesList = completedSales.filter((s) => isSameDay(s.date, todayYmd));
    const todaySalesTotal = todaySalesList.reduce((sum, s) => sum + s.grandTotal, 0);
    const todayCogs = todaySalesList.reduce((sum, s) => sum + s.totalCost, 0);
    const todayExpense = expenses
      .filter((e) => isSameDay(e.date, todayYmd))
      .reduce((sum, e) => sum + e.amount, 0);
    const todayNetProfit = todaySalesTotal - todayCogs - todayExpense;

    const totalRevenue = completedSales.reduce((sum, s) => sum + s.grandTotal, 0);
    const totalCogs = completedSales.reduce((sum, s) => sum + s.totalCost, 0);
    const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfitAllTime = totalRevenue - totalCogs - totalExpense;

    // Payment mode breakdown across all completed sales
    const cashTotal = completedSales.reduce((sum, s) => sum + s.cashPaid, 0);
    const upiTotal = completedSales.reduce((sum, s) => sum + s.upiPaid, 0);
    const cardTotal = completedSales.reduce((sum, s) => sum + s.cardPaid, 0);
    const dueSalesTotal = completedSales.reduce((sum, s) => sum + s.dueAmount, 0);

    const lowStockProducts = products.filter((p) => p.stock <= p.lowStockLevel);
    const totalReceivable = customers.reduce((sum, c) => sum + Math.max(0, c.dueBalance), 0);
    const totalPayable = suppliers.reduce((sum, s) => sum + Math.max(0, s.payableDue), 0);
    const openOrders = orders.filter((o) => o.status !== 'Delivered').length;

    return {
      todaySalesTotal,
      todayOrders: todaySalesList.length,
      totalRevenue,
      totalOrders: completedSales.length,
      todayExpense,
      totalExpense,
      todayNetProfit,
      netProfitAllTime,
      cashTotal,
      upiTotal,
      cardTotal,
      dueSalesTotal,
      lowStockProducts,
      totalReceivable,
      totalPayable,
      openOrders,
      recentSales: completedSales.slice(0, 7),
    };
  }, [sales, products, expenses, customers, suppliers, orders, todayYmd]);

  const sevenDaySeries = useMemo(() => {
    const labels: string[] = [];
    const salesData: number[] = [];
    const expenseData: number[] = [];
    const completed = sales.filter((s) => s.status === 'Completed');

    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ymd = toDateInputValue(d);
      labels.push(d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }));
      salesData.push(
        completed.filter((s) => isSameDay(s.date, ymd)).reduce((acc, s) => acc + s.grandTotal, 0)
      );
      expenseData.push(
        expenses.filter((e) => isSameDay(e.date, ymd)).reduce((acc, e) => acc + e.amount, 0)
      );
    }
    return { labels, salesData, expenseData };
  }, [sales, expenses]);

  // 7-Day Sales vs Expenses Bar Chart
  useEffect(() => {
    const canvas = barCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (barChartRef.current) barChartRef.current.destroy();
    const isDark = theme === 'dark';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.06)';
    const textColor = isDark ? '#94a3b8' : '#475569';

    barChartRef.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: sevenDaySeries.labels,
        datasets: [
          {
            label: 'Sales',
            data: sevenDaySeries.salesData,
            backgroundColor: '#2563EB',
            hoverBackgroundColor: '#1D4ED8',
            borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 0, bottomRight: 0 },
            maxBarThickness: 28,
          },
          {
            label: 'Expenses',
            data: sevenDaySeries.expenseData,
            backgroundColor: '#F59E0B',
            hoverBackgroundColor: '#EA580C',
            borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 0, bottomRight: 0 },
            maxBarThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              color: textColor,
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              font: { family: 'Plus Jakarta Sans, sans-serif', size: 12, weight: 600 },
            },
          },
          tooltip: {
            backgroundColor: '#0B122E',
            titleColor: '#FFFFFF',
            bodyColor: '#E2E8F0',
            padding: 10,
            cornerRadius: 10,
            callbacks: {
              label: (item) => `${item.dataset.label}: ${formatINR(Number(item.raw) || 0)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: textColor,
              font: { family: 'Plus Jakarta Sans, sans-serif', size: 11, weight: 500 },
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            border: { display: false },
            ticks: {
              color: textColor,
              font: { family: 'Plus Jakarta Sans, sans-serif', size: 11 },
              callback: (val) => `₹${val}`,
            },
          },
        },
      },
    });

    return () => {
      if (barChartRef.current) {
        barChartRef.current.destroy();
        barChartRef.current = null;
      }
    };
  }, [sevenDaySeries, theme]);

  // Payment Breakdown Donut Chart
  useEffect(() => {
    const canvas = donutCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (donutChartRef.current) donutChartRef.current.destroy();
    const isDark = theme === 'dark';

    const hasData =
      metrics.cashTotal + metrics.upiTotal + metrics.cardTotal + metrics.dueSalesTotal > 0;

    donutChartRef.current = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Cash', 'UPI', 'Card', 'Credit / Due'],
        datasets: [
          {
            data: hasData
              ? [metrics.cashTotal, metrics.upiTotal, metrics.cardTotal, metrics.dueSalesTotal]
              : [1],
            backgroundColor: hasData
              ? ['#10B981', '#2563EB', '#06B6D4', '#7C3AED']
              : [isDark ? '#1e293b' : '#e2e8f0'],
            borderWidth: isDark ? 3 : 3,
            borderColor: isDark ? '#131c36' : '#ffffff',
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: hasData,
            backgroundColor: '#0B122E',
            titleColor: '#FFFFFF',
            bodyColor: '#E2E8F0',
            padding: 10,
            cornerRadius: 10,
            callbacks: {
              label: (item) => `${item.label}: ${formatINR(Number(item.raw) || 0)}`,
            },
          },
        },
      },
    });

    return () => {
      if (donutChartRef.current) {
        donutChartRef.current.destroy();
        donutChartRef.current = null;
      }
    };
  }, [metrics, theme]);

  const paymentLegend = [
    { label: 'Cash', value: metrics.cashTotal, color: 'bg-emerald-500' },
    { label: 'UPI', value: metrics.upiTotal, color: 'bg-blue-600' },
    { label: 'Card', value: metrics.cardTotal, color: 'bg-cyan-500' },
    { label: 'Udhar', value: metrics.dueSalesTotal, color: 'bg-violet-600' },
  ];

  const mobileQuickActions: {
    label: string;
    tab: NavTab;
    icon: typeof Plus;
    color: string;
  }[] = [
    {
      label: 'Log Expense',
      tab: 'expenses',
      icon: Wallet,
      color: 'from-amber-500 to-orange-600',
    },
    {
      label: 'Collect Due',
      tab: 'pos-khata',
      icon: BookOpen,
      color: 'from-violet-600 to-purple-700',
    },
    {
      label: 'New Order',
      tab: 'order-khata',
      icon: ClipboardList,
      color: 'from-cyan-500 to-teal-600',
    },
    {
      label: 'Cash Tally',
      tab: 'utility',
      icon: Calculator,
      color: 'from-emerald-500 to-green-600',
    },
    {
      label: 'Barcode',
      tab: 'utility',
      icon: Barcode,
      color: 'from-blue-600 to-indigo-600',
    },
  ];

  return (
    <div className="space-y-3.5">
      {/* 5 Vibrant Gradient KPI Cards (Compact 2x2 on mobile!) */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {/* 1. Today's Sales - Royal Blue */}
        <div
          onClick={() => onNavigate('sales')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('sales')}
          className="group flex cursor-pointer flex-col justify-between rounded-[14px] bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] p-3.5 text-left text-white shadow-md shadow-blue-600/20 transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-blue-600 shadow-sm">
                <IndianRupee className="h-4 w-4" />
              </span>
              <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-blue-100">
                Today&apos;s Sales
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('sales');
              }}
              className="hidden h-6 shrink-0 items-center gap-1 rounded-md bg-white px-2 text-[10px] font-bold text-blue-600 shadow-sm hover:bg-blue-50 md:inline-flex"
            >
              <Plus className="h-2.5 w-2.5" />
              Sale
            </button>
          </div>
          <div className="mt-2.5">
            <p className="font-mono text-lg font-extrabold tabular-nums tracking-tight sm:text-xl">
              {formatINR(metrics.todaySalesTotal)}
            </p>
            <p className="mt-0.5 text-[11px] text-blue-100/90 tabular-nums">
              {metrics.todayOrders} bills today
            </p>
          </div>
        </div>

        {/* 2. Net Profit - Emerald Green */}
        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="group flex flex-col justify-between rounded-[14px] bg-gradient-to-br from-[#10B981] to-[#059669] p-3.5 text-left text-white shadow-md shadow-emerald-600/20 transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-emerald-600 shadow-sm">
              <TrendingUp className="h-4 w-4" />
            </span>
            <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-emerald-50">
              Net Profit
            </span>
          </div>
          <div className="mt-2.5">
            <p className="font-mono text-lg font-extrabold tabular-nums tracking-tight sm:text-xl">
              {formatINR(metrics.netProfitAllTime)}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-50/90 tabular-nums">
              Today: {formatINR(metrics.todayNetProfit)}
            </p>
          </div>
        </button>

        {/* 3. Customer Udhar - Rich Violet */}
        <div
          onClick={() => onNavigate('pos-khata')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('pos-khata')}
          className="group flex cursor-pointer flex-col justify-between rounded-[14px] bg-gradient-to-br from-[#7C3AED] to-[#6D28D9] p-3.5 text-left text-white shadow-md shadow-violet-600/20 transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-violet-600 shadow-sm">
                <BookOpen className="h-4 w-4" />
              </span>
              <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-violet-100">
                Udhar
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('pos-khata');
              }}
              className="hidden h-6 shrink-0 items-center rounded-md bg-white px-2 text-[10px] font-bold text-violet-600 shadow-sm hover:bg-violet-50 md:inline-flex"
            >
              Collect
            </button>
          </div>
          <div className="mt-2.5">
            <p className="font-mono text-lg font-extrabold tabular-nums tracking-tight sm:text-xl">
              {formatINR(metrics.totalReceivable)}
            </p>
            <p className="mt-0.5 text-[11px] text-violet-100/90 tabular-nums">
              {customers.filter((c) => c.dueBalance > 0).length} pending accounts
            </p>
          </div>
        </div>

        {/* 4. Expenses / Payable - Warm Amber-Orange */}
        <div
          onClick={() => onNavigate('suppliers')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('suppliers')}
          className="group flex cursor-pointer flex-col justify-between rounded-[14px] bg-gradient-to-br from-[#F59E0B] to-[#EA580C] p-3.5 text-left text-white shadow-md shadow-orange-500/20 transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-orange-600 shadow-sm">
                <Wallet className="h-4 w-4" />
              </span>
              <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-amber-50">
                Payable / Exp
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('expenses');
              }}
              className="hidden h-6 shrink-0 items-center gap-0.5 rounded-md bg-white px-2 text-[10px] font-bold text-orange-600 shadow-sm hover:bg-orange-50 md:inline-flex"
            >
              <Plus className="h-2.5 w-2.5" />
              Exp
            </button>
          </div>
          <div className="mt-2.5">
            <p className="font-mono text-lg font-extrabold tabular-nums tracking-tight sm:text-xl">
              {formatINR(metrics.totalPayable)}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-50/90 tabular-nums">
              Exp: {formatINR(metrics.totalExpense)}
            </p>
          </div>
        </div>

        {/* 5. Active Orders / Low Stock - Ocean Teal */}
        <button
          type="button"
          onClick={() => onNavigate('order-khata')}
          className="group col-span-2 flex flex-row items-center justify-between rounded-[14px] bg-gradient-to-br from-[#06B6D4] to-[#0891B2] p-3.5 text-left text-white shadow-md shadow-cyan-600/20 transition-transform hover:-translate-y-0.5 xl:col-span-1 xl:flex-col xl:items-stretch"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-cyan-600 shadow-sm">
              <ClipboardList className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-50">
              Orders / Stock
            </span>
          </div>
          <div className="text-right xl:mt-2.5 xl:text-left">
            <p className="font-mono text-lg font-extrabold tabular-nums tracking-tight sm:text-xl">
              {metrics.openOrders} Open
            </p>
            <p className="mt-0.5 text-[11px] text-cyan-50/90 tabular-nums">
              {metrics.lowStockProducts.length} low stock alerts
            </p>
          </div>
        </button>
      </div>

      {/* Mobile Swipeable Quick-Action Strip */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 md:hidden">
        {mobileQuickActions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.label}
              type="button"
              onClick={() => onNavigate(act.tab)}
              className="pro-card inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br ${act.color} text-white`}
              >
                <Icon className="h-3 w-3" />
              </span>
              {act.label}
            </button>
          );
        })}
      </div>

      {/* Middle 3-Column Analytical Grid */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Payment Breakdown Donut Chart */}
        <div className="pro-card flex flex-col p-4 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Payment Breakdown
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Collection mix across completed bills
              </p>
            </div>
          </div>

          <div className="relative mx-auto my-1 h-40 w-full max-w-[175px]">
            <canvas ref={donutCanvasRef} />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                Total Sales
              </span>
              <span className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatINR(metrics.totalRevenue)}
              </span>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            {paymentLegend.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${item.color}`} />
                  {item.label}
                </span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatINR(item.value)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 7-Day Sales vs Expenses Bar Chart */}
        <div className="pro-card p-4 lg:col-span-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                7-Day Sales vs Expenses
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Daily cash inflow compared with shop expenses
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="whitespace-nowrap text-[11px] font-semibold text-blue-600 hover:underline dark:text-sky-400"
            >
              Full Report
            </button>
          </div>
          <div className="relative h-52 w-full">
            <canvas ref={barCanvasRef} />
          </div>
        </div>

        {/* Low Stock & Priority Alerts Leaderboard */}
        <div className="pro-card flex flex-col p-4 lg:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Low Stock</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('suppliers')}
              className="whitespace-nowrap text-[11px] font-semibold text-blue-600 hover:underline dark:text-sky-400"
            >
              Restock
            </button>
          </div>

          {metrics.lowStockProducts.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <Package className="h-8 w-8 text-emerald-500" />
              <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                All stocked up!
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No products below alert threshold.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {metrics.lowStockProducts.slice(0, 5).map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                        BADGE_PASTELS[idx % BADGE_PASTELS.length]
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Alert ≤ {item.lowStockLevel}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-xs font-extrabold tabular-nums ${
                      item.stock === 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {item.stock} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Recent Transactions & Khata Overview with Solid Deep Navy Table Header */}
      <div className="pro-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-blue-600 dark:text-sky-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Transactions & Khata Overview
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="whitespace-nowrap text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400"
          >
            View All History
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="navy-thead">
              <tr>
                <th className="px-5 py-3.5">Invoice</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5">Mode</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Due</th>
                <th className="px-5 py-3.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {metrics.recentSales.map((s) => {
                const statusLabel =
                  s.dueAmount === 0
                    ? 'Paid'
                    : s.amountPaid > 0
                      ? 'Partial'
                      : 'Udhar';
                const statusClass =
                  statusLabel === 'Paid'
                    ? 'text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : statusLabel === 'Partial'
                      ? 'text-amber-700 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'text-rose-700 bg-rose-50 dark:bg-rose-500/15 dark:text-rose-300';

                return (
                  <tr
                    key={s.id}
                    className="transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/50"
                  >
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {s.invoiceNo}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                      {s.customerName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {formatShortDate(s.date)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {s.paymentMode}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusClass}`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums">
                      {s.dueAmount > 0 ? (
                        <span className="text-rose-600 dark:text-rose-400">
                          {formatINR(s.dueAmount)}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {formatINR(s.grandTotal)}
                    </td>
                  </tr>
                );
              })}
              {metrics.recentSales.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No sales recorded yet. Tap New Sale to create your first bill.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
