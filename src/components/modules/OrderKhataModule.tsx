import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Edit2,
  IndianRupee,
  MessageCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { KpiCard } from '../KpiCard';
import type { OrderKhata, OrderStatus, Settings } from '../../types/pos';
import {
  buildWhatsAppLink,
  formatINR,
  formatShortDate,
  generateId,
  toDateInputValue,
} from '../../lib/format';
import { Modal } from '../Modal';

interface OrderKhataModuleProps {
  orders: OrderKhata[];
  settings: Settings;
  onSaveOrder: (order: OrderKhata) => void;
  onDeleteOrder: (id: string) => void;
  onUpdateStatus: (id: string, status: OrderStatus) => void;
  onDeliverAndCollect: (order: OrderKhata, paymentMode: 'Cash' | 'UPI' | 'Card') => void;
}

const emptyOrder = (): OrderKhata => ({
  id: '',
  customerName: '',
  phone: '',
  orderDetails: '',
  orderDate: toDateInputValue(),
  deliveryDate: toDateInputValue(),
  totalAmount: 0,
  advancePaid: 0,
  balanceDue: 0,
  status: 'Pending',
});

const statusColorClass: Record<OrderStatus, string> = {
  Pending: 'text-amber-600 dark:text-amber-400',
  'In Progress': 'text-blue-600 dark:text-blue-400',
  Ready: 'text-indigo-600 dark:text-indigo-400',
  Delivered: 'text-emerald-600 dark:text-emerald-400',
};

