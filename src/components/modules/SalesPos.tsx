import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Minus,
  PauseCircle,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  ShoppingCart,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  CartItem,
  Customer,
  HeldBill,
  PaymentMode,
  Product,
  Sale,
  SaleItem,
  Settings,
} from '../../types/pos';
import { formatINR, generateId, generateInvoiceNo } from '../../lib/format';
import { ReceiptPreview } from '../ReceiptPreview';
import { Modal } from '../Modal';

interface SalesPosProps {
  products: Product[];
  customers: Customer[];
  salesCount: number;
  settings: Settings;
  heldBills: HeldBill[];
  resetSignal: number;
  printSignal: number;
  onCompleteSale: (sale: Sale, shouldPrint: boolean) => void;
  onHoldBill: (bill: HeldBill) => void;
  onDeleteHeldBill: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
}

export function SalesPos({
  products,
  customers,
  salesCount,
  settings,
  heldBills,
  resetSignal,
  printSignal,
  onCompleteSale,
  onHoldBill,
  onDeleteHeldBill,
  onNotify,
}: SalesPosProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [gstEnabled, setGstEnabled] = useState<boolean>(settings.billingMode === 'GST');
  const [cartDiscount, setCartDiscount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [cashInput, setCashInput] = useState<string>('');
  const [upiInput, setUpiInput] = useState<string>('');
  const [cardInput, setCardInput] = useState<string>('');
  const [saleNote, setSaleNote] = useState('');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileSheetTab, setMobileSheetTab] = useState<'cart' | 'receipt'>('cart');
  const [heldModalOpen, setHeldModalOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const prevResetRef = useRef(resetSignal);
  const prevPrintRef = useRef(printSignal);

  useEffect(() => {
    setGstEnabled(settings.billingMode === 'GST');
  }, [settings.billingMode]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category))).sort();
    return ['All', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = category === 'All' || p.category === category;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, category]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      onNotify('warning', 'Out of stock', `${product.name} has 0 stock left.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          onNotify('warning', 'Stock limit reached', `Only ${product.stock} available.`);
          return prev;
        }
        return prev.map((i) => (i.productId === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          price: product.salePrice,
          costPrice: product.costPrice,
          qty: 1,
          discountPercent: 0,
          gstRate: product.gstRate ?? settings.defaultGstRate,
        },
      ];
    });
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = products.find((p) => p.sku.toLowerCase() === q);
    if (exact) {
      addToCart(exact);
      setSearch('');
      onNotify('success', 'Added by barcode', exact.name);
      return;
    }
    if (filteredProducts.length === 1) {
      addToCart(filteredProducts[0]);
      setSearch('');
    }
  };

  const updateQty = (productId: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const next = item.qty + delta;
          if (next <= 0) return null;
          if (product && next > product.stock) {
            onNotify('warning', 'Stock limit reached', `Max ${product.stock} in stock.`);
            return item;
          }
          return { ...item, qty: next };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const updateItemDiscount = (productId: string, pct: number) => {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
    setCart((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, discountPercent: clamped } : i))
    );
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const calculated = useMemo(() => {
    const saleItems: SaleItem[] = cart.map((item) => {
      const gross = item.price * item.qty;
      const itemDisc = (gross * item.discountPercent) / 100;
      const net = Math.max(0, gross - itemDisc);
      const gstAmt = gstEnabled && item.gstRate > 0 ? net - net / (1 + item.gstRate / 100) : 0;
      return {
        productId: item.productId,
        sku: item.sku,
        name: item.name,
        qty: item.qty,
        unitPrice: item.price,
        costPrice: item.costPrice,
        discountAmount: Number(itemDisc.toFixed(2)),
        gstRate: item.gstRate,
        gstAmount: Number(gstAmt.toFixed(2)),
        lineTotal: Number(net.toFixed(2)),
      };
    });

    const subtotal = saleItems.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
    const itemDiscountTotal = saleItems.reduce((sum, i) => sum + i.discountAmount, 0);
    const safeCartDisc = Math.max(0, Math.min(cartDiscount || 0, subtotal - itemDiscountTotal));
    const discountTotal = Number((itemDiscountTotal + safeCartDisc).toFixed(2));
    const grandTotal = Math.max(0, Number((subtotal - discountTotal).toFixed(2)));
    const gstTotal = Number(saleItems.reduce((sum, i) => sum + i.gstAmount, 0).toFixed(2));
    const totalCost = saleItems.reduce((sum, i) => sum + i.costPrice * i.qty, 0);

    let cashPaid = 0;
    let upiPaid = 0;
    let cardPaid = 0;
    if (paymentMode === 'Cash') cashPaid = grandTotal;
    else if (paymentMode === 'UPI') upiPaid = grandTotal;
    else if (paymentMode === 'Card') cardPaid = grandTotal;
    else if (paymentMode === 'Credit/Due') {
      cashPaid = 0;
      upiPaid = 0;
      cardPaid = 0;
    } else {
      cashPaid = Math.max(0, Number(cashInput) || 0);
      upiPaid = Math.max(0, Number(upiInput) || 0);
      cardPaid = Math.max(0, Number(cardInput) || 0);
    }

    const rawPaid = cashPaid + upiPaid + cardPaid;
    const amountPaid = Math.min(grandTotal, Number(rawPaid.toFixed(2)));
    const dueAmount = Math.max(0, Number((grandTotal - amountPaid).toFixed(2)));
    const changeReturn = Math.max(0, Number((rawPaid - grandTotal).toFixed(2)));

    return {
      saleItems,
      subtotal: Number(subtotal.toFixed(2)),
      discountTotal,
      gstTotal,
      grandTotal,
      totalCost: Number(totalCost.toFixed(2)),
      cashPaid: Math.min(cashPaid, grandTotal),
      upiPaid,
      cardPaid,
      amountPaid,
      dueAmount,
      changeReturn,
    };
  }, [cart, cartDiscount, gstEnabled, paymentMode, cashInput, upiInput, cardInput]);

  const draftSale: Sale = useMemo(
    () => ({
      id: 'DRAFT',
      invoiceNo: generateInvoiceNo(salesCount),
      date: new Date().toISOString(),
      customerId: selectedCustomer?.id || null,
      customerName: selectedCustomer?.name || 'Walk-in Customer',
      customerPhone: selectedCustomer?.phone,
      items: calculated.saleItems,
      subtotal: calculated.subtotal,
      discountTotal: calculated.discountTotal,
      gstEnabled,
      gstTotal: calculated.gstTotal,
      grandTotal: calculated.grandTotal,
      totalCost: calculated.totalCost,
      paymentMode,
      cashPaid: calculated.cashPaid,
      upiPaid: calculated.upiPaid,
      cardPaid: calculated.cardPaid,
      amountPaid: calculated.amountPaid,
      dueAmount: calculated.dueAmount,
      status: 'Completed',
      note: saleNote.trim() || undefined,
    }),
    [salesCount, selectedCustomer, calculated, gstEnabled, paymentMode, saleNote]
  );

  const resetCart = () => {
    setCart([]);
    setSelectedCustomerId('');
    setCartDiscount(0);
    setPaymentMode('Cash');
    setCashInput('');
    setUpiInput('');
    setCardInput('');
    setSaleNote('');
    setSearch('');
    setMobileSheetOpen(false);
    searchInputRef.current?.focus();
  };

  const handleCheckout = (shouldPrint: boolean) => {
    if (cart.length === 0) {
      onNotify('warning', 'Cart is empty', 'Add at least one product before completing the sale.');
      return;
    }
    if (calculated.dueAmount > 0 && !selectedCustomer) {
      onNotify(
        'error',
        'Select a customer for due',
        'Credit/Due or partial payment requires selecting a customer to link POS Khata.'
      );
      return;
    }

    const finalSale: Sale = {
      ...draftSale,
      id: generateId('SALE'),
      date: new Date().toISOString(),
    };
    onCompleteSale(finalSale, shouldPrint);
    resetCart();
  };

  useEffect(() => {
    if (resetSignal !== prevResetRef.current) {
      prevResetRef.current = resetSignal;
      resetCart();
    }
  });

  useEffect(() => {
    if (printSignal !== prevPrintRef.current) {
      prevPrintRef.current = printSignal;
      if (cart.length > 0) handleCheckout(true);
    }
  });

  const handleHoldCurrentBill = () => {
    if (cart.length === 0) {
      onNotify('info', 'Nothing to hold', 'Add items to the cart before holding a bill.');
      return;
    }
    const bill: HeldBill = {
      id: generateId('HOLD'),
      label: selectedCustomer?.name || `Held Bill #${heldBills.length + 1}`,
      savedAt: new Date().toISOString(),
      customerId: selectedCustomerId || null,
      items: cart,
      cartDiscount,
      gstEnabled,
    };
    onHoldBill(bill);
    resetCart();
  };

  const resumeHeldBill = (bill: HeldBill) => {
    setCart(bill.items);
    setSelectedCustomerId(bill.customerId || '');
    setCartDiscount(bill.cartDiscount);
    setGstEnabled(bill.gstEnabled);
    onDeleteHeldBill(bill.id);
    setHeldModalOpen(false);
    setMobileSheetOpen(true);
    onNotify('info', 'Bill resumed', bill.label);
  };

  const totalItems = cart.reduce((a, b) => a + b.qty, 0);

  const renderCartAndPaymentBody = () => (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Customer & GST toggle bar */}
      <div className="grid grid-cols-1 gap-2.5 border-b border-slate-100 px-4 py-3 sm:grid-cols-3 dark:border-slate-800">
        <div className="relative sm:col-span-2">
          <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            aria-label="Select customer"
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">Walk-in Customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone}){c.dueBalance > 0 ? ` — Due ₹${c.dueBalance}` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center rounded-xl bg-slate-100 p-0.5 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setGstEnabled(true)}
            className={`h-8 flex-1 whitespace-nowrap rounded-lg text-xs font-bold transition-all ${
              gstEnabled
                ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            GST
          </button>
          <button
            type="button"
            onClick={() => setGstEnabled(false)}
            className={`h-8 flex-1 whitespace-nowrap rounded-lg text-xs font-bold transition-all ${
              !gstEnabled
                ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Non-GST
          </button>
        </div>
      </div>

      {/* Cart items table */}
      <div className="flex-1 overflow-y-auto">
        {cart.length === 0 ? (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center px-4 text-center">
            <ShoppingCart className="h-9 w-9 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
              Cart is empty
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Tap a product card or scan a barcode to start billing.
            </p>
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="navy-thead sticky top-0 z-10">
              <tr>
                <th className="px-4 py-2.5">Item</th>
                <th className="px-2 py-2.5 text-center">Qty</th>
                <th className="px-2 py-2.5 text-right">Disc%</th>
                <th className="px-4 py-2.5 text-right">Total</th>
                <th className="w-9 pr-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {cart.map((item) => {
                const gross = item.price * item.qty;
                const lineTotal = gross * (1 - item.discountPercent / 100);
                return (
                  <tr key={item.productId} className="align-middle">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{item.name}</p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {formatINR(item.price)}
                        {gstEnabled && item.gstRate > 0 ? ` · GST ${item.gstRate}%` : ''}
                      </p>
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="mx-auto flex w-fit items-center rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
                        <button
                          type="button"
                          onClick={() => updateQty(item.productId, -1)}
                          aria-label="Decrease quantity"
                          className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-bold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.productId, 1)}
                          aria-label="Increase quantity"
                          className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={item.discountPercent || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateItemDiscount(item.productId, Number(e.target.value))
                        }
                        aria-label="Item discount percent"
                        className="h-7 w-14 rounded-lg border border-slate-200 bg-transparent px-1.5 text-right font-mono text-xs tabular-nums outline-none focus:border-blue-500 dark:border-slate-700"
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatINR(lineTotal, true)}
                    </td>
                    <td className="pr-2">
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label="Remove item"
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Payment & Totals footer */}
      <div className="space-y-3 border-t border-slate-100 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Extra Discount (₹)
            <input
              type="number"
              min={0}
              value={cartDiscount || ''}
              onChange={(e) => setCartDiscount(Math.max(0, Number(e.target.value) || 0))}
              placeholder="0"
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs tabular-nums text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Bill Note
            <input
              type="text"
              value={saleNote}
              onChange={(e) => setSaleNote(e.target.value)}
              placeholder="Optional note..."
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </label>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
            Payment Mode
          </p>
          <div className="grid grid-cols-5 gap-1">
            {(['Cash', 'UPI', 'Card', 'Credit/Due', 'Split'] as PaymentMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPaymentMode(mode)}
                className={`h-9 whitespace-nowrap rounded-xl border px-1 text-[11px] font-bold transition-all ${
                  paymentMode === mode
                    ? 'border-transparent bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {mode === 'Credit/Due' ? 'Due' : mode}
              </button>
            ))}
          </div>
        </div>

        {paymentMode === 'Split' && (
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-950">
            <label className="text-[11px] text-slate-500">
              Cash (₹)
              <input
                type="number"
                min={0}
                value={cashInput}
                onChange={(e) => setCashInput(e.target.value)}
                placeholder="0"
                className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="text-[11px] text-slate-500">
              UPI (₹)
              <input
                type="number"
                min={0}
                value={upiInput}
                onChange={(e) => setUpiInput(e.target.value)}
                placeholder="0"
                className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="text-[11px] text-slate-500">
              Card (₹)
              <input
                type="number"
                min={0}
                value={cardInput}
                onChange={(e) => setCardInput(e.target.value)}
                placeholder="0"
                className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
          </div>
        )}

        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
          <span className="font-sans font-medium text-slate-600 dark:text-slate-400">
            Grand Total{' '}
            {calculated.dueAmount > 0 && (
              <span className="font-bold text-rose-600 dark:text-rose-400">
                · Due {formatINR(calculated.dueAmount, true)}
              </span>
            )}
            {calculated.changeReturn > 0 && (
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                · Change {formatINR(calculated.changeReturn, true)}
              </span>
            )}
          </span>
          <span className="text-lg font-extrabold text-slate-900 dark:text-white">
            {formatINR(calculated.grandTotal, true)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleCheckout(false)}
            className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
          >
            <Save className="h-4 w-4" />
            Save Sale
          </button>
          <button
            type="button"
            onClick={() => handleCheckout(true)}
            className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 text-sm font-bold text-white shadow-md shadow-emerald-600/25 transition-transform hover:-translate-y-0.5"
          >
            <Printer className="h-4 w-4" />
            Complete & Print
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* 3-column desktop split billing counter */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Column 1: Product Grid (2-col on mobile!) */}
        <section className="pro-card flex flex-col overflow-hidden xl:col-span-4 xl:h-[calc(100vh-8rem)]">
          <div className="space-y-3 border-b border-slate-100 p-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleBarcodeEnter}
                  placeholder="Scan barcode or search item..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              {heldBills.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHeldModalOpen(true)}
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-amber-100 px-3 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 xl:hidden"
                >
                  <Clock className="h-3.5 w-3.5" />
                  {heldBills.length}
                </button>
              )}
            </div>

            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                    category === cat
                      ? 'bg-[#11183C] text-white shadow-sm dark:bg-sky-500'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto p-3 pb-24 xl:pb-3">
            {filteredProducts.map((product) => {
              const inCart = cart.find((c) => c.productId === product.id)?.qty || 0;
              const isOut = product.stock <= 0;
              const isLow = product.stock > 0 && product.stock <= product.lowStockLevel;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={isOut}
                  onClick={() => addToCart(product)}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition-all ${
                    isOut
                      ? 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-50 dark:border-slate-800 dark:bg-slate-900/50'
                      : inCart > 0
                        ? 'border-blue-500 bg-blue-50/70 shadow-sm dark:border-sky-400 dark:bg-sky-500/15'
                        : 'border-slate-100 bg-slate-50/60 hover:border-blue-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <p className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 dark:text-white">
                        {product.name}
                      </p>
                      {inCart > 0 && (
                        <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 px-1.5 font-mono text-[10px] font-bold text-white">
                          {inCart}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-slate-400">{product.sku}</p>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between gap-1">
                    <span className="font-mono text-sm font-extrabold tabular-nums text-blue-700 dark:text-sky-400">
                      {formatINR(product.salePrice)}
                    </span>
                    <span
                      className={`text-[10px] font-bold tabular-nums ${
                        isOut
                          ? 'text-rose-600 dark:text-rose-400'
                          : isLow
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isOut ? 'Out' : `${product.stock} left`}
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredProducts.length === 0 && (
              <div className="col-span-full py-12 text-center text-sm text-slate-500">
                No matching products found.
              </div>
            )}
          </div>
        </section>

        {/* Column 2: Desktop Active Cart */}
        <section className="pro-card hidden flex-col overflow-hidden xl:col-span-5 xl:flex xl:h-[calc(100vh-8rem)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-blue-600 dark:text-sky-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Active Bill</h3>
              <span className="font-mono text-xs text-slate-400">· {draftSale.invoiceNo}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {heldBills.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHeldModalOpen(true)}
                  className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-100 px-2.5 text-xs font-bold text-amber-800 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-300"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Held ({heldBills.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleHoldCurrentBill}
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <PauseCircle className="h-3.5 w-3.5" />
                Hold
              </button>
              <button
                type="button"
                onClick={resetCart}
                title="Clear cart (F2)"
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New
              </button>
            </div>
          </div>

          {renderCartAndPaymentBody()}
        </section>

        {/* Column 3: Desktop Live Thermal Receipt Preview */}
        <section className="pro-card hidden flex-col overflow-hidden xl:col-span-3 xl:flex xl:h-[calc(100vh-8rem)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Receipt Preview</h3>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {settings.paperSize}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto bg-slate-100/80 p-4 dark:bg-slate-950/50">
            <ReceiptPreview sale={draftSale} settings={settings} compact />
          </div>
        </section>
      </div>

      {/* Mobile Sticky Floating Cart Bar above Bottom Nav */}
      {totalItems > 0 && (
        <div className="no-print fixed inset-x-3 bottom-[80px] z-30 xl:hidden">
          <button
            type="button"
            onClick={() => {
              setMobileSheetTab('cart');
              setMobileSheetOpen(true);
            }}
            className="flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-[#0B122E] to-[#1E3A8A] px-4 py-3.5 text-white shadow-xl shadow-slate-950/35"
          >
            <div className="flex items-center gap-3 text-left">
              <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] px-2 font-mono text-xs font-extrabold">
                {totalItems}
              </span>
              <div>
                <p className="text-[11px] font-medium text-blue-200">
                  {totalItems} {totalItems === 1 ? 'Item' : 'Items'} in cart
                </p>
                <p className="font-mono text-sm font-extrabold tabular-nums">
                  {formatINR(calculated.grandTotal, true)}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950">
              Checkout
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Mobile Slide-Up Checkout / Receipt Bottom Sheet */}
      {mobileSheetOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 backdrop-blur-[2px] xl:hidden"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#131c36]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setMobileSheetTab('cart')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                    mobileSheetTab === 'cart'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  Cart ({totalItems})
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSheetTab('receipt')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                    mobileSheetTab === 'receipt'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  Receipt
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleHoldCurrentBill}
                  className="rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                >
                  Hold
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close cart"
                  className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {mobileSheetTab === 'cart' ? (
              renderCartAndPaymentBody()
            ) : (
              <div className="flex-1 overflow-y-auto bg-slate-100 p-4 dark:bg-slate-950">
                <ReceiptPreview sale={draftSale} settings={settings} compact />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Held Bills Modal */}
      <Modal
        open={heldModalOpen}
        onClose={() => setHeldModalOpen(false)}
        title="Held Bills"
        subtitle="Resume a parked cart or discard it"
      >
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {heldBills.map((bill) => {
            const total = bill.items.reduce(
              (acc, i) => acc + i.price * i.qty * (1 - i.discountPercent / 100),
              0
            );
            return (
              <div key={bill.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{bill.label}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {bill.items.reduce((a, b) => a + b.qty, 0)} items ·{' '}
                    {formatINR(Math.max(0, total - bill.cartDiscount))}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => resumeHeldBill(bill)}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHeldBill(bill.id)}
                    aria-label="Delete held bill"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
