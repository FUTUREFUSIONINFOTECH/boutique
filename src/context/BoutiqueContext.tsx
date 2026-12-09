import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_THEME,
  INITIAL_AUDIT_LOGS,
  INITIAL_BOUTIQUE_INFO,
  INITIAL_COUPONS,
  INITIAL_CUSTOMERS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_STAFF,
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_SYNC_LOGS,
  resolveBoutiqueImageUrl,
  THEME_PRESETS,
} from '../data/seedData';
import {
  AuditLog,
  BoutiqueInfo,
  CartItem,
  Coupon,
  Customer,
  CustomerAddress,
  OfflineTransaction,
  Order,
  OrderItem,
  OrderStatus,
  PaymentBreakdown,
  PaymentGateway,
  PaymentMethod,
  PosShift,
  Product,
  ProductCategoryRecord,
  ReturnDecision,
  StaffMember,
  StockMovement,
  SupplierPurchase,
  SyncLog,
  ThemeConfig,
} from '../types/boutique';

interface ToastMessage {
  id: string;
  text: string;
}

interface BoutiqueContextValue {
  boutiqueInfo: BoutiqueInfo;
  updateBoutiqueInfo: (patch: Partial<BoutiqueInfo>) => void;
  theme: ThemeConfig;
  setTheme: (next: ThemeConfig) => void;
  applyThemePreset: (presetId: string) => void;
  resetTheme: () => void;
  toggleDarkMode: () => void;
  products: Product[];
  categories: ProductCategoryRecord[];
  addCategory: (
    category: Omit<ProductCategoryRecord, 'id' | 'createdAt'>
  ) => void;
  updateCategory: (category: ProductCategoryRecord) => void;
  deleteCategory: (categoryId: string) => void;
  supplierPurchases: SupplierPurchase[];
  recordSupplierPurchase: (purchase: Omit<SupplierPurchase, 'id' | 'productName' | 'sku' | 'variantLabel' | 'subtotal' | 'gstAmount' | 'totalAmount' | 'landedUnitCost' | 'received'>) => void;
  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (productId: string) => void;
  adjustStock: (params: {
    productId: string;
    variantId: string;
    type: StockMovement['type'];
    quantityDelta: number;
    reference: string;
    actor?: string;
  }) => void;
  cart: CartItem[];
  addToCart: (product: Product, variantId: string, quantity?: number) => void;
  updateCartQty: (productId: string, variantId: string, quantity: number) => void;
  removeFromCart: (productId: string, variantId: string) => void;
  clearCart: () => void;
  coupons: Coupon[];
  // Customer Auth
  isCustomerSignedIn: boolean;
  activeCustomer: Customer;
  customers: Customer[];
  signInCustomer: (params: { name?: string; mobile: string; email?: string; password?: string; addressLine?: string; city?: string; pincode?: string }) => void;
  signOutCustomer: () => void;
  updateCustomerProfile: (patch: { name: string; email: string; mobile: string }) => void;
  addCustomerAddress: (address: Omit<CustomerAddress, 'id'>) => void;
  addWalkInCustomer: (params: { name: string; mobile: string; email?: string }) => Customer;
  // Orders & Exchange/Refund Decisions
  orders: Order[];
  placeOnlineOrder: (params: {
    deliveryAddress: string;
    paymentMethod: PaymentMethod;
    paymentGateway: PaymentGateway;
    couponCode?: string;
    discount: number;
    deliveryCharge: number;
  }) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus, note?: string, actor?: string) => void;
  decideReturnOrExchange: (params: {
    orderId: string;
    decision: Exclude<ReturnDecision, 'None' | 'Pending Review'>;
    note: string;
    actor: string;
    role: 'Store Admin' | 'Super Admin';
  }) => void;
  // Staff Auth (Super Admin generated Login IDs)
  loggedInStaff: StaffMember | null;
  loginStaff: (loginId: string, passcode: string) => { ok: boolean; error?: string; staff?: StaffMember };
  logoutStaff: () => void;
  staff: StaffMember[];
  registerStaffWithLoginId: (
    member: Omit<StaffMember, 'id' | 'loginId' | 'passcode' | 'lastLogin' | 'joinedAt'> & {
      customPasscode?: string;
    }
  ) => StaffMember;
  updateStaffMember: (member: StaffMember) => void;
  // POS & Offline Sync
  posShift: PosShift | null;
  startPosShift: (params: {
    loginId: string;
    passcode: string;
    counterName: string;
    openingCash: number;
  }) => { ok: boolean; error?: string; shift?: PosShift };
  endPosShift: () => void;
  isOffline: boolean;
  setIsOffline: (offline: boolean) => void;
  offlineQueue: OfflineTransaction[];
  createPosBill: (params: {
    customer: Customer;
    customerNameOverride?: string;
    customerMobileOverride?: string;
    customerEmailOverride?: string;
    items: OrderItem[];
    discount: number;
    paymentMethod: PaymentMethod;
    paymentBreakdown?: PaymentBreakdown;
    staffMember: StaffMember;
  }) => { order: Order; queuedOffline: boolean };
  syncOfflineQueue: () => { synced: number; duplicates: number; conflicts: number };
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  stockMovements: StockMovement[];
  auditLogs: AuditLog[];
  syncLogs: SyncLog[];
  invoiceOrder: Order | null;
  setInvoiceOrder: (order: Order | null) => void;
  toasts: ToastMessage[];
  notify: (text: string) => void;
  exportBackupJson: () => void;
}

const STORAGE_KEY = 'Boutique_state_v2';

