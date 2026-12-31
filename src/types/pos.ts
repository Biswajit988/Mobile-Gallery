export type NavTab =
  | 'home'
  | 'sales'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'pos-khata'
  | 'order-khata'
  | 'expenses'
  | 'utility'
  | 'reports'
  | 'settings';

export type PaymentMode = 'Cash' | 'UPI' | 'Card' | 'Credit/Due' | 'Split';

export type BillingMode = 'GST' | 'Non-GST';

export type PaperSize = '58mm' | '80mm' | 'A4';

export type OrderStatus = 'Pending' | 'In Progress' | 'Ready' | 'Delivered';

export type ExpenseCategory =
  | 'Rent'
  | 'Electricity'
  | 'Staff'
  | 'Internet'
  | 'Tea/Misc'
  | 'Maintenance'
  | 'Purchase';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  costPrice: number;
  salePrice: number;
  gstRate: number;
  stock: number;
  lowStockLevel: number;
  unit?: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  price: number;
  costPrice: number;
  qty: number;
  discountPercent: number;
  gstRate: number;
}

export interface SaleItem {
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
  costPrice: number;
  discountAmount: number;
  gstRate: number;
  gstAmount: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  invoiceNo: string;
  date: string; // ISO string
  customerId: string | null;
  customerName: string;
  customerPhone?: string;
  items: SaleItem[];
  subtotal: number;
  discountTotal: number;
  gstEnabled: boolean;
  gstTotal: number;
  grandTotal: number;
  totalCost: number;
  paymentMode: PaymentMode;
  cashPaid: number;
  upiPaid: number;
  cardPaid: number;
  amountPaid: number;
  dueAmount: number;
  status: 'Completed' | 'Returned';
  note?: string;
}

export interface HeldBill {
  id: string;
  label: string;
  savedAt: string;
  customerId: string | null;
  items: CartItem[];
  cartDiscount: number;
  gstEnabled: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  gstin: string;
  totalSpent: number;
  dueBalance: number;
  createdAt: string;
}

export interface Supplier {
  id: string;
  company: string;
  contactPerson: string;
  phone: string;
  address: string;
  totalPurchased: number;
  payableDue: number;
}

export interface SupplierPurchase {
  id: string;
  supplierId: string;
  supplierName: string;
  productId: string;
  productName: string;
  qty: number;
  unitCost: number;
  totalCost: number;
  paidAmount: number;
  dueAmount: number;
  paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Credit';
  date: string;
  note?: string;
}

export interface KhataEntry {
  id: string;
  customerId: string;
  customerName: string;
  invoiceId?: string;
  type: 'DEBIT' | 'CREDIT';
  amount: number;
  paymentMode: string;
  note: string;
  date: string; // ISO string
}

export interface OrderKhata {
  id: string;
  customerName: string;
  phone: string;
  orderDetails: string;
  orderDate: string; // YYYY-MM-DD
  deliveryDate: string; // YYYY-MM-DD
  totalAmount: number;
  advancePaid: number;
  balanceDue: number;
  status: OrderStatus;
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  paymentMode: 'Cash' | 'UPI' | 'Card';
  amount: number;
  notes: string;
}

export interface ShopNote {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export interface CashTallyState {
  counts: Record<number, number>;
  updatedAt: string;
}

export interface Settings {
  shopName: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  receiptFooter: string;
  billingMode: BillingMode;
  defaultGstRate: number;
  paperSize: PaperSize;
  theme: 'dark' | 'light';
}

export interface PosDatabase {
  pos_products: Product[];
  pos_sales: Sale[];
  pos_customers: Customer[];
  pos_suppliers: Supplier[];
  pos_khata: KhataEntry[];
  pos_order_khata: OrderKhata[];
  pos_expenses: Expense[];
  pos_settings: Settings;
  pos_notes: ShopNote[];
  pos_held_bills: HeldBill[];
  pos_supplier_purchases: SupplierPurchase[];
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

export type PrintPayload =
  | { kind: 'receipt'; sale: Sale }
  | {
      kind: 'khata-statement';
      customer: Customer;
      entries: KhataEntry[];
    }
  | {
      kind: 'barcodes';
      product: Product;
      quantity: number;
    }
  | {
      kind: 'report';
      title: string;
      rangeLabel: string;
      headers: string[];
      rows: (string | number)[][];
      summary?: { label: string; value: string }[];
    };
