import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  MessageCircle,
  Printer,
  Search,
  Users,
} from 'lucide-react';
import { KpiCard } from '../KpiCard';
import type { Customer, KhataEntry, Settings } from '../../types/pos';
import {
  buildWhatsAppLink,
  formatDateTime,
  formatINR,
  generateId,
  isSameDay,
  toDateInputValue,
} from '../../lib/format';
import { Modal } from '../Modal';

interface PosKhataModuleProps {
  customers: Customer[];
  khata: KhataEntry[];
  settings: Settings;
  onAddKhataEntry: (entry: KhataEntry) => void;
  onPrintStatement: (customer: Customer, entries: KhataEntry[]) => void;
}

export function PosKhataModule({
  customers,
  khata,
  settings,
  onAddKhataEntry,
  onPrintStatement,
}: PosKhataModuleProps) {
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [entryModal, setEntryModal] = useState<{
    open: boolean;
    type: 'CREDIT' | 'DEBIT';
    customerId: string;
  }>({ open: false, type: 'CREDIT', customerId: '' });
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [note, setNote] = useState('');

  const todayYmd = toDateInputValue();

  const summary = useMemo(() => {
    const totalReceivable = customers.reduce((sum, c) => sum + Math.max(0, c.dueBalance), 0);
    const collectedToday = khata
      .filter((k) => k.type === 'CREDIT' && isSameDay(k.date, todayYmd))
      .reduce((sum, k) => sum + k.amount, 0);
    const activeDueCustomers = customers.filter((c) => c.dueBalance > 0).length;
    return { totalReceivable, collectedToday, activeDueCustomers };
  }, [customers, khata, todayYmd]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...customers]
      .sort((a, b) => b.dueBalance - a.dueBalance)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q));
  }, [customers, search]);

  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const ledgerEntries = useMemo(() => {
    const list = selectedCustomerId
      ? khata.filter((k) => k.customerId === selectedCustomerId)
      : khata;
    return [...list].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [khata, selectedCustomerId]);

  const openEntryModal = (type: 'CREDIT' | 'DEBIT', customerId = '') => {
    const targetId = customerId || selectedCustomerId || customers[0]?.id || '';
    const cust = customers.find((c) => c.id === targetId);
    setEntryModal({ open: true, type, customerId: targetId });
    setAmount(type === 'CREDIT' && cust && cust.dueBalance > 0 ? String(cust.dueBalance) : '');
    setPaymentMode(type === 'CREDIT' ? 'Cash' : 'Credit/Due');
    setNote(type === 'CREDIT' ? 'Jama payment received' : 'Credit given (Udhar)');
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === entryModal.customerId);
    const num = Number(amount) || 0;
    if (!cust || num <= 0) return;

    onAddKhataEntry({
      id: generateId('KH'),
      customerId: cust.id,
      customerName: cust.name,
      type: entryModal.type,
      amount: num,
      paymentMode,
      note: note.trim() || (entryModal.type === 'CREDIT' ? 'Payment received' : 'Udhar entry'),
      date: new Date().toISOString(),
    });
    setEntryModal({ open: false, type: 'CREDIT', customerId: '' });
  };

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <KpiCard
          tone="rose"
          icon={BookOpen}
          label="Total Receivable (Udhar)"
          value={formatINR(summary.totalReceivable)}
          action={
            <button
              type="button"
              onClick={() => openEntryModal('DEBIT')}
              disabled={customers.length === 0}
              className="inline-flex h-6 items-center justify-center gap-0.5 whitespace-nowrap rounded-md bg-white px-2 text-[9px] font-bold text-rose-600 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-rose-50 disabled:opacity-60 sm:h-9 sm:gap-1 sm:rounded-lg sm:px-3 sm:text-xs"
            >
              <ArrowUpRight className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
              Give Udhar
            </button>
          }
        />
        <KpiCard
          tone="emerald"
          icon={ArrowDownLeft}
          label="Collected Today (Jama)"
          value={formatINR(summary.collectedToday)}
          action={
            <button
              type="button"
              onClick={() => openEntryModal('CREDIT')}
              disabled={customers.length === 0}
              className="inline-flex h-6 items-center justify-center gap-0.5 whitespace-nowrap rounded-md bg-white px-2 text-[9px] font-bold text-emerald-600 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-emerald-50 disabled:opacity-60 sm:h-9 sm:gap-1 sm:rounded-lg sm:px-3 sm:text-xs"
            >
              <ArrowDownLeft className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
              Receive Jama
            </button>
          }
        />
        <KpiCard
          tone="violet"
          icon={Users}
          label="Pending Due Accounts"
          value={summary.activeDueCustomers}
        />
      </div>

      {/* Two-pane ledger */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Customer list */}
        <div className="flex flex-col pro-card overflow-hidden lg:col-span-5">
          <div className="border-b border-slate-200 p-3 dark:border-slate-800">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            <button
              type="button"
              onClick={() => setSelectedCustomerId('')}
              className={`flex w-full items-center justify-between px-4 py-3 text-left transition-colors ${
                selectedCustomerId === ''
                  ? 'bg-blue-50 dark:bg-blue-950/35'
                  : 'hover:bg-blue-50/40 dark:hover:bg-slate-800/50'
              }`}
            >
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                All Customers Ledger
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {khata.length} entries
              </span>
            </button>

            {filteredCustomers.map((c) => {
              const selected = selectedCustomerId === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCustomerId(c.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setSelectedCustomerId(c.id)}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors ${
                    selected
                      ? 'bg-blue-50 dark:bg-blue-950/35'
                      : 'hover:bg-blue-50/40 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {c.name}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">{c.phone}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-mono text-sm font-bold tabular-nums ${
                        c.dueBalance > 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {c.dueBalance > 0 ? formatINR(c.dueBalance) : 'Settled'}
                    </p>
                    {c.dueBalance > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEntryModal('CREDIT', c.id);
                        }}
                        className="mt-0.5 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Receive Jama
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ledger timeline */}
        <div className="pro-card overflow-hidden lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {activeCustomer ? `${activeCustomer.name} Statement` : 'All Khata Transactions'}
              </h3>
              {activeCustomer && (
                <p className="text-xs text-slate-500 tabular-nums">
                  Current Due: {formatINR(activeCustomer.dueBalance, true)}
                </p>
              )}
            </div>

            {activeCustomer && (
              <div className="flex items-center gap-2">
                <a
                  href={buildWhatsAppLink(
                    activeCustomer.phone,
                    `Namaste ${activeCustomer.name}, reminder from ${settings.shopName}. Your Khata balance due is ${formatINR(activeCustomer.dueBalance, true)}. Thank you!`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-emerald-200 px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => onPrintStatement(activeCustomer, ledgerEntries)}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="navy-thead">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  {!activeCustomer && <th className="px-4 py-2.5 font-medium">Customer</th>}
                  <th className="px-4 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Details</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {ledgerEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                      {formatDateTime(entry.date)}
                    </td>
                    {!activeCustomer && (
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        {entry.customerName}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-4 py-2.5 font-semibold">
                      <span
                        className={
                          entry.type === 'DEBIT'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {entry.type === 'DEBIT' ? 'Udhar (Debit)' : 'Jama (Credit)'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                      <p>{entry.note}</p>
                      <p className="text-[11px] text-slate-400">
                        {entry.paymentMode}
                        {entry.invoiceId ? ` · ${entry.invoiceId}` : ''}
                      </p>
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums ${
                        entry.type === 'DEBIT'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {entry.type === 'DEBIT' ? '+' : '-'}
                      {formatINR(entry.amount, true)}
                    </td>
                  </tr>
                ))}
                {ledgerEntries.length === 0 && (
                  <tr>
                    <td
                      colSpan={activeCustomer ? 4 : 5}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No ledger entries recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Khata Entry Modal */}
      <Modal
        open={entryModal.open}
        onClose={() => setEntryModal({ open: false, type: 'CREDIT', customerId: '' })}
        title={
          entryModal.type === 'CREDIT' ? 'Receive Payment (Jama)' : 'Give Credit (Udhar / Debit)'
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEntryModal({ open: false, type: 'CREDIT', customerId: '' })}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="khata-form"
              className={`h-9 rounded-lg px-4 text-xs font-semibold text-white ${
                entryModal.type === 'CREDIT'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              Save Entry
            </button>
          </>
        }
      >
        <form id="khata-form" onSubmit={handleSubmitEntry} className="space-y-3">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Customer *
            <select
              required
              value={entryModal.customerId}
              onChange={(e) => setEntryModal({ ...entryModal, customerId: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Due: {formatINR(c.dueBalance)})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Amount (₹) *
            <input
              required
              type="number"
              min={1}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Payment Mode
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
              <option value="Credit/Due">Credit/Due</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Note
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
        </form>
      </Modal>
    </div>
  );
}
