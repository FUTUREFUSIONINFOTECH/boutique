import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Barcode,
  Check,
  CreditCard,
  FileText,
  KeyRound,
  LogOut,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Split,
  Trash2,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { formatINR, useBoutique } from '../context/BoutiqueContext';
import {
  OrderItem,
  PaymentBreakdown,
  PaymentMethod,
  Product,
  ProductCategory,
} from '../types/boutique';
import { SafeImage } from './SafeImage';

type PosSubTab = 'terminal' | 'queue' | 'history';
type PayMode = 'UPI' | 'Cash' | 'Credit Card' | 'Split';

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Silk Sarees',
  'Anarkali Sets',
  'Lehengas',
  'Kurta Sets',
  'Accessories',
];

export function PosBillingView({ onOpenSuperAdmin }: { onOpenSuperAdmin: () => void }) {
  const {
    boutiqueInfo,
    products,
    customers,
    addWalkInCustomer,
    staff,
    posShift,
    startPosShift,
    endPosShift,
    orders,
    isOffline,
    setIsOffline,
    offlineQueue,
    createPosBill,
    syncOfflineQueue,
    syncLogs,
    setInvoiceOrder,
    notify,
  } = useBoutique();

  // POS Shift Login Form
  const [shiftLoginId, setShiftLoginId] = useState('');
  const [shiftPin, setShiftPin] = useState('');
  const [counterName, setCounterName] = useState('Counter 1');
  const [openingCash, setOpeningCash] = useState(2000);
  const [shiftError, setShiftError] = useState('');
  const [closeShiftOpen, setCloseShiftOpen] = useState(false);

  // Active Billing State
  const [subTab, setSubTab] = useState<PosSubTab>('terminal');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [category, setCategory] = useState<'All' | ProductCategory>('All');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  // Mandatory Customer Name & Mobile on POS Bill
  const [custName, setCustName] = useState('');
  const [custMobile, setCustMobile] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custError, setCustError] = useState('');
  const [showCustSuggestions, setShowCustSuggestions] = useState(false);

  // Bill Items & Discount
  const [billItems, setBillItems] = useState<OrderItem[]>([]);
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState(0);

  // Payment Mode + Split Payment Logic (Cash + Card + UPI)
  const [payMode, setPayMode] = useState<PayMode>('UPI');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [splitCash, setSplitCash] = useState<string>('0');
  const [splitCard, setSplitCard] = useState<string>('0');
  const [splitUpi, setSplitUpi] = useState<string>('0');

  const billingStaff = staff.filter((s) => s.active && s.permissions.billing);
  const activeStaffMember = posShift
    ? staff.find((s) => s.id === posShift.staffId) || null
    : null;

  // Calculate exact shift tally including Split Payment portions!
  const shiftTally = useMemo(() => {
    if (!posShift) {
      return { count: 0, pendingCount: 0, cash: 0, card: 0, upi: 0, total: 0 };
    }
    const syncedMine = orders.filter(
      (o) =>
        o.channel === 'offline' &&
        o.status !== 'Cancelled' &&
        o.status !== 'Refunded' &&
        (o.staffId === posShift.staffId || o.staffLoginId === posShift.loginId)
    );
    const pendingMine = offlineQueue
      .filter(
        (q) =>
          q.syncStatus !== 'synced' &&
          (q.order.staffId === posShift.staffId || q.order.staffLoginId === posShift.loginId)
      )
      .map((q) => q.order);

    const allMine = [...syncedMine, ...pendingMine];
    let cash = 0;
    let card = 0;
    let upi = 0;
    allMine.forEach((o) => {
      if (o.paymentBreakdown) {
        cash += o.paymentBreakdown.cash;
        card += o.paymentBreakdown.card;
        upi += o.paymentBreakdown.upi;
      } else if (o.paymentMethod === 'Cash') {
        cash += o.grandTotal;
      } else if (o.paymentMethod === 'UPI') {
        upi += o.grandTotal;
      } else {
        card += o.grandTotal;
      }
    });

    return {
      count: syncedMine.length,
      pendingCount: pendingMine.length,
      cash,
      card,
      upi,
      total: allMine.reduce((s, o) => s + o.grandTotal, 0),
    };
  }, [orders, offlineQueue, posShift]);

  // Local stock accounting for pending offline bills
  const pendingDeductions = useMemo(() => {
    const map = new Map<string, number>();
    offlineQueue
      .filter((q) => q.syncStatus !== 'synced')
      .forEach((q) => {
        q.order.items.forEach((i) => {
          map.set(i.variantId, (map.get(i.variantId) || 0) + i.quantity);
        });
      });
    return map;
  }, [offlineQueue]);

  const getLocalStock = (variantId: string, centralStock: number) =>
    Math.max(0, centralStock - (pendingDeductions.get(variantId) || 0));

  const subtotal = billItems.reduce((s, i) => s + i.lineTotal, 0);
  const discountAmount =
    discountType === 'percent'
      ? Math.round((subtotal * Math.min(50, Math.max(0, discountValue))) / 100)
      : Math.min(subtotal, Math.max(0, discountValue));
  const taxable = Math.max(0, subtotal - discountAmount);
  const gstAmount =
    subtotal > 0
      ? Math.round(
          billItems.reduce(
            (sum, i) => sum + ((i.lineTotal / subtotal) * taxable * i.gstRate) / 100,
            0
          )
        )
      : 0;
  const grandTotal = taxable + gstAmount;

  const sCash = Math.max(0, Math.round(Number(splitCash) || 0));
  const sCard = Math.max(0, Math.round(Number(splitCard) || 0));
  const sUpi = Math.max(0, Math.round(Number(splitUpi) || 0));
  const splitSum = sCash + sCard + sUpi;
  const splitRemaining = grandTotal - splitSum;
  const splitChange = splitSum > grandTotal && sCash > 0 ? Math.min(sCash, splitSum - grandTotal) : 0;

  const cashNum = Math.max(0, Math.round(Number(cashTendered) || 0));
  const cashChange = payMode === 'Cash' && cashNum > grandTotal ? cashNum - grandTotal : 0;

  const matchingCustomers = useMemo(() => {
    const q = (custMobile || custName).trim().toLowerCase();
    if (!q) return customers.slice(0, 4);
    return customers
      .filter(
        (c) =>
          c.mobile.includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [customers, custMobile, custName]);

  // ------------------------------------------------------------------
  // 1. DEDICATED POS SHIFT LOGIN SCREEN (Required before opening register)
  // ------------------------------------------------------------------
  if (!posShift || !activeStaffMember) {
    return (
      <div className="min-h-[620px] flex items-center justify-center p-6 sm:p-10 b360-surface">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = startPosShift({
                loginId: shiftLoginId,
                passcode: shiftPin,
                counterName,
                openingCash,
              });
              if (!res.ok) {
                setShiftError(res.error || 'Login failed');
              } else {
                setShiftError('');
              }
            }}
            className="lg:col-span-6 p-7 rounded-2xl border b360-border b360-bg flex flex-col justify-between space-y-5"
          >
            <div className="space-y-1.5 pb-4 border-b b360-border">
              <div className="text-xs b360-muted">
                {boutiqueInfo.name} · Point of Sale Register
              </div>
              <h1 className="font-display text-2xl font-semibold b360-ink">
                Start Your POS Shift
              </h1>
              <p className="text-xs b360-muted leading-relaxed">
                Sign in with your Super-Admin-issued Login ID to open the billing register. Every
                bill and split payment will be logged under your shift.
              </p>
            </div>

            <div className="space-y-3.5 text-xs">
              <label className="block space-y-1">
                <span className="font-medium b360-ink">Staff Login ID</span>
                <input
                  required
                  type="text"
                  value={shiftLoginId}
                  onChange={(e) => {
                    setShiftLoginId(e.target.value);
                    setShiftError('');
                  }}
                  placeholder="e.g. B360-STF-103"
                  className="w-full px-3.5 py-2.5 rounded-lg border b360-border b360-surface b360-ink font-mono uppercase text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium b360-ink">Passcode (PIN)</span>
                <input
                  required
                  type="password"
                  value={shiftPin}
                  onChange={(e) => {
                    setShiftPin(e.target.value);
                    setShiftError('');
                  }}
                  placeholder="4-digit PIN"
                  className="w-full px-3.5 py-2.5 rounded-lg border b360-border b360-surface b360-ink font-mono text-sm tracking-widest"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium b360-ink">Counter / Terminal</span>
                  <select
                    value={counterName}
                    onChange={(e) => setCounterName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border b360-border b360-surface b360-ink"
                  >
                    <option value="Counter 1">Counter 1 (Main)</option>
                    <option value="Counter 2">Counter 2 (Express)</option>
                    <option value="Bridal Desk">Bridal Couture Desk</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium b360-ink">Opening Cash Float (₹)</span>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={openingCash}
                    onChange={(e) => setOpeningCash(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2.5 rounded-lg border b360-border b360-surface b360-ink font-mono tabular-nums"
                  />
                </label>
              </div>

              {shiftError && (
                <div className="px-3 py-2 rounded-lg border border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs">
                  {shiftError}
                </div>
              )}
            </div>

            <div className="space-y-3 pt-1">
              <button
                type="submit"
                className="w-full py-3 rounded-lg b360-btn-primary text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                Login & Start POS Shift
              </button>
              <div className="flex items-center justify-between text-[11px] b360-muted">
                <span>Works online & offline once started.</span>
                <button
                  type="button"
                  onClick={onOpenSuperAdmin}
                  className="b360-primary-text hover:underline font-medium cursor-pointer"
                >
                  Create Staff ID →
                </button>
              </div>
            </div>
          </form>

          {/* Authorized Billing Staff Quick-Fill */}
          <div className="lg:col-span-6 p-7 rounded-2xl border b360-border b360-bg flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold b360-ink">
                <ShieldCheck className="w-4 h-4 b360-primary-text" />
                Authorized Billing Staff IDs
              </div>
              <p className="text-xs b360-muted leading-relaxed">
                Select a staff account below to auto-fill their Login ID & PIN. Only employees with{' '}
                <strong>Billing Access</strong> granted by Super Admin can open a POS shift.
              </p>

              <div className="divide-y b360-border border b360-border rounded-xl overflow-hidden">
                {billingStaff.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      setShiftLoginId(member.loginId);
                      setShiftPin(member.passcode);
                      setShiftError('');
                    }}
                    className={`w-full px-4 py-3.5 text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      shiftLoginId === member.loginId
                        ? 'b360-secondary-bg'
                        : 'b360-surface hover:b360-surface-strong'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold b360-ink truncate">{member.name}</div>
                      <div className="text-[11px] b360-muted truncate">
                        {member.role} · {member.shift}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] shrink-0">
                      <div className="font-semibold b360-primary-text">{member.loginId}</div>
                      <div className="b360-muted">PIN: {member.passcode}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t b360-border grid grid-cols-3 gap-2 text-[11px] b360-muted">
              <div>
                <div className="font-semibold b360-ink">Split Pay</div>
                <div>Cash + Card + UPI</div>
              </div>
              <div>
                <div className="font-semibold b360-ink">Offline Ready</div>
                <div>Auto-sync queue</div>
              </div>
              <div>
                <div className="font-semibold b360-ink">Bill Delivery</div>
                <div>Print / WA / Email</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 2. ACTIVE POS REGISTER HANDLERS
  // ------------------------------------------------------------------
  const addProductToBill = (product: Product, variantId?: string) => {
    const vId =
      variantId ||
      selectedVariants[product.id] ||
      product.variants.find((v) => getLocalStock(v.id, v.stock) > 0)?.id ||
      product.variants[0]?.id;
    const variant = product.variants.find((v) => v.id === vId);
    if (!variant) return;
    const avail = getLocalStock(variant.id, variant.stock);
    if (avail <= 0) {
      notify(`${product.name} (${variant.size}) is out of stock`);
      return;
    }

    setBillItems((prev) => {
      const existing = prev.find(
        (i) => i.productId === product.id && i.variantId === variant.id
      );
      if (existing) {
        if (existing.quantity >= avail) {
          notify(`Max available stock (${avail}) reached`);
          return prev;
        }
        const nextQty = existing.quantity + 1;
        return prev.map((i) =>
          i.productId === product.id && i.variantId === variant.id
            ? { ...i, quantity: nextQty, lineTotal: nextQty * i.unitPrice }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          sku: product.sku,
          size: variant.size,
          colour: variant.colour,
          quantity: 1,
          unitPrice: product.discountPrice,
          gstRate: product.gstRate,
          lineTotal: product.discountPrice,
        },
      ];
    });
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim().toLowerCase();
    if (!code) return;
    const match = products.find(
      (p) =>
        p.barcode.toLowerCase() === code ||
        p.sku.toLowerCase() === code ||
        p.name.toLowerCase().includes(code)
    );
    if (!match) {
      notify(`No garment found for "${barcodeInput}"`);
      return;
    }
    addProductToBill(match);
    setBarcodeInput('');
  };

  const updateBillQty = (productId: string, variantId: string, qty: number) => {
    if (qty <= 0) {
      setBillItems((prev) =>
        prev.filter((i) => !(i.productId === productId && i.variantId === variantId))
      );
      return;
    }
    setBillItems((prev) =>
      prev.map((i) =>
        i.productId === productId && i.variantId === variantId
          ? { ...i, quantity: qty, lineTotal: qty * i.unitPrice }
          : i
      )
    );
  };

  const fillSplitBalance = (target: 'cash' | 'card' | 'upi') => {
    if (target === 'cash') {
      const rem = Math.max(0, grandTotal - sCard - sUpi);
      setSplitCash(String(rem));
    } else if (target === 'card') {
      const rem = Math.max(0, grandTotal - sCash - sUpi);
      setSplitCard(String(rem));
    } else {
      const rem = Math.max(0, grandTotal - sCash - sCard);
      setSplitUpi(String(rem));
    }
  };

  const handleGenerateBill = () => {
    if (billItems.length === 0) return;

    const cleanName = custName.trim();
    const cleanMob = custMobile.replace(/\D/g, '');
    if (!cleanName || cleanMob.length < 10) {
      setCustError('Enter customer name & 10-digit mobile number for the invoice.');
      return;
    }
    setCustError('');

    let breakdown: PaymentBreakdown;
    const method: PaymentMethod = payMode;

    if (payMode === 'Split') {
      if (splitSum < grandTotal) {
        notify(`Split total is short by ${formatINR(grandTotal - splitSum)}`);
        return;
      }
      breakdown = {
        cash: Math.max(0, sCash - splitChange),
        card: sCard,
        upi: sUpi,
        changeReturned: splitChange > 0 ? splitChange : undefined,
      };
    } else if (payMode === 'Cash') {
      breakdown = {
        cash: grandTotal,
        card: 0,
        upi: 0,
        changeReturned: cashChange > 0 ? cashChange : undefined,
      };
    } else if (payMode === 'UPI') {
      breakdown = { cash: 0, card: 0, upi: grandTotal };
    } else {
      breakdown = { cash: 0, card: grandTotal, upi: 0 };
    }

    const customerRecord = addWalkInCustomer({
      name: cleanName,
      mobile: cleanMob.slice(-10),
      email: custEmail.trim(),
    });

    const { order } = createPosBill({
      customer: customerRecord,
      customerNameOverride: cleanName,
      customerMobileOverride: cleanMob.slice(-10),
      customerEmailOverride: custEmail.trim(),
      items: billItems,
      discount: discountAmount,
      paymentMethod: method,
      paymentBreakdown: breakdown,
      staffMember: activeStaffMember,
    });

    // Reset register for next customer
    setBillItems([]);
    setDiscountValue(0);
    setCustName('');
    setCustMobile('');
    setCustEmail('');
    setCashTendered('');
    setSplitCash('0');
    setSplitCard('0');
    setSplitUpi('0');
    setInvoiceOrder(order);
  };

  const pendingQueue = offlineQueue.filter((q) => q.syncStatus !== 'synced');
  const posOrders = orders.filter((o) => o.channel === 'offline');

  const visibleProducts = products.filter((p) => {
    if (category !== 'All' && p.category !== category) return false;
    const q = barcodeInput.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.barcode.includes(q)
    );
  });

  const canCheckout =
    billItems.length > 0 && (payMode !== 'Split' || splitSum >= grandTotal);

  return (
    <div className="p-5 sm:p-6 space-y-5 b360-bg">
      {/* Sleek Single-Row Shift Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border b360-border b360-surface text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold b360-ink">{posShift.staffName}</span>
            <span className="font-mono text-[11px] b360-primary-text">{posShift.loginId}</span>
          </div>
          <span className="b360-muted">{posShift.counterName}</span>
          <span className="b360-muted hidden md:inline">·</span>
          <span className="b360-muted tabular-nums">
            Shift Sales: <strong className="b360-ink">{formatINR(shiftTally.total)}</strong> ({shiftTally.count + shiftTally.pendingCount} bills)
          </span>
          <span className="b360-muted hidden lg:inline tabular-nums">
            · Cash {formatINR(shiftTally.cash)} · Card {formatINR(shiftTally.card)} · UPI {formatINR(shiftTally.upi)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCloseShiftOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border b360-border b360-bg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-medium cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Close Shift
        </button>
      </div>

      {/* Mode Switcher + Online/Offline Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b b360-border">
        <div className="flex items-center gap-1 p-1 rounded-lg b360-surface border b360-border text-xs">
          {(
            [
              { id: 'terminal', label: 'Billing Register' },
              { id: 'queue', label: `Offline Queue (${pendingQueue.length})` },
              { id: 'history', label: `Recent Bills (${posOrders.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                subTab === t.id ? 'b360-btn-primary' : 'b360-muted hover:b360-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !isOffline;
              setIsOffline(next);
              notify(
                next
                  ? 'Offline Mode ON — bills save locally under your shift'
                  : 'Back Online — ready to sync queued bills'
              );
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
              isOffline
                ? 'border-amber-600/40 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                : 'border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {isOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
            {isOffline ? 'Offline Mode' : 'Online'}
          </button>

          {pendingQueue.length > 0 && (
            <button
              type="button"
              disabled={isOffline}
              onClick={() => syncOfflineQueue()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg b360-btn-primary text-xs font-medium disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync {pendingQueue.length} Pending
            </button>
          )}
        </div>
      </div>

      {/* BILLING REGISTER */}
      {subTab === 'terminal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Clean Barcode Search + Product Catalogue */}
          <div className="lg:col-span-7 space-y-4">
            <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Barcode className="w-4 h-4 b360-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan barcode (8901236001014), SKU, or garment name..."
                  className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border b360-border b360-surface b360-ink"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl b360-btn-primary text-xs font-medium cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                Add
              </button>
            </form>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    category === c
                      ? 'b360-secondary-bg b360-ink font-semibold'
                      : 'b360-muted hover:b360-ink hover:b360-surface'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {visibleProducts.map((p) => {
                const activeVarId =
                  selectedVariants[p.id] ||
                  p.variants.find((v) => getLocalStock(v.id, v.stock) > 0)?.id ||
                  p.variants[0]?.id;
                const activeVar = p.variants.find((v) => v.id === activeVarId) || p.variants[0];
                const localStock = activeVar ? getLocalStock(activeVar.id, activeVar.stock) : 0;

                return (
                  <div
                    key={p.id}
                    className="rounded-xl border b360-border b360-surface overflow-hidden flex flex-col hover:border-[var(--b360-primary)]/50 transition-colors"
                  >
                    <div
                      onClick={() => localStock > 0 && addProductToBill(p, activeVar?.id)}
                      className="relative aspect-[4/3] b360-surface-strong cursor-pointer overflow-hidden"
                    >
                      <SafeImage
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                      />
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-sm bg-black/75 text-white font-mono text-[10px] tabular-nums">
                        {localStock} left
                      </span>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="font-mono text-[10px] b360-muted truncate">{p.sku}</div>
                        <div className="text-xs font-semibold b360-ink line-clamp-2 leading-snug mt-0.5">
                          {p.name}
                        </div>
                      </div>

                      <select
                        value={activeVar?.id || ''}
                        onChange={(e) =>
                          setSelectedVariants((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        aria-label={`Variant for ${p.name}`}
                        className="w-full text-[11px] px-2 py-1 rounded-md border b360-border b360-bg b360-ink"
                      >
                        {p.variants.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.size} · {v.colour} ({getLocalStock(v.id, v.stock)})
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-sm font-semibold tabular-nums b360-ink">
                          {formatINR(p.discountPrice)}
                        </span>
                        <button
                          type="button"
                          disabled={localStock <= 0}
                          onClick={() => addProductToBill(p, activeVar?.id)}
                          className="px-2.5 py-1 rounded-md b360-btn-primary text-[11px] font-medium disabled:opacity-40 cursor-pointer"
                        >
                          {localStock > 0 ? '+ Add' : 'Out'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Clean Structured POS Invoice Counter */}
          <div className="lg:col-span-5 rounded-2xl border b360-border b360-surface overflow-hidden flex flex-col">
            {/* Step 1: Customer Name & Mobile Number (Mandatory for Bill) */}
            <div className="p-4 border-b b360-border b360-bg space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold b360-ink">
                  <User className="w-3.5 h-3.5 b360-primary-text" />
                  Customer Details (Shown on Bill)
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustSuggestions((v) => !v)}
                  className="text-[11px] b360-primary-text hover:underline cursor-pointer"
                >
                  {showCustSuggestions ? 'Hide saved' : 'Pick saved'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={custName}
                  onChange={(e) => {
                    setCustName(e.target.value);
                    setCustError('');
                  }}
                  placeholder="Customer Name *"
                  className="px-3 py-2 rounded-lg border b360-border b360-surface b360-ink"
                />
                <input
                  type="tel"
                  maxLength={10}
                  value={custMobile}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setCustMobile(digits);
                    setCustError('');
                    const exact = customers.find((c) => c.mobile === digits);
                    if (exact) {
                      setCustName(exact.name);
                      setCustEmail(exact.email || '');
                    }
                  }}
                  placeholder="Mobile Number *"
                  className="px-3 py-2 rounded-lg border b360-border b360-surface b360-ink font-mono"
                />
              </div>

              <input
                type="email"
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                placeholder="Email ID (optional — for emailing bill)"
                className="w-full px-3 py-1.5 text-xs rounded-lg border b360-border b360-surface b360-ink"
              />

              {showCustSuggestions && (
                <div className="border b360-border rounded-lg divide-y b360-border overflow-hidden text-[11px]">
                  {matchingCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCustName(c.name);
                        setCustMobile(c.mobile);
                        setCustEmail(c.email || '');
                        setCustError('');
                        setShowCustSuggestions(false);
                      }}
                      className="w-full px-3 py-2 text-left b360-surface hover:b360-surface-strong flex justify-between cursor-pointer"
                    >
                      <span className="font-medium b360-ink">{c.name}</span>
                      <span className="font-mono b360-muted">{c.mobile}</span>
                    </button>
                  ))}
                </div>
              )}

              {custError && <p className="text-[11px] text-rose-600">{custError}</p>}
            </div>

            {/* Step 2: Bill Items */}
            <div className="px-4 py-2.5 border-b b360-border flex items-center justify-between text-xs">
              <span className="font-semibold b360-ink">
                Items ({billItems.reduce((s, i) => s + i.quantity, 0)})
              </span>
              {billItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setBillItems([])}
                  className="text-rose-600 hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="px-4 max-h-52 overflow-y-auto divide-y b360-border">
              {billItems.length === 0 ? (
                <div className="py-10 text-center text-xs b360-muted">
                  Tap any product or scan a barcode to add items.
                </div>
              ) : (
                billItems.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantId}`}
                    className="py-2.5 flex items-center gap-2 text-xs"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-medium b360-ink truncate">{item.name}</div>
                      <div className="text-[10px] b360-muted">
                        {item.size} / {item.colour} · {formatINR(item.unitPrice)}
                      </div>
                    </div>
                    <div className="inline-flex items-center border b360-border rounded-md b360-bg">
                      <button
                        type="button"
                        onClick={() =>
                          updateBillQty(item.productId, item.variantId, item.quantity - 1)
                        }
                        className="w-6 h-6 flex items-center justify-center b360-muted cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center font-mono tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateBillQty(item.productId, item.variantId, item.quantity + 1)
                        }
                        className="w-6 h-6 flex items-center justify-center b360-muted cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="w-16 text-right font-mono font-semibold tabular-nums">
                      {formatINR(item.lineTotal)}
                    </div>
                    <button
                      type="button"
                      onClick={() => updateBillQty(item.productId, item.variantId, 0)}
                      className="b360-muted hover:text-rose-600 cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Step 3: Totals + Payment / Split Payment Calculator */}
            <div className="p-4 border-t b360-border b360-bg space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="b360-muted">Discount</span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'flat' | 'percent')}
                    className="px-2 py-1 rounded-md border b360-border b360-surface"
                  >
                    <option value="flat">₹</option>
                    <option value="percent">%</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Math.max(0, Number(e.target.value)))}
                    className="w-20 px-2 py-1 rounded-md border b360-border b360-surface font-mono text-right tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1 tabular-nums">
                <div className="flex justify-between b360-muted">
                  <span>Subtotal</span>
                  <span>{formatINR(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Discount</span>
                    <span>-{formatINR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between b360-muted">
                  <span>GST Tax</span>
                  <span>{formatINR(gstAmount)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold b360-ink pt-2 border-t b360-border">
                  <span>Total Payable</span>
                  <span className="font-mono">{formatINR(grandTotal)}</span>
                </div>
              </div>

              {/* Payment Mode Tabs */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'UPI', label: 'UPI', icon: Smartphone },
                      { id: 'Cash', label: 'Cash', icon: Banknote },
                      { id: 'Credit Card', label: 'Card', icon: CreditCard },
                      { id: 'Split', label: 'Split Pay', icon: Split },
                    ] as Array<{
                      id: PayMode;
                      label: string;
                      icon: React.ComponentType<{ className?: string }>;
                    }>
                  ).map((mode) => {
                    const Icon = mode.icon;
                    const active = payMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          setPayMode(mode.id);
                          if (mode.id === 'Split' && grandTotal > 0 && splitSum === 0) {
                            const half = Math.floor(grandTotal / 2 / 100) * 100;
                            setSplitCash(String(half));
                            setSplitCard(String(grandTotal - half));
                            setSplitUpi('0');
                          }
                        }}
                        className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--b360-primary)] b360-secondary-bg b360-primary-text'
                            : 'b360-border b360-surface b360-ink'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Single Cash Tendered Helper */}
                {payMode === 'Cash' && grandTotal > 0 && (
                  <div className="p-3 rounded-lg border b360-border b360-surface space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="b360-muted">Cash Received</span>
                      <input
                        type="number"
                        min={0}
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        placeholder={String(grandTotal)}
                        className="w-28 px-2.5 py-1 rounded-md border b360-border b360-bg font-mono text-right tabular-nums"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => setCashTendered(String(grandTotal))}
                          className="px-2 py-0.5 rounded-sm border b360-border b360-bg text-[10px] cursor-pointer"
                        >
                          Exact
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCashTendered(String(Math.ceil(grandTotal / 500) * 500))
                          }
                          className="px-2 py-0.5 rounded-sm border b360-border b360-bg text-[10px] cursor-pointer font-mono"
                        >
                          ₹{Math.ceil(grandTotal / 500) * 500}
                        </button>
                      </div>
                      {cashChange > 0 && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          Return Change: {formatINR(cashChange)}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Real Split Payment Calculator (Cash + Card + UPI) */}
                {payMode === 'Split' && (
                  <div className="p-3.5 rounded-xl border border-[var(--b360-primary)]/40 b360-surface space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold b360-ink">Split Payment Breakdown</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          splitRemaining > 0
                            ? 'text-rose-600'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {splitRemaining > 0
                          ? `Remaining: ${formatINR(splitRemaining)}`
                          : splitChange > 0
                            ? `Change: ${formatINR(splitChange)}`
                            : 'Exact Match ✓'}
                      </span>
                    </div>

                    {(
                      [
                        { key: 'cash', label: 'Cash (₹)', val: splitCash, set: setSplitCash },
                        { key: 'card', label: 'Card (₹)', val: splitCard, set: setSplitCard },
                        { key: 'upi', label: 'UPI (₹)', val: splitUpi, set: setSplitUpi },
                      ] as const
                    ).map((row) => (
                      <div key={row.key} className="flex items-center justify-between gap-2">
                        <span className="b360-muted w-20">{row.label}</span>
                        <input
                          type="number"
                          min={0}
                          value={row.val}
                          onChange={(e) => row.set(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-md border b360-border b360-bg font-mono text-right tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => fillSplitBalance(row.key)}
                          className="px-2 py-1.5 rounded-md border b360-border b360-bg text-[10px] font-medium b360-primary-text hover:b360-secondary-bg cursor-pointer whitespace-nowrap"
                        >
                          Fill Bal
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!canCheckout}
                onClick={handleGenerateBill}
                className="w-full py-3 rounded-xl b360-btn-primary text-sm font-medium disabled:opacity-40 cursor-pointer"
              >
                {isOffline
                  ? `Save Offline Bill · ${formatINR(grandTotal)}`
                  : `Generate Bill & Invoice · ${formatINR(grandTotal)}`}
              </button>
              <div className="text-center text-[10px] b360-muted">
                After billing: Print (A4 / 80mm / 58mm) · Share via WhatsApp · Send to Email
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OFFLINE QUEUE TAB */}
      {subTab === 'queue' && (
        <div className="space-y-5">
          <div className="rounded-xl border b360-border b360-surface overflow-x-auto">
            <div className="px-5 py-3.5 border-b b360-border flex items-center justify-between">
              <div>
                <h2 className="font-sans text-sm font-semibold b360-ink">
                  Offline Transaction Queue
                </h2>
                <p className="text-xs b360-muted mt-0.5">
                  Saved locally with unique transaction IDs & staff login attribution.
                </p>
              </div>
              <button
                type="button"
                disabled={isOffline || pendingQueue.length === 0}
                onClick={() => syncOfflineQueue()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg b360-btn-primary text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync All Pending
              </button>
            </div>
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="border-b b360-border b360-muted">
                  <th className="px-4 py-3 text-left font-medium">Invoice / Txn ID</th>
                  <th className="px-4 py-3 text-left font-medium">Customer</th>
                  <th className="px-4 py-3 text-left font-medium">Staff ID</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Bill</th>
                </tr>
              </thead>
              <tbody className="divide-y b360-border">
                {offlineQueue.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center b360-muted">
                      No offline bills queued. Switch to <strong>Offline Mode</strong> above to test.
                    </td>
                  </tr>
                ) : (
                  offlineQueue.map((q) => (
                    <tr key={q.txnId}>
                      <td className="px-4 py-3 font-mono">
                        <div className="font-medium b360-ink">{q.invoiceNumber}</div>
                        <div className="text-[10px] b360-muted">{q.txnId}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium b360-ink">{q.order.customerName}</div>
                        <div className="font-mono text-[10px] b360-muted">
                          {q.order.customerMobile}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] b360-muted">
                        {q.order.staffLoginId || 'POS'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatINR(q.order.grandTotal)}
                      </td>
                      <td
                        className={`px-4 py-3 font-medium ${
                          q.syncStatus === 'synced'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {q.syncStatus === 'synced' ? (
                          <span className="inline-flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Synced
                          </span>
                        ) : (
                          'Pending Sync'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(q.order)}
                          className="b360-primary-text hover:underline font-medium cursor-pointer"
                        >
                          View / Print
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border b360-border b360-surface overflow-x-auto">
            <div className="px-5 py-3 border-b b360-border text-sm font-semibold b360-ink">
              Sync History
            </div>
            <div className="divide-y b360-border text-xs">
              {syncLogs.map((l) => (
                <div key={l.id} className="px-5 py-3 flex flex-wrap justify-between gap-2">
                  <span className="b360-ink">{l.summary}</span>
                  <span className="font-mono text-[11px] b360-muted">{l.timestamp}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* RECENT POS BILLS TAB */}
      {subTab === 'history' && (
        <div className="rounded-xl border b360-border b360-surface overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead>
              <tr className="border-b b360-border b360-muted">
                <th className="px-4 py-3 text-left font-medium">Invoice</th>
                <th className="px-4 py-3 text-left font-medium">Customer & Mobile</th>
                <th className="px-4 py-3 text-left font-medium">Staff ID</th>
                <th className="px-4 py-3 text-left font-medium">Payment</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Share / Print</th>
              </tr>
            </thead>
            <tbody className="divide-y b360-border">
              {posOrders.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono font-medium b360-ink">
                    {o.invoiceNumber}
                    {o.syncedFromOffline && (
                      <span className="ml-1.5 font-sans text-[10px] b360-muted">· Synced</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium b360-ink">{o.customerName}</div>
                    <div className="font-mono text-[10px] b360-muted">{o.customerMobile}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="b360-ink">{o.staffName || 'Counter'}</div>
                    {o.staffLoginId && (
                      <div className="font-mono text-[10px] b360-muted">{o.staffLoginId}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[11px] b360-muted">
                    {o.paymentMethod === 'Split' && o.paymentBreakdown ? (
                      <div>
                        <span className="font-medium b360-ink">Split: </span>
                        {[
                          o.paymentBreakdown.cash > 0
                            ? `Cash ${formatINR(o.paymentBreakdown.cash)}`
                            : null,
                          o.paymentBreakdown.card > 0
                            ? `Card ${formatINR(o.paymentBreakdown.card)}`
                            : null,
                          o.paymentBreakdown.upi > 0
                            ? `UPI ${formatINR(o.paymentBreakdown.upi)}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' + ')}
                      </div>
                    ) : (
                      o.paymentMethod
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{formatINR(o.grandTotal)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(o)}
                      className="inline-flex items-center gap-1 b360-primary-text hover:underline font-medium cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Print / WA / Email
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Close Shift Summary Modal */}
      {closeShiftOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md b360-bg border b360-border rounded-2xl p-6 space-y-5 shadow-2xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b b360-border">
              <div>
                <h3 className="text-sm font-semibold b360-ink">End POS Shift Summary</h3>
                <div className="text-[11px] b360-muted font-mono">
                  {posShift.staffName} · {posShift.loginId} · {posShift.counterName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCloseShiftOpen(false)}
                className="b360-muted hover:b360-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 tabular-nums">
              <div className="flex justify-between b360-muted">
                <span>Opening Cash Float</span>
                <span className="font-mono">{formatINR(posShift.openingCash)}</span>
              </div>
              <div className="flex justify-between b360-muted">
                <span>Cash Collected (incl. Split Cash)</span>
                <span className="font-mono">{formatINR(shiftTally.cash)}</span>
              </div>
              <div className="flex justify-between b360-muted">
                <span>Card Collected (incl. Split Card)</span>
                <span className="font-mono">{formatINR(shiftTally.card)}</span>
              </div>
              <div className="flex justify-between b360-muted">
                <span>UPI Collected (incl. Split UPI)</span>
                <span className="font-mono">{formatINR(shiftTally.upi)}</span>
              </div>
              <div className="flex justify-between font-semibold text-sm b360-ink pt-2.5 border-t b360-border">
                <span>Expected Cash in Drawer</span>
                <span className="font-mono">
                  {formatINR(posShift.openingCash + shiftTally.cash)}
                </span>
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setCloseShiftOpen(false)}
                className="px-4 py-2 rounded-lg border b360-border cursor-pointer"
              >
                Continue Shift
              </button>
              <button
                type="button"
                onClick={() => {
                  setCloseShiftOpen(false);
                  endPosShift();
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700 cursor-pointer"
              >
                Confirm Close Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
