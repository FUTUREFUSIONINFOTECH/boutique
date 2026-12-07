import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  FileText,
  Heart,
  Home,
  LogOut,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Tag,
  Trash2,
  Truck,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatINR, useBoutique } from '../context/BoutiqueContext';
import { BOUTIQUE_IMAGES } from '../data/seedData';
import {
  Order,
  OrderStatus,
  PaymentGateway,
  PaymentMethod,
  Product,
  ProductCategory,
} from '../types/boutique';
import { SafeImage } from './SafeImage';

type MobileTab = 'home' | 'shop' | 'bag' | 'orders' | 'account';

const TRACKING_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

function getUniqueSwatches(product: Product): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of product.variants) {
    if (v.colourHex && !seen.has(v.colourHex)) {
      seen.add(v.colourHex);
      out.push(v.colourHex);
    }
    if (out.length >= 4) break;
  }
  return out;
}

export function CustomerMobileApp() {
  const {
    boutiqueInfo,
    products,
    categories,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    wishlist,
    toggleWishlist,
    coupons,
    isCustomerSignedIn,
    activeCustomer,
    signInCustomer,
    signOutCustomer,
    addCustomerAddress,
    orders,
    placeOnlineOrder,
    updateOrderStatus,
    setInvoiceOrder,
    notify,
  } = useBoutique();

  const CATEGORIES: Array<'All' | ProductCategory> = ['All', ...categories.filter((category) => category.active).map((category) => category.name)];

  const [tab, setTab] = useState<MobileTab>('home');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [onlySaved, setOnlySaved] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [showFilters, setShowFilters] = useState(false);
  const [maxPrice, setMaxPrice] = useState(60000);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  // In-Phone Product Detail & Zoom
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [angleIdx, setAngleIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef({ active: false, startX: 0, startY: 0 });
  const lastTapRef = useRef(0);

  // Bag / Coupon / Checkout
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponError, setCouponError] = useState('');
  const [checkoutStep, setCheckoutStep] = useState<'bag' | 'checkout' | 'done'>('bag');
  const [selectedAddressId, setSelectedAddressId] = useState(
    activeCustomer.addresses[0]?.id || ''
  );
  const [gateway, setGateway] = useState<PaymentGateway>('Razorpay');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Return / Exchange request inside phone
  const [returnOrderId, setReturnOrderId] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState('');

  // Customer Login / Register form
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginMethod, setLoginMethod] = useState<'otp' | 'email'>('otp');
  const [authForm, setAuthForm] = useState({
    name: '',
    mobile: '9848011223',
    email: 'ananya.reddy@example.com',
    password: '',
    addressLine: '',
    city: 'Hyderabad',
    pincode: '500033',
    otp: '',
    otpSent: false,
  });

  // Add address inline
  const [addingAddr, setAddingAddr] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: 'Work',
    line1: '',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '',
  });

  const openProduct = (product: Product) => {
    setDetailProduct(product);
    setAngleIdx(0);
    setSelectedVariantId(
      product.variants.find((v) => v.stock > 0)?.id || product.variants[0]?.id || ''
    );
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
  };

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    const firstInStock = product.variants.find((v) => v.stock > 0);
    if (!firstInStock) {
      notify('Currently out of stock');
      return;
    }
    addToCart(product, firstInStock.id, 1);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1100);
  };

  const openWishlistInShop = () => {
    setOnlySaved(true);
    setSelectedCategory('All');
    setSearchQuery('');
    setTab('shop');
  };

  const categoryThumbs = useMemo(() => {
    const map: Record<string, string> = { All: BOUTIQUE_IMAGES.heroAtelier };
    for (const cat of CATEGORIES) {
      if (cat === 'All') continue;
      const match = products.find((p) => p.isAvailable && p.category === cat);
      map[cat] = match?.imageUrl || BOUTIQUE_IMAGES.heroAtelier;
    }
    return map;
  }, [products, categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.isAvailable) return false;
      if (onlySaved && !wishlist.includes(p.id)) return false;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (p.discountPrice > maxPrice) return false;
      if (
        q &&
        !(
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.collection.toLowerCase().includes(q) ||
          p.variants.some((v) => v.colour.toLowerCase().includes(q))
        )
      ) {
        return false;
      }
      return true;
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.discountPrice - b.discountPrice);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.discountPrice - a.discountPrice);
    return list;
  }, [products, selectedCategory, onlySaved, wishlist, searchQuery, sortBy, maxPrice]);

  const activeAvailableProducts = useMemo(
    () => products.filter((p) => p.isAvailable),
    [products]
  );

  const featuredProducts = useMemo(() => {
    const featured = activeAvailableProducts.filter((p) => p.isFeatured || p.isNewArrival);
    return (featured.length >= 4 ? featured : activeAvailableProducts).slice(0, 6);
  }, [activeAvailableProducts]);

  const savedCount = wishlist.filter((id) =>
    products.some((p) => p.id === id && p.isAvailable)
  ).length;

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const couponObj = coupons.find((c) => c.code === appliedCoupon && c.active);
  const discount =
    couponObj && subtotal >= couponObj.minOrder
      ? couponObj.type === 'percent'
        ? Math.round((subtotal * couponObj.value) / 100)
        : couponObj.value
      : 0;
  const taxable = Math.max(0, subtotal - discount);
  const taxAmount =
    subtotal > 0
      ? Math.round(
          cart.reduce(
            (sum, i) =>
              sum + (((i.unitPrice * i.quantity) / subtotal) * taxable * i.gstRate) / 100,
            0
          )
        )
      : 0;
  const deliveryCharge =
    subtotal === 0 || subtotal >= boutiqueInfo.freeDeliveryThreshold
      ? 0
      : boutiqueInfo.standardDeliveryFee;
  const grandTotal = taxable + taxAmount + deliveryCharge;
  const freeDeliveryRemaining = Math.max(0, boutiqueInfo.freeDeliveryThreshold - subtotal);
  const freeDeliveryPct =
    boutiqueInfo.freeDeliveryThreshold > 0
      ? Math.min(100, Math.round((subtotal / boutiqueInfo.freeDeliveryThreshold) * 100))
      : 100;

  const customerOrders = orders.filter(
    (o) =>
      o.customerId === activeCustomer.id || o.customerMobile === activeCustomer.mobile
  );

  const handleApplyCoupon = (overrideCode?: string) => {
    const code = (overrideCode ?? couponInput).trim().toUpperCase();
    if (overrideCode) setCouponInput(code);
    const found = coupons.find((c) => c.code === code && c.active);
    if (!found) {
      setCouponError('Try BOUTIQUE10, FIRST500, or FESTIVE15');
      setAppliedCoupon('');
      return;
    }
    if (subtotal < found.minOrder) {
      setCouponError(`Min. order ${formatINR(found.minOrder)} needed`);
      setAppliedCoupon('');
      return;
    }
    setCouponError('');
    setAppliedCoupon(found.code);
    notify(`Coupon ${found.code} applied`);
  };

  const handleCheckoutConfirm = () => {
    const addr =
      activeCustomer.addresses.find((a) => a.id === selectedAddressId) ||
      activeCustomer.addresses[0];
    const addrLine = addr
      ? `${addr.line1}, ${addr.city}, ${addr.state} ${addr.pincode}`
      : boutiqueInfo.address;
    const order = placeOnlineOrder({
      deliveryAddress: addrLine,
      paymentMethod,
      paymentGateway: paymentMethod === 'COD' ? 'Cash on Delivery' : gateway,
      couponCode: appliedCoupon || undefined,
      discount,
      deliveryCharge,
    });
    setAppliedCoupon('');
    setCouponInput('');
    setConfirmedOrder(order);
    setCheckoutStep('done');
  };

  const toggleZoomAtDefault = () => {
    if (zoomLevel > 1) {
      setZoomLevel(1);
      setPan({ x: 0, y: 0 });
    } else {
      setZoomLevel(2.3);
    }
  };

  const renderProductCard = (p: Product, showStock = false) => {
    const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
    const isSaved = wishlist.includes(p.id);
    const isAdded = justAddedId === p.id;
    const swatches = getUniqueSwatches(p);
    const disc =
      p.price > p.discountPrice
        ? Math.round(((p.price - p.discountPrice) / p.price) * 100)
        : 0;

    return (
      <div
        key={p.id}
        onClick={() => openProduct(p)}
        className="cursor-pointer group flex flex-col"
      >
        <div className="relative aspect-[3/4] rounded-2xl overflow-hidden b360-surface border b360-border">
          <SafeImage
            src={p.imageUrl}
            alt={p.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {/* Wishlist heart button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(p.id);
            }}
            aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
              isSaved
                ? 'bg-[var(--b360-primary)] text-white'
                : 'bg-white/85 text-zinc-700 hover:bg-white'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
          </button>

          {/* Quick Add button */}
          {totalStock > 0 && (
            <button
              type="button"
              onClick={(e) => handleQuickAdd(e, p)}
              aria-label={`Quick add ${p.name}`}
              className={`absolute bottom-2 right-2 w-7 h-7 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                isAdded
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/95 text-zinc-900 hover:bg-[var(--b360-primary)] hover:text-white'
              }`}
            >
              {isAdded ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            </button>
          )}

          {totalStock === 0 && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <span className="px-2.5 py-1 rounded-md bg-black/75 text-white text-[10px] font-medium">
                Sold Out
              </span>
            </div>
          )}
        </div>

        <div className="pt-2 px-0.5 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] b360-muted truncate">
              {p.category}
              {showStock && totalStock > 0 && totalStock <= 4 ? ` · ${totalStock} left` : ''}
            </span>
            {swatches.length > 0 && (
              <div className="flex items-center gap-1 shrink-0">
                {swatches.slice(0, 3).map((hex) => (
                  <span
                    key={hex}
                    className="w-2 h-2 rounded-full border border-black/15"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>
          <div className="text-[12px] font-medium b360-ink line-clamp-2 leading-snug">
            {p.name}
          </div>
          <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 tabular-nums">
            <span className="text-[12px] font-semibold b360-ink">
              {formatINR(p.discountPrice)}
            </span>
            {p.price > p.discountPrice && (
              <span className="text-[10px] b360-muted line-through">
                {formatINR(p.price)}
              </span>
            )}
            {disc > 0 && (
              <span className="text-[10px] b360-primary-text font-medium">{disc}% off</span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const customerInitials = activeCustomer.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="relative flex-1 min-h-0 flex flex-col b360-bg b360-ink">
      {/* Android Material Top AppBar */}
      <header className="h-[54px] px-3.5 border-b b360-border b360-bg flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setTab('home')}
          className="text-left min-w-0 cursor-pointer"
        >
          <div className="font-display text-[17px] font-semibold tracking-tight b360-ink leading-none truncate">
            {boutiqueInfo.name}
          </div>
          <div className="text-[10px] b360-muted flex items-center gap-1 mt-0.5 truncate">
            <MapPin className="w-2.5 h-2.5 shrink-0 b360-primary-text" />
            <span className="truncate">{boutiqueInfo.cityState}</span>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setOnlySaved(false);
              setTab('shop');
            }}
            aria-label="Search products"
            className="w-9 h-9 rounded-full flex items-center justify-center b360-muted hover:b360-ink hover:b360-surface transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={openWishlistInShop}
            aria-label="Open saved items"
            className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              tab === 'shop' && onlySaved
                ? 'b360-primary-text b360-secondary-bg'
                : 'b360-muted hover:b360-ink hover:b360-surface'
            }`}
          >
            <Heart
              className={`w-[18px] h-[18px] ${
                tab === 'shop' && onlySaved ? 'fill-current' : ''
              }`}
            />
            {savedCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[14px] h-3.5 px-1 rounded-full b360-btn-primary text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {savedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setCheckoutStep('bag');
              setTab('bag');
            }}
            aria-label="Open shopping bag"
            className="relative w-9 h-9 rounded-full flex items-center justify-center b360-muted hover:b360-ink hover:b360-surface transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {cartCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[14px] h-3.5 px-1 rounded-full b360-btn-primary text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Scrollable Screen Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {/* HOME TAB */}
        {tab === 'home' && (
          <div className="pb-6 space-y-5">
            {/* Rounded Editorial Hero Card */}
            <div className="px-3.5 pt-3">
              <div className="relative h-60 w-full rounded-2xl overflow-hidden b360-surface border b360-border">
                <SafeImage
                  src={BOUTIQUE_IMAGES.heroAtelier}
                  alt={boutiqueInfo.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/5 flex flex-col justify-end p-4 text-white">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-white/80 font-medium">
                    Festive Weaves 2026
                  </span>
                  <h2 className="font-display text-[23px] font-semibold leading-[1.15] mt-1">
                    Handwoven silk & modern couture
                  </h2>
                  <p className="text-[11px] text-white/80 mt-1 line-clamp-1">
                    Pure zari Banarasi drapes, ivory anarkalis & bridal edit
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setOnlySaved(false);
                      setSelectedCategory('All');
                      setTab('shop');
                    }}
                    className="mt-3 w-fit inline-flex items-center gap-1.5 px-4 py-2 rounded-xl b360-btn-primary text-xs font-medium cursor-pointer"
                  >
                    Explore Collection
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Category Photo Rail */}
            <div className="space-y-2.5">
              <div className="px-3.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-wide uppercase b360-muted">
                  Shop by Category
                </h3>
                <span className="text-[11px] b360-muted tabular-nums">
                  {activeAvailableProducts.length} styles
                </span>
              </div>
              <div className="flex items-start gap-3 overflow-x-auto px-3.5 pb-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setOnlySaved(false);
                      setSelectedCategory(cat);
                      setTab('shop');
                    }}
                    className="flex flex-col items-center gap-1.5 shrink-0 w-[62px] cursor-pointer group"
                  >
                    <div
                      className={`w-[58px] h-[58px] rounded-2xl overflow-hidden border p-0.5 transition-colors ${
                        cat === 'All'
                          ? 'border-[var(--b360-primary)]'
                          : 'b360-border group-hover:border-[var(--b360-primary)]'
                      }`}
                    >
                      <SafeImage
                        src={categoryThumbs[cat]}
                        alt={cat}
                        className="w-full h-full object-cover rounded-[13px]"
                      />
                    </div>
                    <span className="text-[11px] font-medium b360-ink truncate w-full text-center">
                      {cat}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Subtle Offer / Free Delivery Strip */}
            <div className="mx-3.5 px-3.5 py-2.5 rounded-xl border b360-border b360-surface flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <Tag className="w-3.5 h-3.5 b360-primary-text shrink-0" />
                <span className="b360-ink truncate">
                  Use <strong className="font-mono">BOUTIQUE10</strong> · 10% off festive edit
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCouponInput('BOUTIQUE10');
                  notify('Code BOUTIQUE10 ready at bag');
                }}
                className="b360-primary-text font-semibold shrink-0 cursor-pointer"
              >
                Copy
              </button>
            </div>

            {/* Curated Edit 2-column grid */}
            <div className="px-3.5 space-y-3">
              <div className="flex items-end justify-between">
                <div>
                  <h3 className="font-display text-lg font-semibold b360-ink leading-tight">
                    New & Featured
                  </h3>
                  <p className="text-[11px] b360-muted">Tap any piece to pinch & inspect weave</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOnlySaved(false);
                    setSelectedCategory('All');
                    setTab('shop');
                  }}
                  className="text-xs b360-primary-text font-medium inline-flex items-center gap-0.5 cursor-pointer"
                >
                  View all <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                {featuredProducts.map((p) => renderProductCard(p))}
              </div>
            </div>

            {/* Flagship Boutique Card */}
            <div className="mx-3.5 p-4 rounded-2xl border b360-border b360-surface space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-wider b360-primary-text font-semibold">
                    Visit Atelier
                  </div>
                  <div className="font-display text-base font-semibold b360-ink mt-0.5">
                    {boutiqueInfo.name} Flagship
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl b360-secondary-bg b360-primary-text flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-1.5 text-[11px] b360-muted pt-1 border-t b360-border">
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 b360-ink" />
                  <span className="leading-relaxed">
                    {boutiqueInfo.address}, {boutiqueInfo.cityState}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 shrink-0 b360-ink" />
                  <span>{boutiqueInfo.openingHours}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 shrink-0 b360-ink" />
                  <span className="font-mono">{boutiqueInfo.phone}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SHOP TAB */}
        {tab === 'shop' && (
          <div className="p-3.5 space-y-3 pb-6">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 b360-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search saree, colour, SKU..."
                  className="w-full pl-8 pr-8 py-2.5 text-xs rounded-xl border b360-border b360-surface b360-ink"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 b360-muted hover:b360-ink cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                aria-label="Toggle filters"
                className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                  showFilters
                    ? 'border-[var(--b360-primary)] b360-secondary-bg b360-primary-text'
                    : 'b360-border b360-surface b360-ink'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>

            {/* Category + Saved strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setOnlySaved((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                  onlySaved
                    ? 'b360-btn-primary border-transparent'
                    : 'b360-surface b360-border b360-ink'
                }`}
              >
                <Heart className={`w-3 h-3 ${onlySaved ? 'fill-current' : ''}`} />
                Saved{savedCount > 0 ? ` (${savedCount})` : ''}
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedCategory === cat
                      ? 'b360-btn-primary'
                      : 'b360-surface border b360-border b360-muted'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {showFilters && (
              <div className="p-3.5 rounded-2xl border b360-border b360-surface space-y-3 text-xs">
                <div>
                  <div className="flex justify-between b360-muted mb-1.5">
                    <span>Maximum Price</span>
                    <span className="font-mono font-semibold b360-ink tabular-nums">
                      {formatINR(maxPrice)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4000}
                    max={60000}
                    step={1000}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full accent-[var(--b360-primary)]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] b360-muted shrink-0">Sort by</label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border b360-border b360-bg text-xs"
                  >
                    <option value="featured">Featured</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] b360-muted px-0.5">
              <span className="tabular-nums">
                {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'piece' : 'pieces'}
                {onlySaved ? ' in wishlist' : ''}
              </span>
              {(onlySaved || selectedCategory !== 'All' || searchQuery || maxPrice < 60000) && (
                <button
                  type="button"
                  onClick={() => {
                    setOnlySaved(false);
                    setSelectedCategory('All');
                    setSearchQuery('');
                    setMaxPrice(60000);
                    setSortBy('featured');
                  }}
                  className="b360-primary-text font-medium cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-14 text-center space-y-2.5">
                {onlySaved ? (
                  <Heart className="w-7 h-7 b360-muted mx-auto opacity-45" />
                ) : (
                  <Search className="w-7 h-7 b360-muted mx-auto opacity-45" />
                )}
                <div className="text-sm font-medium b360-ink">
                  {onlySaved ? 'No saved pieces yet' : 'No matching pieces'}
                </div>
                <p className="text-xs b360-muted px-6">
                  {onlySaved
                    ? 'Tap the heart icon on any product to build your personal wishlist.'
                    : 'Try clearing your search or adjusting the price filter.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOnlySaved(false);
                    setSelectedCategory('All');
                    setSearchQuery('');
                    setMaxPrice(60000);
                  }}
                  className="mt-1 px-4 py-2 rounded-xl b360-btn-primary text-xs font-medium cursor-pointer"
                >
                  Show All Products
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                {filteredProducts.map((p) => renderProductCard(p, true))}
              </div>
            )}
          </div>
        )}

        {/* BAG & CHECKOUT TAB */}
        {tab === 'bag' && (
          <div className="p-3.5 pb-6 space-y-4">
            {checkoutStep === 'done' && confirmedOrder ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-full b360-secondary-bg b360-primary-text flex items-center justify-center mx-auto">
                  <Check className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-semibold b360-ink">
                    Order Confirmed
                  </h3>
                  <p className="text-xs b360-muted mt-1 leading-relaxed px-3">
                    <span className="font-mono b360-ink">{confirmedOrder.id}</span> is synced live
                    to Store Admin & Super Admin for dispatch.
                  </p>
                </div>
                <div className="p-4 rounded-2xl border b360-border b360-surface text-left text-xs space-y-1.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="b360-muted">Invoice</span>
                    <span className="font-mono font-medium">{confirmedOrder.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="b360-muted">Payment</span>
                    <span>
                      {confirmedOrder.paymentMethod} · {confirmedOrder.paymentGateway}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-sm pt-2 border-t b360-border">
                    <span>Total Paid</span>
                    <span>{formatINR(confirmedOrder.grandTotal)}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setInvoiceOrder(confirmedOrder)}
                    className="w-full py-3 rounded-xl b360-btn-primary text-xs font-medium cursor-pointer"
                  >
                    View / Download GST Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutStep('bag');
                      setTab('orders');
                    }}
                    className="w-full py-3 rounded-xl border b360-border b360-surface text-xs font-medium b360-ink cursor-pointer"
                  >
                    Track My Order
                  </button>
                </div>
              </div>
            ) : cart.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl b360-surface border b360-border flex items-center justify-center mx-auto">
                  <ShoppingBag className="w-5 h-5 b360-muted" />
                </div>
                <div className="text-sm font-semibold b360-ink">Your shopping bag is empty</div>
                <p className="text-xs b360-muted px-6">
                  Explore handwoven sarees, anarkalis & accessories crafted for this season.
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOnlySaved(false);
                      setTab('shop');
                    }}
                    className="px-4 py-2.5 rounded-xl b360-btn-primary text-xs font-medium cursor-pointer"
                  >
                    Browse Shop
                  </button>
                  {savedCount > 0 && (
                    <button
                      type="button"
                      onClick={openWishlistInShop}
                      className="px-4 py-2.5 rounded-xl border b360-border b360-surface text-xs font-medium b360-ink cursor-pointer"
                    >
                      Saved ({savedCount})
                    </button>
                  )}
                </div>
              </div>
            ) : checkoutStep === 'bag' ? (
              <>
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-xl font-semibold b360-ink">Shopping Bag</h2>
                  <span className="text-xs b360-muted tabular-nums">
                    {cartCount} {cartCount === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {/* Free Delivery Progress */}
                <div className="p-3 rounded-xl border b360-border b360-surface space-y-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5 b360-ink">
                    <Truck className="w-3.5 h-3.5 b360-primary-text shrink-0" />
                    {freeDeliveryRemaining === 0 ? (
                      <span className="font-medium">Complimentary insured delivery unlocked</span>
                    ) : (
                      <span>
                        Add <strong className="tabular-nums">{formatINR(freeDeliveryRemaining)}</strong>{' '}
                        more for free delivery
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--b360-primary)] transition-all duration-300"
                      style={{ width: `${freeDeliveryPct}%` }}
                    />
                  </div>
                </div>

                {/* Bag Items */}
                <div className="space-y-2.5">
                  {cart.map((item) => (
                    <div
                      key={`${item.productId}-${item.variantId}`}
                      className="p-2.5 rounded-2xl border b360-border b360-surface flex gap-3"
                    >
                      <div className="w-[70px] h-[90px] rounded-xl overflow-hidden border b360-border shrink-0">
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold b360-ink line-clamp-2 leading-snug">
                              {item.name}
                            </div>
                            <div className="text-[11px] b360-muted mt-0.5">
                              {item.size} · {item.colour}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.variantId)}
                            className="p-1 b360-muted hover:text-rose-600 cursor-pointer shrink-0"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between pt-1.5">
                          <div className="inline-flex items-center border b360-border b360-bg rounded-lg">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.productId, item.variantId, item.quantity - 1)
                              }
                              aria-label="Decrease quantity"
                              className="w-7 h-7 flex items-center justify-center b360-muted hover:b360-ink cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-5 text-center text-xs font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.productId, item.variantId, item.quantity + 1)
                              }
                              aria-label="Increase quantity"
                              className="w-7 h-7 flex items-center justify-center b360-muted hover:b360-ink cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-xs font-semibold b360-ink tabular-nums">
                            {formatINR(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coupon */}
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Enter coupon code"
                      className="flex-1 px-3 py-2 text-xs rounded-xl border b360-border b360-surface uppercase font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon()}
                      className="px-3.5 py-2 text-xs font-medium rounded-xl border b360-border b360-surface b360-ink cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {coupons
                      .filter((c) => c.active)
                      .slice(0, 3)
                      .map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => handleApplyCoupon(c.code)}
                          className={`px-2 py-1 rounded-md border text-[10px] font-mono whitespace-nowrap shrink-0 cursor-pointer ${
                            appliedCoupon === c.code
                              ? 'border-[var(--b360-primary)] b360-secondary-bg b360-primary-text font-semibold'
                              : 'b360-border b360-surface b360-muted'
                          }`}
                        >
                          {c.code}
                        </button>
                      ))}
                  </div>
                  {couponError && <p className="text-[11px] text-rose-600">{couponError}</p>}
                  {appliedCoupon && (
                    <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400">
                      <span>
                        Applied {appliedCoupon} (−{formatINR(discount)})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon('');
                          setCouponInput('');
                        }}
                        className="underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="p-4 rounded-2xl border b360-border b360-surface space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between b360-muted">
                    <span>Subtotal</span>
                    <span>{formatINR(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Coupon Discount</span>
                      <span>−{formatINR(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between b360-muted">
                    <span>GST Tax</span>
                    <span>{formatINR(taxAmount)}</span>
                  </div>
                  <div className="flex justify-between b360-muted">
                    <span>Delivery</span>
                    <span>{deliveryCharge === 0 ? 'Free' : formatINR(deliveryCharge)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold b360-ink pt-2.5 mt-1 border-t b360-border">
                    <span>Grand Total</span>
                    <span>{formatINR(grandTotal)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!isCustomerSignedIn) {
                      notify('Please sign in or register to checkout');
                      setTab('account');
                      return;
                    }
                    setSelectedAddressId(activeCustomer.addresses[0]?.id || '');
                    setCheckoutStep('checkout');
                  }}
                  className="w-full py-3.5 rounded-xl b360-btn-primary text-xs font-semibold cursor-pointer"
                >
                  {isCustomerSignedIn
                    ? `Proceed to Checkout · ${formatINR(grandTotal)}`
                    : 'Sign In to Checkout'}
                </button>
              </>
            ) : (
              /* CHECKOUT STEP */
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setCheckoutStep('bag')}
                  className="inline-flex items-center gap-1 text-xs b360-muted hover:b360-ink cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Bag
                </button>
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-xl font-semibold b360-ink">Checkout</h2>
                  <span className="text-xs font-semibold tabular-nums b360-primary-text">
                    {formatINR(grandTotal)}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold b360-ink">Delivery Address</div>
                  {activeCustomer.addresses.map((a) => {
                    const selected = a.id === selectedAddressId;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setSelectedAddressId(a.id)}
                        className={`w-full text-left p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 cursor-pointer transition-colors ${
                          selected
                            ? 'border-[var(--b360-primary)] b360-surface'
                            : 'b360-border'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            selected
                              ? 'border-[var(--b360-primary)] bg-[var(--b360-primary)] text-white'
                              : 'b360-border'
                          }`}
                        >
                          {selected && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold b360-ink">{a.label}</div>
                          <div className="text-[11px] b360-muted mt-0.5 leading-relaxed">
                            {a.line1}, {a.city}, {a.state} {a.pincode}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold b360-ink">Payment Method</span>
                    <div className="flex gap-1">
                      {(['Razorpay', 'Cashfree'] as const).map((gw) => (
                        <button
                          key={gw}
                          type="button"
                          onClick={() => setGateway(gw)}
                          className={`px-2 py-0.5 rounded-md text-[10px] border cursor-pointer ${
                            gateway === gw
                              ? 'border-[var(--b360-primary)] b360-secondary-bg b360-primary-text font-semibold'
                              : 'b360-border b360-muted'
                          }`}
                        >
                          {gw}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      ['UPI', 'Credit Card', 'Debit Card', 'Net Banking', 'Wallet', 'COD'] as const
                    ).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`py-2.5 px-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          paymentMethod === m
                            ? 'border-[var(--b360-primary)] b360-secondary-bg b360-primary-text'
                            : 'b360-border b360-surface b360-ink'
                        }`}
                      >
                        {m === 'COD' ? 'Cash on Delivery' : m}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCheckoutConfirm}
                  className="w-full py-3.5 rounded-xl b360-btn-primary text-xs font-semibold cursor-pointer"
                >
                  {paymentMethod === 'COD'
                    ? `Place COD Order · ${formatINR(grandTotal)}`
                    : `Pay ${formatINR(grandTotal)} via ${paymentMethod}`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div className="p-3.5 pb-6 space-y-3.5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-xl font-semibold b360-ink">My Orders</h2>
              {isCustomerSignedIn && (
                <span className="text-xs b360-muted tabular-nums">
                  {customerOrders.length} total
                </span>
              )}
            </div>

            {!isCustomerSignedIn ? (
              <div className="py-14 text-center space-y-3">
                <Package className="w-8 h-8 b360-muted mx-auto opacity-45" />
                <div className="text-sm font-medium b360-ink">Track your orders</div>
                <p className="text-xs b360-muted px-6">
                  Sign in to view live delivery updates and download GST invoices.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('account')}
                  className="px-4 py-2.5 rounded-xl b360-btn-primary text-xs font-medium cursor-pointer"
                >
                  Login / Register
                </button>
              </div>
            ) : customerOrders.length === 0 ? (
              <div className="py-14 text-center space-y-2.5">
                <Package className="w-8 h-8 b360-muted mx-auto opacity-45" />
                <p className="text-xs b360-muted">No orders placed yet.</p>
                <button
                  type="button"
                  onClick={() => setTab('shop')}
                  className="px-4 py-2 rounded-xl b360-btn-primary text-xs font-medium cursor-pointer"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              customerOrders.map((order) => {
                const stepIdx = TRACKING_STEPS.indexOf(order.status);
                const isException = ['Cancelled', 'Return Requested', 'Refunded'].includes(
                  order.status
                );
                const decisionTone =
                  order.returnDecision === 'Exchange Approved' ||
                  order.returnDecision === 'Refund Approved'
                    ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : order.returnDecision === 'Rejected'
                      ? 'border-rose-300 bg-rose-50/70 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                      : 'b360-border b360-bg b360-ink';

                return (
                  <div
                    key={order.id}
                    className="p-3.5 rounded-2xl border b360-border b360-surface space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono font-semibold b360-ink">{order.id}</div>
                        <div className="text-[11px] b360-muted mt-0.5">
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          · {order.channel === 'online' ? 'Online' : 'In-Store POS'}
                        </div>
                      </div>
                      <span className="font-semibold text-sm tabular-nums b360-ink">
                        {formatINR(order.grandTotal)}
                      </span>
                    </div>

                    {/* Items with mini thumbnails */}
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2 shrink-0">
                        {order.items.slice(0, 3).map((i) => {
                          const prod = products.find((p) => p.id === i.productId);
                          return (
                            <div
                              key={`${i.productId}-${i.variantId}`}
                              className="w-9 h-11 rounded-lg overflow-hidden border-2 border-[var(--b360-bg)] b360-bg"
                            >
                              <SafeImage
                                src={prod?.imageUrl || BOUTIQUE_IMAGES.roseBanarasi}
                                alt={i.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          );
                        })}
                      </div>
                      <div className="min-w-0 flex-1 text-[11px] b360-muted space-y-0.5">
                        {order.items.map((i) => (
                          <div key={`${i.productId}-${i.variantId}`} className="truncate">
                            <span className="b360-ink font-medium">{i.name}</span> ({i.size}) ×{' '}
                            {i.quantity}
                          </div>
                        ))}
                      </div>
                    </div>

                    {!isException ? (
                      <div>
                        <div className="grid grid-cols-7 gap-1">
                          {TRACKING_STEPS.map((st, idx) => (
                            <div
                              key={st}
                              className={`h-1.5 rounded-full ${
                                idx <= stepIdx
                                  ? 'bg-[var(--b360-primary)]'
                                  : 'bg-zinc-200 dark:bg-zinc-700'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex justify-between text-[10px] mt-1.5">
                          <span className="b360-muted">Order Status</span>
                          <span className="font-semibold b360-primary-text">{order.status}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        Status: {order.status}
                      </div>
                    )}

                    {/* Admin / Super Admin Return or Exchange Decision */}
                    {order.returnDecision && order.returnDecision !== 'None' && (
                      <div
                        className={`p-2.5 rounded-xl border text-[11px] space-y-0.5 ${decisionTone}`}
                      >
                        <div className="font-semibold">
                          Admin Decision: {order.returnDecision}
                        </div>
                        {order.returnDecision === 'Pending Review' ? (
                          <div className="opacity-80">
                            Store Admin / Owner will decide Exchange or Refund shortly.
                          </div>
                        ) : (
                          order.resolutionNote && (
                            <div className="opacity-85">{order.resolutionNote}</div>
                          )
                        )}
                      </div>
                    )}

                    {/* Return / Exchange inline request */}
                    {returnOrderId === order.id ? (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          value={returnReason}
                          onChange={(e) => setReturnReason(e.target.value)}
                          placeholder="Reason (e.g. need size L, colour change)"
                          className="w-full px-3 py-2 text-[11px] rounded-lg border b360-border b360-bg"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              updateOrderStatus(
                                order.id,
                                'Return Requested',
                                returnReason.trim() || 'Requested return/exchange review',
                                activeCustomer.name
                              );
                              setReturnOrderId(null);
                              setReturnReason('');
                            }}
                            className="flex-1 py-2 rounded-lg b360-btn-primary text-[11px] font-medium cursor-pointer"
                          >
                            Submit to Admin
                          </button>
                          <button
                            type="button"
                            onClick={() => setReturnOrderId(null)}
                            className="px-3 py-2 rounded-lg border b360-border text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-2.5 border-t b360-border flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="inline-flex items-center gap-1.5 font-medium b360-primary-text cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" /> GST Invoice
                        </button>
                        {order.status === 'Delivered' &&
                          (!order.returnDecision || order.returnDecision === 'None') && (
                            <button
                              type="button"
                              onClick={() => {
                                setReturnOrderId(order.id);
                                setReturnReason('');
                              }}
                              className="b360-muted hover:b360-ink underline cursor-pointer"
                            >
                              Return / Exchange
                            </button>
                          )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ACCOUNT TAB */}
        {tab === 'account' && (
          <div className="p-3.5 pb-6 space-y-4">
            {isCustomerSignedIn ? (
              <>
                <div className="p-4 rounded-2xl border b360-border b360-surface flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full b360-btn-primary font-display font-semibold text-sm flex items-center justify-center shrink-0">
                    {customerInitials || 'C'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold b360-ink truncate">
                      {activeCustomer.name}
                    </div>
                    <div className="text-[11px] b360-muted font-mono">
                      +91 {activeCustomer.mobile}
                    </div>
                    <div className="text-[11px] b360-muted truncate">{activeCustomer.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={signOutCustomer}
                    className="w-9 h-9 rounded-xl border b360-border flex items-center justify-center text-rose-600 cursor-pointer shrink-0"
                    aria-label="Sign out"
                    title="Sign out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="p-3 rounded-2xl border b360-border b360-surface text-left cursor-pointer"
                  >
                    <div className="b360-muted text-[10px]">Orders</div>
                    <div className="text-base font-semibold mt-0.5 b360-ink">
                      {customerOrders.length}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={openWishlistInShop}
                    className="p-3 rounded-2xl border b360-border b360-surface text-left cursor-pointer"
                  >
                    <div className="b360-muted text-[10px]">Saved</div>
                    <div className="text-base font-semibold mt-0.5 b360-ink">{savedCount}</div>
                  </button>
                  <div className="p-3 rounded-2xl border b360-border b360-surface">
                    <div className="b360-muted text-[10px]">Spent</div>
                    <div className="text-sm font-semibold mt-1 b360-ink truncate">
                      {formatINR(activeCustomer.totalSpent)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs px-0.5">
                    <span className="font-semibold b360-ink">Saved Addresses</span>
                    <button
                      type="button"
                      onClick={() => setAddingAddr((v) => !v)}
                      className="b360-primary-text font-medium cursor-pointer"
                    >
                      {addingAddr ? 'Cancel' : '+ Add New'}
                    </button>
                  </div>

                  {addingAddr && (
                    <div className="p-3.5 rounded-2xl border b360-border b360-surface space-y-2 text-xs">
                      <input
                        type="text"
                        placeholder="Label (Home, Office)"
                        value={newAddr.label}
                        onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border b360-border b360-bg"
                      />
                      <input
                        type="text"
                        placeholder="Street Address"
                        value={newAddr.line1}
                        onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border b360-border b360-bg"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="City"
                          value={newAddr.city}
                          onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                          className="px-3 py-2 rounded-lg border b360-border b360-bg"
                        />
                        <input
                          type="text"
                          placeholder="Pincode"
                          value={newAddr.pincode}
                          onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })}
                          className="px-3 py-2 rounded-lg border b360-border b360-bg font-mono"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newAddr.line1.trim()) return;
                          addCustomerAddress({ ...newAddr, isDefault: true });
                          setAddingAddr(false);
                          setNewAddr({
                            label: 'Work',
                            line1: '',
                            city: 'Hyderabad',
                            state: 'Telangana',
                            pincode: '',
                          });
                        }}
                        className="w-full py-2.5 rounded-xl b360-btn-primary font-medium cursor-pointer"
                      >
                        Save Address
                      </button>
                    </div>
                  )}

                  {activeCustomer.addresses.map((a) => (
                    <div
                      key={a.id}
                      className="p-3.5 rounded-2xl border b360-border b360-surface text-xs"
                    >
                      <div className="font-semibold b360-ink">
                        {a.label}
                        {a.isDefault && (
                          <span className="b360-primary-text font-medium"> · Default</span>
                        )}
                      </div>
                      <div className="text-[11px] b360-muted mt-0.5 leading-relaxed">
                        {a.line1}, {a.city}, {a.state} {a.pincode}
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={signOutCustomer}
                  className="w-full py-3 rounded-xl border b360-border b360-surface text-xs font-medium text-rose-600 cursor-pointer"
                >
                  Sign Out / Switch Customer
                </button>
              </>
            ) : (
              /* REGISTER / LOGIN SCREEN */
              <div className="space-y-4 pt-1">
                <div>
                  <h2 className="font-display text-2xl font-semibold b360-ink">
                    {authMode === 'login' ? 'Welcome back' : 'Create account'}
                  </h2>
                  <p className="text-xs b360-muted mt-1 leading-relaxed">
                    {authMode === 'login'
                      ? 'Login with mobile OTP or email to shop, save pieces & track orders.'
                      : 'Register once for express checkout, GST invoices & live tracking.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 p-1 rounded-xl b360-surface border b360-border text-xs">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={`py-2 rounded-lg font-medium cursor-pointer transition-colors ${
                      authMode === 'login' ? 'b360-btn-primary' : 'b360-muted'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('register')}
                    className={`py-2 rounded-lg font-medium cursor-pointer transition-colors ${
                      authMode === 'register' ? 'b360-btn-primary' : 'b360-muted'
                    }`}
                  >
                    Register
                  </button>
                </div>

                {authMode === 'login' ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex gap-4 text-[11px] px-0.5">
                      <button
                        type="button"
                        onClick={() => setLoginMethod('otp')}
                        className={`cursor-pointer ${
                          loginMethod === 'otp'
                            ? 'b360-primary-text font-semibold underline underline-offset-4'
                            : 'b360-muted'
                        }`}
                      >
                        Mobile OTP
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoginMethod('email')}
                        className={`cursor-pointer ${
                          loginMethod === 'email'
                            ? 'b360-primary-text font-semibold underline underline-offset-4'
                            : 'b360-muted'
                        }`}
                      >
                        Email Login
                      </button>
                    </div>

                    {loginMethod === 'otp' ? (
                      <>
                        <input
                          type="tel"
                          placeholder="10-digit Mobile Number"
                          value={authForm.mobile}
                          onChange={(e) => setAuthForm({ ...authForm, mobile: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface font-mono"
                        />
                        {authForm.otpSent ? (
                          <>
                            <input
                              type="text"
                              placeholder="Enter 6-digit OTP"
                              value={authForm.otp}
                              onChange={(e) => setAuthForm({ ...authForm, otp: e.target.value })}
                              className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface font-mono tracking-widest text-center"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                signInCustomer({ mobile: authForm.mobile });
                                setAuthForm((f) => ({ ...f, otpSent: false, otp: '' }));
                              }}
                              className="w-full py-3 rounded-xl b360-btn-primary font-semibold cursor-pointer"
                            >
                              Verify OTP & Login
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setAuthForm({ ...authForm, otpSent: true, otp: '482910' });
                              notify('OTP 482910 sent');
                            }}
                            className="w-full py-3 rounded-xl b360-btn-primary font-semibold cursor-pointer"
                          >
                            Send OTP
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <input
                          type="email"
                          placeholder="Email Address"
                          value={authForm.email}
                          onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface"
                        />
                        <input
                          type="password"
                          placeholder="Password"
                          value={authForm.password}
                          onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            signInCustomer({
                              mobile: '',
                              email: authForm.email,
                            })
                          }
                          className="w-full py-3 rounded-xl b360-btn-primary font-semibold cursor-pointer"
                        >
                          Login with Email
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={authForm.name}
                      onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface"
                    />
                    <input
                      type="tel"
                      placeholder="Mobile Number"
                      value={authForm.mobile}
                      onChange={(e) => setAuthForm({ ...authForm, mobile: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface font-mono"
                    />
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={authForm.email}
                      onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface"
                    />
                    <input
                      type="password"
                      placeholder="Create Password"
                      value={authForm.password}
                      onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface"
                    />
                    <input
                      type="text"
                      placeholder="Delivery Street Address"
                      value={authForm.addressLine}
                      onChange={(e) => setAuthForm({ ...authForm, addressLine: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border b360-border b360-surface"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="City"
                        value={authForm.city}
                        onChange={(e) => setAuthForm({ ...authForm, city: e.target.value })}
                        className="px-3.5 py-2.5 rounded-xl border b360-border b360-surface"
                      />
                      <input
                        type="text"
                        placeholder="Pincode"
                        value={authForm.pincode}
                        onChange={(e) => setAuthForm({ ...authForm, pincode: e.target.value })}
                        className="px-3.5 py-2.5 rounded-xl border b360-border b360-surface font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!authForm.name.trim() || !authForm.mobile.trim()) {
                          notify('Enter name and mobile number');
                          return;
                        }
                        signInCustomer(authForm);
                      }}
                      className="w-full py-3 rounded-xl b360-btn-primary font-semibold cursor-pointer"
                    >
                      Register & Verify OTP
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Material 3–Inspired Android Bottom Navigation Bar */}
      <nav
        aria-label="Mobile app navigation"
        className="h-16 px-1.5 border-t b360-border b360-bg grid grid-cols-5 items-center shrink-0"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: Home },
            { id: 'shop', label: 'Shop', icon: Store },
            { id: 'bag', label: 'Bag', icon: ShoppingBag, badge: cartCount },
            { id: 'orders', label: 'Orders', icon: Package },
            { id: 'account', label: 'Account', icon: User },
          ] as Array<{
            id: MobileTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
            badge?: number;
          }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'bag') setCheckoutStep('bag');
                if (item.id === 'shop') setOnlySaved(false);
                setTab(item.id);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer transition-colors ${
                active ? 'b360-primary-text font-semibold' : 'b360-muted font-medium'
              }`}
            >
              <div
                className={`relative w-12 h-7 rounded-full flex items-center justify-center transition-colors ${
                  active ? 'b360-secondary-bg' : 'bg-transparent'
                }`}
              >
                <Icon className="w-[17px] h-[17px]" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-0.5 right-1.5 min-w-[14px] h-3.5 px-1 rounded-full b360-btn-primary text-[9px] font-mono flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* IN-PHONE PRODUCT DETAIL + MULTI-ANGLE THUMBNAILS & INTERACTIVE ZOOM */}
      {detailProduct &&
        (() => {
          const angles = detailProduct.angles.length
            ? detailProduct.angles
            : [{ id: 'front', label: 'Front', imageUrl: detailProduct.imageUrl, scale: 1 }];
          const currentAngle = angles[angleIdx] || angles[0];
          const variant =
            detailProduct.variants.find((v) => v.id === selectedVariantId) ||
            detailProduct.variants[0];
          const isSaved = wishlist.includes(detailProduct.id);
          const disc =
            detailProduct.price > detailProduct.discountPrice
              ? Math.round(
                  ((detailProduct.price - detailProduct.discountPrice) / detailProduct.price) * 100
                )
              : 0;

          return (
            <div className="absolute inset-0 z-40 b360-bg flex flex-col">
              {/* Detail AppBar */}
              <div className="h-12 px-3 border-b b360-border b360-bg flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDetailProduct(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium b360-ink cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <span className="font-mono text-[10px] b360-muted truncate">
                  {detailProduct.sku}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleWishlist(detailProduct.id)}
                    aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                    className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                      isSaved ? 'b360-secondary-bg b360-primary-text' : 'b360-muted hover:b360-ink'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailProduct(null);
                      setCheckoutStep('bag');
                      setTab('bag');
                    }}
                    aria-label="Open shopping bag"
                    className="relative w-8 h-8 rounded-full flex items-center justify-center b360-muted hover:b360-ink cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {cartCount > 0 && (
                      <span className="absolute top-0.5 right-0.5 min-w-[14px] h-3.5 px-1 rounded-full b360-btn-primary text-[9px] font-mono flex items-center justify-center">
                        {cartCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain">
                {/* Interactive Zoom Viewport */}
                <div
                  className="relative aspect-[3/4] w-full overflow-hidden b360-surface select-none cursor-grab active:cursor-grabbing touch-none"
                  onDoubleClick={toggleZoomAtDefault}
                  onMouseDown={(e) => {
                    if (zoomLevel <= 1) return;
                    dragRef.current = {
                      active: true,
                      startX: e.clientX - pan.x,
                      startY: e.clientY - pan.y,
                    };
                  }}
                  onMouseMove={(e) => {
                    if (!dragRef.current.active) return;
                    setPan({
                      x: Math.max(-150, Math.min(150, e.clientX - dragRef.current.startX)),
                      y: Math.max(-190, Math.min(190, e.clientY - dragRef.current.startY)),
                    });
                  }}
                  onMouseUp={() => {
                    dragRef.current.active = false;
                  }}
                  onMouseLeave={() => {
                    dragRef.current.active = false;
                  }}
                  onTouchStart={(e) => {
                    const now = Date.now();
                    if (now - lastTapRef.current < 280) {
                      toggleZoomAtDefault();
                      lastTapRef.current = 0;
                      return;
                    }
                    lastTapRef.current = now;
                    if (zoomLevel <= 1 || e.touches.length !== 1) return;
                    dragRef.current = {
                      active: true,
                      startX: e.touches[0].clientX - pan.x,
                      startY: e.touches[0].clientY - pan.y,
                    };
                  }}
                  onTouchMove={(e) => {
                    if (!dragRef.current.active || e.touches.length !== 1) return;
                    setPan({
                      x: Math.max(-150, Math.min(150, e.touches[0].clientX - dragRef.current.startX)),
                      y: Math.max(-190, Math.min(190, e.touches[0].clientY - dragRef.current.startY)),
                    });
                  }}
                  onTouchEnd={() => {
                    dragRef.current.active = false;
                  }}
                >
                  <SafeImage
                    src={currentAngle.imageUrl}
                    alt={`${detailProduct.name} - ${currentAngle.label}`}
                    className="w-full h-full object-cover transition-transform duration-150 ease-out"
                    style={{
                      objectPosition: currentAngle.objectPosition || '50% 45%',
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${
                        zoomLevel * (currentAngle.scale || 1)
                      })`,
                    }}
                  />

                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-white text-[10px] font-medium tabular-nums">
                      {angleIdx + 1}/{angles.length} ·{' '}
                      {zoomLevel > 1
                        ? `Drag to pan · ${zoomLevel.toFixed(1)}×`
                        : 'Double-tap to zoom'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const next = Math.max(1, +(zoomLevel - 0.5).toFixed(1));
                          setZoomLevel(next);
                          if (next === 1) setPan({ x: 0, y: 0 });
                        }}
                        className="w-7 h-7 rounded-full bg-black/70 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
                        aria-label="Zoom out"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomLevel(Math.min(3.5, +(zoomLevel + 0.5).toFixed(1)));
                        }}
                        className="w-7 h-7 rounded-full bg-black/70 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
                        aria-label="Zoom in"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Actual Photo Thumbnail Strip for All Uploaded Angles */}
                <div className="px-3.5 py-3 flex gap-2.5 overflow-x-auto border-b b360-border b360-bg">
                  {angles.map((a, idx) => {
                    const active = idx === angleIdx;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setAngleIdx(idx);
                          setZoomLevel(1);
                          setPan({ x: 0, y: 0 });
                        }}
                        className="flex flex-col items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <div
                          className={`w-12 h-14 rounded-lg overflow-hidden border-2 transition-colors ${
                            active ? 'border-[var(--b360-primary)]' : 'b360-border opacity-70'
                          }`}
                        >
                          <SafeImage
                            src={a.imageUrl}
                            alt={a.label}
                            className="w-full h-full object-cover"
                            style={{
                              objectPosition: a.objectPosition || '50% 45%',
                              transform: a.scale && a.scale > 1 ? `scale(${a.scale})` : undefined,
                            }}
                          />
                        </div>
                        <span
                          className={`text-[9px] max-w-[56px] truncate ${
                            active ? 'b360-primary-text font-semibold' : 'b360-muted'
                          }`}
                        >
                          {a.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Product Details */}
                <div className="p-4 space-y-4">
                  <div>
                    <div className="text-[11px] b360-muted">
                      {detailProduct.category} · {detailProduct.collection}
                    </div>
                    <h3 className="font-display text-[22px] font-semibold b360-ink mt-0.5 leading-snug">
                      {detailProduct.name}
                    </h3>
                    <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 mt-2 tabular-nums">
                      <span className="text-lg font-semibold b360-ink">
                        {formatINR(detailProduct.discountPrice)}
                      </span>
                      {detailProduct.price > detailProduct.discountPrice && (
                        <span className="text-xs b360-muted line-through">
                          {formatINR(detailProduct.price)}
                        </span>
                      )}
                      {disc > 0 && (
                        <span className="text-xs b360-primary-text font-semibold">
                          Save {disc}%
                        </span>
                      )}
                      <span className="text-[11px] b360-muted">+ {detailProduct.gstRate}% GST</span>
                    </div>
                  </div>

                  {/* Variant picker with colour swatch dots */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold b360-ink">
                        Size & Colour
                        {variant && (
                          <span className="font-normal b360-muted"> · {variant.colour}</span>
                        )}
                      </span>
                      <span className="text-[11px] b360-muted tabular-nums">
                        {variant
                          ? variant.stock > 0
                            ? `${variant.stock} in stock`
                            : 'Out of stock'
                          : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {detailProduct.variants.map((v) => {
                        const active = v.id === variant?.id;
                        const oos = v.stock <= 0;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            disabled={oos}
                            onClick={() => setSelectedVariantId(v.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-medium transition-colors ${
                              oos
                                ? 'b360-border opacity-40 line-through cursor-not-allowed'
                                : active
                                  ? 'b360-btn-primary border-transparent cursor-pointer'
                                  : 'b360-border b360-surface b360-ink cursor-pointer'
                            }`}
                          >
                            {v.colourHex && (
                              <span
                                className={`w-2.5 h-2.5 rounded-full border ${
                                  active ? 'border-white/70' : 'border-black/20'
                                }`}
                                style={{ backgroundColor: v.colourHex }}
                              />
                            )}
                            <span>{v.size}</span>
                            <span className="opacity-80">· {v.colour}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-xs b360-muted leading-relaxed">{detailProduct.description}</p>

                  {/* Clean Fabric & Care table */}
                  <div className="rounded-xl border b360-border b360-surface divide-y b360-border text-[11px]">
                    <div className="px-3 py-2 flex justify-between gap-3">
                      <span className="b360-muted shrink-0">Fabric</span>
                      <span className="b360-ink font-medium text-right">
                        {detailProduct.fabric}
                      </span>
                    </div>
                    <div className="px-3 py-2 flex justify-between gap-3">
                      <span className="b360-muted shrink-0">Wash Care</span>
                      <span className="b360-ink font-medium text-right">{detailProduct.care}</span>
                    </div>
                    <div className="px-3 py-2 flex justify-between gap-3">
                      <span className="b360-muted shrink-0">Dispatch</span>
                      <span className="b360-ink font-medium text-right">
                        Free over {formatINR(boutiqueInfo.freeDeliveryThreshold)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Elevated Sticky Mobile Add to Bag Bar */}
              <div className="p-3 border-t b360-border b360-bg flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleWishlist(detailProduct.id)}
                  aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${
                    isSaved
                      ? 'border-[var(--b360-primary)] b360-secondary-bg b360-primary-text'
                      : 'b360-border b360-surface b360-ink'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  disabled={!variant || variant.stock <= 0}
                  onClick={() => {
                    if (!variant) return;
                    addToCart(detailProduct, variant.id, 1);
                    setDetailProduct(null);
                    setCheckoutStep('bag');
                    setTab('bag');
                  }}
                  className="flex-1 h-11 rounded-xl b360-btn-primary text-xs font-semibold disabled:opacity-40 cursor-pointer tabular-nums"
                >
                  {variant && variant.stock > 0
                    ? `Add to Bag · ${formatINR(detailProduct.discountPrice)}`
                    : 'Out of Stock'}
                </button>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
