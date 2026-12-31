import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Edit2,
  History,
  IndianRupee,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { KpiCard } from '../KpiCard';
import type { Customer, Sale, Settings } from '../../types/pos';
import {
  buildWhatsAppLink,
  formatDateTime,
  formatINR,
  generateId,
  toDateInputValue,
} from '../../lib/format';
import { Modal } from '../Modal';

interface CustomersModuleProps {
  customers: Customer[];
  sales: Sale[];
  settings: Settings;
  onSaveCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string) => void;
}

const emptyCustomer = (): Customer => ({
  id: '',
  name: '',
  phone: '',
  address: '',
  gstin: '',
  totalSpent: 0,
  dueBalance: 0,
  createdAt: toDateInputValue(),
});

export function CustomersModule({
  customers,
  sales,
  settings,
  onSaveCustomer,
  onDeleteCustomer,
}: CustomersModuleProps) {
  const [search, setSearch] = useState('');
  const [dueOnly, setDueOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer>(emptyCustomer());
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (dueOnly && c.dueBalance <= 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.address.toLowerCase().includes(q)
      );
    });
  }, [customers, search, dueOnly]);

  const totals = useMemo(
    () => ({
      count: customers.length,
      spent: customers.reduce((sum, c) => sum + c.totalSpent, 0),
      due: customers.reduce((sum, c) => sum + Math.max(0, c.dueBalance), 0),
    }),
    [customers]
  );

  const customerSales = useMemo(() => {
    if (!historyCustomer) return [];
    return sales.filter((s) => s.customerId === historyCustomer.id);
  }, [sales, historyCustomer]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.name.trim() || !editing.phone.trim()) return;
    onSaveCustomer({
      ...editing,
      id: editing.id || generateId('CUST'),
      name: editing.name.trim(),
      phone: editing.phone.trim(),
      address: editing.address.trim(),
      gstin: editing.gstin.trim().toUpperCase(),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <KpiCard tone="blue" icon={Users} label="Total Customers" value={totals.count} />
        <KpiCard
          tone="emerald"
          icon={IndianRupee}
          label="Lifetime Purchases"
          value={formatINR(totals.spent)}
        />
        <KpiCard
          tone="rose"
          icon={AlertCircle}
          label="Total Due Balance"
          value={formatINR(totals.due)}
          action={
            <button
              type="button"
              onClick={() => {
                setEditing(emptyCustomer());
                setModalOpen(true);
              }}
              className="inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-white px-2 text-[9px] font-bold text-rose-600 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-rose-50 sm:h-9 sm:gap-1.5 sm:rounded-lg sm:px-3.5 sm:text-xs"
            >
              <Plus className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
              Add Customer
            </button>
          }
        />
      </div>

      <div className="pro-card overflow-hidden">
        <div className="flex flex-row items-center gap-2 border-b border-slate-200 p-2.5 sm:gap-3 sm:p-4 dark:border-slate-800">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 sm:left-3 sm:h-4 sm:w-4" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, or address..."
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs outline-none focus:border-blue-500 sm:h-9 sm:pl-9 sm:pr-3 sm:text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="button"
            onClick={() => setDueOnly((v) => !v)}
            className={`h-8 shrink-0 whitespace-nowrap rounded-lg border px-2 text-[10px] font-medium transition-colors sm:h-9 sm:px-3 sm:text-xs ${
              dueOnly
                ? 'border-red-500 bg-red-500/15 text-red-700 dark:text-red-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <span className="sm:hidden">Due Only</span>
            <span className="hidden sm:inline">Due Balance Only</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="navy-thead">
                <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3 text-right">Total Spent</th>
                <th className="px-4 py-3 text-right">Due Balance</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((c) => {
                const reminderText =
                  c.dueBalance > 0
                    ? `Namaste ${c.name}, gentle reminder from ${settings.shopName}. Your pending balance is ${formatINR(c.dueBalance, true)}. Kindly clear it at your convenience. Thank you!`
                    : `Namaste ${c.name}, thank you for shopping with ${settings.shopName}!`;
                return (
                  <tr
                    key={c.id}
                    className="transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{c.name}</p>
                      {c.gstin && (
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          GSTIN: {c.gstin}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {c.phone}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {c.address || '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                      {formatINR(c.totalSpent)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {c.dueBalance > 0 ? (
                        <span className="text-red-600 dark:text-red-400">
                          {formatINR(c.dueBalance)}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">Settled</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <a
                          href={buildWhatsAppLink(c.phone, reminderText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Send WhatsApp reminder"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">WhatsApp</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setHistoryCustomer(c)}
                          title="Purchase history"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing({ ...c });
                            setModalOpen(true);
                          }}
                          aria-label="Edit customer"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteId(c.id)}
                          aria-label="Delete customer"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    <UserPlus className="mx-auto mb-2 h-7 w-7 text-slate-400" />
                    No customers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing.id ? 'Edit Customer' : 'Add Customer'}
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
              form="customer-form"
              className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Save Customer
            </button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleSave} className="space-y-3">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Full Name *
            <input
              required
              type="text"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Phone Number *
              <input
                required
                type="tel"
                value={editing.phone}
                onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                placeholder="9830012345"
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              GSTIN (Optional)
              <input
                type="text"
                value={editing.gstin}
                onChange={(e) => setEditing({ ...editing, gstin: e.target.value })}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm uppercase outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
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

      {/* Customer Purchase History */}
      <Modal
        open={historyCustomer !== null}
        onClose={() => setHistoryCustomer(null)}
        title={historyCustomer ? `${historyCustomer.name} — Purchase History` : 'History'}
        subtitle={
          historyCustomer
            ? `Phone: ${historyCustomer.phone} · Due: ${formatINR(historyCustomer.dueBalance)}`
            : ''
        }
        size="lg"
      >
        {customerSales.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No bills linked to this customer yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {customerSales.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div>
                  <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {s.invoiceNo}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(s.date)} · {s.items.length} items · {s.paymentMode}
                  </p>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    {formatINR(s.grandTotal, true)}
                  </p>
                  {s.dueAmount > 0 && (
                    <p className="text-red-600 dark:text-red-400">
                      Due {formatINR(s.dueAmount, true)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title="Delete Customer?"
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
                if (deleteId) onDeleteCustomer(deleteId);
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
          Remove this customer from the directory? Existing invoices remain saved.
        </p>
      </Modal>
    </div>
  );
}
