import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatINR, useBoutique } from '../context/BoutiqueContext';
import { Product } from '../types/boutique';
import { SafeImage } from './SafeImage';

interface ProductZoomModalProps {
  product: Product;
  onClose: () => void;
  onOpenCart: () => void;
}

export function ProductZoomModal({
  product,
  onClose,
  onOpenCart,
}: ProductZoomModalProps) {
  const { addToCart } = useBoutique();
  const [angleIdx, setAngleIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants.find((v) => v.stock > 0)?.id || product.variants[0]?.id || ''
  );
  const [qty, setQty] = useState(1);

  // Hover Magnifying Glass state
  const [lensEnabled, setLensEnabled] = useState(true);
  const [lensPos, setLensPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 50,
    y: 50,
    visible: false,
  });
  const [doubleTapZoom, setDoubleTapZoom] = useState(false);

  // Full-screen lightbox state
  const [fullScreen, setFullScreen] = useState(false);
  const [fsZoom, setFsZoom] = useState(1.4);
  const [fsPan, setFsPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
  });

  const angles = product.angles.length
    ? product.angles
    : [{ id: 'default', label: 'Front View', imageUrl: product.imageUrl, scale: 1 }];
  const currentAngle = angles[angleIdx] || angles[0];

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];

  const discountPct =
    product.price > product.discountPrice
      ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
      : 0;

  const uniqueColours = Array.from(
    new Map(product.variants.map((v) => [v.colour, v.colourHex])).entries()
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setLensPos({ x, y, visible: true });
  };

  const handleAdd = () => {
    if (!selectedVariant || selectedVariant.stock <= 0) return;
    addToCart(product, selectedVariant.id, qty);
    onClose();
    onOpenCart();
  };

  const nextAngle = () => {
    setDoubleTapZoom(false);
    setAngleIdx((i) => (i + 1) % angles.length);
  };

  const prevAngle = () => {
    setDoubleTapZoom(false);
    setAngleIdx((i) => (i - 1 + angles.length) % angles.length);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="b360-bg b360-border border rounded-xl w-full max-w-6xl max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Top bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-3.5 border-b b360-border b360-bg">
          <div className="flex items-center gap-2 text-xs b360-muted truncate">
            <span>{product.category}</span>
            <span aria-hidden="true">/</span>
            <span>{product.collection}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono">{product.sku}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product detail"
            className="p-1.5 rounded-lg b360-muted hover:b360-ink cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-8 items-start">
          {/* Left: Sticky High-Resolution Zoom Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div
              className="relative aspect-[3/4] w-full max-h-[620px] overflow-hidden rounded-lg b360-surface border b360-border select-none cursor-crosshair"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setLensPos((p) => ({ ...p, visible: false }))}
              onDoubleClick={() => setDoubleTapZoom((z) => !z)}
            >
              <SafeImage
                src={currentAngle.imageUrl}
                alt={`${product.name} — ${currentAngle.label}`}
                className="w-full h-full object-cover transition-transform duration-200 ease-out"
                style={{
                  objectPosition: currentAngle.objectPosition || '50% 45%',
                  transform: `scale(${
                    doubleTapZoom ? 2.15 : currentAngle.scale || 1
                  })`,
                  transformOrigin: doubleTapZoom
                    ? `${lensPos.x}% ${lensPos.y}%`
                    : 'center center',
                }}
              />

              {/* Interactive Magnifying Glass Lens */}
              {lensEnabled && lensPos.visible && !doubleTapZoom && (
                <div
                  className="hidden md:block pointer-events-none absolute w-44 h-44 rounded-full border-2 border-white shadow-xl"
                  style={{
                    left: `calc(${lensPos.x}% - 88px)`,
                    top: `calc(${lensPos.y}% - 88px)`,
                    backgroundImage: `url(${currentAngle.imageUrl})`,
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: '280% auto',
                    backgroundPosition: `${lensPos.x}% ${lensPos.y}%`,
                  }}
                />
              )}

              {/* Prev / Next arrows */}
              {angles.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      prevAngle();
                    }}
                    aria-label="Previous image angle"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-zinc-900 flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      nextAngle();
                    }}
                    aria-label="Next image angle"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-zinc-900 flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}

              {/* Zoom controls overlay */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                <span className="px-2.5 py-1 rounded-md bg-black/70 text-white text-[11px]">
                  {currentAngle.label} · {doubleTapZoom ? '2.15× Zoom' : 'Double-click to zoom'}
                </span>
                <div className="flex items-center gap-1.5 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setLensEnabled((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                      lensEnabled
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'bg-black/65 text-white hover:bg-black/80'
                    }`}
                  >
                    <Search className="w-3 h-3" />
                    Loupe {lensEnabled ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFsZoom(1.5);
                      setFsPan({ x: 0, y: 0 });
                      setFullScreen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/75 text-white text-[11px] font-medium hover:bg-black cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Full Screen
                  </button>
                </div>
              </div>
            </div>

            {/* Angle thumbnails */}
            <div className="grid grid-cols-4 gap-3">
              {angles.map((angle, idx) => (
                <button
                  key={angle.id}
                  type="button"
                  onClick={() => {
                    setDoubleTapZoom(false);
                    setAngleIdx(idx);
                  }}
                  className={`group text-left rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                    idx === angleIdx
                      ? 'border-[var(--b360-primary)]'
                      : 'b360-border hover:opacity-90'
                  }`}
                >
                  <div className="aspect-[4/3] overflow-hidden b360-surface">
                    <SafeImage
                      src={angle.imageUrl}
                      alt={angle.label}
                      className="w-full h-full object-cover"
                      style={{
                        objectPosition: angle.objectPosition || '50% 45%',
                        transform: `scale(${angle.scale || 1})`,
                      }}
                    />
                  </div>
                  <div className="px-2 py-1.5 text-[11px] b360-muted truncate b360-bg">
                    {angle.label}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
            <div className="space-y-2 pb-5 border-b b360-border">
              <div className="text-xs b360-muted">
                {product.collection}
                {product.isNewArrival ? ' · New Arrival' : ''}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight text-balance b360-ink">
                {product.name}
              </h2>
              <div className="flex items-baseline gap-3 pt-2 tabular-nums">
                <span className="text-2xl font-semibold b360-ink">
                  {formatINR(product.discountPrice)}
                </span>
                {discountPct > 0 && (
                  <>
                    <span className="text-sm b360-muted line-through">
                      {formatINR(product.price)}
                    </span>
                    <span className="text-xs font-semibold b360-primary-text">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs b360-muted">
                Plus {product.gstRate}% applicable GST · Free shipping above ₹4,999
              </p>
            </div>

            {/* Colour Swatches */}
            <div className="space-y-2.5">
              <div className="text-xs font-medium b360-ink">
                Colour: <span className="b360-muted font-normal">{selectedVariant?.colour}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {uniqueColours.map(([colour, hex]) => {
                  const active = selectedVariant?.colour === colour;
                  return (
                    <button
                      key={colour}
                      type="button"
                      onClick={() => {
                        const match = product.variants.find((v) => v.colour === colour);
                        if (match) setSelectedVariantId(match.id);
                      }}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        active
                          ? 'border-[var(--b360-primary)] b360-surface font-medium'
                          : 'b360-border b360-muted hover:b360-ink'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                      {colour}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium b360-ink">Select Size</span>
                <span className="b360-muted tabular-nums">
                  {selectedVariant
                    ? selectedVariant.stock === 0
                      ? 'Out of stock'
                      : selectedVariant.stock <= selectedVariant.lowStockThreshold
                        ? `Only ${selectedVariant.stock} left in stock`
                        : `${selectedVariant.stock} available`
                    : ''}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants
                  .filter((v) => v.colour === selectedVariant?.colour)
                  .map((v) => {
                    const isSelected = v.id === selectedVariant?.id;
                    const oos = v.stock <= 0;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={oos}
                        onClick={() => {
                          setSelectedVariantId(v.id);
                          setQty(1);
                        }}
                        className={`min-w-[52px] px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          oos
                            ? 'b360-border opacity-40 line-through cursor-not-allowed'
                            : isSelected
                              ? 'b360-btn-primary border-transparent cursor-pointer'
                              : 'b360-border b360-ink hover:b360-surface cursor-pointer'
                        }`}
                      >
                        {v.size}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Quantity + Primary CTA */}
            <div className="flex items-center gap-3 pt-1">
              <div className="inline-flex items-center border b360-border rounded-lg b360-bg">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-11 flex items-center justify-center b360-muted hover:b360-ink cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-medium tabular-nums b360-ink">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQty((q) => Math.min(selectedVariant?.stock || 1, q + 1))
                  }
                  aria-label="Increase quantity"
                  className="w-10 h-11 flex items-center justify-center b360-muted hover:b360-ink cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!selectedVariant || selectedVariant.stock <= 0}
                onClick={handleAdd}
                className="flex-1 h-11 px-5 rounded-lg b360-btn-primary text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" />
                {selectedVariant && selectedVariant.stock > 0
                  ? `Add to Bag · ${formatINR(product.discountPrice * qty)}`
                  : 'Currently Sold Out'}
              </button>
            </div>

            {/* Product Details */}
            <div className="pt-5 border-t b360-border space-y-4 text-sm">
              <p className="b360-muted leading-relaxed">{product.description}</p>
              <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs pt-2">
                <div>
                  <dt className="b360-muted">Fabric</dt>
                  <dd className="b360-ink font-medium mt-0.5">{product.fabric}</dd>
                </div>
                <div>
                  <dt className="b360-muted">Care</dt>
                  <dd className="b360-ink font-medium mt-0.5">{product.care}</dd>
                </div>
                <div>
                  <dt className="b360-muted">SKU</dt>
                  <dd className="font-mono b360-ink mt-0.5">{product.sku}</dd>
                </div>
                <div>
                  <dt className="b360-muted">Barcode (EAN-13)</dt>
                  <dd className="font-mono b360-ink mt-0.5">{product.barcode}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen High-Res Lightbox */}
      {fullScreen && (
        <div
          className="fixed inset-0 z-[60] bg-zinc-950 text-white flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Full screen image viewer"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div className="text-sm font-medium truncate">
              {product.name} · <span className="text-zinc-400">{currentAngle.label}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFsZoom((z) => Math.max(1, +(z - 0.5).toFixed(2)))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-mono text-xs w-12 text-center tabular-nums">
                {fsZoom.toFixed(1)}×
              </span>
              <button
                type="button"
                onClick={() => setFsZoom((z) => Math.min(3.5, +(z + 0.5).toFixed(2)))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFullScreen(false)}
                className="ml-2 p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="Exit full screen"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing relative"
            onMouseDown={(e) => {
              dragRef.current = {
                dragging: true,
                startX: e.clientX - fsPan.x,
                startY: e.clientY - fsPan.y,
              };
            }}
            onMouseMove={(e) => {
              if (!dragRef.current.dragging) return;
              setFsPan({
                x: e.clientX - dragRef.current.startX,
                y: e.clientY - dragRef.current.startY,
              });
            }}
            onMouseUp={() => {
              dragRef.current.dragging = false;
            }}
            onMouseLeave={() => {
              dragRef.current.dragging = false;
            }}
          >
            <SafeImage
              src={currentAngle.imageUrl}
              alt={product.name}
              className="max-h-[85vh] w-auto object-contain select-none transition-transform duration-75"
              style={{
                transform: `translate(${fsPan.x}px, ${fsPan.y}px) scale(${fsZoom})`,
              }}
            />
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-zinc-400 bg-black/60 px-3 py-1.5 rounded-md">
              Drag to pan · Use + / − to zoom up to 3.5×
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
