import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Barcode,
  Building2,
  Cake,
  Calculator,
  CalendarDays,
  Camera,
  Check,
  CheckSquare,
  CircleDollarSign,
  Copy,
  ExternalLink,
  FileText,
  IdCard,
  Layers,
  Maximize2,
  Minus,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Ruler,
  ScanLine,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { Product, Sale, Settings, ShopNote } from '../../types/pos';
import { formatINR, generateId, isSameDay, toDateInputValue } from '../../lib/format';
import { loadCashTally, saveCashTally } from '../../lib/db';
import { BarcodeSvg } from '../BarcodeSvg';
import {
  AgeCalculatorTool,
  BanglaCalendarTool,
  PropertyTaxTool,
  RetailCalculatorTool,
  UnitConverterTool,
} from './utility/RetailAndCalculators';
import {
  DirectPrintKioskTool,
  DocumentScannerTool,
  IdPrintStudioTool,
  PdfJpegConverterTool,
  PhotoSignResizerTool,
  PracticalFrontPageTool,
  ShopPayTool,
} from './utility/StudioAndPrintTools';
import { PhotoStudioWorkstation } from './utility/PhotoStudioWorkstation';

interface UtilityModuleProps {
  products: Product[];
  sales: Sale[];
  notes: ShopNote[];
  settings: Settings;
  onAddNote: (note: ShopNote) => void;
  onToggleNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onPrintBarcodes: (product: Product, quantity: number) => void;
}

type UtilityToolId =
  | 'cash'
  | 'retail-calc'
  | 'barcode'
  | 'unit-conv'
  | 'photo-studio'
  | 'id-studio'
  | 'photo-resizer'
  | 'doc-scanner'
  | 'pdf-jpeg'
  | 'shop-pay'
  | 'print-kiosk'
  | 'bangla-cal'
  | 'age-calc'
  | 'front-page'
  | 'property-tax'
  | 'notes';

interface ToolCardMeta {
  id: UtilityToolId;
  title: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
  accentBar: string;
  iconBox: string;
  iconColor: string;
  openColor: string;
}

