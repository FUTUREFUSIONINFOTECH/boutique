export type AppModule = 'website' | 'customer' | 'admin' | 'pos' | 'superadmin';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Return Requested'
  | 'Refunded';

export type ReturnDecision =
  | 'None'
  | 'Pending Review'
  | 'Exchange Approved'
  | 'Refund Approved'
  | 'Rejected';

export type PaymentMethod =
  | 'UPI'
  | 'Credit Card'
  | 'Debit Card'
  | 'Net Banking'
  | 'Wallet'
  | 'Cash'
  | 'COD'
  | 'Split';

export type PaymentGateway = 'Razorpay' | 'Cashfree' | 'POS Terminal' | 'Cash on Delivery';

// Categories are managed dynamically by Super Admin.
export type ProductCategory = string;

export interface ProductCategoryRecord {
  id: string;
  name: string;
  subcategories: string[];
  active: boolean;
  createdAt: string;
}


export interface SupplierPurchase {
  id: string;
  purchaseDate: string;
  supplierName: string;
  supplierContact: string;
  supplierInvoice: string;
  productId: string;
  productName: string;
  sku: string;
  variantId: string;
  variantLabel: string;
  quantity: number;
  unitCost: number;
  gstRate: number;
  gstAmount: number;
  additionalCharges: number;
  subtotal: number;
  totalAmount: number;
  landedUnitCost: number;
  notes: string;
  received: boolean;
}

export interface ProductAngle {
  id: string;
  label: string;
  imageUrl: string;
  objectPosition?: string;
  scale?: number;
}

export interface ProductVariant {
  id: string;
  size: string;
  colour: string;
  colourHex: string;
  stock: number;
  lowStockThreshold: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: ProductCategory;
  collection: string;
  description: string;
  fabric: string;
  care: string;
  price: number;
  discountPrice: number;
  costPrice: number;
  gstRate: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isAvailable: boolean;
  imageUrl: string;
  angles: ProductAngle[];
  variants: ProductVariant[];
}

export interface CartItem {
  productId: string;
  variantId: string;
  name: string;
  sku: string;
  imageUrl: string;
  size: string;
  colour: string;
  unitPrice: number;
  mrp: number;
  gstRate: number;
  quantity: number;
}

export interface CustomerAddress {
  id: string;
  label: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  email: string;
  password?: string;
  joinedAt: string;
  addresses: CustomerAddress[];
  totalOrders: number;
  totalSpent: number;
  lastActive: string;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  name: string;
  sku: string;
  size: string;
  colour: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  lineTotal: number;
}

export interface PaymentBreakdown {
  cash: number;
  card: number;
  upi: number;
  changeReturned?: number;
}

export interface PosShift {
  staffId: string;
  loginId: string;
  staffName: string;
  role: StaffMember['role'];
  counterName: string;
  openingCash: number;
  startedAt: string;
}

export interface Order {
  id: string;
  invoiceNumber: string;
  txnId: string;
  channel: 'online' | 'offline';
  createdAt: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  deliveryAddress: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  taxAmount: number;
  deliveryCharge: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentBreakdown?: PaymentBreakdown;
  paymentGateway: PaymentGateway;
  paymentStatus: 'Paid' | 'Pending' | 'Refunded';
  status: OrderStatus;
  staffId?: string;
  staffLoginId?: string;
  staffName?: string;
  syncedFromOffline?: boolean;
  returnReason?: string;
  returnDecision?: ReturnDecision;
  resolutionNote?: string;
  resolvedBy?: string;
}

export interface OfflineTransaction {
  txnId: string;
  invoiceNumber: string;
  createdAt: string;
  order: Order;
  syncStatus: 'pending' | 'retrying' | 'conflict' | 'synced';
  attempts: number;
  note?: string;
}

export interface StockMovement {
  id: string;
  timestamp: string;
  productId: string;
  productName: string;
  sku: string;
  variantLabel: string;
  type: 'Stock In' | 'Stock Out' | 'Damaged' | 'Adjustment' | 'Online Sale' | 'Offline POS' | 'Return';
  quantityDelta: number;
  resultingStock: number;
  actor: string;
  reference: string;
}

export interface StaffPermissions {
  billing: boolean;
  inventory: boolean;
  orders: boolean;
  products: boolean;
  reports: boolean;
  customers: boolean;
}

export interface StaffMember {
  id: string;
  loginId: string;
  passcode: string;
  name: string;
  email: string;
  mobile: string;
  govId: string;
  address: string;
  emergencyContact: string;
  shift: 'Morning (10 AM – 5 PM)' | 'Evening (2 PM – 9 PM)' | 'Full Day';
  joinedAt: string;
  role: 'Owner' | 'Store Manager' | 'POS Cashier' | 'Inventory Lead' | 'Super Admin';
  active: boolean;
  lastLogin: string;
  permissions: StaffPermissions;
}

export interface Coupon {
  code: string;
  label: string;
  type: 'percent' | 'flat';
  value: number;
  minOrder: number;
  active: boolean;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  module: 'Customer App' | 'Store Admin' | 'POS' | 'Sync Engine' | 'Super Admin';
  action: string;
  detail: string;
}

export interface SyncLog {
  id: string;
  timestamp: string;
  batchSize: number;
  syncedCount: number;
  duplicateSkipped: number;
  conflictsResolved: number;
  status: 'Completed' | 'Resolved with Notes';
  summary: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  surfaceStrong: string;
  border: string;
  button: string;
  buttonText: string;
  defaultDark?: boolean;
}

export interface ThemeConfig {
  presetId: string;
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  surfaceStrong: string;
  border: string;
  button: string;
  buttonText: string;
  fontPairing: 'playfair-jakarta' | 'cormorant-dm' | 'jakarta-dm';
  mode: 'light' | 'dark';
}

export interface BoutiqueInfo {
  name: string;
  tagline: string;
  address: string;
  cityState: string;
  phone: string;
  email: string;
  whatsapp: string;
  gstin: string;
  openingHours: string;
  freeDeliveryThreshold: number;
  standardDeliveryFee: number;
  branchCode: string;
  licenseTier: string;
}
