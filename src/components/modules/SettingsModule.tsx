import { useRef, useState } from 'react';
import {
  Download,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Upload,
} from 'lucide-react';
import type { BillingMode, PaperSize, Settings } from '../../types/pos';
import { exportBackupJson, parseBackupJson } from '../../lib/db';
import { toDateInputValue } from '../../lib/format';
import { Modal } from '../Modal';

interface SettingsModuleProps {
  settings: Settings;
  onSaveSettings: (next: Settings) => void;
  onRestoreBackup: (data: Record<string, unknown>) => void;
  onResetDemoData: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
}

export function SettingsModule({
  settings,
  onSaveSettings,
  onRestoreBackup,
  onResetDemoData,
  onNotify,
}: SettingsModuleProps) {
  const [form, setForm] = useState<Settings>({ ...settings });
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      shopName: form.shopName.trim() || 'POS Management Plus',
    });
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pos-backup-${toDateInputValue()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('success', 'Backup downloaded', 'Keep this JSON file safe for recovery.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      onRestoreBackup(parsed as Record<string, unknown>);
    } catch (err) {
      onNotify(
        'error',
        'Restore failed',
        err instanceof Error ? err.message : 'Invalid JSON backup file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">

      <form onSubmit={handleSave} className="space-y-6">
        {/* Shop Profile */}
        <section className="pro-card p-5 ">
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Shop Profile
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Shop Name
              <input
                type="text"
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Tagline
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Phone Number
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              GSTIN
              <input
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm uppercase outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="sm:col-span-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              Address
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="sm:col-span-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              Receipt Footer Message
              <textarea
                rows={2}
                value={form.receiptFooter}
                onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </div>
        </section>

        {/* Billing & Appearance */}
        <section className="pro-card p-5 ">
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Billing & Display Configuration
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Billing Mode
              <select
                value={form.billingMode}
                onChange={(e) => setForm({ ...form, billingMode: e.target.value as BillingMode })}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="GST">GST Mode</option>
                <option value="Non-GST">Non-GST Mode</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Default GST %
              <select
                value={form.defaultGstRate}
                onChange={(e) => setForm({ ...form, defaultGstRate: Number(e.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              >
                {[0, 5, 12, 18, 28].map((r) => (
                  <option key={r} value={r}>
                    {r}%
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Receipt Paper Size
              <select
                value={form.paperSize}
                onChange={(e) => setForm({ ...form, paperSize: e.target.value as PaperSize })}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="58mm">58mm Thermal</option>
                <option value="80mm">80mm Thermal</option>
                <option value="A4">A4 Invoice</option>
              </select>
            </label>
            <div>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Theme</span>
              <div className="mt-1 grid h-10 grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, theme: 'dark' })}
                  className={`inline-flex items-center justify-center gap-1 rounded-md text-xs font-semibold ${
                    form.theme === 'dark'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, theme: 'light' })}
                  className={`inline-flex items-center justify-center gap-1 rounded-md text-xs font-semibold ${
                    form.theme === 'light'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  Light
                </button>
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
          </div>
        </section>
      </form>

      {/* Data Management */}
      <section className="pro-card p-5 ">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Data Management (Offline Backup & Restore)
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Export all products, sales, customers, suppliers, khata ledgers, orders, expenses, and
          settings as a single JSON file.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Download Full Backup (.json)
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            Restore Backup (.json)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestoreFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Demo Data
          </button>
        </div>
      </section>

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Demo Data?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                setResetModalOpen(false);
              }}
              className="h-9 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
            >
              Reset Everything
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          This will replace your current local data with fresh sample data. Download a JSON backup
          first if you want to keep your entries.
        </p>
      </Modal>
    </div>
  );
}