const BoutiqueContext = createContext<BoutiqueContextValue | null>(null);

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function nowLabel(): string {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function BoutiqueProvider({ children }: { children: React.ReactNode }) {
  const [boutiqueInfo, setBoutiqueInfo] = useState<BoutiqueInfo>(() =>
    loadStored('info', INITIAL_BOUTIQUE_INFO)
  );
  const [theme, setThemeState] = useState<ThemeConfig>(() =>
    loadStored('theme', DEFAULT_THEME)
  );
  const [products, setProducts] = useState<Product[]>(() => {
    const stored = loadStored('products', INITIAL_PRODUCTS);
    return stored.map((p) => {
      const seedMatch = INITIAL_PRODUCTS.find((sp) => sp.id === p.id);
      const resolved = resolveBoutiqueImageUrl(p.imageUrl);
      const isExternalOrData = resolved.startsWith('http') || resolved.startsWith('data:');
      const isFreshSeedAsset = INITIAL_PRODUCTS.some((sp) => sp.imageUrl === resolved);
      const nextImg =
        isExternalOrData || isFreshSeedAsset
          ? resolved
          : seedMatch?.imageUrl || resolved;
      const nextAngles = (p.angles || []).map((a) => {
        const angleResolved = resolveBoutiqueImageUrl(a.imageUrl);
        const angleOk =
          angleResolved.startsWith('http') ||
          angleResolved.startsWith('data:') ||
          INITIAL_PRODUCTS.some((sp) => sp.imageUrl === angleResolved);
        return {
          ...a,
          imageUrl: angleOk ? angleResolved : nextImg,
        };
      });
      return {
        ...p,
        imageUrl: nextImg,
        angles: nextAngles.length ? nextAngles : seedMatch?.angles || [],
      };
    });
  });
  const [categories, setCategories] = useState<ProductCategoryRecord[]>(() =>
    loadStored('categories', [
      { id: 'cat-silk-sarees', name: 'Silk Sarees', subcategories: ['Kanchipuram', 'Banarasi', 'Cotton', 'Organza'], active: true, createdAt: new Date().toISOString() },
      { id: 'cat-anarkali', name: 'Anarkali Sets', subcategories: ['Party Wear', 'Festive', 'Bridal'], active: true, createdAt: new Date().toISOString() },
      { id: 'cat-lehengas', name: 'Lehengas', subcategories: ['Bridal', 'Party Wear', 'Designer'], active: true, createdAt: new Date().toISOString() },
      { id: 'cat-kurta', name: 'Kurta Sets', subcategories: ['Straight Cut', 'Palazzo', 'Churidar'], active: true, createdAt: new Date().toISOString() },
      { id: 'cat-accessories', name: 'Accessories', subcategories: ['Potli Bags', 'Clutches', 'Jewellery'], active: true, createdAt: new Date().toISOString() },
    ])
  );
  const [supplierPurchases, setSupplierPurchases] = useState<SupplierPurchase[]>(() =>
    loadStored('supplierPurchases', [])
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    loadStored<CartItem[]>('cart', []).map((item) => ({
      ...item,
      imageUrl: resolveBoutiqueImageUrl(item.imageUrl),
    }))
  );
  const [customers, setCustomers] = useState<Customer[]>(() =>
    loadStored('customers', INITIAL_CUSTOMERS)
  );
  const [activeCustomerId, setActiveCustomerId] = useState<string>(() =>
    loadStored('activeCustomerId', INITIAL_CUSTOMERS[0].id)
  );
  const [isCustomerSignedIn, setIsCustomerSignedIn] = useState<boolean>(() =>
    loadStored('isCustomerSignedIn', true)
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    loadStored('orders', INITIAL_ORDERS)
  );
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineTransaction[]>(() =>
    loadStored('offlineQueue', [])
  );
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(() =>
    loadStored('stockMovements', INITIAL_STOCK_MOVEMENTS)
  );
  const [staff, setStaff] = useState<StaffMember[]>(() =>
    loadStored('staff', INITIAL_STAFF)
  );
  const [loggedInStaffId, setLoggedInStaffId] = useState<string | null>(() =>
    loadStored('loggedInStaffId', null)
  );
  const [posShift, setPosShift] = useState<PosShift | null>(() =>
    loadStored('posShift', null)
  );
  const [wishlist, setWishlist] = useState<string[]>(() =>
    loadStored('wishlist', ['prod-01'])
  );
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() =>
    loadStored('auditLogs', INITIAL_AUDIT_LOGS)
  );
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>(() =>
    loadStored('syncLogs', INITIAL_SYNC_LOGS)
  );
  const [coupons] = useState<Coupon[]>(INITIAL_COUPONS);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const activeCustomer =
    customers.find((c) => c.id === activeCustomerId) || customers[0];

  const loggedInStaff =
    staff.find((s) => s.id === loggedInStaffId && s.active) || null;

  const notify = (text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const pushAudit = (
    module: AuditLog['module'],
    action: string,
    detail: string,
    actor = 'Keerthana Siriyalu',
    role = 'Owner'
  ) => {
    const entry: AuditLog = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: nowLabel(),
      actor,
      role,
      module,
      action,
      detail,
    };
    setAuditLogs((prev) => [entry, ...prev].slice(0, 100));
  };

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_info`, JSON.stringify(boutiqueInfo));
      localStorage.setItem(`${STORAGE_KEY}_theme`, JSON.stringify(theme));
      localStorage.setItem(`${STORAGE_KEY}_products`, JSON.stringify(products));
      localStorage.setItem(`${STORAGE_KEY}_categories`, JSON.stringify(categories));
      localStorage.setItem(`${STORAGE_KEY}_supplierPurchases`, JSON.stringify(supplierPurchases));
      localStorage.setItem(`${STORAGE_KEY}_cart`, JSON.stringify(cart));
      localStorage.setItem(`${STORAGE_KEY}_customers`, JSON.stringify(customers));
      localStorage.setItem(`${STORAGE_KEY}_activeCustomerId`, JSON.stringify(activeCustomerId));
      localStorage.setItem(`${STORAGE_KEY}_isCustomerSignedIn`, JSON.stringify(isCustomerSignedIn));
      localStorage.setItem(`${STORAGE_KEY}_orders`, JSON.stringify(orders));
      localStorage.setItem(`${STORAGE_KEY}_offlineQueue`, JSON.stringify(offlineQueue));
      localStorage.setItem(`${STORAGE_KEY}_stockMovements`, JSON.stringify(stockMovements));
      localStorage.setItem(`${STORAGE_KEY}_staff`, JSON.stringify(staff));
      localStorage.setItem(`${STORAGE_KEY}_loggedInStaffId`, JSON.stringify(loggedInStaffId));
      localStorage.setItem(`${STORAGE_KEY}_posShift`, JSON.stringify(posShift));
      localStorage.setItem(`${STORAGE_KEY}_wishlist`, JSON.stringify(wishlist));
      localStorage.setItem(`${STORAGE_KEY}_auditLogs`, JSON.stringify(auditLogs));
      localStorage.setItem(`${STORAGE_KEY}_syncLogs`, JSON.stringify(syncLogs));
    } catch {
      // ignore storage quota errors
    }
  }, [
    boutiqueInfo,
    theme,
    products,
    categories,
    supplierPurchases,
    cart,
    customers,
    activeCustomerId,
    isCustomerSignedIn,
    orders,
    offlineQueue,
    stockMovements,
    staff,
    loggedInStaffId,
    posShift,
    wishlist,
    auditLogs,
    syncLogs,
  ]);

  // Apply dynamic theme variables across all frames
  useEffect(() => {
    const root = document.documentElement;
    if (theme.mode === 'dark') {
      root.classList.add('dark');
      root.style.setProperty('--b360-bg', '#110f11');
      root.style.setProperty('--b360-surface', '#191518');
      root.style.setProperty('--b360-surface-strong', '#231d22');
      root.style.setProperty('--b360-border', '#30272d');
      root.style.setProperty('--b360-ink', '#f7f3f5');
      root.style.setProperty('--b360-muted', '#b0a3ab');
      root.style.setProperty('--b360-secondary', '#2c1e26');
    } else {
      root.classList.remove('dark');
      root.style.setProperty('--b360-bg', theme.background);
      root.style.setProperty('--b360-surface', theme.surface);
      root.style.setProperty('--b360-surface-strong', theme.surfaceStrong);
      root.style.setProperty('--b360-border', theme.border);
      root.style.setProperty('--b360-ink', '#1a1518');
      root.style.setProperty('--b360-muted', '#63565e');
      root.style.setProperty('--b360-secondary', theme.secondary);
    }

    root.style.setProperty('--b360-primary', theme.primary);
    root.style.setProperty('--b360-button', theme.button);
    root.style.setProperty('--b360-button-text', theme.buttonText);

    if (theme.fontPairing === 'cormorant-dm') {
      root.style.setProperty('--b360-font-display', "'Cormorant Garamond', Georgia, serif");
      root.style.setProperty('--b360-font-body', "'DM Sans', system-ui, sans-serif");
    } else if (theme.fontPairing === 'jakarta-dm') {
      root.style.setProperty('--b360-font-display', "'Plus Jakarta Sans', system-ui, sans-serif");
      root.style.setProperty('--b360-font-body', "'DM Sans', system-ui, sans-serif");
    } else {
      root.style.setProperty('--b360-font-display', "'Playfair Display', Georgia, serif");
      root.style.setProperty('--b360-font-body', "'Plus Jakarta Sans', system-ui, sans-serif");
    }
  }, [theme]);

  const setTheme = (next: ThemeConfig) => setThemeState(next);

  const applyThemePreset = (presetId: string) => {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setThemeState((prev) => ({
      ...prev,
      presetId: preset.id,
      primary: preset.primary,
      secondary: preset.secondary,
      background: preset.background,
      surface: preset.surface,
      surfaceStrong: preset.surfaceStrong,
      border: preset.border,
      button: preset.button,
      buttonText: preset.buttonText,
      mode: preset.defaultDark ? 'dark' : 'light',
    }));
    pushAudit('Super Admin', 'Theme Switched', `Applied ${preset.name} theme to Customer App, Admin & POS.`);
    notify(`Theme synced: ${preset.name}`);
  };

  const resetTheme = () => {
    setThemeState(DEFAULT_THEME);
    pushAudit('Super Admin', 'Theme Reset', 'Restored default Pink & White theme.');
    notify('Restored Pink & White theme');
  };

  const toggleDarkMode = () => {
    setThemeState((prev) => ({
      ...prev,
      mode: prev.mode === 'dark' ? 'light' : 'dark',
    }));
  };

  const updateBoutiqueInfo = (patch: Partial<BoutiqueInfo>) => {
    setBoutiqueInfo((prev) => ({ ...prev, ...patch }));
    pushAudit('Super Admin', 'Store Settings Updated', 'Updated boutique profile & GST invoice header.');
    notify('Store settings saved');
  };


  const recordSupplierPurchase: BoutiqueContextValue['recordSupplierPurchase'] = (input) => {
    const product = products.find((item) => item.id === input.productId);
    const variant = product?.variants.find((item) => item.id === input.variantId);
    if (!product || !variant) {
      notify('Select a valid product and variant before recording the purchase');
      return;
    }
    const subtotal = input.quantity * input.unitCost;
    const gstAmount = subtotal * input.gstRate / 100;
    const totalAmount = subtotal + gstAmount + input.additionalCharges;
    const landedUnitCost = totalAmount / input.quantity;
    const purchase: SupplierPurchase = {
      ...input,
      id: `PUR-${Date.now()}`,
      productName: product.name,
      sku: product.sku,
      variantLabel: `${variant.size} / ${variant.colour}`,
      subtotal,
      gstAmount,
      totalAmount,
      landedUnitCost,
      received: true,
    };
    setSupplierPurchases((prev) => [purchase, ...prev]);
    setProducts((prev) => prev.map((item) => item.id !== product.id ? item : ({
      ...item,
      costPrice: Math.round(landedUnitCost),
      variants: item.variants.map((v) => v.id === variant.id ? { ...v, stock: v.stock + input.quantity } : v),
    })));
    setStockMovements((prev) => [{
      id: `sm-purchase-${Date.now()}`,
      timestamp: nowLabel(),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      variantLabel: `${variant.size} / ${variant.colour}`,
      type: 'Stock In',
      quantityDelta: input.quantity,
      resultingStock: variant.stock + input.quantity,
      actor: 'Super Admin',
      reference: input.supplierInvoice || purchase.id,
    }, ...prev]);
    pushAudit('Super Admin', 'Supplier Purchase Recorded', `${input.quantity} × ${product.name} from ${input.supplierName}; total ${formatINR(totalAmount)}.`, 'Owner', 'Super Admin');
    notify(`Purchase saved and ${input.quantity} units added to stock`);
  };

  const addCategory: BoutiqueContextValue['addCategory'] = (category) => {
    const cleanName = category.name.trim();
    if (!cleanName) return;
    if (categories.some((item) => item.name.toLowerCase() === cleanName.toLowerCase())) {
      notify(`Category "${cleanName}" already exists`);
      return;
    }
    const created: ProductCategoryRecord = {
      ...category,
      name: cleanName,
      id: `cat-${Date.now()}`,
      createdAt: new Date().toISOString(),
      subcategories: category.subcategories.map((s) => s.trim()).filter(Boolean),
    };
    setCategories((prev) => [...prev, created]);
    pushAudit('Super Admin', 'Category Created', `Created category ${cleanName}.`, loggedInStaff?.name || 'Super Admin', 'Super Admin');
    notify(`Category "${cleanName}" added`);
  };

  const updateCategory: BoutiqueContextValue['updateCategory'] = (category) => {
    setCategories((prev) => prev.map((item) => item.id === category.id ? {
      ...category,
      name: category.name.trim(),
      subcategories: category.subcategories.map((s) => s.trim()).filter(Boolean),
    } : item));
    // Keep existing product references aligned when a category is renamed.
    const previous = categories.find((item) => item.id === category.id);
    if (previous && previous.name !== category.name) {
      setProducts((prev) => prev.map((product) => product.category === previous.name ? { ...product, category: category.name } : product));
    }
    notify(`Category "${category.name}" updated`);
  };

  const deleteCategory: BoutiqueContextValue['deleteCategory'] = (categoryId) => {
    const target = categories.find((item) => item.id === categoryId);
    if (!target) return;
    if (products.some((product) => product.category === target.name)) {
      notify('This category is assigned to products. Reassign those products before deleting it.');
      return;
    }
    setCategories((prev) => prev.filter((item) => item.id !== categoryId));
    notify(`Category "${target.name}" deleted`);
  };

  const addProduct = (product: Product) => {
    setProducts((prev) => [product, ...prev]);
    pushAudit('Store Admin', 'Product Created', `${product.name} (${product.sku}).`, loggedInStaff?.name || 'Owner', loggedInStaff?.role || 'Super Admin');
    notify(`Added ${product.name}`);
  };

  const updateProduct = (product: Product) => {
    setProducts((prev) => prev.map((p) => (p.id === product.id ? product : p)));
    pushAudit('Store Admin', 'Product Updated', `${product.name} (${product.sku}).`, loggedInStaff?.name || 'Owner', loggedInStaff?.role || 'Super Admin');
    notify(`Updated ${product.name}`);
  };

  const deleteProduct = (productId: string) => {
    const target = products.find((p) => p.id === productId);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setCart((prev) => prev.filter((c) => c.productId !== productId));
    if (target) {
      pushAudit('Store Admin', 'Product Deleted', `Removed ${target.name}.`, loggedInStaff?.name || 'Owner', loggedInStaff?.role || 'Super Admin');
      notify(`Deleted ${target.name}`);
    }
  };

  const adjustStock: BoutiqueContextValue['adjustStock'] = ({
    productId,
    variantId,
    type,
    quantityDelta,
    reference,
    actor,
  }) => {
    const resolvedActor = actor || loggedInStaff?.name || 'Store Admin';
    let loggedMovement: StockMovement | null = null;
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        return {
          ...p,
          variants: p.variants.map((v) => {
            if (v.id !== variantId) return v;
            const nextStock = Math.max(0, v.stock + quantityDelta);
            loggedMovement = {
              id: `sm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              timestamp: nowLabel(),
              productId: p.id,
              productName: p.name,
              sku: p.sku,
              variantLabel: `${v.size} / ${v.colour}`,
              type,
              quantityDelta,
              resultingStock: nextStock,
              actor: resolvedActor,
              reference,
            };
            return { ...v, stock: nextStock };
          }),
        };
      })
    );
    if (loggedMovement) {
      setStockMovements((prev) => [loggedMovement!, ...prev]);
    }
  };

  const addToCart = (product: Product, variantId: string, quantity = 1) => {
    const variant = product.variants.find((v) => v.id === variantId) || product.variants[0];
    if (!variant || variant.stock <= 0) {
      notify('Selected variant is out of stock');
      return;
    }
    setCart((prev) => {
      const existing = prev.find(
        (item) => item.productId === product.id && item.variantId === variant.id
      );
      if (existing) {
        const nextQty = Math.min(variant.stock, existing.quantity + quantity);
        return prev.map((item) =>
          item.productId === product.id && item.variantId === variant.id
            ? { ...item, quantity: nextQty }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          sku: product.sku,
          imageUrl: product.imageUrl,
          size: variant.size,
          colour: variant.colour,
          unitPrice: product.discountPrice,
          mrp: product.price,
          gstRate: product.gstRate,
          quantity: Math.min(variant.stock, quantity),
        },
      ];
    });
    notify(`Added ${product.name} (${variant.size})`);
  };

  const updateCartQty = (productId: string, variantId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, variantId);
      return;
    }
    const product = products.find((p) => p.id === productId);
    const variant = product?.variants.find((v) => v.id === variantId);
    const maxStock = variant?.stock ?? 99;
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantId === variantId
          ? { ...item, quantity: Math.min(maxStock, quantity) }
          : item
      )
    );
  };

  const removeFromCart = (productId: string, variantId: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantId === variantId))
    );
  };

  const clearCart = () => setCart([]);

  const signInCustomer: BoutiqueContextValue['signInCustomer'] = ({
    name,
    mobile,
    email,
    password,
    addressLine,
    city,
    pincode,
  }) => {
    const cleanMob = mobile.trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const existing = customers.find(
      (c) => (cleanMob && c.mobile === cleanMob) || (cleanEmail && c.email.toLowerCase() === cleanEmail)
    );
    if (existing) {
      setActiveCustomerId(existing.id);
      setIsCustomerSignedIn(true);
      notify(`Welcome back, ${existing.name}`);
      return;
    }
    const created: Customer = {
      id: `cust-${Date.now()}`,
      name: (name || '').trim() || 'Boutique Customer',
      mobile: cleanMob || '9848099887',
      email: (email || '').trim() || 'customer@Boutique.in',
      password,
      joinedAt: new Date().toISOString().slice(0, 10),
      totalOrders: 0,
      totalSpent: 0,
      lastActive: new Date().toISOString().slice(0, 10),
      addresses: [
        {
          id: `addr-${Date.now()}`,
          label: 'Home',
          line1: (addressLine || '').trim() || 'Road No. 36, Jubilee Hills',
          city: (city || '').trim() || 'Hyderabad',
          state: 'Telangana',
          pincode: (pincode || '').trim() || '500033',
          isDefault: true,
        },
      ],
    };
    setCustomers((prev) => [created, ...prev]);
    setActiveCustomerId(created.id);
    setIsCustomerSignedIn(true);
    pushAudit('Customer App', 'Customer Registered', `${created.name} (${created.mobile}) registered.`, created.name, 'Customer');
    notify(`Account created — welcome, ${created.name}`);
  };

  const signOutCustomer = () => {
    setIsCustomerSignedIn(false);
    notify('Signed out of customer account');
  };

  const updateCustomerProfile = (patch: { name: string; email: string; mobile: string }) => {
    setCustomers((prev) =>
      prev.map((c) => (c.id === activeCustomer.id ? { ...c, ...patch } : c))
    );
    notify('Profile updated');
  };

  const addCustomerAddress = (address: Omit<CustomerAddress, 'id'>) => {
    const nextAddr: CustomerAddress = { ...address, id: `addr-${Date.now()}` };
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id !== activeCustomer.id) return c;
        const base = nextAddr.isDefault
          ? c.addresses.map((a) => ({ ...a, isDefault: false }))
          : c.addresses;
        return { ...c, addresses: [nextAddr, ...base] };
      })
    );
    notify('Address saved');
  };

  const addWalkInCustomer = ({
    name,
    mobile,
    email,
  }: {
    name: string;
    mobile: string;
    email?: string;
  }): Customer => {
    const existing = customers.find((c) => c.mobile === mobile.trim());
    if (existing) {
      if (email?.trim() && !existing.email) {
        const updated = { ...existing, email: email.trim() };
        setCustomers((prev) => prev.map((c) => (c.id === existing.id ? updated : c)));
        return updated;
      }
      return existing;
    }
    const created: Customer = {
      id: `cust-${Date.now()}`,
      name: name.trim() || 'Walk-in Customer',
      mobile: mobile.trim(),
      email: email?.trim() || '',
      joinedAt: new Date().toISOString().slice(0, 10),
      totalOrders: 0,
      totalSpent: 0,
      lastActive: new Date().toISOString().slice(0, 10),
      addresses: [
        {
          id: `addr-${Date.now()}`,
          label: 'In-Store Counter',
          line1: boutiqueInfo.address,
          city: 'Hyderabad',
          state: 'Telangana',
          pincode: '500033',
          isDefault: true,
        },
      ],
    };
    setCustomers((prev) => [created, ...prev]);
    return created;
  };

  // Staff login with Super-Admin-generated Login ID
  const loginStaff: BoutiqueContextValue['loginStaff'] = (loginId, passcode) => {
    const cleanId = loginId.trim().toUpperCase();
    const cleanPin = passcode.trim();
    const found = staff.find((s) => s.loginId.toUpperCase() === cleanId);
    if (!found) {
      return { ok: false, error: 'Invalid Staff Login ID. Request an ID from Super Admin.' };
    }
    if (!found.active) {
      return { ok: false, error: 'This staff account is deactivated by Super Admin.' };
    }
    if (found.passcode !== cleanPin) {
      return { ok: false, error: 'Incorrect passcode. Please try again.' };
    }
    const stamp = nowLabel();
    setStaff((prev) =>
      prev.map((s) => (s.id === found.id ? { ...s, lastLogin: stamp } : s))
    );
    setLoggedInStaffId(found.id);
    pushAudit(
      'Store Admin',
      'Staff Logged In',
      `${found.name} (${found.loginId}) signed into Store Admin / POS.`,
      found.name,
      found.role
    );
    notify(`Signed in as ${found.name} (${found.loginId})`);
    return { ok: true, staff: found };
  };

  const logoutStaff = () => {
    if (loggedInStaff) {
      pushAudit(
        'Store Admin',
        'Staff Signed Out',
        `${loggedInStaff.name} (${loggedInStaff.loginId}) ended session.`,
        loggedInStaff.name,
        loggedInStaff.role
      );
    }
    setLoggedInStaffId(null);
    notify('Staff session ended');
  };

  const startPosShift: BoutiqueContextValue['startPosShift'] = ({
    loginId,
    passcode,
    counterName,
    openingCash,
  }) => {
    const cleanId = loginId.trim().toUpperCase();
    const cleanPin = passcode.trim();
    const found = staff.find((s) => s.loginId.toUpperCase() === cleanId);
    if (!found) {
      return { ok: false, error: 'Invalid Staff Login ID. Ask Super Admin to issue an ID.' };
    }
    if (!found.active) {
      return { ok: false, error: 'This staff account is deactivated.' };
    }
    if (found.passcode !== cleanPin) {
      return { ok: false, error: 'Incorrect 4-digit passcode.' };
    }
    if (!found.permissions.billing) {
      return { ok: false, error: `${found.name} does not have POS Billing permission.` };
    }
    const stamp = nowLabel();
    const shift: PosShift = {
      staffId: found.id,
      loginId: found.loginId,
      staffName: found.name,
      role: found.role,
      counterName: counterName.trim() || 'Counter 1',
      openingCash: Math.max(0, Number(openingCash) || 0),
      startedAt: stamp,
    };
    setStaff((prev) =>
      prev.map((s) => (s.id === found.id ? { ...s, lastLogin: stamp } : s))
    );
    setLoggedInStaffId(found.id);
    setPosShift(shift);
    pushAudit(
      'POS',
      'POS Shift Started',
      `${found.name} (${found.loginId}) opened ${shift.counterName} with ${formatINR(shift.openingCash)} float.`,
      found.name,
      found.role
    );
    notify(`Shift started — ${found.name} (${shift.counterName})`);
    return { ok: true, shift };
  };

  const endPosShift = () => {
    if (posShift) {
      pushAudit(
        'POS',
        'POS Shift Closed',
        `${posShift.staffName} (${posShift.loginId}) closed ${posShift.counterName}.`,
        posShift.staffName,
        posShift.role
      );
    }
    setPosShift(null);
    notify('POS shift closed');
  };

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const registerStaffWithLoginId: BoutiqueContextValue['registerStaffWithLoginId'] = (member) => {
    const nextNum = 101 + staff.length + 1;
    const prefix = member.role === 'Super Admin' || member.role === 'Owner' ? 'B360-OWN' : 'B360-STF';
    const loginId = `${prefix}-${nextNum}`;
    const passcode =
      member.customPasscode?.trim() ||
      String(Math.floor(1000 + Math.random() * 8999));

    const { customPasscode: _omit, ...rest } = member;
    void _omit;

    const created: StaffMember = {
      ...rest,
      id: `stf-${Date.now()}`,
      loginId,
      passcode,
      joinedAt: new Date().toISOString().slice(0, 10),
      lastLogin: 'Never logged in',
    };
    setStaff((prev) => [...prev, created]);
    pushAudit(
      'Super Admin',
      'Staff Login Generated',
      `Registered ${created.name} (${created.role}) — Login ID: ${created.loginId}.`
    );
    notify(`Created ${created.name} · ID: ${created.loginId}`);
    return created;
  };

  const updateStaffMember = (member: StaffMember) => {
    setStaff((prev) => prev.map((s) => (s.id === member.id ? member : s)));
    pushAudit('Super Admin', 'Staff Updated', `Updated access/status for ${member.name} (${member.loginId}).`);
  };

  const generateNextOrderNum = () => {
    const seq = 1049 + orders.length + offlineQueue.length;
    return {
      id: `ORD-2026-${seq}`,
      invoiceNumber: `INV-B360-2026-${seq}`,
    };
  };

  const placeOnlineOrder: BoutiqueContextValue['placeOnlineOrder'] = ({
    deliveryAddress,
    paymentMethod,
    paymentGateway,
    couponCode,
    discount,
    deliveryCharge,
  }) => {
    const { id, invoiceNumber } = generateNextOrderNum();
    const orderItems: OrderItem[] = cart.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      name: item.name,
      sku: item.sku,
      size: item.size,
      colour: item.colour,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      gstRate: item.gstRate,
      lineTotal: item.unitPrice * item.quantity,
    }));
    const subtotal = orderItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const taxable = Math.max(0, subtotal - discount);
    const avgTax =
      subtotal > 0
        ? Math.round(
            orderItems.reduce(
              (sum, i) => sum + ((i.lineTotal / subtotal) * taxable * i.gstRate) / 100,
              0
            )
          )
        : 0;
    const grandTotal = taxable + avgTax + deliveryCharge;

    const newOrder: Order = {
      id,
      invoiceNumber,
      txnId: `TXN-ONL-${Math.floor(10000 + Math.random() * 89999)}`,
      channel: 'online',
      createdAt: new Date().toISOString(),
      customerId: activeCustomer.id,
      customerName: activeCustomer.name,
      customerMobile: activeCustomer.mobile,
      customerEmail: activeCustomer.email,
      deliveryAddress,
      items: orderItems,
      subtotal,
      discount,
      couponCode: couponCode || undefined,
      taxAmount: avgTax,
      deliveryCharge,
      grandTotal,
      paymentMethod,
      paymentGateway,
      paymentStatus: paymentMethod === 'COD' ? 'Pending' : 'Paid',
      status: paymentMethod === 'COD' ? 'Pending' : 'Confirmed',
      returnDecision: 'None',
    };

    setOrders((prev) => [newOrder, ...prev]);

    orderItems.forEach((item) => {
      adjustStock({
        productId: item.productId,
        variantId: item.variantId,
        type: 'Online Sale',
        quantityDelta: -item.quantity,
        reference: newOrder.id,
        actor: `Customer App (${paymentGateway})`,
      });
    });

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === activeCustomer.id
          ? {
              ...c,
              totalOrders: c.totalOrders + 1,
              totalSpent: c.totalSpent + grandTotal,
              lastActive: new Date().toISOString().slice(0, 10),
            }
          : c
      )
    );

    clearCart();
    pushAudit(
      'Customer App',
      'Online Order Placed',
      `${newOrder.id} synced to Store Admin & Super Admin (${formatINR(grandTotal)}).`,
      activeCustomer.name,
      'Customer'
    );
    notify(`Order ${newOrder.id} placed & synced`);
    return newOrder;
  };

  const updateOrderStatus = (
    orderId: string,
    status: OrderStatus,
    note?: string,
    actor?: string
  ) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        return {
          ...o,
          status,
          paymentStatus: status === 'Refunded' ? 'Refunded' : o.paymentStatus,
          returnReason: status === 'Return Requested' && note ? note : o.returnReason,
          returnDecision:
            status === 'Return Requested' ? 'Pending Review' : o.returnDecision,
        };
      })
    );
    const resolvedActor = actor || loggedInStaff?.name || 'Owner';
    pushAudit(
      status === 'Return Requested' ? 'Customer App' : 'Store Admin',
      'Order Status Updated',
      `${orderId} → ${status}${note ? ` (${note})` : ''}.`,
      resolvedActor,
      status === 'Return Requested' ? 'Customer' : loggedInStaff?.role || 'Super Admin'
    );
    notify(`${orderId} → ${status}`);
  };

  const decideReturnOrExchange: BoutiqueContextValue['decideReturnOrExchange'] = ({
    orderId,
    decision,
    note,
    actor,
    role,
  }) => {
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const nextStatus: OrderStatus =
          decision === 'Refund Approved'
            ? 'Refunded'
            : decision === 'Exchange Approved'
              ? 'Processing'
              : 'Delivered';
        return {
          ...o,
          status: nextStatus,
          paymentStatus: decision === 'Refund Approved' ? 'Refunded' : o.paymentStatus,
          returnDecision: decision,
          resolutionNote: note,
          resolvedBy: `${actor} (${role})`,
        };
      })
    );

    if (target && decision === 'Refund Approved') {
      target.items.forEach((item) => {
        adjustStock({
          productId: item.productId,
          variantId: item.variantId,
          type: 'Return',
          quantityDelta: item.quantity,
          reference: `${orderId} Refund Restock`,
          actor,
        });
      });
    }

    pushAudit(
      role,
      decision,
      `${orderId}: ${decision} by ${actor}. ${note}`,
      actor,
      role
    );
    notify(`${orderId}: ${decision}`);
  };

  const createPosBill: BoutiqueContextValue['createPosBill'] = ({
    customer,
    customerNameOverride,
    customerMobileOverride,
    customerEmailOverride,
    items,
    discount,
    paymentMethod,
    paymentBreakdown,
    staffMember,
  }) => {
    const { id, invoiceNumber } = generateNextOrderNum();
    const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
    const taxable = Math.max(0, subtotal - discount);
    const taxAmount =
      subtotal > 0
        ? Math.round(
            items.reduce(
              (sum, i) => sum + ((i.lineTotal / subtotal) * taxable * i.gstRate) / 100,
              0
            )
          )
        : 0;
    const grandTotal = taxable + taxAmount;
    const txnId = isOffline
      ? `TXN-OFF-${Date.now().toString().slice(-6)}`
      : `TXN-POS-${Date.now().toString().slice(-6)}`;

    const resolvedBreakdown: PaymentBreakdown = paymentBreakdown || {
      cash: paymentMethod === 'Cash' ? grandTotal : 0,
      card: paymentMethod === 'Credit Card' || paymentMethod === 'Debit Card' ? grandTotal : 0,
      upi: paymentMethod === 'UPI' ? grandTotal : 0,
    };

    const newOrder: Order = {
      id,
      invoiceNumber,
      txnId,
      channel: 'offline',
      createdAt: new Date().toISOString(),
      customerId: customer.id,
      customerName: (customerNameOverride || customer.name).trim(),
      customerMobile: (customerMobileOverride || customer.mobile).trim(),
      customerEmail: (customerEmailOverride ?? customer.email).trim(),
      deliveryAddress: `In-Store Counter Pickup — ${boutiqueInfo.name}`,
      items,
      subtotal,
      discount,
      taxAmount,
      deliveryCharge: 0,
      grandTotal,
      paymentMethod,
      paymentBreakdown: resolvedBreakdown,
      paymentGateway: 'POS Terminal',
      paymentStatus: 'Paid',
      status: 'Delivered',
      staffId: staffMember.id,
      staffLoginId: staffMember.loginId,
      staffName: staffMember.name,
      syncedFromOffline: isOffline,
      returnDecision: 'None',
    };

    if (isOffline) {
      const queued: OfflineTransaction = {
        txnId,
        invoiceNumber,
        createdAt: nowLabel(),
        order: newOrder,
        syncStatus: 'pending',
        attempts: 0,
        note: `Saved locally by ${staffMember.name} (${staffMember.loginId}).`,
      };
      setOfflineQueue((prev) => [queued, ...prev]);
      notify(`Offline bill ${invoiceNumber} saved locally`);
      return { order: newOrder, queuedOffline: true };
    }

    setOrders((prev) => [newOrder, ...prev]);
    items.forEach((item) => {
      adjustStock({
        productId: item.productId,
        variantId: item.variantId,
        type: 'Offline POS',
        quantityDelta: -item.quantity,
        reference: invoiceNumber,
        actor: `${staffMember.name} (${staffMember.loginId})`,
      });
    });
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customer.id
          ? {
              ...c,
              totalOrders: c.totalOrders + 1,
              totalSpent: c.totalSpent + grandTotal,
              lastActive: new Date().toISOString().slice(0, 10),
            }
          : c
      )
    );
    pushAudit(
      'POS',
      'POS Bill Generated',
      `${invoiceNumber} by ${staffMember.name} (${staffMember.loginId}) — ${formatINR(grandTotal)} (${paymentMethod}).`,
      staffMember.name,
      staffMember.role
    );
    notify(`Invoice ${invoiceNumber} generated`);
    return { order: newOrder, queuedOffline: false };
  };

  const syncOfflineQueue = () => {
    const pending = offlineQueue.filter((q) => q.syncStatus !== 'synced');
    if (pending.length === 0) {
      notify('All offline bills are already synced');
      return { synced: 0, duplicates: 0, conflicts: 0 };
    }

    const existingTxnIds = new Set(orders.map((o) => o.txnId));
    let synced = 0;
    let duplicates = 0;
    let conflicts = 0;
    const newOrders: Order[] = [];

    pending.forEach((entry) => {
      if (existingTxnIds.has(entry.txnId)) {
        duplicates += 1;
        return;
      }
      entry.order.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const variant = prod?.variants.find((v) => v.id === item.variantId);
        if (variant && variant.stock < item.quantity) {
          conflicts += 1;
        }
        adjustStock({
          productId: item.productId,
          variantId: item.variantId,
          type: 'Offline POS',
          quantityDelta: -item.quantity,
          reference: `${entry.invoiceNumber} (Synced)`,
          actor: `${entry.order.staffName || 'POS'} (${entry.order.staffLoginId || 'N/A'})`,
        });
      });

      newOrders.push({ ...entry.order, syncedFromOffline: true });
      existingTxnIds.add(entry.txnId);
      synced += 1;
    });

    if (newOrders.length > 0) {
      setOrders((prev) => [...newOrders, ...prev]);
      newOrders.forEach((ord) => {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === ord.customerId
              ? {
                  ...c,
                  totalOrders: c.totalOrders + 1,
                  totalSpent: c.totalSpent + ord.grandTotal,
                  lastActive: new Date().toISOString().slice(0, 10),
                }
              : c
          )
        );
      });
    }

    setOfflineQueue((prev) =>
      prev.map((q) =>
        q.syncStatus !== 'synced'
          ? {
              ...q,
              syncStatus: 'synced',
              attempts: q.attempts + 1,
              note: 'Verified unique transaction ID and merged into central server.',
            }
          : q
      )
    );

    const log: SyncLog = {
      id: `sync-${Date.now()}`,
      timestamp: nowLabel(),
      batchSize: pending.length,
      syncedCount: synced,
      duplicateSkipped: duplicates,
      conflictsResolved: conflicts,
      status: conflicts > 0 ? 'Resolved with Notes' : 'Completed',
      summary: `Synced ${synced} offline POS bill(s), skipped ${duplicates} duplicate(s), reconciled ${conflicts} stock conflict(s).`,
    };
    setSyncLogs((prev) => [log, ...prev]);
    pushAudit('Sync Engine', 'Offline Batch Synced', log.summary, 'Sync Engine', 'System');
    notify(`Synced ${synced} offline bill(s) to central database`);
    return { synced, duplicates, conflicts };
  };

  const exportBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      boutiqueInfo,
      theme,
      collections: {
        products,
        supplierPurchases,
        customers,
        orders,
        stockMovements,
        staff,
        syncLogs,
        auditLogs,
        offlineQueue,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Boutique-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushAudit('Super Admin', 'Database Backup Exported', 'Downloaded full JSON snapshot.');
    notify('Backup JSON downloaded');
  };

  return (
    <BoutiqueContext.Provider
      value={{
        boutiqueInfo,
        updateBoutiqueInfo,
        theme,
        setTheme,
        applyThemePreset,
        resetTheme,
        toggleDarkMode,
        products,
        categories,
        addCategory,
        updateCategory,
        deleteCategory,
        supplierPurchases,
        recordSupplierPurchase,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustStock,
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        coupons,
        isCustomerSignedIn,
        activeCustomer,
        customers,
        signInCustomer,
        signOutCustomer,
        updateCustomerProfile,
        addCustomerAddress,
        addWalkInCustomer,
        orders,
        placeOnlineOrder,
        updateOrderStatus,
        decideReturnOrExchange,
        loggedInStaff,
        loginStaff,
        logoutStaff,
        staff,
        registerStaffWithLoginId,
        updateStaffMember,
        posShift,
        startPosShift,
        endPosShift,
        isOffline,
        setIsOffline,
        offlineQueue,
        createPosBill,
        syncOfflineQueue,
        wishlist,
        toggleWishlist,
        stockMovements,
        auditLogs,
        syncLogs,
        invoiceOrder,
        setInvoiceOrder,
        toasts,
        notify,
        exportBackupJson,
      }}
    >
      {children}
    </BoutiqueContext.Provider>
  );
}

export function useBoutique() {
  const ctx = useContext(BoutiqueContext);
  if (!ctx) throw new Error('useBoutique must be used inside BoutiqueProvider');
  return ctx;
}

export function formatINR(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}
