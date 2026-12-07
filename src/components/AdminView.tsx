import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Boxes,
  Download,
  Edit3,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Star,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { formatINR, useBoutique } from '../context/BoutiqueContext';
import {
  BOUTIQUE_IMAGES,
  ORDER_STATUS_FLOW,
  SALES_TREND_WEEKLY,
} from '../data/seedData';
import {
  OrderStatus,
  Product,
  ProductCategory,
  StaffMember,
  StockMovement,
} from '../types/boutique';
import { SafeImage } from './SafeImage';

type AdminTab =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'employees'
  | 'reports';

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'orders', label: 'Orders', icon: ShoppingCart },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'employees', label: 'Employees', icon: UserCheck },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];



const IMAGE_CHOICES = [
  { label: 'Rose Banarasi Saree', url: BOUTIQUE_IMAGES.roseBanarasi },
  { label: 'Ivory Anarkali Set', url: BOUTIQUE_IMAGES.ivoryAnarkali },
  { label: 'Blush Bridal Lehenga', url: BOUTIQUE_IMAGES.blushLehenga },
  { label: 'Berry Silk Kurta Set', url: BOUTIQUE_IMAGES.berryKurta },
  { label: 'Pearl Potli Clutch', url: BOUTIQUE_IMAGES.pearlPotli },
  { label: 'Boutique Atelier Edit', url: BOUTIQUE_IMAGES.heroAtelier },
];

interface AdminViewProps {
  activeStaff: StaffMember;
  onOpenPos: () => void;
  onOpenSuperAdmin: () => void;
}

