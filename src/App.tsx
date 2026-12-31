/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState, type ComponentType } from 'react';
import {
  Archive,
  Banknote,
  BarChart3,
  BookOpen,
  Calculator,
  ClipboardList,
  Home,
  LayoutGrid,
  Moon,
  Package,
  Plus,
  ReceiptText,
  Settings as SettingsIcon,
  Sun,
  Truck,
  Users,
  Wallet,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import type {
  Customer,
  Expense,
  HeldBill,
  KhataEntry,
  NavTab,
  OrderKhata,
  OrderStatus,
  PosDatabase,
  PrintPayload,
  Product,
  Sale,
  Settings,
  ShopNote,
  Supplier,
  SupplierPurchase,
  ToastMessage,
  ToastType,
} from './types/pos';
import { createDemoSeed, loadOrSeedDatabase, saveDatabase } from './lib/db';
import { generateId, generateInvoiceNo } from './lib/format';
import { BrandLogo } from './components/BrandLogo';
import { GlobalSearchBar } from './components/GlobalSearchBar';
import { ToastContainer } from './components/Toast';
import { PrintPortal } from './components/PrintPortal';
import { HomeDashboard } from './components/modules/HomeDashboard';
import { SalesPos } from './components/modules/SalesPos';
import { InventoryHistory } from './components/modules/InventoryHistory';
import { CustomersModule } from './components/modules/CustomersModule';
import { SuppliersModule } from './components/modules/SuppliersModule';
import { PosKhataModule } from './components/modules/PosKhataModule';
import { OrderKhataModule } from './components/modules/OrderKhataModule';
import { ExpensesModule } from './components/modules/ExpensesModule';
import { UtilityModule } from './components/modules/UtilityModule';
import { ReportsModule } from './components/modules/ReportsModule';
import { SettingsModule } from './components/modules/SettingsModule';

type SidebarEntryId =
  | 'home'
  | 'sales'
  | 'products'
  | 'orders'
  | 'customers'
  | 'suppliers'
  | 'pos-khata'
  | 'order-khata'
  | 'inventory'
  | 'reports'
  | 'expenses'
  | 'utility'
  | 'settings';

interface SidebarNavItem {
  id: SidebarEntryId;
  tab: NavTab;
  label: string;
  icon: ComponentType<{ className?: string }>;
  inventorySubTab?: 'inventory' | 'history';
  badgeType?: 'pos' | 'products' | 'orders' | 'customers' | 'due' | 'open-orders';
}

const SIDEBAR_GROUPS: { title: string; items: SidebarNavItem[] }[] = [
  {
    title: 'CORE',
    items: [
      { id: 'home', tab: 'home', label: 'Dashboard', icon: LayoutGrid },
      { id: 'sales', tab: 'sales', label: 'Sales', icon: Calculator, badgeType: 'pos' },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      {
        id: 'products',
        tab: 'inventory',
        inventorySubTab: 'inventory',
        label: 'Products',
        icon: Archive,
        badgeType: 'products',
      },
      {
        id: 'orders',
        tab: 'inventory',
        inventorySubTab: 'history',
        label: 'Orders',
        icon: ReceiptText,
        badgeType: 'orders',
      },
      {
        id: 'customers',
        tab: 'customers',
        label: 'Customers',
        icon: Users,
        badgeType: 'customers',
      },
      { id: 'suppliers', tab: 'suppliers', label: 'Suppliers', icon: Truck },
      { id: 'pos-khata', tab: 'pos-khata', label: 'Khata Book', icon: BookOpen, badgeType: 'due' },
      {
        id: 'order-khata',
        tab: 'order-khata',
        label: 'Order Book',
        icon: ClipboardList,
        badgeType: 'open-orders',
      },
      {
        id: 'inventory',
        tab: 'inventory',
        inventorySubTab: 'inventory',
        label: 'Inventory',
        icon: Warehouse,
      },
      { id: 'reports', tab: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'expenses', tab: 'expenses', label: 'Expenses', icon: Banknote },
      { id: 'utility', tab: 'utility', label: 'Utilities', icon: Wrench },
    ],
  },
];

const SETTINGS_NAV_ITEM: SidebarNavItem = {
  id: 'settings',
  tab: 'settings',
  label: 'Settings',
  icon: SettingsIcon,
};

const ALL_NAV_ITEMS: SidebarNavItem[] = [
  ...SIDEBAR_GROUPS.flatMap((g) => g.items),
  SETTINGS_NAV_ITEM,
];

const MORE_SHEET_ITEMS: { id: NavTab; label: string; icon: ComponentType<{ className?: string }>; color: string }[] = [
  { id: 'inventory', label: 'Inventory', icon: Package, color: 'from-blue-500 to-indigo-600' },
  { id: 'customers', label: 'Customer', icon: Users, color: 'from-emerald-500 to-teal-600' },
  { id: 'suppliers', label: 'Supplier', icon: Truck, color: 'from-amber-500 to-orange-600' },
  { id: 'expenses', label: 'Expenses', icon: Wallet, color: 'from-rose-500 to-red-600' },
  { id: 'utility', label: 'Utility', icon: Wrench, color: 'from-cyan-500 to-sky-600' },
  { id: 'reports', label: 'Report', icon: BarChart3, color: 'from-violet-500 to-purple-600' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, color: 'from-slate-600 to-slate-800' },
];

export default function App() {
  const [db, setDb] = useState<PosDatabase>(() => loadOrSeedDatabase());
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [inventorySubTab, setInventorySubTab] = useState<'inventory' | 'history'>('inventory');
  const [activeSidebarId, setActiveSidebarId] = useState<SidebarEntryId>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pos_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [moreOpen, setMoreOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);
  const [posResetSignal, setPosResetSignal] = useState(0);
  const [posPrintSignal, setPosPrintSignal] = useState(0);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('pos_sidebar_collapsed', String(next));
      } catch {
        // noop
      }
      return next;
    });
  };

  // Sync database to localStorage
  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (db.pos_settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [db.pos_settings.theme]);

  // Sync paper size class on <body> for print.css presets
  useEffect(() => {
    document.body.classList.remove('paper-58mm', 'paper-80mm', 'paper-a4');
    const paperClass =
      db.pos_settings.paperSize === '58mm'
        ? 'paper-58mm'
        : db.pos_settings.paperSize === 'A4'
          ? 'paper-a4'
          : 'paper-80mm';
    document.body.classList.add(paperClass);
  }, [db.pos_settings.paperSize]);

  const notify = useCallback((type: ToastType, title: string, description?: string) => {
    const id = generateId('TST');
    setToasts((prev) => [...prev, { id, type, title, description }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const triggerPrint = useCallback(
    (payload: PrintPayload) => {
      document.body.classList.remove('paper-58mm', 'paper-80mm', 'paper-a4');
      const paperClass =
        db.pos_settings.paperSize === '58mm'
          ? 'paper-58mm'
          : db.pos_settings.paperSize === 'A4'
            ? 'paper-a4'
            : 'paper-80mm';
      document.body.classList.add(paperClass);
      setPrintPayload(payload);
      window.setTimeout(() => {
        window.print();
      }, 180);
    },
    [db.pos_settings.paperSize]
  );

  // Clear print payload after the print dialog closes so stale receipts don't overlap Utility prints
  useEffect(() => {
    const onAfterPrint = () => {
      setPrintPayload(null);
    };
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  // Keyboard shortcuts: F2 (New Sale), F9 (Complete & Print)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        setActiveTab('sales');
        setPosResetSignal((n) => n + 1);
      } else if (e.key === 'F9' && activeTab === 'sales') {
        e.preventDefault();
        setPosPrintSignal((n) => n + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  // --- Mutations ---
  const handleToggleTheme = () => {
    setDb((prev) => ({
      ...prev,
      pos_settings: {
        ...prev.pos_settings,
        theme: prev.pos_settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  };

  const handleCompleteSale = (sale: Sale, shouldPrint: boolean) => {
    setDb((prev) => {
      const updatedProducts = prev.pos_products.map((p) => {
        const soldItem = sale.items.find((i) => i.productId === p.id);
        if (!soldItem) return p;
        return { ...p, stock: Math.max(0, p.stock - soldItem.qty) };
      });

      const updatedCustomers = sale.customerId
        ? prev.pos_customers.map((c) =>
            c.id === sale.customerId
              ? {
                  ...c,
                  totalSpent: c.totalSpent + sale.grandTotal,
                  dueBalance: c.dueBalance + sale.dueAmount,
                }
              : c
          )
        : prev.pos_customers;

      const updatedKhata =
        sale.dueAmount > 0 && sale.customerId
          ? [
              {
                id: generateId('KH'),
                customerId: sale.customerId,
                customerName: sale.customerName,
                invoiceId: sale.invoiceNo,
                type: 'DEBIT' as const,
                amount: sale.dueAmount,
                paymentMode: sale.paymentMode,
                note: `Remaining balance from ${sale.invoiceNo}`,
                date: sale.date,
              },
              ...prev.pos_khata,
            ]
          : prev.pos_khata;

      return {
        ...prev,
        pos_products: updatedProducts,
        pos_sales: [sale, ...prev.pos_sales],
        pos_customers: updatedCustomers,
        pos_khata: updatedKhata,
      };
    });

    notify(
      'success',
      `Sale saved — ${sale.invoiceNo}`,
      sale.dueAmount > 0
        ? `₹${sale.dueAmount} added to POS Khata due.`
        : 'Inventory updated successfully.'
    );
    if (shouldPrint) {
      triggerPrint({ kind: 'receipt', sale });
    }
  };

  const handleHoldBill = (bill: HeldBill) => {
    setDb((prev) => ({
      ...prev,
      pos_held_bills: [bill, ...prev.pos_held_bills],
    }));
    notify('info', 'Bill placed on hold', bill.label);
  };

  const handleDeleteHeldBill = (id: string) => {
    setDb((prev) => ({
      ...prev,
      pos_held_bills: prev.pos_held_bills.filter((b) => b.id !== id),
    }));
  };

  const handleSaveProduct = (product: Product) => {
    setDb((prev) => {
      const exists = prev.pos_products.some((p) => p.id === product.id);
      return {
        ...prev,
        pos_products: exists
          ? prev.pos_products.map((p) => (p.id === product.id ? product : p))
          : [product, ...prev.pos_products],
      };
    });
    notify('success', 'Product saved', product.name);
  };

  const handleDeleteProduct = (id: string) => {
    setDb((prev) => ({
      ...prev,
      pos_products: prev.pos_products.filter((p) => p.id !== id),
    }));
    notify('info', 'Product deleted');
  };

  const handleRefundSale = (saleId: string) => {
    const target = db.pos_sales.find((s) => s.id === saleId);
    if (!target || target.status === 'Returned') return;

    setDb((prev) => {
      const updatedSales = prev.pos_sales.map((s) =>
        s.id === saleId ? { ...s, status: 'Returned' as const } : s
      );
      const updatedProducts = prev.pos_products.map((p) => {
        const line = target.items.find((i) => i.productId === p.id);
        return line ? { ...p, stock: p.stock + line.qty } : p;
      });
      const updatedCustomers = target.customerId
        ? prev.pos_customers.map((c) =>
            c.id === target.customerId
              ? {
                  ...c,
                  totalSpent: Math.max(0, c.totalSpent - target.grandTotal),
                  dueBalance: Math.max(0, c.dueBalance - target.dueAmount),
                }
              : c
          )
        : prev.pos_customers;
      const updatedKhata =
        target.customerId && target.dueAmount > 0
          ? [
              {
                id: generateId('KH'),
                customerId: target.customerId,
                customerName: target.customerName,
                invoiceId: target.invoiceNo,
                type: 'CREDIT' as const,
                amount: target.dueAmount,
                paymentMode: 'Refund',
                note: `Due reversed for returned ${target.invoiceNo}`,
                date: new Date().toISOString(),
              },
              ...prev.pos_khata,
            ]
          : prev.pos_khata;

      return {
        ...prev,
        pos_sales: updatedSales,
        pos_products: updatedProducts,
        pos_customers: updatedCustomers,
        pos_khata: updatedKhata,
      };
    });
    notify('success', 'Refund processed', `${target.invoiceNo} returned and stock restored.`);
  };

  const handleSaveCustomer = (customer: Customer) => {
    setDb((prev) => {
      const exists = prev.pos_customers.some((c) => c.id === customer.id);
      return {
        ...prev,
        pos_customers: exists
          ? prev.pos_customers.map((c) => (c.id === customer.id ? customer : c))
          : [customer, ...prev.pos_customers],
      };
    });
    notify('success', 'Customer saved', customer.name);
  };

  const handleDeleteCustomer = (id: string) => {
    setDb((prev) => ({
      ...prev,
      pos_customers: prev.pos_customers.filter((c) => c.id !== id),
    }));
    notify('info', 'Customer deleted');
  };

  const handleSaveSupplier = (supplier: Supplier) => {
    setDb((prev) => {
      const exists = prev.pos_suppliers.some((s) => s.id === supplier.id);
      return {
        ...prev,
        pos_suppliers: exists
          ? prev.pos_suppliers.map((s) => (s.id === supplier.id ? supplier : s))
          : [supplier, ...prev.pos_suppliers],
      };
    });
    notify('success', 'Supplier saved', supplier.company);
  };

  const handleDeleteSupplier = (id: string) => {
    setDb((prev) => ({
      ...prev,
      pos_suppliers: prev.pos_suppliers.filter((s) => s.id !== id),
    }));
    notify('info', 'Supplier deleted');
  };

  const handleRecordPurchase = (purchase: SupplierPurchase) => {
    setDb((prev) => ({
      ...prev,
      pos_products: prev.pos_products.map((p) =>
        p.id === purchase.productId
          ? { ...p, stock: p.stock + purchase.qty, costPrice: purchase.unitCost }
          : p
      ),
      pos_suppliers: prev.pos_suppliers.map((s) =>
        s.id === purchase.supplierId
          ? {
              ...s,
              totalPurchased: s.totalPurchased + purchase.totalCost,
              payableDue: s.payableDue + purchase.dueAmount,
            }
          : s
      ),
      pos_supplier_purchases: [purchase, ...prev.pos_supplier_purchases],
    }));
    notify(
      'success',
      'Stock purchase recorded',
      `+${purchase.qty} units added to ${purchase.productName}.`
    );
  };

  const handlePaySupplier = (supplierId: string, amount: number) => {
    setDb((prev) => ({
      ...prev,
      pos_suppliers: prev.pos_suppliers.map((s) =>
        s.id === supplierId ? { ...s, payableDue: Math.max(0, s.payableDue - amount) } : s
      ),
    }));
    notify('success', 'Supplier payment recorded', `Paid ₹${amount}`);
  };

  const handleAddKhataEntry = (entry: KhataEntry) => {
    setDb((prev) => ({
      ...prev,
      pos_khata: [entry, ...prev.pos_khata],
      pos_customers: prev.pos_customers.map((c) => {
        if (c.id !== entry.customerId) return c;
        const nextDue =
          entry.type === 'DEBIT'
            ? c.dueBalance + entry.amount
            : Math.max(0, c.dueBalance - entry.amount);
        return { ...c, dueBalance: nextDue };
      }),
    }));
    notify(
      'success',
      entry.type === 'CREDIT' ? 'Jama payment received' : 'Udhar entry added',
      `${entry.customerName} — ₹${entry.amount}`
    );
  };

  const handleSaveOrder = (order: OrderKhata) => {
    setDb((prev) => {
      const exists = prev.pos_order_khata.some((o) => o.id === order.id);
      return {
        ...prev,
        pos_order_khata: exists
          ? prev.pos_order_khata.map((o) => (o.id === order.id ? order : o))
          : [order, ...prev.pos_order_khata],
      };
    });
    notify('success', 'Order saved', order.customerName);
  };

  const handleDeleteOrder = (id: string) => {
    setDb((prev) => ({
      ...prev,
      pos_order_khata: prev.pos_order_khata.filter((o) => o.id !== id),
    }));
    notify('info', 'Order removed');
  };

  const handleUpdateOrderStatus = (id: string, status: OrderStatus) => {
    setDb((prev) => ({
      ...prev,
      pos_order_khata: prev.pos_order_khata.map((o) => (o.id === id ? { ...o, status } : o)),
    }));
    notify('info', `Order marked ${status}`);
  };

  const handleDeliverAndCollect = (order: OrderKhata, paymentMode: 'Cash' | 'UPI' | 'Card') => {
    const collected = Math.max(0, order.balanceDue);
    setDb((prev) => {
      const updatedOrders = prev.pos_order_khata.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: 'Delivered' as const,
              advancePaid: o.totalAmount,
              balanceDue: 0,
            }
          : o
      );

      let updatedSales = prev.pos_sales;
      if (collected > 0) {
        const newSale: Sale = {
          id: generateId('SALE'),
          invoiceNo: generateInvoiceNo(prev.pos_sales.length),
          date: new Date().toISOString(),
          customerId: null,
          customerName: order.customerName,
          customerPhone: order.phone,
          items: [
            {
              productId: order.id,
              sku: 'ORD-BAL',
              name: `Custom Order Balance: ${order.orderDetails}`,
              qty: 1,
              unitPrice: collected,
              costPrice: 0,
              discountAmount: 0,
              gstRate: 0,
              gstAmount: 0,
              lineTotal: collected,
            },
          ],
          subtotal: collected,
          discountTotal: 0,
          gstEnabled: false,
          gstTotal: 0,
          grandTotal: collected,
          totalCost: 0,
          paymentMode,
          cashPaid: paymentMode === 'Cash' ? collected : 0,
          upiPaid: paymentMode === 'UPI' ? collected : 0,
          cardPaid: paymentMode === 'Card' ? collected : 0,
          amountPaid: collected,
          dueAmount: 0,
          status: 'Completed',
          note: `Order Khata settlement (${order.id})`,
        };
        updatedSales = [newSale, ...prev.pos_sales];
      }

      return {
        ...prev,
        pos_order_khata: updatedOrders,
        pos_sales: updatedSales,
      };
    });
    notify(
      'success',
      'Order delivered',
      collected > 0 ? `₹${collected} added to Today's Sales.` : 'Marked as delivered.'
    );
  };

  const handleAddExpense = (expense: Expense) => {
    setDb((prev) => ({
      ...prev,
      pos_expenses: [expense, ...prev.pos_expenses],
    }));
    notify('success', 'Expense logged', `${expense.category} — ₹${expense.amount}`);
  };

  const handleDeleteExpense = (id: string) => {
    setDb((prev) => ({
      ...prev,
      pos_expenses: prev.pos_expenses.filter((e) => e.id !== id),
    }));
    notify('info', 'Expense deleted');
  };

  const handleAddNote = (note: ShopNote) => {
    setDb((prev) => ({ ...prev, pos_notes: [note, ...prev.pos_notes] }));
  };

  const handleToggleNote = (id: string) => {
    setDb((prev) => ({
      ...prev,
      pos_notes: prev.pos_notes.map((n) => (n.id === id ? { ...n, done: !n.done } : n)),
    }));
  };

  const handleDeleteNote = (id: string) => {
    setDb((prev) => ({ ...prev, pos_notes: prev.pos_notes.filter((n) => n.id !== id) }));
  };

  const handleSaveSettings = (next: Settings) => {
    setDb((prev) => ({ ...prev, pos_settings: next }));
    notify('success', 'Settings saved', 'Receipt header and billing config updated.');
  };

  const handleRestoreBackup = (data: Record<string, unknown>) => {
    const seed = createDemoSeed();
    setDb({
      pos_products: (data.pos_products as Product[]) || seed.pos_products,
      pos_sales: (data.pos_sales as Sale[]) || seed.pos_sales,
      pos_customers: (data.pos_customers as Customer[]) || seed.pos_customers,
      pos_suppliers: (data.pos_suppliers as Supplier[]) || seed.pos_suppliers,
      pos_khata: (data.pos_khata as KhataEntry[]) || seed.pos_khata,
      pos_order_khata: (data.pos_order_khata as OrderKhata[]) || seed.pos_order_khata,
      pos_expenses: (data.pos_expenses as Expense[]) || seed.pos_expenses,
      pos_settings: {
        ...seed.pos_settings,
        ...((data.pos_settings as Partial<Settings>) || {}),
      },
      pos_notes: (data.pos_notes as ShopNote[]) || [],
      pos_held_bills: (data.pos_held_bills as HeldBill[]) || [],
      pos_supplier_purchases: (data.pos_supplier_purchases as SupplierPurchase[]) || [],
    });
    notify('success', 'Backup restored', 'All local POS records have been reloaded.');
  };

  const handleResetDemoData = () => {
    const fresh = createDemoSeed();
    setDb(fresh);
    saveDatabase(fresh);
    notify('info', 'Demo data reset', 'Fresh sample records loaded.');
  };

  const navigateToTab = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab === 'inventory') {
      setInventorySubTab('inventory');
      setActiveSidebarId('inventory');
    } else {
      setActiveSidebarId(tab);
    }
  };

  const handleSidebarSelect = (item: SidebarNavItem) => {
    setActiveTab(item.tab);
    setActiveSidebarId(item.id);
    if (item.inventorySubTab) {
      setInventorySubTab(item.inventorySubTab);
    }
  };

  const openOrdersCount = db.pos_order_khata.filter((o) => o.status !== 'Delivered').length;
  const hasCustomerDue = db.pos_customers.some((c) => c.dueBalance > 0);

  const renderSidebarBadge = (badgeType?: SidebarNavItem['badgeType']) => {
    if (!badgeType || sidebarCollapsed) return null;
    if (badgeType === 'pos') {
      return (
        <span className="ml-auto rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
          POS
        </span>
      );
    }
    if (badgeType === 'due') {
      if (!hasCustomerDue) return null;
      return (
        <span className="ml-auto rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
          Due
        </span>
      );
    }
    const count =
      badgeType === 'products'
        ? db.pos_products.length
        : badgeType === 'orders'
          ? db.pos_sales.length
          : badgeType === 'customers'
            ? db.pos_customers.length
            : openOrdersCount;
    return (
      <span className="ml-auto flex h-[18px] min-w-[20px] items-center justify-center rounded-full bg-slate-100 px-1.5 font-mono text-[10px] font-bold tabular-nums text-slate-900">
        {count}
      </span>
    );
  };

  const isSidebarItemActive = (item: SidebarNavItem) => {
    if (activeTab !== item.tab) return false;
    if (item.tab === 'inventory') {
      if (item.id === 'orders') return inventorySubTab === 'history';
      if (inventorySubTab === 'history') return false;
      return activeSidebarId === item.id || (activeSidebarId !== 'products' && item.id === 'inventory');
    }
    return true;
  };

  const currentNav =
    ALL_NAV_ITEMS.find((n) => n.id === activeSidebarId && n.tab === activeTab) ||
    ALL_NAV_ITEMS.find((n) => n.tab === activeTab)!;

  return (
    <>
      <div className="no-print flex min-h-screen bg-[#0B122E] text-slate-900 dark:text-slate-100">
        {/* Desktop Deep Midnight Navy Sidebar (Collapsible Icon Rail) */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 hidden flex-col bg-[#0B122E] transition-[width] duration-200 ease-out lg:flex ${
            sidebarCollapsed ? 'w-[66px]' : 'w-[228px]'
          }`}
        >
          {/* Single Unique Seam-Mounted Collapse/Expand Toggle */}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3 top-[18px] z-50 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#0EA5E9] to-[#2563EB] text-white shadow-lg shadow-blue-500/40 ring-[2.5px] ring-[#0B122E] transition-transform duration-200 hover:scale-110 active:scale-95"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className={`transition-transform duration-200 ${sidebarCollapsed ? 'rotate-180' : ''}`}
              aria-hidden="true"
            >
              <path
                d="M10 3.5L5.5 8L10 12.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <div
            className={`flex h-[58px] items-center ${
              sidebarCollapsed ? 'justify-center px-1.5' : 'px-3.5'
            }`}
          >
            <BrandLogo
              variant="sidebar"
              size={sidebarCollapsed ? 32 : 36}
              shopName={db.pos_settings.shopName}
              collapsed={sidebarCollapsed}
            />
          </div>

          <nav
            className={`no-scrollbar flex-1 overflow-y-auto py-2 ${
              sidebarCollapsed ? 'space-y-1.5 px-1.5' : 'space-y-4 px-2.5'
            }`}
          >
            {SIDEBAR_GROUPS.map((group, gIdx) => (
              <div key={group.title}>
                {!sidebarCollapsed ? (
                  <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    {group.title}
                  </p>
                ) : gIdx > 0 ? (
                  <div className="mx-2.5 mb-1.5 border-t border-white/10" />
                ) : null}

                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = isSidebarItemActive(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSidebarSelect(item)}
                        title={item.label}
                        aria-label={item.label}
                        className={`relative flex items-center whitespace-nowrap rounded-lg font-medium transition-colors ${
                          sidebarCollapsed
                            ? 'mx-auto h-9 w-9 justify-center'
                            : 'h-9 w-full gap-2.5 px-3 text-left text-[13px]'
                        } ${
                          isActive
                            ? 'bg-[#16274d] text-[#60a5fa]'
                            : 'text-slate-300/85 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r-full bg-[#3b82f6]"
                          />
                        )}
                        <Icon
                          className={`${sidebarCollapsed ? 'h-[18px] w-[18px]' : 'h-4 w-4'} shrink-0 ${
                            isActive ? 'text-[#60a5fa]' : 'text-slate-400'
                          }`}
                        />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                        {renderSidebarBadge(item.badgeType)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Bottom Divider + Settings */}
          <div className={`border-t border-white/10 p-2.5`}>
            {(() => {
              const Icon = SETTINGS_NAV_ITEM.icon;
              const isActive = isSidebarItemActive(SETTINGS_NAV_ITEM);
              return (
                <button
                  type="button"
                  onClick={() => handleSidebarSelect(SETTINGS_NAV_ITEM)}
                  title={SETTINGS_NAV_ITEM.label}
                  aria-label={SETTINGS_NAV_ITEM.label}
                  className={`relative flex items-center whitespace-nowrap rounded-lg font-medium transition-colors ${
                    sidebarCollapsed
                      ? 'mx-auto h-9 w-9 justify-center'
                      : 'h-9 w-full gap-2.5 px-3 text-left text-[13px]'
                  } ${
                    isActive
                      ? 'bg-[#16274d] text-[#60a5fa]'
                      : 'text-slate-300/85 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r-full bg-[#3b82f6]"
                    />
                  )}
                  <Icon
                    className={`${sidebarCollapsed ? 'h-[18px] w-[18px]' : 'h-4 w-4'} shrink-0 ${
                      isActive ? 'text-[#60a5fa]' : 'text-slate-400'
                    }`}
                  />
                  {!sidebarCollapsed && <span className="truncate">{SETTINGS_NAV_ITEM.label}</span>}
                </button>
              );
            })()}
          </div>
        </aside>

        {/* Rounded Main Workspace Shell */}
        <div
          className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out lg:py-2 lg:pr-2 ${
            sidebarCollapsed ? 'lg:pl-[66px]' : 'lg:pl-[228px]'
          }`}
        >
          <div className="flex min-h-screen flex-1 flex-col bg-[#F1F5F9] dark:bg-[#0c1328] lg:min-h-[calc(100vh-1rem)] lg:overflow-hidden lg:rounded-[18px] lg:shadow-2xl">
            {/* Slim Responsive Top Header with Global Search Bar */}
            <header className="sticky top-0 z-20 flex h-12 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/90 px-3.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#101831]/90 lg:h-[52px] lg:rounded-t-[18px] lg:px-5">
              {/* Mobile Brand Logo */}
              <div className="flex min-w-0 items-center lg:hidden">
                <BrandLogo variant="mobile" size={30} shopName={db.pos_settings.shopName} />
              </div>

              {/* Desktop Active View Heading */}
              <div className="hidden shrink-0 items-center lg:flex">
                <h1 className="whitespace-nowrap pl-1 text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {currentNav.label}
                </h1>
              </div>

              {/* Center Global Search Bar */}
              <GlobalSearchBar db={db} onNavigate={setActiveTab} />

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleTheme}
                  aria-label="Toggle light or dark theme"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
                >
                  {db.pos_settings.theme === 'dark' ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>

                {/* Desktop-only top bar quick New Sale (mobile uses raised center FAB) */}
                {activeTab !== 'sales' && activeTab !== 'home' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('sales')}
                    className="hidden h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] px-3.5 text-xs font-bold text-white shadow-md shadow-blue-500/25 lg:inline-flex"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Sale
                  </button>
                )}
              </div>
            </header>

            {/* Active Module Content (padded bottom for mobile bottom nav) */}
            <main className="flex-1 p-3 pb-22 sm:p-4 lg:p-4 lg:pb-5">
              {activeTab === 'home' && (
                <HomeDashboard
                  sales={db.pos_sales}
                  products={db.pos_products}
                  expenses={db.pos_expenses}
                  customers={db.pos_customers}
                  suppliers={db.pos_suppliers}
                  orders={db.pos_order_khata}
                  theme={db.pos_settings.theme}
                  onNavigate={navigateToTab}
                />
              )}

              {activeTab === 'sales' && (
                <SalesPos
                  products={db.pos_products}
                  customers={db.pos_customers}
                  salesCount={db.pos_sales.length}
                  settings={db.pos_settings}
                  heldBills={db.pos_held_bills}
                  resetSignal={posResetSignal}
                  printSignal={posPrintSignal}
                  onCompleteSale={handleCompleteSale}
                  onHoldBill={handleHoldBill}
                  onDeleteHeldBill={handleDeleteHeldBill}
                  onNotify={notify}
                />
              )}

              {activeTab === 'inventory' && (
                <InventoryHistory
                  products={db.pos_products}
                  sales={db.pos_sales}
                  settings={db.pos_settings}
                  initialTab={inventorySubTab}
                  onTabChange={(next) => {
                    setInventorySubTab(next);
                    setActiveSidebarId(next === 'history' ? 'orders' : 'inventory');
                  }}
                  onSaveProduct={handleSaveProduct}
                  onDeleteProduct={handleDeleteProduct}
                  onRefundSale={handleRefundSale}
                  onPrintSale={(sale) => triggerPrint({ kind: 'receipt', sale })}
                />
              )}

              {activeTab === 'customers' && (
                <CustomersModule
                  customers={db.pos_customers}
                  sales={db.pos_sales}
                  settings={db.pos_settings}
                  onSaveCustomer={handleSaveCustomer}
                  onDeleteCustomer={handleDeleteCustomer}
                />
              )}

              {activeTab === 'suppliers' && (
                <SuppliersModule
                  suppliers={db.pos_suppliers}
                  products={db.pos_products}
                  purchases={db.pos_supplier_purchases}
                  onSaveSupplier={handleSaveSupplier}
                  onDeleteSupplier={handleDeleteSupplier}
                  onRecordPurchase={handleRecordPurchase}
                  onPaySupplier={handlePaySupplier}
                />
              )}

              {activeTab === 'pos-khata' && (
                <PosKhataModule
                  customers={db.pos_customers}
                  khata={db.pos_khata}
                  settings={db.pos_settings}
                  onAddKhataEntry={handleAddKhataEntry}
                  onPrintStatement={(customer, entries) =>
                    triggerPrint({ kind: 'khata-statement', customer, entries })
                  }
                />
              )}

              {activeTab === 'order-khata' && (
                <OrderKhataModule
                  orders={db.pos_order_khata}
                  settings={db.pos_settings}
                  onSaveOrder={handleSaveOrder}
                  onDeleteOrder={handleDeleteOrder}
                  onUpdateStatus={handleUpdateOrderStatus}
                  onDeliverAndCollect={handleDeliverAndCollect}
                />
              )}

              {activeTab === 'expenses' && (
                <ExpensesModule
                  expenses={db.pos_expenses}
                  onAddExpense={handleAddExpense}
                  onDeleteExpense={handleDeleteExpense}
                />
              )}

              {activeTab === 'utility' && (
                <UtilityModule
                  products={db.pos_products}
                  sales={db.pos_sales}
                  notes={db.pos_notes}
                  settings={db.pos_settings}
                  onAddNote={handleAddNote}
                  onToggleNote={handleToggleNote}
                  onDeleteNote={handleDeleteNote}
                  onPrintBarcodes={(product, quantity) =>
                    triggerPrint({ kind: 'barcodes', product, quantity })
                  }
                />
              )}

              {activeTab === 'reports' && (
                <ReportsModule
                  sales={db.pos_sales}
                  expenses={db.pos_expenses}
                  products={db.pos_products}
                  theme={db.pos_settings.theme}
                  onPrintReport={(payload) => triggerPrint(payload)}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsModule
                  settings={db.pos_settings}
                  onSaveSettings={handleSaveSettings}
                  onRestoreBackup={handleRestoreBackup}
                  onResetDemoData={handleResetDemoData}
                  onNotify={notify}
                />
              )}
            </main>
          </div>
        </div>

        {/* Fixed Native-App Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-slate-800 dark:bg-[#0B122E]/95 lg:hidden"
        >
          <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setMoreOpen(false);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                activeTab === 'home'
                  ? 'text-blue-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Home className="h-5 w-5" />
              Home
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('pos-khata');
                setMoreOpen(false);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                activeTab === 'pos-khata'
                  ? 'text-blue-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <BookOpen className="h-5 w-5" />
              Khata
            </button>

            {/* Floating Center + SALE Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('sales');
                  setMoreOpen(false);
                }}
                aria-label="New Sale POS"
                className="-mt-7 flex h-14 w-14 flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#0EA5E9] via-[#2563EB] to-[#4F46E5] text-white shadow-lg shadow-blue-600/40 ring-4 ring-white transition-transform active:scale-95 dark:ring-[#0B122E]"
              >
                <Plus className="h-6 w-6 stroke-[2.75]" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('order-khata');
                setMoreOpen(false);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                activeTab === 'order-khata'
                  ? 'text-blue-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <ClipboardList className="h-5 w-5" />
              Orders
            </button>

            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                MORE_SHEET_ITEMS.some((i) => i.id === activeTab) || moreOpen
                  ? 'text-blue-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="h-5 w-5" />
              More
            </button>
          </div>
        </nav>

        {/* Mobile "More" Slide-Up Sheet Menu */}
        {moreOpen && (
          <div
            className="no-print fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
            onClick={() => setMoreOpen(false)}
          >
            <div
              className="rounded-t-3xl bg-white p-5 pb-8 shadow-2xl dark:bg-[#131c36]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    All Modules
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {db.pos_settings.billingMode} Mode · {db.pos_settings.paperSize} Printer
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close menu"
                  className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {MORE_SHEET_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMoreOpen(false);
                      }}
                      className={`flex flex-col items-center gap-2 rounded-2xl p-3 text-center transition-colors ${
                        active
                          ? 'bg-blue-50 ring-2 ring-blue-500 dark:bg-sky-500/15 dark:ring-sky-400'
                          : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${item.color} text-white shadow-sm`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>

      <PrintPortal payload={printPayload} settings={db.pos_settings} />
    </>
  );
}