const UTILITY_TOOLS: ToolCardMeta[] = [
  {
    id: 'cash',
    title: 'Cash Denomination',
    subtitle: 'Indian currency drawer tally reconciled against today’s cash sales',
    icon: Banknote,
    accentBar: 'bg-emerald-500',
    iconBox: 'bg-emerald-500/12 dark:bg-emerald-500/18',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    openColor: 'text-emerald-500/80 dark:text-emerald-400/80',
  },
  {
    id: 'retail-calc',
    title: 'Retail Calculator',
    subtitle: 'Margin, discount, GST inclusive/exclusive pricing & quick keypad',
    icon: Calculator,
    accentBar: 'bg-blue-500',
    iconBox: 'bg-blue-500/12 dark:bg-blue-500/18',
    iconColor: 'text-blue-600 dark:text-blue-400',
    openColor: 'text-blue-500/80 dark:text-blue-400/80',
  },
  {
    id: 'barcode',
    title: 'Barcode & Labels',
    subtitle: 'Generate and print JsBarcode sticker sheets for inventory items',
    icon: Barcode,
    accentBar: 'bg-violet-500',
    iconBox: 'bg-violet-500/12 dark:bg-violet-500/18',
    iconColor: 'text-violet-600 dark:text-violet-400',
    openColor: 'text-violet-500/80 dark:text-violet-400/80',
  },
  {
    id: 'unit-conv',
    title: 'Unit Converter',
    subtitle: 'Weight, length, land area (Katha/Bigha/Decimal), volume & data',
    icon: Ruler,
    accentBar: 'bg-orange-500',
    iconBox: 'bg-orange-500/12 dark:bg-orange-500/18',
    iconColor: 'text-orange-600 dark:text-orange-400',
    openColor: 'text-orange-500/80 dark:text-orange-400/80',
  },
  {
    id: 'photo-studio',
    title: 'Photo Studio Lab',
    subtitle: 'Create printable passport-size photo sheets with brightness & contrast',
    icon: Camera,
    accentBar: 'bg-sky-500',
    iconBox: 'bg-sky-500/12 dark:bg-sky-500/18',
    iconColor: 'text-sky-600 dark:text-sky-400',
    openColor: 'text-sky-500/80 dark:text-sky-400/80',
  },
  {
    id: 'id-studio',
    title: 'ID Print Studio',
    subtitle: 'Front & back PVC card layout (85.6 × 54mm) ready for A4 printing',
    icon: IdCard,
    accentBar: 'bg-indigo-500',
    iconBox: 'bg-indigo-500/12 dark:bg-indigo-500/18',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    openColor: 'text-indigo-500/80 dark:text-indigo-400/80',
  },
  {
    id: 'photo-resizer',
    title: 'Photo & Sign Resizer',
    subtitle: 'Resize photos and signatures to exact pixels and target KB size',
    icon: Maximize2,
    accentBar: 'bg-purple-500',
    iconBox: 'bg-purple-500/12 dark:bg-purple-500/18',
    iconColor: 'text-purple-600 dark:text-purple-400',
    openColor: 'text-purple-500/80 dark:text-purple-400/80',
  },
  {
    id: 'doc-scanner',
    title: 'Smart Document Scanner',
    subtitle: 'Enhance uploaded documents with Magic Color, B&W, rotate & print',
    icon: ScanLine,
    accentBar: 'bg-emerald-500',
    iconBox: 'bg-emerald-500/12 dark:bg-emerald-500/18',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    openColor: 'text-emerald-500/80 dark:text-emerald-400/80',
  },
  {
    id: 'pdf-jpeg',
    title: 'PDF & JPEG Converter',
    subtitle: 'Convert images to compressed JPEGs or combine into a single PDF',
    icon: ArrowLeftRight,
    accentBar: 'bg-orange-500',
    iconBox: 'bg-orange-500/12 dark:bg-orange-500/18',
    iconColor: 'text-orange-600 dark:text-orange-400',
    openColor: 'text-orange-500/80 dark:text-orange-400/80',
  },
  {
    id: 'shop-pay',
    title: 'Shop Pay',
    subtitle: 'Generate a scannable UPI QR code standee with optional amount',
    icon: QrCode,
    accentBar: 'bg-violet-500',
    iconBox: 'bg-violet-500/12 dark:bg-violet-500/18',
    iconColor: 'text-violet-600 dark:text-violet-400',
    openColor: 'text-violet-500/80 dark:text-violet-400/80',
  },
  {
    id: 'print-kiosk',
    title: 'Direct Print Kiosk',
    subtitle: 'Instant counter print station for quick notices or customer images',
    icon: Printer,
    accentBar: 'bg-pink-500',
    iconBox: 'bg-pink-500/12 dark:bg-pink-500/18',
    iconColor: 'text-pink-600 dark:text-pink-400',
    openColor: 'text-pink-500/80 dark:text-pink-400/80',
  },
  {
    id: 'bangla-cal',
    title: 'Bangla Calendar',
    subtitle: 'Gregorian to Bengali Bangabda date converter with season & month view',
    icon: CalendarDays,
    accentBar: 'bg-teal-500',
    iconBox: 'bg-teal-500/12 dark:bg-teal-500/18',
    iconColor: 'text-teal-600 dark:text-teal-400',
    openColor: 'text-teal-500/80 dark:text-teal-400/80',
  },
  {
    id: 'age-calc',
    title: 'Age Calculator',
    subtitle: 'Exact age in years, months, days plus next birthday countdown',
    icon: Cake,
    accentBar: 'bg-amber-500',
    iconBox: 'bg-amber-500/12 dark:bg-amber-500/18',
    iconColor: 'text-amber-600 dark:text-amber-400',
    openColor: 'text-amber-500/80 dark:text-amber-400/80',
  },
  {
    id: 'front-page',
    title: 'Practical Front Page',
    subtitle: 'Customizable A4 school & college lab cover page builder',
    icon: FileText,
    accentBar: 'bg-sky-500',
    iconBox: 'bg-sky-500/12 dark:bg-sky-500/18',
    iconColor: 'text-sky-600 dark:text-sky-400',
    openColor: 'text-sky-500/80 dark:text-sky-400/80',
  },
  {
    id: 'property-tax',
    title: 'Property Tax',
    subtitle: 'Annual valuation, rebate, surcharge & quarterly tax estimator',
    icon: Building2,
    accentBar: 'bg-cyan-500',
    iconBox: 'bg-cyan-500/12 dark:bg-cyan-500/18',
    iconColor: 'text-cyan-600 dark:text-cyan-400',
    openColor: 'text-cyan-500/80 dark:text-cyan-400/80',
  },
  {
    id: 'notes',
    title: 'Quick Shop Notes',
    subtitle: 'Daily counter checklist for restocking, callbacks & reminders',
    icon: CheckSquare,
    accentBar: 'bg-slate-500',
    iconBox: 'bg-slate-500/12 dark:bg-slate-500/20',
    iconColor: 'text-slate-600 dark:text-slate-300',
    openColor: 'text-slate-500/80 dark:text-slate-400/80',
  },
];

