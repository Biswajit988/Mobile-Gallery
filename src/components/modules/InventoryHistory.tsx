import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit2,
  IndianRupee,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { Product, Sale, Settings } from '../../types/pos';
import { formatDateTime, formatINR, generateId } from '../../lib/format';
import { KpiCard } from '../KpiCard';
import { Modal } from '../Modal';
import { ReceiptPreview } from '../ReceiptPreview';

interface InventoryHistoryProps {
  products: Product[];
  sales: Sale[];
  settings: Settings;
  initialTab?: 'inventory' | 'history';
  onTabChange?: (tab: 'inventory' | 'history') => void;
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onRefundSale: (saleId: string) => void;
  onPrintSale: (sale: Sale) => void;
}

const emptyProduct = (defaultGst: number): Product => ({
  id: '',
  sku: '',
  name: '',
  category: 'General',
  costPrice: 0,
  salePrice: 0,
  gstRate: defaultGst,
  stock: 0,
  lowStockLevel: 5,
  unit: 'pcs',
});

export function InventoryHistory({
  products,
  sales,
  settings,
  initialTab = 'inventory',
  onTabChange,
  onSaveProduct,
  onDeleteProduct,
  onRefundSale,
  onPrintSale,
}: InventoryHistoryProps) {
  const [activeTab, setActiveTab] = useState<'inventory' | 'history'>(initialTab);
  void onTabChange;

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [historySearch, setHistorySearch] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [historyFilter, setHistoryFilter] = useState('All');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product>(emptyProduct(settings.defaultGstRate));
  const [viewingSale, setViewingSale] = useState<Sale | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmRefundSale, setConfirmRefundSale] = useState<Sale | null>(null);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category))).sort()],
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (lowStockOnly && p.stock > p.lowStockLevel) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, lowStockOnly]);

  const filteredSales = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return sales.filter((s) => {
      if (historyDate && !s.date.startsWith(historyDate)) return false;
      if (historyFilter === 'Returned' && s.status !== 'Returned') return false;
      if (historyFilter === 'Completed' && s.status !== 'Completed') return false;
      if (
        historyFilter !== 'All' &&
        historyFilter !== 'Returned' &&
        historyFilter !== 'Completed' &&
        s.paymentMode !== historyFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.invoiceNo.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        (s.customerPhone || '').includes(q)
      );
    });
  }, [sales, historySearch, historyDate, historyFilter]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { All: products.length };
    for (const p of products) {
      map[p.category] = (map[p.category] || 0) + 1;
    }
    return map;
  }, [products]);

  const stockValuation = useMemo(() => {
    const costValue = products.reduce((sum, p) => sum + p.costPrice * p.stock, 0);
    const retailValue = products.reduce((sum, p) => sum + p.salePrice * p.stock, 0);
    const lowCount = products.filter((p) => p.stock <= p.lowStockLevel).length;
    return { costValue, retailValue, lowCount };
  }, [products]);

  const openAddModal = () => {
    setEditing({
      ...emptyProduct(settings.defaultGstRate),
      sku: String(890100000 + Math.floor(Math.random() * 90000)),
    });
    setProductModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditing({ ...product });
    setProductModalOpen(true);
  };

  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.name.trim() || !editing.sku.trim()) return;
    onSaveProduct({
      ...editing,
      id: editing.id || generateId('PRD'),
      name: editing.name.trim(),
      sku: editing.sku.trim(),
      category: editing.category.trim() || 'General',
    });
    setProductModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {activeTab === 'inventory' ? (
        <>
          {/* Vibrant KPI Summary Strip + Add Product action */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <KpiCard
              tone="blue"
              icon={IndianRupee}
              label="Stock Value (Cost)"
              value={formatINR(stockValuation.costValue)}
              subtext={`${products.length} total products`}
            />
            <KpiCard
              tone="emerald"
              icon={TrendingUp}
              label="Stock Value (Retail)"
              value={formatINR(stockValuation.retailValue)}
              subtext={`Margin: ${formatINR(stockValuation.retailValue - stockValuation.costValue)}`}
            />
            <KpiCard
              tone="amber"
              icon={AlertTriangle}
              label="Low Stock SKUs"
              value={stockValuation.lowCount}
              subtext={stockValuation.lowCount > 0 ? 'Needs restocking' : 'All stock healthy'}
              action={
                <button
                  type="button"
                  onClick={openAddModal}
                  className="inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-white px-2 text-[9px] font-bold text-orange-600 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-orange-50 sm:h-9 sm:gap-1.5 sm:rounded-lg sm:px-3.5 sm:text-xs"
                >
                  <Plus className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
                  Add Product
                </button>
              }
            />
          </div>

          {/* Search, category pills & filters */}
          <div className="pro-card overflow-hidden">
            <div className="space-y-2.5 border-b border-slate-200 p-2.5 sm:space-y-3 sm:p-3.5 dark:border-slate-800">
              <div className="flex flex-row items-center gap-2 sm:gap-2.5">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 sm:left-3 sm:h-4 sm:w-4" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by product name, SKU, or category..."
                    className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs outline-none focus:border-blue-500 sm:h-9 sm:pl-9 sm:pr-3 sm:text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setLowStockOnly((v) => !v)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10px] font-medium transition-colors sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs ${
                    lowStockOnly
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <AlertTriangle className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span className="sm:hidden">Low Stock</span>
                  <span className="hidden sm:inline">Low Stock Only</span>
                </button>
              </div>

              {/* Interactive Category Filter Chips */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {categories.map((c) => {
                  const active = categoryFilter === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategoryFilter(c)}
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span>{c}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-white/80 text-slate-500 dark:bg-slate-900/70 dark:text-slate-400'
                        }`}
                      >
                        {categoryCounts[c] || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="navy-thead">
                <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Cost</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">GST</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredProducts.map((p) => {
                    const isOut = p.stock <= 0;
                    const isLow = p.stock > 0 && p.stock <= p.lowStockLevel;
                    return (
                      <tr
                        key={p.id}
                        className="transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/50"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {p.sku}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {p.name}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {p.category}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatINR(p.costPrice)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatINR(p.salePrice)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {p.gstRate}%
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                          <span
                            className={
                              isOut
                                ? 'text-red-600 dark:text-red-400'
                                : isLow
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {p.stock} {p.unit || 'pcs'}
                            {isOut ? ' (Out)' : isLow ? ' (Low)' : ''}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              aria-label="Edit product"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              aria-label="Delete product"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredProducts.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                      >
                        No products match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="pro-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search invoice #, customer name, or phone..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <select
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              aria-label="Filter orders by payment or status"
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="All">All Orders ({sales.length})</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
              <option value="Split">Split</option>
              <option value="Credit/Due">Credit / Due</option>
              <option value="Completed">Completed</option>
              <option value="Returned">Returned</option>
            </select>
            <input
              type="date"
              value={historyDate}
              onChange={(e) => setHistoryDate(e.target.value)}
              aria-label="Filter invoices by date"
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
            {historyDate && (
              <button
                type="button"
                onClick={() => setHistoryDate('')}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Clear date
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="navy-thead">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Due</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredSales.map((s) => (
                  <tr
                    key={s.id}
                    className="transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {s.invoiceNo}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {formatDateTime(s.date)}
                    </td>
                    <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                      {s.customerName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {s.paymentMode}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold">
                      <span
                        className={
                          s.status === 'Returned'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {s.dueAmount > 0 && s.status !== 'Returned' ? (
                        <span className="font-semibold text-red-600 dark:text-red-400">
                          {formatINR(s.dueAmount)}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatINR(s.grandTotal, true)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingSale(s)}
                          title="View / Reprint bill"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {s.status === 'Completed' && (
                          <button
                            type="button"
                            onClick={() => setConfirmRefundSale(s)}
                            title="Process return & refund"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSales.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      No invoices match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editing.id ? 'Edit Product' : 'Add New Product'}
        subtitle="SKU/Barcode is used for instant scanning on the POS screen"
        footer={
          <>
            <button
              type="button"
              onClick={() => setProductModalOpen(false)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="product-form"
              className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Save Product
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmitProduct} className="grid grid-cols-2 gap-3">
          <label className="col-span-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            Product Name *
            <input
              required
              type="text"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            SKU / Barcode *
            <input
              required
              type="text"
              value={editing.sku}
              onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Category
            <input
              type="text"
              value={editing.category}
              onChange={(e) => setEditing({ ...editing, category: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Purchase Price (₹)
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={editing.costPrice}
              onChange={(e) => setEditing({ ...editing, costPrice: Number(e.target.value) || 0 })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Selling Price (₹)
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={editing.salePrice}
              onChange={(e) => setEditing({ ...editing, salePrice: Number(e.target.value) || 0 })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            GST %
            <select
              value={editing.gstRate}
              onChange={(e) => setEditing({ ...editing, gstRate: Number(e.target.value) })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              {[0, 5, 12, 18, 28].map((r) => (
                <option key={r} value={r}>
                  {r}%
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Unit
            <input
              type="text"
              value={editing.unit || 'pcs'}
              onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Stock Quantity
            <input
              required
              type="number"
              min={0}
              value={editing.stock}
              onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) || 0 })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Low Stock Alert Level
            <input
              type="number"
              min={0}
              value={editing.lowStockLevel}
              onChange={(e) =>
                setEditing({ ...editing, lowStockLevel: Number(e.target.value) || 0 })
              }
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
        </form>
      </Modal>

      {/* Reprint Bill Modal */}
      <Modal
        open={viewingSale !== null}
        onClose={() => setViewingSale(null)}
        title={viewingSale ? `Invoice ${viewingSale.invoiceNo}` : 'Invoice'}
        size={settings.paperSize === 'A4' ? 'xl' : 'md'}
        footer={
          viewingSale && (
            <>
              <button
                type="button"
                onClick={() => setViewingSale(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => onPrintSale(viewingSale)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Printer className="h-3.5 w-3.5" />
                Print ({settings.paperSize})
              </button>
            </>
          )
        }
      >
        {viewingSale && (
          <div className="rounded-lg bg-slate-100 p-4 dark:bg-slate-950">
            <ReceiptPreview sale={viewingSale} settings={settings} />
          </div>
        )}
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title="Delete Product?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDeleteId) onDeleteProduct(confirmDeleteId);
                setConfirmDeleteId(null);
              }}
              className="h-9 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
            >
              Delete
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          This removes the product from inventory. Past invoices will remain intact.
        </p>
      </Modal>

      {/* Refund confirmation */}
      <Modal
        open={confirmRefundSale !== null}
        onClose={() => setConfirmRefundSale(null)}
        title="Process Return & Refund?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmRefundSale(null)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmRefundSale) onRefundSale(confirmRefundSale.id);
                setConfirmRefundSale(null);
              }}
              className="h-9 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
            >
              Confirm Refund
            </button>
          </>
        }
      >
        {confirmRefundSale && (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Invoice <span className="font-mono font-semibold">{confirmRefundSale.invoiceNo}</span> (
            {formatINR(confirmRefundSale.grandTotal, true)}) will be marked Returned, item stock
            will be restored, and any pending Khata due will be reversed.
          </p>
        )}
      </Modal>
    </div>
  );
}
