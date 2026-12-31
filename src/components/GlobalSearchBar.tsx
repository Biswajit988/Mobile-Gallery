import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Package,
  Receipt,
  Search,
  Truck,
  Users,
  X,
} from 'lucide-react';
import type { NavTab, PosDatabase } from '../types/pos';
import { formatINR } from '../lib/format';

interface GlobalSearchBarProps {
  db: PosDatabase;
  onNavigate: (tab: NavTab) => void;
}

interface SearchHit {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  metric?: string;
  metricTone?: 'default' | 'due' | 'ok';
  tab: NavTab;
}

export function GlobalSearchBar({ db, onNavigate }: GlobalSearchBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Ctrl+K / Cmd+K focuses global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMobileExpanded(true);
        setOpen(true);
        window.setTimeout(() => inputRef.current?.focus(), 20);
      } else if (e.key === 'Escape') {
        setOpen(false);
        setMobileExpanded(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Click outside closes dropdown
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];

    db.pos_products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((p) => {
        hits.push({
          id: `prd-${p.id}`,
          group: 'Products',
          title: p.name,
          subtitle: `${p.sku} · ${p.category} · ${p.stock} in stock`,
          metric: formatINR(p.salePrice),
          metricTone: p.stock <= p.lowStockLevel ? 'due' : 'ok',
          tab: 'inventory',
        });
      });

    db.pos_customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.address.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((c) => {
        hits.push({
          id: `cust-${c.id}`,
          group: 'Customers',
          title: c.name,
          subtitle: `${c.phone}${c.address ? ` · ${c.address}` : ''}`,
          metric: c.dueBalance > 0 ? `Due ${formatINR(c.dueBalance)}` : 'Settled',
          metricTone: c.dueBalance > 0 ? 'due' : 'ok',
          tab: c.dueBalance > 0 ? 'pos-khata' : 'customers',
        });
      });

    db.pos_sales
      .filter(
        (s) =>
          s.invoiceNo.toLowerCase().includes(q) ||
          s.customerName.toLowerCase().includes(q) ||
          (s.customerPhone || '').includes(q)
      )
      .slice(0, 4)
      .forEach((s) => {
        hits.push({
          id: `sale-${s.id}`,
          group: 'Invoices',
          title: s.invoiceNo,
          subtitle: `${s.customerName} · ${s.paymentMode}`,
          metric: formatINR(s.grandTotal),
          metricTone: s.dueAmount > 0 ? 'due' : 'default',
          tab: 'inventory',
        });
      });

    db.pos_suppliers
      .filter(
        (s) =>
          s.company.toLowerCase().includes(q) ||
          s.contactPerson.toLowerCase().includes(q) ||
          s.phone.includes(q)
      )
      .slice(0, 3)
      .forEach((s) => {
        hits.push({
          id: `sup-${s.id}`,
          group: 'Suppliers',
          title: s.company,
          subtitle: `${s.contactPerson} · ${s.phone}`,
          metric: s.payableDue > 0 ? `Pay ${formatINR(s.payableDue)}` : 'Cleared',
          metricTone: s.payableDue > 0 ? 'due' : 'ok',
          tab: 'suppliers',
        });
      });

    db.pos_order_khata
      .filter(
        (o) =>
          o.customerName.toLowerCase().includes(q) ||
          o.orderDetails.toLowerCase().includes(q) ||
          o.phone.includes(q)
      )
      .slice(0, 3)
      .forEach((o) => {
        hits.push({
          id: `ord-${o.id}`,
          group: 'Orders',
          title: o.customerName,
          subtitle: `${o.orderDetails} · ${o.status}`,
          metric: o.balanceDue > 0 ? `Due ${formatINR(o.balanceDue)}` : 'Paid',
          metricTone: o.balanceDue > 0 ? 'due' : 'ok',
          tab: 'order-khata',
        });
      });

    return hits;
  }, [db, query]);

  const groupIcon = (group: string) => {
    switch (group) {
      case 'Products':
        return <Package className="h-4 w-4 text-blue-600 dark:text-sky-400" />;
      case 'Customers':
        return <Users className="h-4 w-4 text-violet-600 dark:text-violet-400" />;
      case 'Invoices':
        return <Receipt className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'Suppliers':
        return <Truck className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      default:
        return <ClipboardList className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />;
    }
  };

  const handleSelect = (hit: SearchHit) => {
    onNavigate(hit.tab);
    setOpen(false);
    setMobileExpanded(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative flex flex-1 items-center justify-center">
      {/* Mobile search trigger icon */}
      {!mobileExpanded && (
        <button
          type="button"
          onClick={() => {
            setMobileExpanded(true);
            setOpen(true);
            window.setTimeout(() => inputRef.current?.focus(), 30);
          }}
          aria-label="Open global search"
          className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 lg:hidden"
        >
          <Search className="h-4 w-4" />
        </button>
      )}

      {/* Search bar (always visible on desktop, overlay expanded on mobile) */}
      <div
        className={`${
          mobileExpanded
            ? 'fixed inset-x-3 top-2.5 z-50 flex'
            : 'hidden lg:flex'
        } w-full max-w-xl items-center`}
      >
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search products, customers, invoices, orders..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-20 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700/80 dark:bg-[#0b1228] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:bg-[#0f1730]"
          />

          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400 dark:border-slate-700 dark:bg-slate-900 sm:inline-block">
                Ctrl K
              </kbd>
            )}

            {mobileExpanded && (
              <button
                type="button"
                onClick={() => {
                  setMobileExpanded(false);
                  setOpen(false);
                  setQuery('');
                }}
                aria-label="Close search"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 lg:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Instant Dropdown Results */}
          {open && query.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-12 z-50 max-h-[65vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-[#131c36]">
              {results.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No results found for &ldquo;{query.trim()}&rdquo;
                </div>
              ) : (
                <div className="space-y-1">
                  {results.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => handleSelect(hit)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-blue-50/70 dark:hover:bg-slate-800/80"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-900">
                          {groupIcon(hit.group)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {hit.title}
                            </span>
                            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                              {hit.group}
                            </span>
                          </div>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {hit.subtitle}
                          </p>
                        </div>
                      </div>

                      {hit.metric && (
                        <span
                          className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                            hit.metricTone === 'due'
                              ? 'text-rose-600 dark:text-rose-400'
                              : hit.metricTone === 'ok'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {hit.metric}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