const DENOMINATIONS: { value: number; isNote: boolean; badgeClass: string }[] = [
  { value: 2000, isNote: true, badgeClass: 'bg-pink-100 text-pink-700' },
  { value: 500, isNote: true, badgeClass: 'bg-emerald-100 text-emerald-700' },
  { value: 200, isNote: true, badgeClass: 'bg-orange-100 text-orange-700' },
  { value: 100, isNote: true, badgeClass: 'bg-indigo-100 text-indigo-700' },
  { value: 50, isNote: true, badgeClass: 'bg-sky-100 text-sky-700' },
  { value: 20, isNote: true, badgeClass: 'bg-amber-100 text-amber-700' },
  { value: 10, isNote: true, badgeClass: 'bg-yellow-100 text-yellow-800' },
  { value: 5, isNote: false, badgeClass: 'bg-slate-100 text-slate-700' },
  { value: 2, isNote: false, badgeClass: 'bg-slate-100 text-slate-700' },
  { value: 1, isNote: false, badgeClass: 'bg-slate-100 text-slate-700' },
];

export function UtilityModule({
  products,
  sales,
  notes,
  settings,
  onAddNote,
  onToggleNote,
  onDeleteNote,
  onPrintBarcodes,
}: UtilityModuleProps) {
  const [activeTool, setActiveTool] = useState<UtilityToolId | null>(null);
  const [toolQuery, setToolQuery] = useState('');
  const [copiedBreakdown, setCopiedBreakdown] = useState(false);

  // Cash Denomination state
  const [counts, setCounts] = useState<Record<number, number>>(() => loadCashTally().counts);

  // Barcode state
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id || '');
  const [labelQty, setLabelQty] = useState(12);

  // Notes state
  const [newNoteText, setNewNoteText] = useState('');

  // Close active tool popup on Escape key
  useEffect(() => {
    if (!activeTool) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveTool(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool]);

  const todayYmd = toDateInputValue();

  const todayCashSales = useMemo(
    () =>
      sales
        .filter((s) => s.status === 'Completed' && isSameDay(s.date, todayYmd))
        .reduce((sum, s) => sum + s.cashPaid, 0),
    [sales, todayYmd]
  );

  const grandCashTotal = useMemo(
    () => DENOMINATIONS.reduce((sum, d) => sum + d.value * (counts[d.value] || 0), 0),
    [counts]
  );

  const totalPieces = useMemo(
    () => DENOMINATIONS.reduce((sum, d) => sum + (counts[d.value] || 0), 0),
    [counts]
  );

  const difference = grandCashTotal - todayCashSales;

  const setDenomCount = (denom: number, val: number) => {
    const clean = Math.max(0, Math.floor(val || 0));
    const next = { ...counts, [denom]: clean };
    setCounts(next);
    saveCashTally({ counts: next, updatedAt: new Date().toISOString() });
  };

  const updateCount = (denom: number, raw: string) => {
    setDenomCount(denom, Number(raw) || 0);
  };

  const adjustCount = (denom: number, delta: number) => {
    setDenomCount(denom, (counts[denom] || 0) + delta);
  };

  const resetTally = () => {
    const empty: Record<number, number> = {};
    for (const d of DENOMINATIONS) empty[d.value] = 0;
    setCounts(empty);
    saveCashTally({ counts: empty, updatedAt: new Date().toISOString() });
  };

  const handleCopyBreakdown = async () => {
    const lines = [
      `${settings.shopName} - Cash Denomination Counter`,
      `Date: ${new Date().toLocaleString('en-IN')}`,
      '--------------------------------',
      ...DENOMINATIONS.filter((d) => (counts[d.value] || 0) > 0).map(
        (d) =>
          `₹${d.value} x ${counts[d.value]} = ${formatINR(d.value * (counts[d.value] || 0))}`
      ),
      '--------------------------------',
      `Total Notes / Coins: ${totalPieces}`,
      `Grand Total Cash: ${formatINR(grandCashTotal)}`,
      `Today's Cash Sales: ${formatINR(todayCashSales)}`,
      `Variance: ${difference > 0 ? '+' : ''}${formatINR(difference)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedBreakdown(true);
      window.setTimeout(() => setCopiedBreakdown(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked in iframe
    }
  };

  const selectedProduct = products.find((p) => p.id === selectedProdId) || products[0] || null;

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newNoteText.trim();
    if (!text) return;
    onAddNote({
      id: generateId('NT'),
      text,
      done: false,
      createdAt: new Date().toISOString(),
    });
    setNewNoteText('');
  };

  const filteredTools = useMemo(() => {
    const q = toolQuery.trim().toLowerCase();
    if (!q) return UTILITY_TOOLS;
    return UTILITY_TOOLS.filter(
      (t) => t.title.toLowerCase().includes(q) || t.subtitle.toLowerCase().includes(q)
    );
  }, [toolQuery]);

  const activeMeta = activeTool ? UTILITY_TOOLS.find((t) => t.id === activeTool) ?? null : null;
  const openNotesCount = notes.filter((n) => !n.done).length;

  const ActiveIcon = activeMeta?.icon ?? null;

  return (
    <>
      {/* Persistent 4-column Utility Hub Grid */}
      <div className="space-y-4">
        <div className="flex justify-end">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={toolQuery}
              onChange={(e) => setToolQuery(e.target.value)}
              placeholder="Filter utility tools..."
              aria-label="Filter utility tools"
              className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 outline-none transition-colors focus:border-blue-500 dark:border-[#1e2c52] dark:bg-[#101933] dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className="group relative flex min-h-[52px] items-center justify-between gap-2 overflow-hidden rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-left shadow-[0_4px_14px_-8px_rgba(15,23,42,0.08)] transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_20px_-10px_rgba(15,23,42,0.14)] focus:outline-none focus:ring-2 focus:ring-blue-500/40 sm:min-h-[64px] sm:gap-2.5 sm:px-3.5 sm:py-2.5 dark:border-[#1e2c52] dark:bg-[#0f1730] dark:shadow-none dark:hover:border-[#2d4278] dark:hover:bg-[#141f3f]"
              >
                <span
                  aria-hidden="true"
                  className={`absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full ${tool.accentBar}`}
                />

                <div className="flex min-w-0 items-center gap-2 pl-0.5 sm:gap-3">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform duration-150 group-hover:scale-105 sm:h-9 sm:w-9 ${tool.iconBox}`}
                  >
                    <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${tool.iconColor}`} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold leading-snug text-slate-900 sm:text-[13px] dark:text-slate-100">
                      {tool.title}
                    </p>
                    {tool.id === 'notes' && openNotesCount > 0 && (
                      <p className="text-[9px] font-medium text-slate-500 sm:text-[10px] dark:text-slate-400">
                        {openNotesCount} pending
                      </p>
                    )}
                  </div>
                </div>

                <ExternalLink
                  className={`h-3 w-3 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-3.5 sm:w-3.5 ${tool.openColor}`}
                />
              </button>
            );
          })}
        </div>

        {filteredTools.length === 0 && (
          <div className="pro-card p-10 text-center">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              No utility tools match &ldquo;{toolQuery}&rdquo;.
            </p>
          </div>
        )}
      </div>

      {/* Popup Modal for Active Tool */}
      {activeTool && activeMeta && ActiveIcon && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setActiveTool(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeMeta.title}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#1e2c52] dark:bg-[#0b1224] ${
              activeTool === 'photo-studio'
                ? 'h-[92vh] max-h-[92vh] max-w-[96vw] xl:max-w-[1380px]'
                : 'max-h-[92vh] max-w-5xl'
            }`}
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 dark:border-[#1a2644]">
              <div className="flex min-w-0 items-center gap-3">
                {activeTool !== 'photo-studio' && (
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activeMeta.iconBox}`}
                  >
                    <ActiveIcon className={`h-4 w-4 ${activeMeta.iconColor}`} />
                  </span>
                )}
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                    {activeTool === 'cash'
                      ? 'Cash Denomination Counter'
                      : activeTool === 'photo-studio'
                        ? 'Photo Studio Lab — Passport & Print Sheet Workstation'
                        : activeMeta.title}
                  </h3>
                  {activeTool !== 'cash' && activeTool !== 'photo-studio' && (
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {activeMeta.subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTool(null)}
                aria-label="Close popup"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-[#24345c] dark:bg-[#141f3a] dark:text-slate-300 dark:hover:bg-[#1b294d] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div
              className={
                activeTool === 'photo-studio'
                  ? 'min-h-0 flex-1 overflow-hidden p-0'
                  : 'flex-1 overflow-y-auto p-4 sm:p-5'
              }
            >
              {/* Built-in Tool: Redesigned Cash Denomination Counter */}
              {activeTool === 'cash' && (
                <>
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* Left Panel: Denomination Stepper Table */}
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 dark:border-[#1c2a4d] dark:bg-[#101930] lg:col-span-8">
                      <div className="grid grid-cols-[110px_24px_1fr_92px] items-center gap-2 border-b border-slate-200 px-3.5 py-2.5 text-[11px] font-semibold text-slate-500 dark:border-[#1e2d52] dark:text-slate-400 sm:grid-cols-[120px_28px_1fr_108px]">
                        <span>Denom</span>
                        <span className="text-center">×</span>
                        <span>Count (Pieces)</span>
                        <span className="text-right">Subtotal</span>
                      </div>

                      <div className="divide-y divide-slate-200/80 dark:divide-[#1a2747]">
                        {DENOMINATIONS.map((d) => {
                          const count = counts[d.value] || 0;
                          const subtotal = d.value * count;
                          return (
                            <div
                              key={d.value}
                              className="grid grid-cols-[110px_24px_1fr_92px] items-center gap-2 px-3.5 py-2 sm:grid-cols-[120px_28px_1fr_108px]"
                            >
                              <span
                                className={`inline-flex h-7 w-[92px] items-center gap-1.5 rounded-md px-2.5 font-mono text-xs font-bold tabular-nums shadow-xs ${d.badgeClass}`}
                              >
                                {d.isNote ? (
                                  <Banknote className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <CircleDollarSign className="h-3.5 w-3.5 shrink-0" />
                                )}
                                ₹{d.value}
                              </span>

                              <span className="text-center text-xs text-slate-400">×</span>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <div className="inline-flex h-8 items-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#24345c] dark:bg-[#0c1428]">
                                  <button
                                    type="button"
                                    onClick={() => adjustCount(d.value, -1)}
                                    aria-label={`Decrease ₹${d.value}`}
                                    className="flex h-full w-8 items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#192647]"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    value={count}
                                    onChange={(e) => updateCount(d.value, e.target.value)}
                                    aria-label={`Count of ₹${d.value}`}
                                    className="h-full w-14 border-x border-slate-200 bg-transparent text-center font-mono text-xs font-bold tabular-nums text-slate-900 outline-none dark:border-[#24345c] dark:text-white [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => adjustCount(d.value, 1)}
                                    aria-label={`Increase ₹${d.value}`}
                                    className="flex h-full w-8 items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#192647]"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => adjustCount(d.value, 10)}
                                  className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-[#24345c] dark:bg-[#131f3d] dark:text-slate-300 dark:hover:bg-[#1b2b54]"
                                >
                                  +10
                                </button>
                              </div>

                              <span className="text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white sm:text-sm">
                                {formatINR(subtotal)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right Panel: Grand Total + Actions */}
                    <div className="space-y-3.5 lg:col-span-4">
                      <div className="rounded-xl bg-gradient-to-br from-[#2563EB] via-[#2B59E5] to-[#1D4ED8] p-5 text-white shadow-lg shadow-blue-600/25">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                          Grand Total Cash
                        </p>
                        <p className="mt-1.5 font-mono text-3xl font-extrabold tabular-nums tracking-tight">
                          {formatINR(grandCashTotal)}
                        </p>
                        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-blue-100">
                          <Layers className="h-3.5 w-3.5" />
                          <span className="tabular-nums">{totalPieces} total notes / coins</span>
                        </div>

                        <div className="mt-3.5 space-y-1 border-t border-white/20 pt-3 text-[11px] text-blue-50">
                          <div className="flex justify-between">
                            <span>Today&apos;s Cash Sales</span>
                            <span className="font-mono font-bold tabular-nums">
                              {formatINR(todayCashSales)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>
                              {difference === 0
                                ? 'Exact Match'
                                : difference > 0
                                  ? 'Excess Cash'
                                  : 'Cash Shortage'}
                            </span>
                            <span className="font-mono font-bold tabular-nums">
                              {difference > 0 ? '+' : ''}
                              {formatINR(difference)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-[#1c2a4d] dark:bg-[#101930]">
                        <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Actions
                        </p>
                        <div className="space-y-2.5">
                          <button
                            type="button"
                            onClick={handleCopyBreakdown}
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 text-xs font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5"
                          >
                            {copiedBreakdown ? (
                              <>
                                <Check className="h-4 w-4" />
                                Copied Breakdown!
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4" />
                                Copy Breakdown
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-[#25355e] dark:bg-[#131e3a] dark:text-slate-100 dark:hover:bg-[#1b294f]"
                          >
                            <Printer className="h-4 w-4" />
                            Print Closing Slip
                          </button>

                          <button
                            type="button"
                            onClick={resetTally}
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-[#25355e] dark:bg-[#131e3a] dark:text-rose-400 dark:hover:bg-rose-950/30"
                          >
                            <RotateCcw className="h-4 w-4" />
                            Reset to Zero
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Printable Closing Slip */}
                  <div className="print-only p-6 font-mono text-xs text-black">
                    <div className="border-b border-dashed border-black pb-2 text-center">
                      <p className="text-base font-bold uppercase">{settings.shopName}</p>
                      <p className="mt-0.5">CASH CLOSING SLIP</p>
                      <p>{new Date().toLocaleString('en-IN')}</p>
                    </div>
                    <div className="space-y-1 border-b border-dashed border-black py-3">
                      {DENOMINATIONS.filter((d) => (counts[d.value] || 0) > 0).map((d) => (
                        <div key={d.value} className="flex justify-between">
                          <span>
                            ₹{d.value} × {counts[d.value]}
                          </span>
                          <span>{formatINR(d.value * (counts[d.value] || 0))}</span>
                        </div>
                      ))}
                      {totalPieces === 0 && <p className="text-center">No notes/coins counted.</p>}
                    </div>
                    <div className="space-y-1 pt-2 font-bold">
                      <div className="flex justify-between">
                        <span>Total Pieces</span>
                        <span>{totalPieces}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>GRAND TOTAL CASH</span>
                        <span>{formatINR(grandCashTotal)}</span>
                      </div>
                      <div className="flex justify-between font-normal">
                        <span>Today&apos;s Cash Sales</span>
                        <span>{formatINR(todayCashSales)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>
                          {difference === 0
                            ? 'Exact Match'
                            : difference > 0
                              ? 'Excess Cash'
                              : 'Cash Shortage'}
                        </span>
                        <span>
                          {difference > 0 ? '+' : ''}
                          {formatINR(difference)}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Built-in Tool: Barcode & Labels */}
              {activeTool === 'barcode' && (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="pro-card space-y-4 p-5 lg:col-span-4">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Label Settings
                    </h3>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Select Product
                      <select
                        value={selectedProduct?.id || ''}
                        onChange={(e) => setSelectedProdId(e.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {formatINR(p.salePrice)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Sticker Quantity (1–60)
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={labelQty}
                        onChange={(e) =>
                          setLabelQty(Math.max(1, Math.min(60, Number(e.target.value) || 1)))
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={!selectedProduct}
                      onClick={() => selectedProduct && onPrintBarcodes(selectedProduct, labelQty)}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Printer className="h-4 w-4" />
                      Print Barcode Sheet ({labelQty})
                    </button>
                  </div>

                  <div className="pro-card p-5 lg:col-span-8">
                    <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Sticker Sheet Preview
                    </h3>
                    {selectedProduct ? (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                        {Array.from({ length: Math.min(labelQty, 9) }).map((_, idx) => (
                          <div
                            key={idx}
                            className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-3 text-center text-slate-900"
                          >
                            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600">
                              {settings.shopName}
                            </p>
                            <p className="mt-0.5 line-clamp-1 text-xs font-semibold">
                              {selectedProduct.name}
                            </p>
                            <BarcodeSvg
                              value={selectedProduct.sku}
                              height={36}
                              width={1.35}
                              fontSize={10}
                              className="max-w-full"
                            />
                            <p className="font-mono text-xs font-bold tabular-nums">
                              MRP {formatINR(selectedProduct.salePrice, true)}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">
                        Add a product in Inventory to print labels.
                      </p>
                    )}
                    {labelQty > 9 && (
                      <p className="mt-3 text-xs text-slate-500">
                        Showing first 9 stickers. All {labelQty} stickers will be printed.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Built-in Tool: Quick Shop Notes */}
              {activeTool === 'notes' && (
                <div className="pro-card p-5">
                  <form onSubmit={handleAddNote} className="mb-4 flex gap-2">
                    <input
                      type="text"
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder="Write a shop reminder or to-do item..."
                      className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </form>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {notes.map((n) => (
                      <div key={n.id} className="flex items-center justify-between gap-3 py-3">
                        <button
                          type="button"
                          onClick={() => onToggleNote(n.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          {n.done ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <span
                            className={`text-sm ${
                              n.done
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {n.text}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(n.id)}
                          aria-label="Delete note"
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {notes.length === 0 && (
                      <p className="py-8 text-center text-sm text-slate-500">
                        No notes yet. Add reminders for restocking, callbacks, or daily tasks.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Calculators & Converters */}
              {activeTool === 'retail-calc' && <RetailCalculatorTool />}
              {activeTool === 'unit-conv' && <UnitConverterTool />}
              {activeTool === 'bangla-cal' && <BanglaCalendarTool />}
              {activeTool === 'age-calc' && <AgeCalculatorTool />}
              {activeTool === 'property-tax' && <PropertyTaxTool />}

              {/* Photo, Document, Print & Pay Studio Tools */}
              {activeTool === 'photo-studio' && <PhotoStudioWorkstation />}
              {activeTool === 'id-studio' && <IdPrintStudioTool />}
              {activeTool === 'photo-resizer' && <PhotoSignResizerTool />}
              {activeTool === 'doc-scanner' && <DocumentScannerTool />}
              {activeTool === 'pdf-jpeg' && <PdfJpegConverterTool />}
              {activeTool === 'shop-pay' && <ShopPayTool settings={settings} />}
              {activeTool === 'print-kiosk' && <DirectPrintKioskTool />}
              {activeTool === 'front-page' && <PracticalFrontPageTool />}
            </div>

            {/* Modal Footer */}
            {activeTool !== 'photo-studio' && (
              <div className="flex shrink-0 justify-end border-t border-slate-200 px-5 py-3 dark:border-[#1a2644]">
                <button
                  type="button"
                  onClick={() => setActiveTool(null)}
                  className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#24345c] dark:bg-[#131f3a] dark:text-slate-200 dark:hover:bg-[#1c2b52]"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
