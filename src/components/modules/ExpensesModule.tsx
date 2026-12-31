import { useMemo, useState } from 'react';
import { CalendarDays, Plus, Trash2, Wallet } from 'lucide-react';
import type { Expense, ExpenseCategory } from '../../types/pos';
import { formatINR, formatShortDate, generateId, toDateInputValue } from '../../lib/format';
import { KpiCard } from '../KpiCard';
import { Modal } from '../Modal';

interface ExpensesModuleProps {
  expenses: Expense[];
  onAddExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'Rent',
  'Electricity',
  'Staff',
  'Internet',
  'Tea/Misc',
  'Maintenance',
  'Purchase',
];

export function ExpensesModule({
  expenses,
  onAddExpense,
  onDeleteExpense,
}: ExpensesModuleProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | ExpenseCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [date, setDate] = useState(toDateInputValue());
  const [category, setCategory] = useState<ExpenseCategory>('Tea/Misc');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Card'>('Cash');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');

  const todayYmd = toDateInputValue();
  const currentMonth = todayYmd.slice(0, 7);

  const stats = useMemo(() => {
    const todayTotal = expenses
      .filter((e) => e.date === todayYmd)
      .reduce((sum, e) => sum + e.amount, 0);
    const monthTotal = expenses
      .filter((e) => e.date.startsWith(currentMonth))
      .reduce((sum, e) => sum + e.amount, 0);
    const allTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
    return { todayTotal, monthTotal, allTotal };
  }, [expenses, todayYmd, currentMonth]);

  const filtered = useMemo(
    () =>
      [...expenses]
        .sort((a, b) => b.date.localeCompare(a.date))
        .filter((e) => categoryFilter === 'All' || e.category === categoryFilter),
    [expenses, categoryFilter]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount) || 0;
    if (num <= 0) return;
    onAddExpense({
      id: generateId('EXP'),
      date,
      category,
      paymentMode,
      amount: num,
      notes: notes.trim() || category,
    });
    setAmount('');
    setNotes('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <KpiCard
          tone="rose"
          icon={Wallet}
          label="Today's Total Expense"
          value={formatINR(stats.todayTotal)}
        />
        <KpiCard
          tone="amber"
          icon={CalendarDays}
          label="This Month's Total"
          value={formatINR(stats.monthTotal)}
        />
        <KpiCard
          tone="violet"
          icon={Wallet}
          label="All Logged Expenses"
          value={formatINR(stats.allTotal)}
          action={
            <button
              type="button"
              onClick={() => {
                setDate(toDateInputValue());
                setModalOpen(true);
              }}
              className="inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-white px-2 text-[9px] font-bold text-violet-600 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-violet-50 sm:h-9 sm:gap-1.5 sm:rounded-lg sm:px-3.5 sm:text-xs"
            >
              <Plus className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
              Add Expense
            </button>
          }
        />
      </div>

      <div className="pro-card overflow-hidden">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 p-3 dark:border-slate-800">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                categoryFilter === cat
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="navy-thead">
                <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Payment Mode</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((exp) => (
                <tr key={exp.id} className="hover:bg-blue-50/40 dark:hover:bg-slate-800/50">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {formatShortDate(exp.date)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {exp.category}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {exp.paymentMode}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                    {exp.notes}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-red-600 dark:text-red-400">
                    {formatINR(exp.amount, true)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(exp.id)}
                      aria-label="Delete expense"
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    No expenses logged for this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Daily Expense"
        size="sm"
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
              form="expense-form"
              className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Save Expense
            </button>
          </>
        }
      >
        <form id="expense-form" onSubmit={handleAdd} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Date
              <input
                required
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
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
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Payment Mode
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as 'Cash' | 'UPI' | 'Card')}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
              </select>
            </label>
          </div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Notes
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Shop electricity bill, staff tea..."
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
        </form>
      </Modal>
    </div>
  );
}
