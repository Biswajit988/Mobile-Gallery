import type {
  CashTallyState,
  Customer,
  Expense,
  HeldBill,
  KhataEntry,
  OrderKhata,
  PosDatabase,
  Product,
  Sale,
  Settings,
  ShopNote,
  Supplier,
  SupplierPurchase,
} from '../types/pos';
import { toDateInputValue } from './format';

export const STORAGE_KEYS = {
  products: 'pos_products',
  sales: 'pos_sales',
  customers: 'pos_customers',
  suppliers: 'pos_suppliers',
  khata: 'pos_khata',
  orderKhata: 'pos_order_khata',
  expenses: 'pos_expenses',
  settings: 'pos_settings',
  notes: 'pos_notes',
  heldBills: 'pos_held_bills',
  supplierPurchases: 'pos_supplier_purchases',
  cashTally: 'pos_cash_tally',
} as const;

function daysAgoIso(daysAgo: number, hour = 11, minute = 30): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function daysFromNowYmd(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return toDateInputValue(d);
}

export function createDemoSeed(): PosDatabase {
  const todayYmd = toDateInputValue();

  const pos_settings: Settings = {
    shopName: 'POS Management Plus',
    tagline: 'Mobile Accessories & Digital Services',
    address: 'Station Road, Debra, Paschim Medinipur, WB 721126',
    phone: '9830011220',
    gstin: '19ABCDE1234F1Z5',
    receiptFooter: 'Thank you for shopping with us! Goods once sold will be exchanged within 7 days.',
    billingMode: 'GST',
    defaultGstRate: 18,
    paperSize: '80mm',
    theme: 'light',
  };

  const pos_products: Product[] = [
    {
      id: 'PRD-101',
      sku: '890100101',
      name: 'Type-C Fast Charger 33W',
      category: 'Chargers',
      costPrice: 380,
      salePrice: 650,
      gstRate: 18,
      stock: 18,
      lowStockLevel: 5,
      unit: 'pcs',
    },
    {
      id: 'PRD-102',
      sku: '890100102',
      name: 'TWS Bluetooth Earbuds Pro',
      category: 'Audio',
      costPrice: 620,
      salePrice: 1190,
      gstRate: 18,
      stock: 9,
      lowStockLevel: 4,
      unit: 'pcs',
    },
    {
      id: 'PRD-103',
      sku: '890100103',
      name: '11D Matte Tempered Glass',
      category: 'Protection',
      costPrice: 38,
      salePrice: 120,
      gstRate: 18,
      stock: 4,
      lowStockLevel: 10,
      unit: 'pcs',
    },
    {
      id: 'PRD-104',
      sku: '890100104',
      name: 'Braided USB-C Cable 1.5m',
      category: 'Cables',
      costPrice: 75,
      salePrice: 180,
      gstRate: 18,
      stock: 26,
      lowStockLevel: 8,
      unit: 'pcs',
    },
    {
      id: 'PRD-105',
      sku: '890100105',
      name: '10000mAh Slim Power Bank',
      category: 'Power',
      costPrice: 540,
      salePrice: 899,
      gstRate: 18,
      stock: 3,
      lowStockLevel: 5,
      unit: 'pcs',
    },
    {
      id: 'PRD-106',
      sku: '890100106',
      name: 'Silicone Shockproof Back Cover',
      category: 'Protection',
      costPrice: 65,
      salePrice: 199,
      gstRate: 12,
      stock: 32,
      lowStockLevel: 8,
      unit: 'pcs',
    },
    {
      id: 'PRD-107',
      sku: '890100107',
      name: '64GB MicroSD Class 10 Card',
      category: 'Storage',
      costPrice: 270,
      salePrice: 440,
      gstRate: 18,
      stock: 11,
      lowStockLevel: 5,
      unit: 'pcs',
    },
    {
      id: 'PRD-108',
      sku: '890100108',
      name: 'PVC Card Print & Lamination',
      category: 'Services',
      costPrice: 14,
      salePrice: 50,
      gstRate: 0,
      stock: 120,
      lowStockLevel: 25,
      unit: 'card',
    },
    {
      id: 'PRD-109',
      sku: '890100109',
      name: 'A4 Glossy Photo Paper (20 Sheet)',
      category: 'Stationery',
      costPrice: 85,
      salePrice: 160,
      gstRate: 12,
      stock: 2,
      lowStockLevel: 6,
      unit: 'pack',
    },
    {
      id: 'PRD-110',
      sku: '890100110',
      name: 'Wired Neckband Sport Bass',
      category: 'Audio',
      costPrice: 210,
      salePrice: 399,
      gstRate: 18,
      stock: 14,
      lowStockLevel: 5,
      unit: 'pcs',
    },
    {
      id: 'PRD-111',
      sku: '890100111',
      name: 'Car Dual-Port Fast Adapter',
      category: 'Chargers',
      costPrice: 180,
      salePrice: 350,
      gstRate: 18,
      stock: 7,
      lowStockLevel: 4,
      unit: 'pcs',
    },
    {
      id: 'PRD-112',
      sku: '890100112',
      name: 'Passport Photo Set (8 pcs)',
      category: 'Services',
      costPrice: 10,
      salePrice: 40,
      gstRate: 0,
      stock: 250,
      lowStockLevel: 30,
      unit: 'set',
    },
  ];

  const pos_customers: Customer[] = [
    {
      id: 'CUST-1001',
      name: 'Ramesh Das',
      phone: '9830012345',
      address: 'Debra, Paschim Medinipur',
      gstin: '',
      totalSpent: 4500,
      dueBalance: 1200,
      createdAt: daysFromNowYmd(-14),
    },
    {
      id: 'CUST-1002',
      name: 'Ananya Mondal',
      phone: '9732199881',
      address: 'Balichak Market, Medinipur',
      gstin: '',
      totalSpent: 3280,
      dueBalance: 0,
      createdAt: daysFromNowYmd(-10),
    },
    {
      id: 'CUST-1003',
      name: 'Bikash Ghosh',
      phone: '9434011229',
      address: 'Kharagpur Main Road',
      gstin: '19BKGPS4412M1Z2',
      totalSpent: 8940,
      dueBalance: 850,
      createdAt: daysFromNowYmd(-21),
    },
    {
      id: 'CUST-1004',
      name: 'Priya Chatterjee',
      phone: '9800456712',
      address: 'Station Para, Debra',
      gstin: '',
      totalSpent: 1620,
      dueBalance: 350,
      createdAt: daysFromNowYmd(-5),
    },
  ];

  const pos_suppliers: Supplier[] = [
    {
      id: 'SUP-2001',
      company: 'Bengal Wholesale Distributors',
      contactPerson: 'Subrata Sen',
      phone: '9831198765',
      address: 'Midnapore Town',
      totalPurchased: 25000,
      payableDue: 5000,
    },
    {
      id: 'SUP-2002',
      company: 'Kolkata Telecom Hub',
      contactPerson: 'Rajesh Agarwal',
      phone: '9830055443',
      address: 'Chandni Chowk, Kolkata',
      totalPurchased: 42500,
      payableDue: 2200,
    },
    {
      id: 'SUP-2003',
      company: 'Metro Print Supplies',
      contactPerson: 'Arindam Pal',
      phone: '9748022331',
      address: 'Burrabazar, Kolkata',
      totalPurchased: 11800,
      payableDue: 0,
    },
  ];

  const pos_sales: Sale[] = [
    {
      id: 'SALE-001',
      invoiceNo: `INV-${todayYmd.replace(/-/g, '')}-01`,
      date: daysAgoIso(0, 10, 15),
      customerId: 'CUST-1001',
      customerName: 'Ramesh Das',
      customerPhone: '9830012345',
      items: [
        {
          productId: 'PRD-102',
          sku: '890100102',
          name: 'TWS Bluetooth Earbuds Pro',
          qty: 1,
          unitPrice: 1190,
          costPrice: 620,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 181.53,
          lineTotal: 1190,
        },
        {
          productId: 'PRD-101',
          sku: '890100101',
          name: 'Type-C Fast Charger 33W',
          qty: 1,
          unitPrice: 650,
          costPrice: 380,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 99.15,
          lineTotal: 650,
        },
      ],
      subtotal: 1840,
      discountTotal: 0,
      gstEnabled: true,
      gstTotal: 280.68,
      grandTotal: 1840,
      totalCost: 1000,
      paymentMode: 'Split',
      cashPaid: 640,
      upiPaid: 0,
      cardPaid: 0,
      amountPaid: 640,
      dueAmount: 1200,
      status: 'Completed',
    },
    {
      id: 'SALE-002',
      invoiceNo: `INV-${todayYmd.replace(/-/g, '')}-02`,
      date: daysAgoIso(0, 12, 40),
      customerId: 'CUST-1002',
      customerName: 'Ananya Mondal',
      customerPhone: '9732199881',
      items: [
        {
          productId: 'PRD-105',
          sku: '890100105',
          name: '10000mAh Slim Power Bank',
          qty: 1,
          unitPrice: 899,
          costPrice: 540,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 137.14,
          lineTotal: 899,
        },
        {
          productId: 'PRD-103',
          sku: '890100103',
          name: '11D Matte Tempered Glass',
          qty: 2,
          unitPrice: 120,
          costPrice: 38,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 36.61,
          lineTotal: 240,
        },
      ],
      subtotal: 1139,
      discountTotal: 0,
      gstEnabled: true,
      gstTotal: 173.75,
      grandTotal: 1139,
      totalCost: 616,
      paymentMode: 'UPI',
      cashPaid: 0,
      upiPaid: 1139,
      cardPaid: 0,
      amountPaid: 1139,
      dueAmount: 0,
      status: 'Completed',
    },
    {
      id: 'SALE-003',
      invoiceNo: `INV-${todayYmd.replace(/-/g, '')}-03`,
      date: daysAgoIso(0, 14, 10),
      customerId: null,
      customerName: 'Walk-in Customer',
      items: [
        {
          productId: 'PRD-104',
          sku: '890100104',
          name: 'Braided USB-C Cable 1.5m',
          qty: 2,
          unitPrice: 180,
          costPrice: 75,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 54.92,
          lineTotal: 360,
        },
        {
          productId: 'PRD-108',
          sku: '890100108',
          name: 'PVC Card Print & Lamination',
          qty: 4,
          unitPrice: 50,
          costPrice: 14,
          discountAmount: 0,
          gstRate: 0,
          gstAmount: 0,
          lineTotal: 200,
        },
      ],
      subtotal: 560,
      discountTotal: 0,
      gstEnabled: true,
      gstTotal: 54.92,
      grandTotal: 560,
      totalCost: 206,
      paymentMode: 'Cash',
      cashPaid: 560,
      upiPaid: 0,
      cardPaid: 0,
      amountPaid: 560,
      dueAmount: 0,
      status: 'Completed',
    },
    {
      id: 'SALE-004',
      invoiceNo: 'INV-HIST-04',
      date: daysAgoIso(1, 16, 20),
      customerId: 'CUST-1003',
      customerName: 'Bikash Ghosh',
      customerPhone: '9434011229',
      items: [
        {
          productId: 'PRD-101',
          sku: '890100101',
          name: 'Type-C Fast Charger 33W',
          qty: 2,
          unitPrice: 650,
          costPrice: 380,
          discountAmount: 50,
          gstRate: 18,
          gstAmount: 190.68,
          lineTotal: 1250,
        },
        {
          productId: 'PRD-107',
          sku: '890100107',
          name: '64GB MicroSD Class 10 Card',
          qty: 2,
          unitPrice: 440,
          costPrice: 270,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 134.24,
          lineTotal: 880,
        },
      ],
      subtotal: 2180,
      discountTotal: 50,
      gstEnabled: true,
      gstTotal: 324.92,
      grandTotal: 2130,
      totalCost: 1300,
      paymentMode: 'Split',
      cashPaid: 500,
      upiPaid: 780,
      cardPaid: 0,
      amountPaid: 1280,
      dueAmount: 850,
      status: 'Completed',
    },
    {
      id: 'SALE-005',
      invoiceNo: 'INV-HIST-05',
      date: daysAgoIso(2, 13, 5),
      customerId: null,
      customerName: 'Walk-in Customer',
      items: [
        {
          productId: 'PRD-102',
          sku: '890100102',
          name: 'TWS Bluetooth Earbuds Pro',
          qty: 1,
          unitPrice: 1190,
          costPrice: 620,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 181.53,
          lineTotal: 1190,
        },
        {
          productId: 'PRD-106',
          sku: '890100106',
          name: 'Silicone Shockproof Back Cover',
          qty: 2,
          unitPrice: 199,
          costPrice: 65,
          discountAmount: 0,
          gstRate: 12,
          gstAmount: 42.64,
          lineTotal: 398,
        },
      ],
      subtotal: 1588,
      discountTotal: 0,
      gstEnabled: true,
      gstTotal: 224.17,
      grandTotal: 1588,
      totalCost: 750,
      paymentMode: 'UPI',
      cashPaid: 0,
      upiPaid: 1588,
      cardPaid: 0,
      amountPaid: 1588,
      dueAmount: 0,
      status: 'Completed',
    },
    {
      id: 'SALE-006',
      invoiceNo: 'INV-HIST-06',
      date: daysAgoIso(3, 15, 30),
      customerId: null,
      customerName: 'Walk-in Customer',
      items: [
        {
          productId: 'PRD-110',
          sku: '890100110',
          name: 'Wired Neckband Sport Bass',
          qty: 3,
          unitPrice: 399,
          costPrice: 210,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 182.59,
          lineTotal: 1197,
        },
        {
          productId: 'PRD-111',
          sku: '890100111',
          name: 'Car Dual-Port Fast Adapter',
          qty: 2,
          unitPrice: 350,
          costPrice: 180,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 106.78,
          lineTotal: 700,
        },
      ],
      subtotal: 1897,
      discountTotal: 0,
      gstEnabled: true,
      gstTotal: 289.37,
      grandTotal: 1897,
      totalCost: 990,
      paymentMode: 'Cash',
      cashPaid: 1897,
      upiPaid: 0,
      cardPaid: 0,
      amountPaid: 1897,
      dueAmount: 0,
      status: 'Completed',
    },
    {
      id: 'SALE-007',
      invoiceNo: 'INV-HIST-07',
      date: daysAgoIso(4, 18, 0),
      customerId: 'CUST-1004',
      customerName: 'Priya Chatterjee',
      customerPhone: '9800456712',
      items: [
        {
          productId: 'PRD-109',
          sku: '890100109',
          name: 'A4 Glossy Photo Paper (20 Sheet)',
          qty: 2,
          unitPrice: 160,
          costPrice: 85,
          discountAmount: 0,
          gstRate: 12,
          gstAmount: 34.29,
          lineTotal: 320,
        },
        {
          productId: 'PRD-101',
          sku: '890100101',
          name: 'Type-C Fast Charger 33W',
          qty: 1,
          unitPrice: 650,
          costPrice: 380,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 99.15,
          lineTotal: 650,
        },
      ],
      subtotal: 970,
      discountTotal: 0,
      gstEnabled: true,
      gstTotal: 133.44,
      grandTotal: 970,
      totalCost: 550,
      paymentMode: 'Split',
      cashPaid: 620,
      upiPaid: 0,
      cardPaid: 0,
      amountPaid: 620,
      dueAmount: 350,
      status: 'Completed',
    },
    {
      id: 'SALE-008',
      invoiceNo: 'INV-HIST-08',
      date: daysAgoIso(5, 11, 45),
      customerId: null,
      customerName: 'Walk-in Customer',
      items: [
        {
          productId: 'PRD-105',
          sku: '890100105',
          name: '10000mAh Slim Power Bank',
          qty: 2,
          unitPrice: 899,
          costPrice: 540,
          discountAmount: 0,
          gstRate: 18,
          gstAmount: 274.27,
          lineTotal: 1798,
        },
        {
          productId: 'PRD-112',
          sku: '890100112',
          name: 'Passport Photo Set (8 pcs)',
          qty: 5,
          unitPrice: 40,
          costPrice: 10,
          discountAmount: 0,
          gstRate: 0,
          gstAmount: 0,
          lineTotal: 200,
        },
      ],
      subtotal: 1998,
      discountTotal: 0,
      gstEnabled: true,
      gstTotal: 274.27,
      grandTotal: 1998,
      totalCost: 1130,
      paymentMode: 'Card',
      cashPaid: 0,
      upiPaid: 0,
      cardPaid: 1998,
      amountPaid: 1998,
      dueAmount: 0,
      status: 'Completed',
    },
    {
      id: 'SALE-009',
      invoiceNo: 'INV-HIST-09',
      date: daysAgoIso(6, 17, 10),
      customerId: 'CUST-1002',
      customerName: 'Ananya Mondal',
      customerPhone: '9732199881',
      items: [
        {
          productId: 'PRD-102',
          sku: '890100102',
          name: 'TWS Bluetooth Earbuds Pro',
          qty: 2,
          unitPrice: 1190,
          costPrice: 620,
          discountAmount: 80,
          gstRate: 18,
          gstAmount: 350.85,
          lineTotal: 2300,
        },
      ],
      subtotal: 2380,
      discountTotal: 80,
      gstEnabled: true,
      gstTotal: 350.85,
      grandTotal: 2300,
      totalCost: 1240,
      paymentMode: 'UPI',
      cashPaid: 0,
      upiPaid: 2300,
      cardPaid: 0,
      amountPaid: 2300,
      dueAmount: 0,
      status: 'Completed',
    },
  ];

  const pos_khata: KhataEntry[] = [
    {
      id: 'KH-3001',
      customerId: 'CUST-1001',
      customerName: 'Ramesh Das',
      invoiceId: `INV-${todayYmd.replace(/-/g, '')}-01`,
      type: 'DEBIT',
      amount: 1200,
      paymentMode: 'Credit/Due',
      note: 'Remaining balance from Bill #01',
      date: daysAgoIso(0, 10, 15),
    },
    {
      id: 'KH-3002',
      customerId: 'CUST-1003',
      customerName: 'Bikash Ghosh',
      invoiceId: 'INV-HIST-04',
      type: 'DEBIT',
      amount: 1350,
      paymentMode: 'Credit/Due',
      note: 'Bulk charger & SD card order',
      date: daysAgoIso(1, 16, 20),
    },
    {
      id: 'KH-3003',
      customerId: 'CUST-1003',
      customerName: 'Bikash Ghosh',
      type: 'CREDIT',
      amount: 500,
      paymentMode: 'UPI',
      note: 'Partial payment received via PhonePe',
      date: daysAgoIso(0, 11, 5),
    },
    {
      id: 'KH-3004',
      customerId: 'CUST-1004',
      customerName: 'Priya Chatterjee',
      invoiceId: 'INV-HIST-07',
      type: 'DEBIT',
      amount: 350,
      paymentMode: 'Credit/Due',
      note: 'Balance due from photo paper & charger',
      date: daysAgoIso(4, 18, 0),
    },
  ];

  const pos_order_khata: OrderKhata[] = [
    {
      id: 'ORD-4001',
      customerName: 'Suman Roy',
      phone: '9732011223',
      orderDetails: 'Custom PVC Card Printing x 50 + Lamination',
      orderDate: todayYmd,
      deliveryDate: daysFromNowYmd(3),
      totalAmount: 1500,
      advancePaid: 500,
      balanceDue: 1000,
      status: 'In Progress',
    },
    {
      id: 'ORD-4002',
      customerName: 'Debolina Sen',
      phone: '9832144556',
      orderDetails: 'Samsung S23 Ultra Tempered Glass + MagSafe Case',
      orderDate: daysFromNowYmd(-1),
      deliveryDate: daysFromNowYmd(1),
      totalAmount: 850,
      advancePaid: 300,
      balanceDue: 550,
      status: 'Ready',
    },
    {
      id: 'ORD-4003',
      customerName: 'Tapas Maity',
      phone: '9434877661',
      orderDetails: '100 Glossy Photo Prints (4x6) + Spiral Album',
      orderDate: todayYmd,
      deliveryDate: daysFromNowYmd(4),
      totalAmount: 1200,
      advancePaid: 400,
      balanceDue: 800,
      status: 'Pending',
    },
  ];

  const pos_expenses: Expense[] = [
    {
      id: 'EXP-501',
      date: todayYmd,
      category: 'Tea/Misc',
      paymentMode: 'Cash',
      amount: 120,
      notes: 'Evening tea, snacks & packing tape',
    },
    {
      id: 'EXP-502',
      date: daysFromNowYmd(-1),
      category: 'Electricity',
      paymentMode: 'UPI',
      amount: 850,
      notes: 'Prepaid meter recharge',
    },
    {
      id: 'EXP-503',
      date: daysFromNowYmd(-3),
      category: 'Internet',
      paymentMode: 'UPI',
      amount: 599,
      notes: 'Shop fiber broadband monthly bill',
    },
    {
      id: 'EXP-504',
      date: daysFromNowYmd(-5),
      category: 'Maintenance',
      paymentMode: 'Cash',
      amount: 450,
      notes: 'Printer head cleaning & thermal roll box',
    },
  ];

  const pos_notes: ShopNote[] = [
    {
      id: 'NT-1',
      text: 'Restock 11D Tempered Glass & Power Banks from Bengal Wholesale',
      done: false,
      createdAt: daysAgoIso(0, 9, 30),
    },
    {
      id: 'NT-2',
      text: 'Call Suman Roy once PVC card lamination is finished',
      done: false,
      createdAt: daysAgoIso(0, 11, 0),
    },
    {
      id: 'NT-3',
      text: 'Tally evening cash drawer before closing',
      done: true,
      createdAt: daysAgoIso(1, 19, 0),
    },
  ];

  const pos_supplier_purchases: SupplierPurchase[] = [
    {
      id: 'SP-601',
      supplierId: 'SUP-2001',
      supplierName: 'Bengal Wholesale Distributors',
      productId: 'PRD-101',
      productName: 'Type-C Fast Charger 33W',
      qty: 20,
      unitCost: 380,
      totalCost: 7600,
      paidAmount: 5000,
      dueAmount: 2600,
      paymentMode: 'Bank',
      date: daysAgoIso(6, 15, 0),
      note: 'Batch refill',
    },
  ];

  return {
    pos_products,
    pos_sales,
    pos_customers,
    pos_suppliers,
    pos_khata,
    pos_order_khata,
    pos_expenses,
    pos_settings,
    pos_notes,
    pos_held_bills: [],
    pos_supplier_purchases,
  };
}

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed to persist ${key}`, err);
  }
}

export function loadOrSeedDatabase(): PosDatabase {
  const seed = createDemoSeed();
  const hasProducts = localStorage.getItem(STORAGE_KEYS.products) !== null;
  if (!hasProducts) {
    saveDatabase(seed);
    return seed;
  }
  return {
    pos_products: loadFromStorage<Product[]>(STORAGE_KEYS.products, seed.pos_products),
    pos_sales: loadFromStorage<Sale[]>(STORAGE_KEYS.sales, seed.pos_sales),
    pos_customers: loadFromStorage<Customer[]>(STORAGE_KEYS.customers, seed.pos_customers),
    pos_suppliers: loadFromStorage<Supplier[]>(STORAGE_KEYS.suppliers, seed.pos_suppliers),
    pos_khata: loadFromStorage<KhataEntry[]>(STORAGE_KEYS.khata, seed.pos_khata),
    pos_order_khata: loadFromStorage<OrderKhata[]>(STORAGE_KEYS.orderKhata, seed.pos_order_khata),
    pos_expenses: loadFromStorage<Expense[]>(STORAGE_KEYS.expenses, seed.pos_expenses),
    pos_settings: { ...seed.pos_settings, ...loadFromStorage<Partial<Settings>>(STORAGE_KEYS.settings, {}) },
    pos_notes: loadFromStorage<ShopNote[]>(STORAGE_KEYS.notes, seed.pos_notes),
    pos_held_bills: loadFromStorage<HeldBill[]>(STORAGE_KEYS.heldBills, []),
    pos_supplier_purchases: loadFromStorage<SupplierPurchase[]>(
      STORAGE_KEYS.supplierPurchases,
      seed.pos_supplier_purchases
    ),
  };
}

export function saveDatabase(db: PosDatabase): void {
  saveToStorage(STORAGE_KEYS.products, db.pos_products);
  saveToStorage(STORAGE_KEYS.sales, db.pos_sales);
  saveToStorage(STORAGE_KEYS.customers, db.pos_customers);
  saveToStorage(STORAGE_KEYS.suppliers, db.pos_suppliers);
  saveToStorage(STORAGE_KEYS.khata, db.pos_khata);
  saveToStorage(STORAGE_KEYS.orderKhata, db.pos_order_khata);
  saveToStorage(STORAGE_KEYS.expenses, db.pos_expenses);
  saveToStorage(STORAGE_KEYS.settings, db.pos_settings);
  saveToStorage(STORAGE_KEYS.notes, db.pos_notes);
  saveToStorage(STORAGE_KEYS.heldBills, db.pos_held_bills);
  saveToStorage(STORAGE_KEYS.supplierPurchases, db.pos_supplier_purchases);
}

export function loadCashTally(): CashTallyState {
  return loadFromStorage<CashTallyState>(STORAGE_KEYS.cashTally, {
    counts: { 500: 0, 200: 0, 100: 0, 50: 0, 20: 0, 10: 0, 5: 0, 2: 0, 1: 0 },
    updatedAt: '',
  });
}

export function saveCashTally(state: CashTallyState): void {
  saveToStorage(STORAGE_KEYS.cashTally, state);
}

export function exportBackupJson(): string {
  const payload: Record<string, unknown> = {};
  Object.values(STORAGE_KEYS).forEach((key) => {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      try {
        payload[key] = JSON.parse(raw);
      } catch {
        payload[key] = raw;
      }
    }
  });
  return JSON.stringify(
    {
      app: 'POS Management Plus',
      exportedAt: new Date().toISOString(),
      data: payload,
    },
    null,
    2
  );
}

export function parseBackupJson(rawText: string): Partial<PosDatabase> {
  const parsed = JSON.parse(rawText);
  const data = (parsed?.data ?? parsed) as Record<string, unknown>;
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid backup format.');
  }
  const allowedKeys = Object.values(STORAGE_KEYS);
  const foundAny = allowedKeys.some((k) => k in data);
  if (!foundAny) {
    throw new Error('Backup file does not contain POS Management Plus data.');
  }
  return data as Partial<PosDatabase>;
}