export function OrderKhataModule({
  orders,
  settings,
  onSaveOrder,
  onDeleteOrder,
  onUpdateStatus,
  onDeliverAndCollect,
}: OrderKhataModuleProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OrderKhata>(emptyOrder());
  const [deliverTarget, setDeliverTarget] = useState<OrderKhata | null>(null);
  const [collectMode, setCollectMode] = useState<'Cash' | 'UPI' | 'Card'>('Cash');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      statusFilter === 'All' ? orders : orders.filter((o) => o.status === statusFilter),
    [orders, statusFilter]
  );

  const stats = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'Delivered');
    return {
      activeCount: active.length,
      readyCount: orders.filter((o) => o.status === 'Ready').length,
      pendingBalance: active.reduce((sum, o) => sum + Math.max(0, o.balanceDue), 0),
    };
  }, [orders]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.customerName.trim() || !editing.orderDetails.trim()) return;
    const balanceDue = Math.max(0, editing.totalAmount - editing.advancePaid);
    onSaveOrder({
      ...editing,
      id: editing.id || generateId('ORD'),
      customerName: editing.customerName.trim(),
      phone: editing.phone.trim(),
      orderDetails: editing.orderDetails.trim(),
      balanceDue,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <KpiCard
          tone="cyan"
          icon={ClipboardList}
          label="Open Orders"
          value={stats.activeCount}
        />
        <KpiCard
          tone="indigo"
          icon={CheckCircle2}
          label="Ready for Pickup"
          value={stats.readyCount}
        />
        <KpiCard
          tone="amber"
          icon={IndianRupee}
          label="Balance Due on Delivery"
          value={formatINR(stats.pendingBalance)}
          action={
            <button
              type="button"
              onClick={() => {
                setEditing(emptyOrder());
                setModalOpen(true);
              }}
              className="inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-white px-2 text-[9px] font-bold text-orange-600 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-orange-50 sm:h-9 sm:gap-1.5 sm:rounded-lg sm:px-3.5 sm:text-xs"
            >
              <Plus className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
              New Order
            </button>
          }
        />
      </div>

      <div className="pro-card overflow-hidden">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 p-3 dark:border-slate-800">
          {(['All', 'Pending', 'In Progress', 'Ready', 'Delivered'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
                statusFilter === tab
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="navy-thead">
                <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Order Details</th>
                <th className="px-4 py-3">Delivery</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Advance</th>
                <th className="px-4 py-3 text-right">Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((o) => (
                <tr
                  key={o.id}
                  className="transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/50"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {o.customerName}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">{o.phone}</p>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                    {o.orderDetails}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {formatShortDate(o.deliveryDate)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums">
                    {formatINR(o.totalAmount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatINR(o.advancePaid)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-red-600 dark:text-red-400">
                    {o.balanceDue > 0 ? formatINR(o.balanceDue) : '-'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <select
                      value={o.status}
                      aria-label="Order status"
                      onChange={(e) => onUpdateStatus(o.id, e.target.value as OrderStatus)}
                      className={`h-8 rounded-md border border-slate-200 bg-transparent px-2 text-xs font-semibold outline-none dark:border-slate-700 ${statusColorClass[o.status]}`}
                    >
                      {(['Pending', 'In Progress', 'Ready', 'Delivered'] as OrderStatus[]).map(
                        (st) => (
                          <option
                            key={st}
                            value={st}
                            className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                          >
                            {st}
                          </option>
                        )
                      )}
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {o.status !== 'Delivered' && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeliverTarget(o);
                            setCollectMode('Cash');
                          }}
                          title="Mark Delivered & Collect Due"
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-600/25 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Deliver
                        </button>
                      )}
                      {o.phone && (
                        <a
                          href={buildWhatsAppLink(
                            o.phone,
                            `Namaste ${o.customerName}, update on your order (${o.orderDetails}) from ${settings.shopName}. Status: ${o.status}. Balance due: ${formatINR(o.balanceDue)}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Notify via WhatsApp"
                          className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditing({ ...o });
                          setModalOpen(true);
                        }}
                        aria-label="Edit order"
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(o.id)}
                        aria-label="Delete order"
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
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    No custom orders in this status.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Order Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing.id ? 'Edit Order Booking' : 'New Custom Order Booking'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="order-khata-form"
              className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Save Order
            </button>
          </>
        }
      >
        <form id="order-khata-form" onSubmit={handleSave} className="grid grid-cols-2 gap-3">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Customer Name *
            <input
              required
              type="text"
              value={editing.customerName}
              onChange={(e) => setEditing({ ...editing, customerName: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Phone
            <input
              type="tel"
              value={editing.phone}
              onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="col-span-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            Order / Service Details *
            <textarea
              required
              rows={2}
              value={editing.orderDetails}
              onChange={(e) => setEditing({ ...editing, orderDetails: e.target.value })}
              placeholder="e.g., Custom PVC Card Printing x 50 + Lamination"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Delivery Date
            <input
              type="date"
              value={editing.deliveryDate}
              onChange={(e) => setEditing({ ...editing, deliveryDate: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Status
            <select
              value={editing.status}
              onChange={(e) => setEditing({ ...editing, status: e.target.value as OrderStatus })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Ready">Ready</option>
              <option value="Delivered">Delivered</option>
            </select>
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Total Amount (₹)
            <input
              required
              type="number"
              min={0}
              value={editing.totalAmount}
              onChange={(e) => setEditing({ ...editing, totalAmount: Number(e.target.value) || 0 })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Advance Paid (₹)
            <input
              type="number"
              min={0}
              value={editing.advancePaid}
              onChange={(e) => setEditing({ ...editing, advancePaid: Number(e.target.value) || 0 })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <div className="col-span-2 flex items-center justify-between rounded-lg bg-slate-100 px-3.5 py-2.5 font-mono text-xs tabular-nums dark:bg-slate-950">
            <span>Auto-calculated Balance Due</span>
            <span className="font-bold text-red-600 dark:text-red-400">
              {formatINR(Math.max(0, editing.totalAmount - editing.advancePaid))}
            </span>
          </div>
        </form>
      </Modal>

      {/* Mark Delivered & Collect Due */}
      <Modal
        open={deliverTarget !== null}
        onClose={() => setDeliverTarget(null)}
        title="Mark Delivered & Collect Due"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeliverTarget(null)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (deliverTarget) onDeliverAndCollect(deliverTarget, collectMode);
                setDeliverTarget(null);
              }}
              className="h-9 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Confirm Delivery
            </button>
          </>
        }
      >
        {deliverTarget && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600 dark:text-slate-400">
              Deliver <span className="font-semibold text-slate-900 dark:text-slate-100">{deliverTarget.orderDetails}</span> to{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">{deliverTarget.customerName}</span> and record remaining{' '}
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {formatINR(deliverTarget.balanceDue)}
              </span>{' '}
              into Today&apos;s Sales.
            </p>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Collection Mode
              <select
                value={collectMode}
                onChange={(e) => setCollectMode(e.target.value as 'Cash' | 'UPI' | 'Card')}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
              </select>
            </label>
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title="Delete Order?"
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
                if (deleteId) onDeleteOrder(deleteId);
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
          Remove this custom order booking permanently?
        </p>
      </Modal>
    </div>
  );
}