export function AdminView({ activeStaff, onOpenPos, onOpenSuperAdmin }: AdminViewProps) {
  const {
    products,
    categories,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    orders,
    updateOrderStatus,
    decideReturnOrExchange,
    customers,
    staff,
    logoutStaff,
    stockMovements,
    offlineQueue,
    setInvoiceOrder,
    theme,
    notify,
  } = useBoutique();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [search, setSearch] = useState('');
  const [orderChannelFilter, setOrderChannelFilter] = useState<'all' | 'online' | 'offline' | 'returns'>('all');
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    sku: '',
    barcode: '',
    category: 'Silk Sarees' as ProductCategory,
    collection: 'Festive Weaves 2026',
    description: '',
    fabric: 'Pure Mulberry Silk',
    care: 'Dry clean only.',
    price: 15000,
    discountPrice: 12900,
    costPrice: 8200,
    gstRate: 5,
    imageUrl: BOUTIQUE_IMAGES.roseBanarasi,
    defaultSize: 'Free Size',
    defaultColour: 'Dusty Rose',
    defaultStock: 6,
    isNewArrival: true,
    isAvailable: true,
  });
  const [uploadedImages, setUploadedImages] = useState<
    Array<{ id: string; label: string; url: string }>
  >([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const compressImageFile = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(String(reader.result));
        img.onload = () => {
          const maxDim = 960;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });

  const handleImageFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      notify('Please select JPG, PNG, or WebP image files');
      return;
    }
    const defaultLabels = ['Front View', 'Back View', 'Side View', 'Weave Detail', 'Close-up'];
    const added: Array<{ id: string; label: string; url: string }> = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const dataUrl = await compressImageFile(files[i]);
        const idx = uploadedImages.length + i;
        added.push({
          id: `img-${Date.now()}-${i}`,
          label: defaultLabels[idx] || `Angle ${idx + 1}`,
          url: dataUrl,
        });
      } catch {
        // skip unreadable file
      }
    }
    if (added.length > 0) {
      setUploadedImages((prev) => {
        const next = [...prev, ...added];
        setProdForm((f) => ({ ...f, imageUrl: next[0].url }));
        return next;
      });
      notify(`Uploaded ${added.length} product image(s)`);
    }
  };

  // Inventory adjustment modal
  const [adjTarget, setAdjTarget] = useState<{
    productId: string;
    productName: string;
    variantId: string;
    variantLabel: string;
    currentStock: number;
  } | null>(null);
  const [adjType, setAdjType] = useState<StockMovement['type']>('Stock In');
  const [adjQty, setAdjQty] = useState(2);
  const [adjRef, setAdjRef] = useState('GRN-2026-092');

  // Metrics
  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Refunded');
    const totalRevenue = activeOrders.reduce((s, o) => s + o.grandTotal, 0);
    const onlineSales = activeOrders
      .filter((o) => o.channel === 'online')
      .reduce((s, o) => s + o.grandTotal, 0);
    const offlineSales = activeOrders
      .filter((o) => o.channel === 'offline')
      .reduce((s, o) => s + o.grandTotal, 0);
    const pendingOrders = orders.filter(
      (o) => !['Delivered', 'Cancelled', 'Refunded'].includes(o.status)
    ).length;
    const completedOrders = orders.filter((o) => o.status === 'Delivered').length;
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const todaySales = activeOrders
      .filter((o) => o.createdAt.startsWith(todayPrefix) || o.createdAt.startsWith('2026-12-06'))
      .reduce((s, o) => s + o.grandTotal, 0);

    const lowStockVariants = products.flatMap((p) =>
      p.variants
        .filter((v) => v.stock <= v.lowStockThreshold)
        .map((v) => ({ product: p, variant: v }))
    );

    const productSalesMap = new Map<string, { name: string; sku: string; units: number; revenue: number; profit: number }>();
    activeOrders.forEach((o) => {
      o.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const cost = prod?.costPrice ?? Math.round(item.unitPrice * 0.6);
        const existing = productSalesMap.get(item.productId) || {
          name: item.name,
          sku: item.sku,
          units: 0,
          revenue: 0,
          profit: 0,
        };
        existing.units += item.quantity;
        existing.revenue += item.lineTotal;
        existing.profit += (item.unitPrice - cost) * item.quantity;
        productSalesMap.set(item.productId, existing);
      });
    });

    const bestSellers = Array.from(productSalesMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    const paymentMap = new Map<string, number>();
    activeOrders.forEach((o) => {
      paymentMap.set(o.paymentMethod, (paymentMap.get(o.paymentMethod) || 0) + o.grandTotal);
    });
    const paymentBreakdown = Array.from(paymentMap.entries()).map(([method, amount]) => ({
      method,
      amount,
    }));

    const estimatedProfit = bestSellers.reduce((s, b) => s + b.profit, 0);

    return {
      totalRevenue,
      onlineSales,
      offlineSales,
      todaySales,
      pendingOrders,
      completedOrders,
      lowStockVariants,
      bestSellers,
      paymentBreakdown,
      estimatedProfit,
    };
  }, [orders, products]);

  const pendingSyncCount = offlineQueue.filter((q) => q.syncStatus !== 'synced').length;

  const openNewProductModal = () => {
    const seq = 700 + products.length * 7;
    setEditingProduct(null);
    setProdForm({
      name: '',
      sku: `B360-NEW-${seq}`,
      barcode: `890123600${seq}2`,
      category: 'Silk Sarees',
      collection: 'Festive Weaves 2026',
      description: 'Handcrafted designer piece crafted exclusively for Boutique.',
      fabric: 'Pure Mulberry Silk',
      care: 'Dry clean only.',
      price: 15500,
      discountPrice: 13200,
      costPrice: 8400,
      gstRate: 5,
      imageUrl: BOUTIQUE_IMAGES.roseBanarasi,
      defaultSize: 'Free Size',
      defaultColour: 'Dusty Rose',
      defaultStock: 6,
      isNewArrival: true,
      isAvailable: true,
    });
    setUploadedImages([]);
    setProductModalOpen(true);
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setProdForm({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      category: p.category,
      collection: p.collection,
      description: p.description,
      fabric: p.fabric,
      care: p.care,
      price: p.price,
      discountPrice: p.discountPrice,
      costPrice: p.costPrice,
      gstRate: p.gstRate,
      imageUrl: p.imageUrl,
      defaultSize: p.variants[0]?.size || 'Free Size',
      defaultColour: p.variants[0]?.colour || 'Rose',
      defaultStock: p.variants[0]?.stock ?? 5,
      isNewArrival: p.isNewArrival,
      isAvailable: p.isAvailable,
    });
    setUploadedImages(
      p.angles.length > 0
        ? p.angles.map((a) => ({ id: a.id, label: a.label, url: a.imageUrl }))
        : [{ id: 'front', label: 'Front View', url: p.imageUrl }]
    );
    setProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim()) return;

    const primaryUrl = uploadedImages[0]?.url || prodForm.imageUrl || BOUTIQUE_IMAGES.roseBanarasi;
    const builtAngles =
      uploadedImages.length > 0
        ? uploadedImages.map((img) => ({
            id: img.id,
            label: img.label.trim() || 'View',
            imageUrl: img.url,
            scale: 1,
          }))
        : [
            { id: 'front', label: 'Front View', imageUrl: primaryUrl, scale: 1 },
            { id: 'detail', label: 'Weave Detail', imageUrl: primaryUrl, objectPosition: '50% 32%', scale: 1.65 },
          ];

    if (editingProduct) {
      updateProduct({
        ...editingProduct,
        name: prodForm.name.trim(),
        sku: prodForm.sku.trim(),
        barcode: prodForm.barcode.trim(),
        category: prodForm.category,
        collection: prodForm.collection.trim(),
        description: prodForm.description.trim(),
        fabric: prodForm.fabric.trim(),
        care: prodForm.care.trim(),
        price: Number(prodForm.price),
        discountPrice: Number(prodForm.discountPrice),
        costPrice: Number(prodForm.costPrice),
        gstRate: Number(prodForm.gstRate),
        imageUrl: primaryUrl,
        angles: builtAngles,
        isNewArrival: prodForm.isNewArrival,
        isAvailable: prodForm.isAvailable,
      });
    } else {
      const id = `prod-${Date.now()}`;
      addProduct({
        id,
        name: prodForm.name.trim(),
        sku: prodForm.sku.trim(),
        barcode: prodForm.barcode.trim(),
        category: prodForm.category,
        collection: prodForm.collection.trim(),
        description: prodForm.description.trim(),
        fabric: prodForm.fabric.trim(),
        care: prodForm.care.trim(),
        price: Number(prodForm.price),
        discountPrice: Number(prodForm.discountPrice),
        costPrice: Number(prodForm.costPrice),
        gstRate: Number(prodForm.gstRate),
        isFeatured: true,
        isNewArrival: prodForm.isNewArrival,
        isAvailable: prodForm.isAvailable,
        imageUrl: primaryUrl,
        angles: builtAngles,
        variants: [
          {
            id: `v-${Date.now()}`,
            size: prodForm.defaultSize,
            colour: prodForm.defaultColour,
            colourHex: '#c07a84',
            stock: Number(prodForm.defaultStock),
            lowStockThreshold: 2,
          },
        ],
      });
    }
    setProductModalOpen(false);
  };

  const handleExportCsv = () => {
    const header = ['Order ID', 'Invoice', 'Date', 'Channel', 'Customer', 'Payment', 'Status', 'Subtotal', 'Discount', 'GST', 'Grand Total'];
    const rows = orders.map((o) => [
      o.id,
      o.invoiceNumber,
      o.createdAt.slice(0, 10),
      o.channel,
      `"${o.customerName}"`,
      o.paymentMethod,
      o.status,
      o.subtotal,
      o.discount,
      o.taxAmount,
      o.grandTotal,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Boutique-sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Sales report CSV exported');
  };

  const filteredOrders = orders.filter((o) => {
    if (orderChannelFilter === 'online' && o.channel !== 'online') return false;
    if (orderChannelFilter === 'offline' && o.channel !== 'offline') return false;
    if (
      orderChannelFilter === 'returns' &&
      !['Return Requested', 'Refunded', 'Cancelled'].includes(o.status)
    ) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        o.id.toLowerCase().includes(q) ||
        o.invoiceNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerMobile.includes(q)
      );
    }
    return true;
  });

  const periodMultiplier = reportPeriod === 'daily' ? 0.25 : reportPeriod === 'monthly' ? 4.1 : 1;
  const chartData = SALES_TREND_WEEKLY.map((d) => ({
    label: d.label,
    Online: Math.round(d.online * periodMultiplier),
    Offline: Math.round(d.offline * periodMultiplier),
  }));

  return (
    <div className="min-h-[calc(100vh-64px)] flex flex-col lg:flex-row b360-bg">
      {/* Sidebar */}
      <aside className="lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r b360-border b360-surface px-4 py-4 lg:py-5 flex flex-col">
        <div className="hidden lg:block px-3 pb-3.5 mb-3 border-b b360-border">
          <div className="text-[11px] b360-muted">Signed-in Staff</div>
          <div className="text-sm font-semibold b360-ink mt-0.5 truncate">{activeStaff.name}</div>
          <div className="font-mono text-[11px] b360-primary-text">{activeStaff.loginId}</div>
          <div className="text-[10px] b360-muted mt-0.5">{activeStaff.role}</div>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSearch('');
                }}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'b360-btn-primary'
                    : 'b360-muted hover:b360-ink hover:b360-surface-strong'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.id === 'inventory' && metrics.lowStockVariants.length > 0 && (
                  <span className={`ml-auto font-mono text-[11px] tabular-nums ${active ? 'opacity-90' : 'text-amber-700 dark:text-amber-400'}`}>
                    {metrics.lowStockVariants.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-2 mt-6 pt-4 border-t b360-border">
          <button
            type="button"
            onClick={onOpenPos}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg b360-btn-primary text-xs font-medium cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5" />
            Switch to POS Billing
          </button>
          <button
            type="button"
            onClick={logoutStaff}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border b360-border text-xs text-rose-600 hover:b360-bg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            End Shift / Logout
          </button>
        </div>

        {pendingSyncCount > 0 && (
          <div className="hidden lg:block mt-4 p-3 rounded-lg border border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/30 text-xs">
            <div className="font-medium text-amber-800 dark:text-amber-300">
              {pendingSyncCount} offline bill(s) pending
            </div>
            <button
              type="button"
              onClick={onOpenPos}
              className="text-amber-800 dark:text-amber-300 underline text-[11px] mt-1 cursor-pointer"
            >
              Sync in POS Billing
            </button>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-6 lg:p-8 max-w-6xl">
        {/* Contextual Breadcrumb & Primary Action */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b b360-border">
          <div>
            <div className="text-xs b360-muted">
              Admin / <span className="capitalize">{tab}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold b360-ink mt-0.5 capitalize">
              {tab === 'overview' ? 'Sales & Store Overview' : `${tab} Management`}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {tab === 'products' && (
              <button
                type="button"
                onClick={openNewProductModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg b360-btn-primary text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Product
              </button>
            )}
            {tab === 'employees' && (
              <button
                type="button"
                onClick={onOpenSuperAdmin}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg b360-btn-primary text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Manage IDs in Super Admin
              </button>
            )}
            {(tab === 'reports' || tab === 'overview') && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border b360-border b360-ink text-xs font-medium hover:b360-surface cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            )}
          </div>
        </div>

        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: "Today's Sales", value: formatINR(metrics.todaySales), note: 'Live total' },
                { label: 'Total Revenue', value: formatINR(metrics.totalRevenue), note: `${orders.length} orders` },
                { label: 'Online Sales', value: formatINR(metrics.onlineSales), note: 'Web & App' },
                { label: 'Offline POS', value: formatINR(metrics.offlineSales), note: 'In-store' },
                { label: 'Pending Orders', value: String(metrics.pendingOrders), note: `${metrics.completedOrders} completed` },
                { label: 'Low Stock SKUs', value: String(metrics.lowStockVariants.length), note: 'Needs restock' },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="p-4 rounded-lg border b360-border b360-surface"
                >
                  <div className="text-xs b360-muted truncate">{kpi.label}</div>
                  <div className="text-lg sm:text-xl font-semibold b360-ink mt-1.5 tabular-nums truncate">
                    {kpi.value}
                  </div>
                  <div className="text-[11px] b360-muted mt-0.5 tabular-nums">{kpi.note}</div>
                </div>
              ))}
            </div>

            {/* Chart */}
            <div className="p-6 rounded-lg border b360-border b360-surface">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="font-sans text-sm font-semibold b360-ink">
                    Online vs Offline POS Revenue
                  </h2>
                  <p className="text-xs b360-muted mt-0.5">
                    Centralized weekly sales distribution in INR
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs b360-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs"
                      style={{ backgroundColor: theme.primary }}
                    />
                    Online
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-zinc-400 dark:bg-zinc-500" />
                    Offline POS
                  </span>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={SALES_TREND_WEEKLY} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(val: unknown) => formatINR(Number(val))}
                      contentStyle={{
                        borderRadius: 8,
                        fontSize: 12,
                        border: '1px solid rgba(0,0,0,0.1)',
                      }}
                    />
                    <Bar dataKey="online" name="Online" fill={theme.primary} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="offline" name="Offline POS" fill="#9ca3af" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Best sellers */}
              <div className="rounded-lg border b360-border b360-surface overflow-hidden">
                <div className="px-5 py-3.5 border-b b360-border flex items-center justify-between">
                  <h3 className="text-sm font-semibold b360-ink">Best-Selling Products</h3>
                  <button
                    type="button"
                    onClick={() => setTab('reports')}
                    className="text-xs b360-primary-text hover:underline cursor-pointer"
                  >
                    Full report
                  </button>
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b b360-border b360-muted">
                      <th className="px-5 py-2.5 text-left font-medium">Product</th>
                      <th className="px-3 py-2.5 text-right font-medium">Units</th>
                      <th className="px-5 py-2.5 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y b360-border tabular-nums">
                    {metrics.bestSellers.slice(0, 5).map((item) => (
                      <tr key={item.sku}>
                        <td className="px-5 py-3">
                          <div className="font-medium b360-ink truncate max-w-[200px]">
                            {item.name}
                          </div>
                          <div className="font-mono text-[11px] b360-muted">{item.sku}</div>
                        </td>
                        <td className="px-3 py-3 text-right b360-ink">{item.units}</td>
                        <td className="px-5 py-3 text-right font-medium b360-ink">
                          {formatINR(item.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Low Stock Alerts */}
              <div className="rounded-lg border b360-border b360-surface overflow-hidden">
                <div className="px-5 py-3.5 border-b b360-border flex items-center justify-between">
                  <h3 className="text-sm font-semibold b360-ink">Low & Out-of-Stock Alerts</h3>
                  <button
                    type="button"
                    onClick={() => setTab('inventory')}
                    className="text-xs b360-primary-text hover:underline cursor-pointer"
                  >
                    Restock
                  </button>
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b b360-border b360-muted">
                      <th className="px-5 py-2.5 text-left font-medium">Garment / Variant</th>
                      <th className="px-3 py-2.5 text-right font-medium">Stock</th>
                      <th className="px-5 py-2.5 text-right font-medium">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y b360-border tabular-nums">
                    {metrics.lowStockVariants.slice(0, 5).map(({ product, variant }) => (
                      <tr key={variant.id}>
                        <td className="px-5 py-3">
                          <div className="font-medium b360-ink truncate max-w-[200px]">
                            {product.name}
                          </div>
                          <div className="text-[11px] b360-muted">
                            {variant.size} · {variant.colour}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-medium">
                          {variant.stock}
                        </td>
                        <td
                          className={`px-5 py-3 text-right font-medium ${
                            variant.stock === 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {variant.stock === 0 ? 'Out of Stock' : 'Low Stock'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS TAB */}
        {tab === 'products' && (
          <div className="rounded-lg border b360-border b360-surface overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b b360-border b360-muted">
                  <th className="px-4 py-3 text-left font-medium">Product</th>
                  <th className="px-4 py-3 text-left font-medium">SKU / Barcode</th>
                  <th className="px-4 py-3 text-left font-medium">Category</th>
                  <th className="px-4 py-3 text-right font-medium">MRP</th>
                  <th className="px-4 py-3 text-right font-medium">Sale Price</th>
                  <th className="px-4 py-3 text-right font-medium">Total Stock</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y b360-border tabular-nums">
                {products.map((p) => {
                  const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
                  return (
                    <tr key={p.id} className="hover:b360-surface-strong/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-12 rounded-sm overflow-hidden border b360-border shrink-0">
                            <SafeImage
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium b360-ink truncate max-w-[200px]">
                              {p.name}
                            </div>
                            <div className="text-[11px] b360-muted">{p.collection}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        <div className="b360-ink">{p.sku}</div>
                        <div className="b360-muted">{p.barcode}</div>
                      </td>
                      <td className="px-4 py-3 b360-muted">{p.category}</td>
                      <td className="px-4 py-3 text-right b360-muted line-through">
                        {formatINR(p.price)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold b360-ink">
                        {formatINR(p.discountPrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{totalStock}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => updateProduct({ ...p, isAvailable: !p.isAvailable })}
                          className={`text-xs font-medium underline cursor-pointer ${
                            p.isAvailable
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'b360-muted'
                          }`}
                        >
                          {p.isAvailable ? 'Active' : 'Hidden'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProductModal(p)}
                            className="p-1.5 rounded-md border b360-border b360-ink hover:b360-bg cursor-pointer"
                            aria-label={`Edit ${p.name}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(p.id)}
                            className="p-1.5 rounded-md border b360-border text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            aria-label={`Delete ${p.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* INVENTORY TAB */}
        {tab === 'inventory' && (
          <div className="space-y-8">
            <div className="rounded-lg border b360-border b360-surface overflow-x-auto">
              <div className="px-5 py-3.5 border-b b360-border font-semibold text-sm b360-ink">
                Size & Colour Stock Matrix
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b b360-border b360-muted">
                    <th className="px-4 py-3 text-left font-medium">Product</th>
                    <th className="px-4 py-3 text-left font-medium">SKU</th>
                    <th className="px-4 py-3 text-left font-medium">Size</th>
                    <th className="px-4 py-3 text-left font-medium">Colour</th>
                    <th className="px-4 py-3 text-right font-medium">Current Stock</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y b360-border tabular-nums">
                  {products.flatMap((p) =>
                    p.variants.map((v) => (
                      <tr key={v.id}>
                        <td className="px-4 py-2.5 font-medium b360-ink">{p.name}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px] b360-muted">{p.sku}</td>
                        <td className="px-4 py-2.5">{v.size}</td>
                        <td className="px-4 py-2.5 b360-muted">{v.colour}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">
                          {v.stock}
                        </td>
                        <td
                          className={`px-4 py-2.5 font-medium ${
                            v.stock === 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : v.stock <= v.lowStockThreshold
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {v.stock === 0
                            ? 'Out of Stock'
                            : v.stock <= v.lowStockThreshold
                              ? 'Low Stock'
                              : 'Healthy'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjTarget({
                                productId: p.id,
                                productName: p.name,
                                variantId: v.id,
                                variantLabel: `${v.size} / ${v.colour}`,
                                currentStock: v.stock,
                              });
                              setAdjType('Stock In');
                              setAdjQty(3);
                              setAdjRef(`ADJ-${Date.now().toString().slice(-4)}`);
                            }}
                            className="text-xs font-medium b360-primary-text hover:underline cursor-pointer"
                          >
                            Update Stock
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="rounded-lg border b360-border b360-surface overflow-x-auto">
              <div className="px-5 py-3.5 border-b b360-border font-semibold text-sm b360-ink">
                Stock Movement History ({stockMovements.length})
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b b360-border b360-muted">
                    <th className="px-4 py-2.5 text-left font-medium">Timestamp</th>
                    <th className="px-4 py-2.5 text-left font-medium">Product / Variant</th>
                    <th className="px-4 py-2.5 text-left font-medium">Type</th>
                    <th className="px-4 py-2.5 text-right font-medium">Change</th>
                    <th className="px-4 py-2.5 text-right font-medium">After</th>
                    <th className="px-4 py-2.5 text-left font-medium">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y b360-border tabular-nums">
                  {stockMovements.slice(0, 15).map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5 b360-muted whitespace-nowrap">{m.timestamp}</td>
                      <td className="px-4 py-2.5">
                        <span className="font-medium b360-ink">{m.productName}</span>
                        <span className="b360-muted"> · {m.variantLabel}</span>
                      </td>
                      <td className="px-4 py-2.5 b360-muted">{m.type}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono font-medium ${
                          m.quantityDelta > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">{m.resultingStock}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] b360-muted">
                        {m.reference}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg b360-surface border b360-border text-xs">
                {(
                  [
                    { id: 'all', label: 'All Orders' },
                    { id: 'online', label: 'Online' },
                    { id: 'offline', label: 'Offline POS' },
                    { id: 'returns', label: 'Returns / Refunds' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOrderChannelFilter(f.id)}
                    className={`px-3 py-1.5 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                      orderChannelFilter === f.id
                        ? 'b360-btn-primary'
                        : 'b360-muted hover:b360-ink'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 b360-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search order ID or customer..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border b360-border b360-surface b360-ink w-60"
                />
              </div>
            </div>

            <div className="rounded-lg border b360-border b360-surface overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b b360-border b360-muted">
                    <th className="px-4 py-3 text-left font-medium">Order / Channel</th>
                    <th className="px-4 py-3 text-left font-medium">Customer</th>
                    <th className="px-4 py-3 text-left font-medium">Billed By</th>
                    <th className="px-4 py-3 text-right font-medium">Total</th>
                    <th className="px-4 py-3 text-left font-medium">Dispatch Status</th>
                    <th className="px-4 py-3 text-left font-medium">Exchange / Refund</th>
                    <th className="px-4 py-3 text-right font-medium">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y b360-border tabular-nums">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center b360-muted">
                        No orders match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => {
                      const needsDecision =
                        o.status === 'Return Requested' || o.returnDecision === 'Pending Review';
                      return (
                        <tr key={o.id}>
                          <td className="px-4 py-3">
                            <div className="font-mono font-medium b360-ink">{o.id}</div>
                            <div className="text-[11px] b360-muted">
                              {o.channel === 'online' ? 'Online App' : 'Offline POS'}
                              {o.syncedFromOffline ? ' · Synced' : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium b360-ink">{o.customerName}</div>
                            <div className="text-[11px] b360-muted font-mono">{o.customerMobile}</div>
                          </td>
                          <td className="px-4 py-3 text-[11px]">
                            {o.staffName ? (
                              <>
                                <div className="b360-ink">{o.staffName}</div>
                                <div className="font-mono text-[10px] b360-muted">
                                  {o.staffLoginId || 'POS'}
                                </div>
                              </>
                            ) : (
                              <span className="b360-muted">{o.paymentMethod}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold b360-ink">
                            {formatINR(o.grandTotal)}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={o.status}
                              onChange={(e) =>
                                updateOrderStatus(
                                  o.id,
                                  e.target.value as OrderStatus,
                                  undefined,
                                  activeStaff.name
                                )
                              }
                              aria-label={`Status for ${o.id}`}
                              className="px-2 py-1 text-xs rounded-md border b360-border b360-bg b360-ink cursor-pointer"
                            >
                              {ORDER_STATUS_FLOW.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            {needsDecision ? (
                              <div className="space-y-1">
                                {o.returnReason && (
                                  <div
                                    className="text-[10px] b360-muted max-w-[180px] truncate"
                                    title={o.returnReason}
                                  >
                                    “{o.returnReason}”
                                  </div>
                                )}
                                <div className="flex flex-wrap gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      decideReturnOrExchange({
                                        orderId: o.id,
                                        decision: 'Exchange Approved',
                                        note: `Exchange approved by ${activeStaff.name} (${activeStaff.loginId}).`,
                                        actor: activeStaff.name,
                                        role: 'Store Admin',
                                      })
                                    }
                                    className="px-2 py-0.5 rounded-sm b360-btn-primary text-[10px] font-medium cursor-pointer"
                                  >
                                    Exchange
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      decideReturnOrExchange({
                                        orderId: o.id,
                                        decision: 'Refund Approved',
                                        note: `Refund approved & restocked by ${activeStaff.name}.`,
                                        actor: activeStaff.name,
                                        role: 'Store Admin',
                                      })
                                    }
                                    className="px-2 py-0.5 rounded-sm border border-emerald-600/40 text-emerald-700 dark:text-emerald-400 text-[10px] font-medium cursor-pointer"
                                  >
                                    Refund
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      decideReturnOrExchange({
                                        orderId: o.id,
                                        decision: 'Rejected',
                                        note: `Return declined by ${activeStaff.name}.`,
                                        actor: activeStaff.name,
                                        role: 'Store Admin',
                                      })
                                    }
                                    className="px-2 py-0.5 rounded-sm border border-rose-500/40 text-rose-600 text-[10px] font-medium cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </div>
                              </div>
                            ) : o.returnDecision && o.returnDecision !== 'None' ? (
                              <span className="text-[11px] font-medium b360-ink">
                                {o.returnDecision}
                              </span>
                            ) : (
                              <span className="b360-muted">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setInvoiceOrder(o)}
                              className="inline-flex items-center gap-1 text-xs font-medium b360-primary-text hover:underline cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              View
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {tab === 'customers' && (
          <div className="rounded-lg border b360-border b360-surface overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b b360-border b360-muted">
                  <th className="px-4 py-3 text-left font-medium">Customer</th>
                  <th className="px-4 py-3 text-left font-medium">Mobile</th>
                  <th className="px-4 py-3 text-left font-medium">Primary Address</th>
                  <th className="px-4 py-3 text-right font-medium">Orders</th>
                  <th className="px-4 py-3 text-right font-medium">Total Purchases</th>
                  <th className="px-4 py-3 text-right font-medium">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y b360-border tabular-nums">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium b360-ink">{c.name}</div>
                      <div className="text-[11px] b360-muted">{c.email || '—'}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">{c.mobile}</td>
                    <td className="px-4 py-3 b360-muted max-w-[260px] truncate">
                      {c.addresses[0]
                        ? `${c.addresses[0].line1}, ${c.addresses[0].city}`
                        : 'In-store pickup'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{c.totalOrders}</td>
                    <td className="px-4 py-3 text-right font-semibold b360-ink">
                      {formatINR(c.totalSpent)}
                    </td>
                    <td className="px-4 py-3 text-right b360-muted">{c.lastActive}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* EMPLOYEES TAB (Read-only roster + POS billing tally; Login IDs issued by Super Admin) */}
        {tab === 'employees' && (
          <div className="rounded-lg border b360-border b360-surface overflow-x-auto">
            <div className="px-5 py-3.5 border-b b360-border flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-sm b360-ink">
                Store Staff & POS Billing Summary
              </span>
              <span className="b360-muted">
                New staff accounts & Login IDs are generated by Super Admin.
              </span>
            </div>
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="border-b b360-border b360-muted">
                  <th className="px-4 py-3 text-left font-medium">Staff Member</th>
                  <th className="px-4 py-3 text-left font-medium">Login ID</th>
                  <th className="px-4 py-3 text-left font-medium">Role / Shift</th>
                  <th className="px-3 py-3 text-right font-medium">POS Bills</th>
                  <th className="px-4 py-3 text-right font-medium">Total Billed</th>
                  <th className="px-4 py-3 text-right font-medium">Last Login</th>
                </tr>
              </thead>
              <tbody className="divide-y b360-border">
                {staff.map((m) => {
                  const bills = orders.filter(
                    (o) =>
                      o.channel === 'offline' &&
                      (o.staffId === m.id || o.staffLoginId === m.loginId)
                  );
                  const sum = bills.reduce((s, o) => s + o.grandTotal, 0);
                  return (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium b360-ink">{m.name}</div>
                        <div className="text-[11px] b360-muted font-mono">{m.mobile}</div>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold b360-primary-text">
                        {m.loginId}
                      </td>
                      <td className="px-4 py-3 b360-muted">
                        <div>{m.role}</div>
                        <div className="text-[10px]">{m.shift}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono">{bills.length}</td>
                      <td className="px-4 py-3 text-right font-semibold b360-ink">
                        {formatINR(sum)}
                      </td>
                      <td className="px-4 py-3 text-right text-[11px] b360-muted whitespace-nowrap">
                        {m.lastLogin}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* REPORTS TAB */}
        {tab === 'reports' && (
          <div className="space-y-6">
            <div className="flex items-center gap-1 p-1 rounded-lg b360-surface border b360-border w-fit text-xs">
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setReportPeriod(p)}
                  className={`px-3 py-1.5 rounded-md font-medium capitalize cursor-pointer ${
                    reportPeriod === p ? 'b360-btn-primary' : 'b360-muted hover:b360-ink'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg border b360-border b360-surface">
                <div className="text-xs b360-muted">Gross Revenue (Recorded)</div>
                <div className="text-2xl font-semibold mt-1 tabular-nums b360-ink">
                  {formatINR(metrics.totalRevenue)}
                </div>
              </div>
              <div className="p-4 rounded-lg border b360-border b360-surface">
                <div className="text-xs b360-muted">Estimated Gross Profit</div>
                <div className="text-2xl font-semibold mt-1 tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatINR(metrics.estimatedProfit)}
                </div>
              </div>
              <div className="p-4 rounded-lg border b360-border b360-surface">
                <div className="text-xs b360-muted">Inventory Valuation (Cost)</div>
                <div className="text-2xl font-semibold mt-1 tabular-nums b360-ink">
                  {formatINR(
                    products.reduce(
                      (sum, p) =>
                        sum + p.costPrice * p.variants.reduce((vs, v) => vs + v.stock, 0),
                      0
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-lg border b360-border b360-surface">
                <h3 className="text-sm font-semibold b360-ink mb-4 capitalize">
                  {reportPeriod} Sales Comparison
                </h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                      />
                      <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                      <Bar dataKey="Online" fill={theme.primary} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Offline" fill="#9ca3af" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="p-5 rounded-lg border b360-border b360-surface">
                <h3 className="text-sm font-semibold b360-ink mb-4">
                  Payment Method Breakdown
                </h3>
                <div className="space-y-3 text-xs tabular-nums">
                  {metrics.paymentBreakdown.map((item) => {
                    const pct =
                      metrics.totalRevenue > 0
                        ? Math.round((item.amount / metrics.totalRevenue) * 100)
                        : 0;
                    return (
                      <div key={item.method} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="font-medium b360-ink">{item.method}</span>
                          <span className="b360-muted">
                            {formatINR(item.amount)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full b360-surface-strong overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: theme.primary }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-xl b360-bg border b360-border rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b b360-border b360-surface">
              <span className="font-semibold text-sm b360-ink">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </span>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1 b360-muted hover:b360-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              <div>
                <label className="block b360-muted mb-1">Product Name</label>
                <input
                  required
                  type="text"
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border b360-border b360-surface b360-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block b360-muted mb-1">SKU (Auto-Generated)</label>
                  <input
                    required
                    type="text"
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
                  />
                </div>
                <div>
                  <label className="block b360-muted mb-1">Barcode (EAN-13)</label>
                  <input
                    required
                    type="text"
                    value={prodForm.barcode}
                    onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block b360-muted mb-1">Category</label>
                  <select
                    value={prodForm.category}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, category: e.target.value as ProductCategory })
                    }
                    className="w-full px-3 py-2 rounded-lg border b360-border b360-surface"
                  >
                    {categories.filter((category) => category.active).map((category) => (
                      <option key={category.id} value={category.name}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block b360-muted mb-1">Collection</label>
                  <input
                    type="text"
                    value={prodForm.collection}
                    onChange={(e) => setProdForm({ ...prodForm, collection: e.target.value })}
                    placeholder="e.g. Festive Weaves 2026"
                    className="w-full px-3 py-2 rounded-lg border b360-border b360-surface"
                  />
                </div>
              </div>

              {/* Proper Multi-Image Uploader (Drag & Drop + File Browser) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium b360-ink">
                    Product Images (Front, Back, Side, Close-up)
                  </label>
                  <span className="text-[11px] b360-muted">
                    JPG, PNG, WebP · Multiple allowed
                  </span>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={() => setIsDraggingFiles(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(false);
                    void handleImageFiles(e.dataTransfer.files);
                  }}
                  className={`flex flex-col items-center justify-center gap-1.5 p-5 rounded-xl border-2 border-dashed transition-colors cursor-pointer ${
                    isDraggingFiles
                      ? 'border-[var(--b360-primary)] b360-secondary-bg'
                      : 'b360-border b360-surface hover:border-[var(--b360-primary)]'
                  }`}
                >
                  <Upload className="w-5 h-5 b360-primary-text" />
                  <div className="text-xs font-medium b360-ink">
                    Click to upload photos or drag & drop here
                  </div>
                  <div className="text-[11px] b360-muted">
                    First photo becomes the primary cover image for the Customer App
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      void handleImageFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>

                {uploadedImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                    {uploadedImages.map((img, idx) => (
                      <div
                        key={img.id}
                        className={`rounded-lg border overflow-hidden b360-bg flex flex-col ${
                          idx === 0 ? 'border-[var(--b360-primary)]' : 'b360-border'
                        }`}
                      >
                        <div className="relative aspect-[3/4] b360-surface">
                          <img
                            src={img.url}
                            alt={img.label}
                            className="w-full h-full object-cover"
                          />
                          {idx === 0 ? (
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-sm bg-black/75 text-white text-[9px] font-medium">
                              Primary
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setUploadedImages((prev) => {
                                  const next = [img, ...prev.filter((x) => x.id !== img.id)];
                                  setProdForm((f) => ({ ...f, imageUrl: next[0].url }));
                                  return next;
                                });
                              }}
                              title="Set as primary cover"
                              className="absolute top-1 left-1 p-1 rounded-sm bg-black/70 text-white hover:bg-black cursor-pointer"
                            >
                              <Star className="w-2.5 h-2.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setUploadedImages((prev) => {
                                const next = prev.filter((x) => x.id !== img.id);
                                setProdForm((f) => ({
                                  ...f,
                                  imageUrl: next[0]?.url || BOUTIQUE_IMAGES.roseBanarasi,
                                }));
                                return next;
                              });
                            }}
                            aria-label="Remove image"
                            className="absolute top-1 right-1 p-1 rounded-sm bg-black/70 text-white hover:bg-rose-600 cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={img.label}
                          onChange={(e) =>
                            setUploadedImages((prev) =>
                              prev.map((x) =>
                                x.id === img.id ? { ...x, label: e.target.value } : x
                              )
                            )
                          }
                          className="w-full px-1.5 py-1 text-[10px] border-t b360-border b360-bg b360-ink"
                          placeholder="Angle label"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {uploadedImages.length === 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] b360-muted">
                    <span>No file handy? Quick-add sample:</span>
                    {IMAGE_CHOICES.slice(0, 3).map((sample) => (
                      <button
                        key={sample.url}
                        type="button"
                        onClick={() => {
                          setUploadedImages([
                            { id: `sample-${Date.now()}`, label: 'Front View', url: sample.url },
                          ]);
                          setProdForm((f) => ({ ...f, imageUrl: sample.url }));
                        }}
                        className="underline b360-primary-text cursor-pointer"
                      >
                        {sample.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block b360-muted mb-1">MRP (₹)</label>
                  <p className="text-[10px] b360-muted mb-1">Printed/list price</p>
                  <input
                    type="number"
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
                  />
                </div>
                <div>
                  <label className="block b360-muted mb-1">Selling Price (₹)</label>
                  <p className="text-[10px] b360-muted mb-1">Customer pays this amount</p>
                  <input
                    type="number"
                    value={prodForm.discountPrice}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, discountPrice: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
                  />
                </div>
                <div>
                  <label className="block b360-muted mb-1">Cost Price (₹)</label>
                  <p className="text-[10px] b360-muted mb-1">Your purchase / making cost</p>
                  <input
                    type="number"
                    value={prodForm.costPrice}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, costPrice: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
                  />
                </div>
                <div>
                  <label className="block b360-muted mb-1">GST (%)</label>
                  <select
                    value={prodForm.gstRate}
                    onChange={(e) => setProdForm({ ...prodForm, gstRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
                  >
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                  </select>
                </div>
              </div>
              {!editingProduct && (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block b360-muted mb-1">Initial Size</label>
                    <input
                      type="text"
                      value={prodForm.defaultSize}
                      onChange={(e) => setProdForm({ ...prodForm, defaultSize: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border b360-border b360-surface"
                    />
                  </div>
                  <div>
                    <label className="block b360-muted mb-1">Colour</label>
                    <input
                      type="text"
                      value={prodForm.defaultColour}
                      onChange={(e) => setProdForm({ ...prodForm, defaultColour: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border b360-border b360-surface"
                    />
                  </div>
                  <div>
                    <label className="block b360-muted mb-1">Opening Stock</label>
                    <input
                      type="number"
                      min={0}
                      value={prodForm.defaultStock}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, defaultStock: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block b360-muted mb-1">Description</label>
                <textarea
                  rows={3}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border b360-border b360-surface"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t b360-border b360-surface flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 py-2 rounded-lg border b360-border text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg b360-btn-primary text-xs font-medium cursor-pointer"
              >
                {editingProduct ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md b360-bg border b360-border rounded-xl p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold b360-ink">Adjust Inventory</h3>
              <button
                type="button"
                onClick={() => setAdjTarget(null)}
                className="b360-muted hover:b360-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <div className="font-medium b360-ink">{adjTarget.productName}</div>
              <div className="b360-muted">
                {adjTarget.variantLabel} · Current stock: {adjTarget.currentStock}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block b360-muted mb-1">Movement Type</label>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as StockMovement['type'])}
                  className="w-full px-3 py-2 rounded-lg border b360-border b360-surface"
                >
                  <option value="Stock In">Stock In (+)</option>
                  <option value="Stock Out">Stock Out (−)</option>
                  <option value="Damaged">Damaged (−)</option>
                  <option value="Return">Customer Return (+)</option>
                </select>
              </div>
              <div>
                <label className="block b360-muted mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  value={adjQty}
                  onChange={(e) => setAdjQty(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block b360-muted mb-1">Reference / GRN Note</label>
              <input
                type="text"
                value={adjRef}
                onChange={(e) => setAdjRef(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border b360-border b360-surface font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjTarget(null)}
                className="px-4 py-2 rounded-lg border b360-border cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const sign = adjType === 'Stock In' || adjType === 'Return' ? 1 : -1;
                  adjustStock({
                    productId: adjTarget.productId,
                    variantId: adjTarget.variantId,
                    type: adjType,
                    quantityDelta: sign * adjQty,
                    reference: adjRef || 'Manual Adjustment',
                  });
                  notify(`Updated stock for ${adjTarget.productName}`);
                  setAdjTarget(null);
                }}
                className="px-4 py-2 rounded-lg b360-btn-primary font-medium cursor-pointer"
              >
                Apply Adjustment
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
