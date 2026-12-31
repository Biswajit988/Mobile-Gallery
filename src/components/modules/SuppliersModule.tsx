import { useMemo, useState } from 'react';
import {
  Banknote,
  Edit2,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react';
import type { Product, Supplier, SupplierPurchase } from '../../types/pos';
import { formatDateTime, formatINR, generateId } from '../../lib/format';
import { KpiCard } from '../KpiCard';
import { Modal } from '../Modal';

interface SuppliersModuleProps {
  suppliers: Supplier[];
  products: Product[];
  purchases: SupplierPurchase[];
  onSaveSupplier: (supplier: Supplier) => void;
  onDeleteSupplier: (id: string) => void;
  onRecordPurchase: (purchase: SupplierPurchase) => void;
  onPaySupplier: (supplierId: string, amount: number) => void;
}

const emptySupplier = (): Supplier => ({
  id: '',
  company: '',
  contactPerson: '',
  phone: '',
  address: '',
  totalPurchased: 0,
  payableDue: 0,
});

export function SuppliersModule({
  suppliers,
  products,
  purchases,
  onSaveSupplier,
  onDeleteSupplier,
  onRecordPurchase,
  onPaySupplier,
}: SuppliersModuleProps) {
  const [search, setSearch] = useState('');
  const [supplierModal, setSupplierModal] = useState(false);
  const [editing, setEditing] = useState<Supplier>(emptySupplier());
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [purchaseModal, setPurchaseModal] = useState(false);
  const [purchaseSupplierId, setPurchaseSupplierId] = useState('');
  const [purchaseProductId, setPurchaseProductId] = useState('');
  const [purchaseQty, setPurchaseQty] = useState(10);
  const [purchaseUnitCost, setPurchaseUnitCost] = useState(0);
  const [purchasePaid, setPurchasePaid] = useState(0);
  const [purchaseMode, setPurchaseMode] = useState<'Cash' | 'UPI' | 'Bank' | 'Credit'>('Cash');
  const [purchaseNote, setPurchaseNote] = useState('');

  const [paySupplierTarget, setPaySupplierTarget] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.company.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.phone.includes(q)
    );
  }, [suppliers, search]);

  const totals = useMemo(
    () => ({
      purchased: suppliers.reduce((sum, s) => sum + s.totalPurchased, 0),
      payable: suppliers.reduce((sum, s) => sum + Math.max(0, s.payableDue), 0),
    }),
    [suppliers]
  );

  const openPurchaseModal = (defaultSupId = '') => {
    const firstProd = products[0];
    setPurchaseSupplierId(defaultSupId || suppliers[0]?.id || '');
    setPurchaseProductId(firstProd?.id || '');
    setPurchaseQty(10);
    setPurchaseUnitCost(firstProd?.costPrice || 0);
    setPurchasePaid(firstProd ? firstProd.costPrice * 10 : 0);
    setPurchaseMode('Cash');
    setPurchaseNote('');
    setPurchaseModal(true);
  };

  const purchaseTotal = Math.max(0, purchaseQty * purchaseUnitCost);
  const purchaseDue = Math.max(0, purchaseTotal - purchasePaid);

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.company.trim()) return;
    onSaveSupplier({
      ...editing,
      id: editing.id || generateId('SUP'),
      company: editing.company.trim(),
      contactPerson: editing.contactPerson.trim(),
      phone: editing.phone.trim(),
      address: editing.address.trim(),
    });
    setSupplierModal(false);
  };

  const handleRecordPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const supplier = suppliers.find((s) => s.id === purchaseSupplierId);
    const product = products.find((p) => p.id === purchaseProductId);
    if (!supplier || !product || purchaseQty <= 0) return;

    onRecordPurchase({
      id: generateId('SP'),
      supplierId: supplier.id,
      supplierName: supplier.company,
      productId: product.id,
      productName: product.name,
      qty: purchaseQty,
      unitCost: purchaseUnitCost,
      totalCost: purchaseTotal,
      paidAmount: Math.min(purchasePaid, purchaseTotal),
      dueAmount: purchaseDue,
      paymentMode: purchaseMode,
      date: new Date().toISOString(),
      note: purchaseNote.trim() || undefined,
    });
    setPurchaseModal(false);
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paySupplierTarget) return;
    const amt = Number(payAmount) || 0;
    if (amt <= 0) return;
    onPaySupplier(paySupplierTarget.id, amt);
    setPaySupplierTarget(null);
    setPayAmount('');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <KpiCard tone="indigo" icon={Truck} label="Total Suppliers" value={suppliers.length} />
        <KpiCard
          tone="cyan"
          icon={Banknote}
          label="Total Purchased"
          value={formatINR(totals.purchased)}
          action={
            <button
              type="button"
              onClick={() => openPurchaseModal()}
              disabled={suppliers.length === 0 || products.length === 0}
              className="inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-white px-2 text-[9px] font-bold text-cyan-700 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-cyan-50 disabled:opacity-60 sm:h-9 sm:gap-1.5 sm:rounded-lg sm:px-3 sm:text-xs"
            >
              <PackagePlus className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
              Purchase
            </button>
          }
        />
        <KpiCard
          tone="amber"
          icon={Wallet}
          label="Total Payable Due"
          value={formatINR(totals.payable)}
          action={
            <button
              type="button"
              onClick={() => {
                setEditing(emptySupplier());
                setSupplierModal(true);
              }}
              className="inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-white px-2 text-[9px] font-bold text-orange-600 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-orange-50 sm:h-9 sm:gap-1.5 sm:rounded-lg sm:px-3.5 sm:text-xs"
            >
              <Plus className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
              Add Supplier
            </button>
          }
        />
      </div>

      <div className="pro-card overflow-hidden">
        <div className="border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, contact person, or phone..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="navy-thead">
                <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Contact Person</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3 text-right">Total Purchased</th>
                <th className="px-4 py-3 text-right">Payable Due</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((s) => (
                <tr
                  key={s.id}
                  className="transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/50"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{s.company}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{s.address}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                    {s.contactPerson}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                    {s.phone}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                    {formatINR(s.totalPurchased)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                    {s.payableDue > 0 ? (
                      <span className="text-amber-600 dark:text-amber-400">
                        {formatINR(s.payableDue)}
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">Cleared</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openPurchaseModal(s.id)}
                        title="Record stock purchase"
                        className="rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                      >
                        + Stock
                      </button>
                      {s.payableDue > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPaySupplierTarget(s);
                            setPayAmount(String(s.payableDue));
                          }}
                          title="Record supplier payment"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          Pay
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditing({ ...s });
                          setSupplierModal(true);
                        }}
                        aria-label="Edit supplier"
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(s.id)}
                        aria-label="Delete supplier"
                        className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    No suppliers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Stock Purchases Log */}
      <div className="pro-card overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Stock Purchases
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="navy-thead">
                <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Supplier</th>
                <th className="px-4 py-2.5 font-medium">Product</th>
                <th className="px-4 py-2.5 text-right font-medium">Qty</th>
                <th className="px-4 py-2.5 text-right font-medium">Total</th>
                <th className="px-4 py-2.5 text-right font-medium">Paid</th>
                <th className="px-4 py-2.5 text-right font-medium">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {purchases.slice(0, 10).map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                    {formatDateTime(p.date)}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                    {p.supplierName}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                    {p.productName}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">+{p.qty}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                    {formatINR(p.totalCost)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatINR(p.paidAmount)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    {p.dueAmount > 0 ? formatINR(p.dueAmount) : '-'}
                  </td>
                </tr>
              ))}
              {purchases.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    No stock purchases logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Supplier Modal */}
      <Modal
        open={supplierModal}
        onClose={() => setSupplierModal(false)}
        title={editing.id ? 'Edit Supplier' : 'Add Supplier'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSupplierModal(false)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="supplier-form"
              className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Save Supplier
            </button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleSaveSupplier} className="space-y-3">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Company Name *
            <input
              required
              type="text"
              value={editing.company}
              onChange={(e) => setEditing({ ...editing, company: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Contact Person
              <input
                type="text"
                value={editing.contactPerson}
                onChange={(e) => setEditing({ ...editing, contactPerson: e.target.value })}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Phone
              <input
                type="tel"
                value={editing.phone}
                onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Address
            <textarea
              rows={2}
              value={editing.address}
              onChange={(e) => setEditing({ ...editing, address: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
        </form>
      </Modal>

      {/* Record Stock Purchase Modal */}
      <Modal
        open={purchaseModal}
        onClose={() => setPurchaseModal(false)}
        title="Record Stock Purchase"
        subtitle="Automatically increases product stock and updates supplier payable balance"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPurchaseModal(false)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="purchase-form"
              className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Save & Update Stock
            </button>
          </>
        }
      >
        <form id="purchase-form" onSubmit={handleRecordPurchase} className="grid grid-cols-2 gap-3">
          <label className="col-span-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            Supplier *
            <select
              required
              value={purchaseSupplierId}
              onChange={(e) => setPurchaseSupplierId(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.company} ({s.contactPerson})
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            Product from Inventory *
            <select
              required
              value={purchaseProductId}
              onChange={(e) => {
                const pid = e.target.value;
                setPurchaseProductId(pid);
                const prod = products.find((p) => p.id === pid);
                if (prod) {
                  setPurchaseUnitCost(prod.costPrice);
                  setPurchasePaid(prod.costPrice * purchaseQty);
                }
              }}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stock: {p.stock})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Quantity *
            <input
              required
              type="number"
              min={1}
              value={purchaseQty}
              onChange={(e) => setPurchaseQty(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Unit Purchase Cost (₹)
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={purchaseUnitCost}
              onChange={(e) => setPurchaseUnitCost(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Amount Paid (₹)
            <input
              type="number"
              min={0}
              max={purchaseTotal}
              value={purchasePaid}
              onChange={(e) => setPurchasePaid(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Payment Mode
            <select
              value={purchaseMode}
              onChange={(e) =>
                setPurchaseMode(e.target.value as 'Cash' | 'UPI' | 'Bank' | 'Credit')
              }
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank">Bank Transfer</option>
              <option value="Credit">Credit / On Due</option>
            </select>
          </label>
          <div className="col-span-2 flex items-center justify-between rounded-lg bg-slate-100 px-3.5 py-2.5 font-mono text-xs tabular-nums dark:bg-slate-950">
            <span>Total Cost: {formatINR(purchaseTotal, true)}</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">
              Due: {formatINR(purchaseDue, true)}
            </span>
          </div>
          <label className="col-span-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            Note
            <input
              type="text"
              value={purchaseNote}
              onChange={(e) => setPurchaseNote(e.target.value)}
              placeholder="Invoice / batch reference..."
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
        </form>
      </Modal>

      {/* Pay Supplier Modal */}
      <Modal
        open={paySupplierTarget !== null}
        onClose={() => setPaySupplierTarget(null)}
        title="Pay Supplier Due"
        subtitle={
          paySupplierTarget
            ? `${paySupplierTarget.company} · Payable: ${formatINR(paySupplierTarget.payableDue)}`
            : ''
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPaySupplierTarget(null)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="pay-supplier-form"
              className="h-9 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Record Payment
            </button>
          </>
        }
      >
        <form id="pay-supplier-form" onSubmit={handlePay}>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Payment Amount (₹)
            <input
              required
              type="number"
              min={1}
              max={paySupplierTarget?.payableDue || undefined}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
        </form>
      </Modal>

      {/* Delete Supplier Confirm */}
      <Modal
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title="Delete Supplier?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteId(null)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (deleteId) onDeleteSupplier(deleteId);
                setDeleteId(null);
              }}
              className="h-9 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
            >
              Delete
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Remove this supplier? Past stock purchase logs remain saved.
        </p>
      </Modal>
    </div>
  );
}
