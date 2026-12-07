import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  User,
  X,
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
import { ProductZoomModal } from './ProductZoomModal';
import { SafeImage } from './SafeImage';

interface StorefrontViewProps {
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
}

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Silk Sarees',
  'Anarkali Sets',
  'Lehengas',
  'Kurta Sets',
  'Accessories',
];

const TRACKING_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export function StorefrontView({ cartOpen, setCartOpen }: StorefrontViewProps) {
  const {
    boutiqueInfo,
    products,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    coupons,
    activeCustomer,
    signInCustomer,
    addCustomerAddress,
    orders,
    placeOnlineOrder,
    updateOrderStatus,
    setInvoiceOrder,
    notify,
  } = useBoutique();

  // Catalogue filters
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price-asc' | 'price-desc' | 'discount'>('featured');
  const [showFilters, setShowFilters] = useState(false);
  const [maxPrice, setMaxPrice] = useState(60000);
  const [sizeFilter, setSizeFilter] = useState('All');

  // Product Zoom PDP modal
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [couponError, setCouponError] = useState('');

  // Checkout Modal
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState(
    activeCustomer.addresses[0]?.id || ''
  );
  const [addingAddress, setAddingAddress] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: 'Office',
    line1: '',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '',
  });
  const [gateway, setGateway] = useState<PaymentGateway>('Razorpay');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Account / Order Tracking Drawer
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<'orders' | 'profile' | 'signin'>('orders');
  const [authForm, setAuthForm] = useState({
    name: activeCustomer.name,
    mobile: activeCustomer.mobile,
    email: activeCustomer.email,
    otp: '',
    otpSent: false,
  });

  const allSizes = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => p.variants.forEach((v) => s.add(v.size)));
    return ['All', ...Array.from(s)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.isAvailable) return false;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (p.discountPrice > maxPrice) return false;
      if (
        sizeFilter !== 'All' &&
        !p.variants.some((v) => v.size === sizeFilter && v.stock > 0)
      ) {
        return false;
      }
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
    if (sortBy === 'newest') return [...list].sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));
    if (sortBy === 'discount') {
      return [...list].sort(
        (a, b) => (b.price - b.discountPrice) / b.price - (a.price - a.discountPrice) / a.price
      );
    }
    return list;
  }, [products, selectedCategory, searchQuery, sortBy, maxPrice, sizeFilter]);

  const subtotal = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const activeCouponObj = coupons.find((c) => c.code === appliedCoupon && c.active);
  const discount = useMemo(() => {
    if (!activeCouponObj || subtotal < activeCouponObj.minOrder) return 0;
    return activeCouponObj.type === 'percent'
      ? Math.round((subtotal * activeCouponObj.value) / 100)
      : activeCouponObj.value;
  }, [activeCouponObj, subtotal]);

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

  const customerOrders = orders.filter(
    (o) =>
      o.customerId === activeCustomer.id || o.customerMobile === activeCustomer.mobile
  );

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const found = coupons.find((c) => c.code === code && c.active);
    if (!found) {
      setCouponError('Invalid coupon code. Try BOUTIQUE10 or FIRST500.');
      setAppliedCoupon('');
      return;
    }
    if (subtotal < found.minOrder) {
      setCouponError(`Minimum order of ${formatINR(found.minOrder)} required for ${found.code}.`);
      setAppliedCoupon('');
      return;
    }
    setCouponError('');
    setAppliedCoupon(found.code);
    notify(`Applied coupon ${found.code}`);
  };

  const handleCompleteCheckout = () => {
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
  };

  const scrollToCatalogue = () => {
    document.getElementById('catalogue-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="b360-bg">
      {/* 1. Editorial Split Hero */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2 lg:py-8">
            <div className="space-y-6">
              <div className="text-xs b360-muted">
                Festive Weaves 2026 · Jubilee Hills Flagship
              </div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.08] tracking-tight text-balance b360-ink">
                Handwoven silk, tailored for modern heirloom moments.
              </h1>
              <p className="text-base b360-muted leading-relaxed max-w-md">
                Explore pure Katan Banarasi drapes, zardozi Chanderi anarkalis, and bridal
                couture. Every piece is synchronized live with our in-store boutique inventory.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={scrollToCatalogue}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg b360-btn-primary text-sm font-medium cursor-pointer whitespace-nowrap"
                >
                  Explore Collection
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountTab('orders');
                    setAccountOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium b360-ink hover:opacity-75 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Track Orders ({customerOrders.length})
                </button>
              </div>
            </div>

            <div className="pt-10 mt-10 border-t b360-border flex flex-wrap items-center gap-x-5 gap-y-2 text-xs b360-muted">
              <span>{boutiqueInfo.openingHours}</span>
              <span aria-hidden="true">·</span>
              <span>Complimentary shipping over {formatINR(boutiqueInfo.freeDeliveryThreshold)}</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative aspect-[4/3] lg:h-full lg:min-h-[470px] w-full overflow-hidden rounded-xl b360-surface border b360-border">
              <SafeImage
                src={BOUTIQUE_IMAGES.heroAtelier}
                alt={`${boutiqueInfo.name} flagship designer boutique interior`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/65 via-black/25 to-transparent flex items-end justify-between p-6 text-white">
                <div className="text-xs sm:text-sm">
                  <div className="font-medium">{boutiqueInfo.address}</div>
                  <div className="text-white/80 text-xs">{boutiqueInfo.cityState}</div>
                </div>
                <span className="text-xs font-mono text-white/90 hidden sm:inline">
                  {boutiqueInfo.phone}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width slim store info strip */}
        <div className="mt-10 pt-6 border-t b360-border grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <div className="text-xs b360-muted">Live Catalogue</div>
            <div className="font-semibold b360-ink mt-0.5 tabular-nums">
              {products.filter((p) => p.isAvailable).length} Signature Pieces
            </div>
          </div>
          <div>
            <div className="text-xs b360-muted">Image Inspection</div>
            <div className="font-semibold b360-ink mt-0.5">
              2.8× Loupe & Full-Screen Zoom
            </div>
          </div>
          <div>
            <div className="text-xs b360-muted">Secure Payments</div>
            <div className="font-semibold b360-ink mt-0.5">
              Razorpay · Cashfree · UPI
            </div>
          </div>
          <div className="flex items-center justify-between lg:justify-start lg:gap-4">
            <div>
              <div className="text-xs b360-muted">Customer Account</div>
              <button
                type="button"
                onClick={() => {
                  setAccountTab('profile');
                  setAccountOpen(true);
                }}
                className="font-semibold b360-primary-text hover:underline mt-0.5 cursor-pointer text-left"
              >
                {activeCustomer.name}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Collection & Interactive Catalogue */}
      <section
        id="catalogue-section"
        className="border-t b360-border b360-surface py-14 lg:py-18"
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8">
            <div>
              <div className="text-xs b360-muted">Curated Collection</div>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1 b360-ink text-balance">
                Shop the Boutique
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 b360-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search saree, colour, SKU..."
                  className="pl-9 pr-3 py-2 text-sm rounded-lg border b360-border b360-bg b360-ink w-56 sm:w-64"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border b360-border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  showFilters ? 'b360-secondary-bg b360-ink' : 'b360-bg b360-ink'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filters
              </button>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort products"
                className="px-3 py-2 text-sm rounded-lg border b360-border b360-bg b360-ink cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: New Arrivals</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="discount">Highest Discount</option>
              </select>
            </div>
          </div>

          {/* Category segmented tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-4 mb-6 border-b b360-border">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'b360-btn-primary'
                      : 'b360-muted hover:b360-ink hover:b360-surface-strong'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Expandable filter bar */}
          {showFilters && (
            <div className="mb-8 p-5 rounded-lg border b360-border b360-bg grid grid-cols-1 sm:grid-cols-3 gap-6 items-end">
              <div>
                <label className="block text-xs font-medium b360-muted mb-2">
                  Max Price: <span className="b360-ink font-mono">{formatINR(maxPrice)}</span>
                </label>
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
              <div>
                <label className="block text-xs font-medium b360-muted mb-2">
                  Available Size
                </label>
                <select
                  value={sizeFilter}
                  onChange={(e) => setSizeFilter(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border b360-border b360-surface b360-ink"
                >
                  {allSizes.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                    setMaxPrice(60000);
                    setSizeFilter('All');
                    setSortBy('featured');
                  }}
                  className="text-xs font-medium b360-primary-text hover:underline cursor-pointer"
                >
                  Reset all filters
                </button>
              </div>
            </div>
          )}

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="py-20 text-center border b360-border rounded-xl b360-bg">
              <p className="text-base font-medium b360-ink">No matching garments found</p>
              <p className="text-sm b360-muted mt-1">
                Try clearing your search or expanding the price filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                  setMaxPrice(60000);
                  setSizeFilter('All');
                }}
                className="mt-4 px-4 py-2 text-xs font-medium rounded-lg b360-btn-primary cursor-pointer"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
              {filteredProducts.map((product) => {
                const totalStock = product.variants.reduce((s, v) => s + v.stock, 0);
                const firstInStock = product.variants.find((v) => v.stock > 0);
                const discountPct =
                  product.price > product.discountPrice
                    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
                    : 0;

                return (
                  <article
                    key={product.id}
                    className="group flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div
                      onClick={() => setActiveProduct(product)}
                      className="relative aspect-[3/4] w-full overflow-hidden rounded-lg b360-surface-strong border b360-border cursor-pointer"
                    >
                      <SafeImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.035]"
                      />
                      <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveProduct(product);
                          }}
                          className="flex-1 py-2 px-3 rounded-md bg-white/95 text-zinc-900 text-xs font-medium shadow-sm hover:bg-white cursor-pointer whitespace-nowrap"
                        >
                          Zoom & Details
                        </button>
                        {firstInStock && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(product, firstInStock.id, 1);
                            }}
                            className="py-2 px-3 rounded-md b360-btn-primary text-xs font-medium shadow-sm cursor-pointer whitespace-nowrap"
                          >
                            Quick Add
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="pt-3.5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 text-xs b360-muted">
                        <span className="truncate">
                          {product.category}
                          {product.isNewArrival ? ' · New' : ''}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums shrink-0">
                          {totalStock === 0
                            ? 'Sold Out'
                            : totalStock <= 4
                              ? `${totalStock} left`
                              : 'In Stock'}
                        </span>
                      </div>

                      <h3
                        onClick={() => setActiveProduct(product)}
                        className="mt-1 text-base font-semibold b360-ink leading-snug cursor-pointer hover:opacity-75"
                      >
                        {product.name}
                      </h3>

                      <div className="mt-auto pt-2 flex items-baseline justify-between gap-2 tabular-nums">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[15px] font-semibold b360-ink">
                            {formatINR(product.discountPrice)}
                          </span>
                          {discountPct > 0 && (
                            <span className="text-xs b360-muted line-through">
                              {formatINR(product.price)}
                            </span>
                          )}
                        </div>
                        {discountPct > 0 && (
                          <span className="text-xs font-medium b360-primary-text">
                            {discountPct}% off
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 3. Atelier Story & Visit Section */}
      <section className="border-t b360-border b360-bg py-14 lg:py-18">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <div className="text-xs b360-muted">Unified Boutique Experience</div>
            <h2 className="font-display text-3xl font-semibold mt-1 b360-ink text-balance">
              Visit our flagship or order directly online.
            </h2>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8 text-sm">
            <div className="space-y-1.5">
              <div className="font-semibold b360-ink">Jubilee Hills Flagship</div>
              <p className="b360-muted leading-relaxed">
                {boutiqueInfo.address}
                <br />
                {boutiqueInfo.cityState}
              </p>
              <p className="text-xs b360-muted pt-1">{boutiqueInfo.openingHours}</p>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold b360-ink">Client Concierge & Billing</div>
              <p className="b360-muted leading-relaxed">
                Phone: {boutiqueInfo.phone}
                <br />
                Email: {boutiqueInfo.email}
              </p>
              <p className="text-xs font-mono b360-muted pt-1">
                GSTIN: {boutiqueInfo.gstin}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t b360-border b360-surface py-8">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs b360-muted">
          <div>
            © 2026 {boutiqueInfo.name}. All rights reserved.
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => {
                setAccountTab('orders');
                setAccountOpen(true);
              }}
              className="hover:b360-ink cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => {
                setAccountTab('signin');
                setAccountOpen(true);
              }}
              className="hover:b360-ink cursor-pointer"
            >
              Customer Login
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="hover:b360-ink cursor-pointer"
            >
              Shopping Bag ({cart.reduce((s, i) => s + i.quantity, 0)})
            </button>
          </div>
        </div>
      </footer>

      {/* Product Detail + Advanced Zoom Modal */}
      {activeProduct && (
        <ProductZoomModal
          product={activeProduct}
          onClose={() => setActiveProduct(null)}
          onOpenCart={() => setCartOpen(true)}
        />
      )}

      {/* Shopping Cart Slide-Over Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" role="dialog" aria-modal="true" aria-label="Shopping Bag">
          <div className="w-full max-w-md b360-bg h-full flex flex-col border-l b360-border shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b b360-border">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 b360-primary-text" />
                <span className="font-semibold text-sm b360-ink">
                  Shopping Bag ({cart.reduce((s, i) => s + i.quantity, 0)})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close bag"
                className="p-1.5 rounded-lg b360-muted hover:b360-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 divide-y b360-border">
              {cart.length === 0 ? (
                <div className="py-20 text-center space-y-3">
                  <p className="text-sm font-medium b360-ink">Your shopping bag is empty</p>
                  <p className="text-xs b360-muted">
                    Select any silk drape, kurta set, or accessory to begin.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      scrollToCatalogue();
                    }}
                    className="px-4 py-2 text-xs font-medium rounded-lg b360-btn-primary cursor-pointer"
                  >
                    Browse Collection
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantId}`}
                    className="py-4 flex gap-4"
                  >
                    <div className="w-20 h-24 rounded-md overflow-hidden b360-surface border b360-border shrink-0">
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-medium b360-ink leading-snug truncate">
                            {item.name}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.variantId)}
                            aria-label={`Remove ${item.name}`}
                            className="b360-muted hover:text-rose-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-xs b360-muted mt-0.5">
                          {item.size} · {item.colour}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <div className="inline-flex items-center border b360-border rounded-md">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.productId, item.variantId, item.quantity - 1)
                            }
                            className="w-7 h-7 flex items-center justify-center b360-muted hover:b360-ink cursor-pointer"
                            aria-label="Decrease"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.productId, item.variantId, item.quantity + 1)
                            }
                            className="w-7 h-7 flex items-center justify-center b360-muted hover:b360-ink cursor-pointer"
                            aria-label="Increase"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="text-sm font-semibold tabular-nums b360-ink">
                          {formatINR(item.unitPrice * item.quantity)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t b360-border p-6 b360-surface space-y-4">
                {/* Coupon */}
                <div className="space-y-1.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon (BOUTIQUE10, FIRST500)"
                      className="flex-1 px-3 py-2 text-xs rounded-lg border b360-border b360-bg b360-ink uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border b360-border b360-bg b360-ink hover:opacity-80 cursor-pointer whitespace-nowrap"
                    >
                      Apply
                    </button>
                  </div>
                  {couponError && <p className="text-[11px] text-rose-600">{couponError}</p>}
                  {appliedCoupon && (
                    <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400">
                      <span>Coupon {appliedCoupon} applied</span>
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

                {/* Totals */}
                <div className="space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between b360-muted">
                    <span>Subtotal</span>
                    <span>{formatINR(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Discount ({appliedCoupon})</span>
                      <span>-{formatINR(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between b360-muted">
                    <span>Estimated GST</span>
                    <span>{formatINR(taxAmount)}</span>
                  </div>
                  <div className="flex justify-between b360-muted">
                    <span>Delivery</span>
                    <span>
                      {deliveryCharge === 0 ? 'Complimentary' : formatINR(deliveryCharge)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold b360-ink pt-2 border-t b360-border">
                    <span>Final Amount</span>
                    <span>{formatINR(grandTotal)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrder(null);
                    setSelectedAddressId(activeCustomer.addresses[0]?.id || '');
                    setCartOpen(false);
                    setCheckoutOpen(true);
                  }}
                  className="w-full py-3 rounded-lg b360-btn-primary text-sm font-medium cursor-pointer"
                >
                  Proceed to Checkout · {formatINR(grandTotal)}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Online Checkout Modal */}
      {checkoutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Online Checkout"
        >
          <div className="w-full max-w-2xl b360-bg border b360-border rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b b360-border b360-surface">
              <span className="font-semibold text-sm b360-ink">
                {confirmedOrder ? 'Order Confirmed' : 'Secure Online Checkout'}
              </span>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="p-1.5 rounded-lg b360-muted hover:b360-ink cursor-pointer"
                aria-label="Close checkout"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmedOrder ? (
              <div className="p-8 text-center space-y-5 overflow-y-auto">
                <div className="w-12 h-12 rounded-full b360-secondary-bg b360-primary-text flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-semibold b360-ink">
                    Thank you, {confirmedOrder.customerName}
                  </h3>
                  <p className="text-sm b360-muted mt-1">
                    Order <span className="font-mono b360-ink">{confirmedOrder.id}</span> is{' '}
                    {confirmedOrder.status}. Central inventory has been updated automatically.
                  </p>
                </div>
                <div className="max-w-sm mx-auto text-left text-xs b360-surface border b360-border rounded-lg p-4 space-y-1.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="b360-muted">Invoice</span>
                    <span className="font-mono font-medium">{confirmedOrder.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="b360-muted">Payment</span>
                    <span>
                      {confirmedOrder.paymentMethod} ({confirmedOrder.paymentGateway})
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-sm pt-2 border-t b360-border">
                    <span>Total Paid</span>
                    <span>{formatINR(confirmedOrder.grandTotal)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutOpen(false);
                      setInvoiceOrder(confirmedOrder);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg b360-btn-primary text-xs font-medium cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    View / Download GST Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutOpen(false);
                      setAccountTab('orders');
                      setAccountOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border b360-border text-xs font-medium b360-ink cursor-pointer"
                  >
                    <Package className="w-4 h-4" />
                    Track Order
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 space-y-6 overflow-y-auto">
                {/* 1. Delivery Address */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold b360-ink">1. Delivery Address</h4>
                    <button
                      type="button"
                      onClick={() => setAddingAddress((v) => !v)}
                      className="text-xs b360-primary-text hover:underline cursor-pointer"
                    >
                      {addingAddress ? 'Cancel' : '+ Add New Address'}
                    </button>
                  </div>

                  {addingAddress ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-lg border b360-border b360-surface">
                      <input
                        type="text"
                        placeholder="Label (Home, Studio)"
                        value={newAddr.label}
                        onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                        className="px-3 py-2 text-xs rounded-md border b360-border b360-bg"
                      />
                      <input
                        type="text"
                        placeholder="Pincode"
                        value={newAddr.pincode}
                        onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })}
                        className="px-3 py-2 text-xs rounded-md border b360-border b360-bg"
                      />
                      <input
                        type="text"
                        placeholder="Street Address & Flat No."
                        value={newAddr.line1}
                        onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })}
                        className="sm:col-span-2 px-3 py-2 text-xs rounded-md border b360-border b360-bg"
                      />
                      <input
                        type="text"
                        placeholder="City"
                        value={newAddr.city}
                        onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                        className="px-3 py-2 text-xs rounded-md border b360-border b360-bg"
                      />
                      <input
                        type="text"
                        placeholder="State"
                        value={newAddr.state}
                        onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                        className="px-3 py-2 text-xs rounded-md border b360-border b360-bg"
                      />
                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            if (!newAddr.line1.trim()) return;
                            addCustomerAddress({ ...newAddr, isDefault: true });
                            setAddingAddress(false);
                            setNewAddr({
                              label: 'Office',
                              line1: '',
                              city: 'Hyderabad',
                              state: 'Telangana',
                              pincode: '',
                            });
                          }}
                          className="px-4 py-1.5 rounded-md b360-btn-primary text-xs font-medium cursor-pointer"
                        >
                          Save Address
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeCustomer.addresses.map((addr) => {
                        const selected = addr.id === selectedAddressId;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => setSelectedAddressId(addr.id)}
                            className={`text-left p-3.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                              selected
                                ? 'border-[var(--b360-primary)] b360-surface'
                                : 'b360-border hover:b360-surface'
                            }`}
                          >
                            <div className="font-semibold b360-ink">{addr.label}</div>
                            <div className="b360-muted mt-1 leading-relaxed">
                              {addr.line1}, {addr.city}, {addr.state} {addr.pincode}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Payment Gateway */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold b360-ink">2. Payment Gateway</h4>
                    <div className="flex items-center gap-1 p-0.5 rounded-md b360-surface-strong border b360-border text-xs">
                      {(['Razorpay', 'Cashfree'] as const).map((gw) => (
                        <button
                          key={gw}
                          type="button"
                          onClick={() => setGateway(gw)}
                          className={`px-2.5 py-1 rounded-sm cursor-pointer ${
                            gateway === gw ? 'b360-bg font-medium b360-ink' : 'b360-muted'
                          }`}
                        >
                          {gw}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {(
                      ['UPI', 'Credit Card', 'Debit Card', 'Net Banking', 'Wallet', 'COD'] as const
                    ).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`px-3 py-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          paymentMethod === method
                            ? 'border-[var(--b360-primary)] b360-surface b360-primary-text'
                            : 'b360-border b360-ink hover:b360-surface'
                        }`}
                      >
                        {method === 'COD' ? 'Cash on Delivery' : method}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Summary */}
                <div className="p-4 rounded-lg b360-surface border b360-border space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between b360-muted">
                    <span>Items ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
                    <span>{formatINR(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Discount</span>
                      <span>-{formatINR(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between b360-muted">
                    <span>GST Tax</span>
                    <span>{formatINR(taxAmount)}</span>
                  </div>
                  <div className="flex justify-between b360-muted">
                    <span>Delivery</span>
                    <span>{deliveryCharge === 0 ? 'Complimentary' : formatINR(deliveryCharge)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold b360-ink pt-2 border-t b360-border">
                    <span>Payable Total</span>
                    <span>{formatINR(grandTotal)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCompleteCheckout}
                  className="w-full py-3 rounded-lg b360-btn-primary text-sm font-medium cursor-pointer"
                >
                  {paymentMethod === 'COD'
                    ? `Place COD Order · ${formatINR(grandTotal)}`
                    : `Pay ${formatINR(grandTotal)} via ${gateway} ${paymentMethod}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Customer Account & 10-Status Order Tracking Drawer */}
      {accountOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-label="Customer Account and Order Tracking"
        >
          <div className="w-full max-w-lg b360-bg h-full flex flex-col border-l b360-border shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b b360-border">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 b360-primary-text" />
                <span className="font-semibold text-sm b360-ink">
                  {activeCustomer.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAccountOpen(false)}
                className="p-1.5 rounded-lg b360-muted hover:b360-ink cursor-pointer"
                aria-label="Close account drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 px-6 py-2.5 border-b b360-border b360-surface text-xs">
              {(
                [
                  { id: 'orders', label: `Orders (${customerOrders.length})` },
                  { id: 'profile', label: 'Profile & Addresses' },
                  { id: 'signin', label: 'Mobile OTP Login' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAccountTab(tab.id)}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                    accountTab === tab.id ? 'b360-btn-primary' : 'b360-muted hover:b360-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {accountTab === 'orders' && (
                <>
                  {customerOrders.length === 0 ? (
                    <p className="text-sm b360-muted text-center py-12">
                      No orders placed under this account yet.
                    </p>
                  ) : (
                    customerOrders.map((order) => {
                      const stepIdx = TRACKING_STEPS.indexOf(order.status);
                      const isException =
                        order.status === 'Cancelled' ||
                        order.status === 'Return Requested' ||
                        order.status === 'Refunded';

                      return (
                        <div
                          key={order.id}
                          className="p-4 rounded-lg border b360-border b360-surface space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-mono text-xs font-semibold b360-ink">
                                {order.id}
                              </div>
                              <div className="text-xs b360-muted mt-0.5">
                                {new Date(order.createdAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}{' '}
                                · {order.paymentMethod} · {order.status}
                              </div>
                            </div>
                            <div className="text-sm font-semibold tabular-nums b360-ink">
                              {formatINR(order.grandTotal)}
                            </div>
                          </div>

                          <div className="text-xs b360-muted space-y-0.5">
                            {order.items.map((i) => (
                              <div key={`${i.productId}-${i.variantId}`}>
                                {i.name} ({i.size}) × {i.quantity}
                              </div>
                            ))}
                          </div>

                          {/* Order tracking progress bar */}
                          {!isException ? (
                            <div className="pt-2">
                              <div className="grid grid-cols-7 gap-1">
                                {TRACKING_STEPS.map((st, idx) => (
                                  <div
                                    key={st}
                                    title={st}
                                    className={`h-1.5 rounded-full ${
                                      idx <= stepIdx
                                        ? 'bg-[var(--b360-primary)]'
                                        : 'bg-zinc-200 dark:bg-zinc-700'
                                    }`}
                                  />
                                ))}
                              </div>
                              <div className="flex justify-between text-[10px] b360-muted mt-1.5">
                                <span>Pending</span>
                                <span className="font-medium b360-primary-text">
                                  {order.status}
                                </span>
                                <span>Delivered</span>
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs font-medium text-rose-600 dark:text-rose-400">
                              Status: {order.status}
                            </div>
                          )}

                          <div className="pt-2 border-t b360-border flex flex-wrap items-center gap-3 text-xs">
                            <button
                              type="button"
                              onClick={() => setInvoiceOrder(order)}
                              className="font-medium b360-primary-text hover:underline cursor-pointer"
                            >
                              Download Invoice
                            </button>
                            {order.status === 'Delivered' && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderStatus(
                                    order.id,
                                    'Return Requested',
                                    'Size exchange / return requested by customer'
                                  )
                                }
                                className="b360-muted hover:b360-ink underline cursor-pointer"
                              >
                                Request Return
                              </button>
                            )}
                            {(order.status === 'Pending' || order.status === 'Confirmed') && (
                              <button
                                type="button"
                                onClick={() => updateOrderStatus(order.id, 'Cancelled')}
                                className="text-rose-600 hover:underline cursor-pointer"
                              >
                                Cancel Order
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {accountTab === 'profile' && (
                <div className="space-y-5 text-sm">
                  <div className="space-y-1 pb-4 border-b b360-border">
                    <div className="font-semibold b360-ink">{activeCustomer.name}</div>
                    <div className="text-xs b360-muted">
                      +91 {activeCustomer.mobile} · {activeCustomer.email}
                    </div>
                    <div className="text-xs b360-muted tabular-nums pt-1">
                      Lifetime Orders: {activeCustomer.totalOrders} · Total Spent:{' '}
                      {formatINR(activeCustomer.totalSpent)}
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="text-xs font-semibold b360-ink">Saved Delivery Addresses</div>
                    {activeCustomer.addresses.map((a) => (
                      <div
                        key={a.id}
                        className="p-3.5 rounded-lg border b360-border b360-surface text-xs"
                      >
                        <div className="font-medium b360-ink">
                          {a.label} {a.isDefault ? '· Default' : ''}
                        </div>
                        <div className="b360-muted mt-0.5">
                          {a.line1}, {a.city}, {a.state} {a.pincode}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {accountTab === 'signin' && (
                <div className="space-y-4">
                  <p className="text-xs b360-muted leading-relaxed">
                    Sign in or register using mobile OTP verification or email to sync addresses
                    and order history across web, Android, and iOS.
                  </p>
                  <div className="space-y-3">
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={authForm.name}
                      onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-lg border b360-border b360-surface"
                    />
                    <input
                      type="tel"
                      placeholder="10-digit Mobile Number"
                      value={authForm.mobile}
                      onChange={(e) => setAuthForm({ ...authForm, mobile: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-lg border b360-border b360-surface"
                    />
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={authForm.email}
                      onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-lg border b360-border b360-surface"
                    />
                    {authForm.otpSent ? (
                      <>
                        <input
                          type="text"
                          placeholder="Enter 6-digit OTP (e.g. 482910)"
                          value={authForm.otp}
                          onChange={(e) => setAuthForm({ ...authForm, otp: e.target.value })}
                          className="w-full px-3 py-2 text-sm rounded-lg border b360-border b360-surface font-mono tracking-widest"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            signInCustomer({
                              name: authForm.name,
                              mobile: authForm.mobile,
                              email: authForm.email,
                            });
                            setAccountTab('orders');
                          }}
                          className="w-full py-2.5 rounded-lg b360-btn-primary text-sm font-medium cursor-pointer"
                        >
                          Verify OTP & Sign In
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthForm({ ...authForm, otpSent: true, otp: '482910' });
                          notify('Demo OTP 482910 sent to mobile');
                        }}
                        className="w-full py-2.5 rounded-lg b360-btn-primary text-sm font-medium cursor-pointer"
                      >
                        Send OTP
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
