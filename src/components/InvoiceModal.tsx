import React, { useState } from 'react';
import { Check, Copy, Download, Mail, MessageCircle, Printer, Send, X } from 'lucide-react';
import { formatINR, useBoutique } from '../context/BoutiqueContext';
import { Order } from '../types/boutique';

type PrintFormat = 'a4' | '80mm' | '58mm';

interface InvoiceModalProps {
  order: Order;
  onClose: () => void;
}

export function InvoiceModal({ order, onClose }: InvoiceModalProps) {
  const { boutiqueInfo, notify } = useBoutique();
  const [format, setFormat] = useState<PrintFormat>('a4');
  const [copied, setCopied] = useState(false);
  const [emailBarOpen, setEmailBarOpen] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState(order.customerEmail || '');

  const formattedDate = new Date(order.createdAt).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const splitSummary =
    order.paymentMethod === 'Split' && order.paymentBreakdown
      ? [
          order.paymentBreakdown.cash > 0
            ? `Cash: ${formatINR(order.paymentBreakdown.cash)}`
            : null,
          order.paymentBreakdown.card > 0
            ? `Card: ${formatINR(order.paymentBreakdown.card)}`
            : null,
          order.paymentBreakdown.upi > 0
            ? `UPI: ${formatINR(order.paymentBreakdown.upi)}`
            : null,
        ]
          .filter(Boolean)
          .join(' + ')
      : null;

  const whatsappMessage = [
    `*${boutiqueInfo.name} — Tax Invoice*`,
    `Invoice: ${order.invoiceNumber}`,
    `Order: ${order.id}`,
    `Date: ${formattedDate}`,
    `Customer: ${order.customerName} (${order.customerMobile})`,
    order.staffName
      ? `Billed By: ${order.staffName}${order.staffLoginId ? ` (${order.staffLoginId})` : ''}`
      : null,
    ``,
    `*Items:*`,
    ...order.items.map(
      (i) => `• ${i.name} (${i.size}, ${i.colour}) × ${i.quantity} — ${formatINR(i.lineTotal)}`
    ),
    ``,
    `Subtotal: ${formatINR(order.subtotal)}`,
    order.discount > 0 ? `Discount: -${formatINR(order.discount)}` : null,
    `GST: ${formatINR(order.taxAmount)}`,
    order.deliveryCharge > 0 ? `Delivery: ${formatINR(order.deliveryCharge)}` : null,
    `*Grand Total: ${formatINR(order.grandTotal)}*`,
    splitSummary
      ? `Payment: Split (${splitSummary})`
      : `Payment: ${order.paymentMethod} (${order.paymentStatus})`,
    ``,
    `Thank you for shopping with ${boutiqueInfo.name}.`,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappUrl = `https://wa.me/91${order.customerMobile.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
    whatsappMessage
  )}`;

  const mailtoUrl = `mailto:${encodeURIComponent(recipientEmail.trim())}?subject=${encodeURIComponent(
    `${boutiqueInfo.name} Invoice ${order.invoiceNumber}`
  )}&body=${encodeURIComponent(whatsappMessage.replace(/\*/g, ''))}`;

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      notify('Invoice message copied');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Ready to share via WhatsApp link');
    }
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientEmail.trim()) return;
    window.location.href = mailtoUrl;
    notify('Your email app was opened with the invoice details. Attach the downloaded invoice before sending.');
  };

  const handleDownloadHtml = () => {
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${order.invoiceNumber}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #18181b; max-width: 720px; margin: 32px auto; padding: 24px; }
  h1 { margin: 0 0 4px; font-family: Georgia, serif; }
  table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 13px; }
  th, td { border-bottom: 1px solid #e4e4e7; padding: 10px 6px; text-align: left; }
  th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .totals { width: 280px; margin-left: auto; font-size: 14px; }
  .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
  .grand { border-top: 2px solid #18181b; font-weight: 700; font-size: 16px; padding-top: 8px; margin-top: 6px; }
</style></head><body>
<h1>${boutiqueInfo.name}</h1>
<div>${boutiqueInfo.address}, ${boutiqueInfo.cityState}</div>
<div>GSTIN: ${boutiqueInfo.gstin} · Phone: ${boutiqueInfo.phone}</div>
<hr style="border:none;border-top:1px solid #e4e4e7;margin:16px 0;" />
<div style="display:flex;justify-content:space-between;font-size:13px;">
  <div><strong>Billed To:</strong><br/>${order.customerName}<br/>${order.customerMobile}<br/>${order.deliveryAddress}</div>
  <div style="text-align:right;"><strong>Tax Invoice</strong><br/>${order.invoiceNumber}<br/>Date: ${formattedDate}<br/>Payment: ${order.paymentMethod} (${order.paymentStatus})${order.staffName ? `<br/>Staff: ${order.staffName} (${order.staffLoginId || ''})` : ''}</div>
</div>
<table>
  <thead><tr><th>Item</th><th>Variant</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">GST</th><th class="num">Amount</th></tr></thead>
  <tbody>
    ${order.items
      .map(
        (i) =>
          `<tr><td>${i.name}<br/><small style="color:#71717a">${i.sku}</small></td><td>${i.size} / ${i.colour}</td><td class="num">${i.quantity}</td><td class="num">${formatINR(i.unitPrice)}</td><td class="num">${i.gstRate}%</td><td class="num">${formatINR(i.lineTotal)}</td></tr>`
      )
      .join('')}
  </tbody>
</table>
<div class="totals">
  <div><span>Subtotal</span><span>${formatINR(order.subtotal)}</span></div>
  ${order.discount > 0 ? `<div><span>Discount</span><span>-${formatINR(order.discount)}</span></div>` : ''}
  <div><span>Applicable GST</span><span>${formatINR(order.taxAmount)}</span></div>
  ${order.deliveryCharge > 0 ? `<div><span>Delivery</span><span>${formatINR(order.deliveryCharge)}</span></div>` : ''}
  <div class="grand"><span>Grand Total</span><span>${formatINR(order.grandTotal)}</span></div>
</div>
<p style="font-size:12px;color:#71717a;margin-top:32px;">Transaction Ref: ${order.txnId}. Computer-generated GST invoice.</p>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Downloaded ${order.invoiceNumber}`);
  };

  const containerWidth =
    format === '58mm'
      ? 'max-w-[220px]'
      : format === '80mm'
        ? 'max-w-[300px]'
        : 'max-w-[760px]';

  const isThermal = format === '58mm' || format === '80mm';

  const printPageSize =
    format === 'a4' ? 'A4 portrait' : format === '80mm' ? '80mm auto' : '58mm auto';

  return (
    <>
      <style>{`
        @media print {
          @page { size: ${printPageSize}; margin: ${format === 'a4' ? '12mm' : '2mm'}; }
          html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body * { visibility: hidden !important; }
          #b360-printable-invoice, #b360-printable-invoice * { visibility: visible !important; }
          #b360-printable-invoice {
            position: absolute !important; inset: 0 auto auto 0 !important;
            width: ${format === 'a4' ? '100%' : format === '80mm' ? '76mm' : '54mm'} !important;
            max-width: none !important; margin: 0 !important; padding: ${format === 'a4' ? '0' : '2mm'} !important;
            border: 0 !important; box-shadow: none !important; color: #000 !important;
            background: #fff !important; overflow: visible !important;
            font-size: ${format === 'a4' ? '10pt' : '8pt'} !important;
          }
          #b360-printable-invoice table { width: 100% !important; table-layout: auto !important; }
          #b360-printable-invoice tr { break-inside: avoid; }
          #b360-printable-invoice th, #b360-printable-invoice td { overflow-wrap: anywhere; }
          .b360-invoice-overlay, .b360-invoice-dialog, .b360-invoice-scroll {
            display: contents !important; position: static !important; overflow: visible !important;
            width: auto !important; height: auto !important; max-height: none !important;
            padding: 0 !important; border: 0 !important; box-shadow: none !important;
            background: #fff !important;
          }
        }
      `}</style>
      <div
      className="b360-invoice-overlay fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-0 sm:p-4 overflow-hidden backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${order.invoiceNumber}`}
    >
      <div className="b360-invoice-dialog b360-bg b360-border border-0 sm:border rounded-none sm:rounded-2xl w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Toolbar */}
        <div className="shrink-0 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 px-3 sm:px-5 py-3 border-b b360-border b360-surface">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="font-mono font-semibold text-xs sm:text-sm b360-ink truncate">
              {order.invoiceNumber}
            </span>
            {order.staffLoginId && (
              <span className="text-[11px] b360-muted hidden md:inline font-mono">
                · {order.staffLoginId}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 w-full xl:w-auto">
            <div className="flex items-center p-0.5 rounded-lg b360-surface-strong border b360-border mr-auto xl:mr-0">
              {(
                [
                  { id: 'a4', label: 'A4' },
                  { id: '80mm', label: '80mm' },
                  { id: '58mm', label: '58mm' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    format === opt.id
                      ? 'b360-bg b360-ink shadow-xs'
                      : 'b360-muted hover:b360-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg b360-btn-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-600/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>

            <button
              type="button"
              onClick={() => setEmailBarOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border b360-border whitespace-nowrap shrink-0 cursor-pointer ${
                emailBarOpen ? 'b360-secondary-bg b360-ink' : 'b360-ink hover:opacity-80'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Email
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border b360-border b360-ink hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
              title="Download invoice HTML"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border b360-border b360-ink hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
              title="Copy bill text"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="p-1.5 rounded-lg b360-muted hover:b360-ink cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Email Invoice Delivery Bar */}
        {emailBarOpen && (
          <form
            onSubmit={handleSendEmail}
            className="px-5 py-3 border-b b360-border b360-bg flex flex-wrap items-center gap-2 text-xs"
          >
            <span className="b360-muted font-medium">Send Invoice to Email:</span>
            <input
              required
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="customer@example.com"
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-md border b360-border b360-surface b360-ink"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md b360-btn-primary font-medium cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Open Email App
            </button>
            {recipientEmail.trim() && (
              <a
                href={mailtoUrl}
                className="px-3 py-1.5 rounded-md border b360-border b360-ink hover:b360-surface"
              >
                Open Mail App
              </a>
            )}
          </form>
        )}

        {/* Printable Sheet Preview */}
        <div className="b360-invoice-scroll flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 sm:p-5 lg:p-8 b360-surface-strong flex justify-center items-start">
          <div
            id="b360-printable-invoice"
            className={`b360-invoice-paper w-full ${containerWidth} bg-white text-zinc-900 border border-zinc-200 shadow-md sm:shadow-lg transition-all duration-150 ${
              isThermal ? 'p-3 sm:p-4 font-mono text-[11px] leading-relaxed' : 'p-5 sm:p-8 lg:p-10 text-sm'
            }`}
          >
            {isThermal ? (
              <div>
                <div className="text-center pb-3 border-b border-dashed border-zinc-400">
                  <div className="font-bold text-sm tracking-tight">{boutiqueInfo.name}</div>
                  <div className="text-[10px] text-zinc-600">{boutiqueInfo.address}</div>
                  <div className="text-[10px] text-zinc-600">{boutiqueInfo.cityState}</div>
                  <div className="text-[10px] text-zinc-600">Tel: {boutiqueInfo.phone}</div>
                  <div className="text-[10px] text-zinc-600">GSTIN: {boutiqueInfo.gstin}</div>
                </div>

                <div className="py-2.5 border-b border-dashed border-zinc-400 space-y-0.5 text-[10px]">
                  <div className="flex justify-between">
                    <span>Inv:</span>
                    <span className="font-semibold">{order.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{formattedDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cust:</span>
                    <span className="truncate max-w-[140px]">{order.customerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Mob:</span>
                    <span>{order.customerMobile}</span>
                  </div>
                  {order.staffName && (
                    <div className="flex justify-between">
                      <span>Cashier:</span>
                      <span>{order.staffName}</span>
                    </div>
                  )}
                </div>

                <div className="py-2.5 border-b border-dashed border-zinc-400 space-y-2">
                  {order.items.map((item) => (
                    <div key={`${item.productId}-${item.variantId}`}>
                      <div className="font-medium leading-snug">{item.name}</div>
                      <div className="flex justify-between text-[10px] text-zinc-600 tabular-nums">
                        <span>
                          {item.size}/{item.colour} · {item.quantity} × {formatINR(item.unitPrice)}
                        </span>
                        <span className="text-zinc-900 font-medium">
                          {formatINR(item.lineTotal)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="py-2.5 border-b border-dashed border-zinc-400 space-y-1 tabular-nums text-[10px]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatINR(order.subtotal)}</span>
                  </div>
                  {order.discount > 0 && (
                    <div className="flex justify-between">
                      <span>Discount</span>
                      <span>-{formatINR(order.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>GST Tax</span>
                    <span>{formatINR(order.taxAmount)}</span>
                  </div>
                  {order.deliveryCharge > 0 && (
                    <div className="flex justify-between">
                      <span>Delivery</span>
                      <span>{formatINR(order.deliveryCharge)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs font-bold pt-1 border-t border-zinc-300">
                    <span>GRAND TOTAL</span>
                    <span>{formatINR(order.grandTotal)}</span>
                  </div>
                </div>

                <div className="pt-2.5 text-center text-[10px] text-zinc-600 space-y-1">
                  <div>
                    {splitSummary
                      ? `Split Pay: ${splitSummary}`
                      : `Paid via ${order.paymentMethod} (${order.paymentStatus})`}
                  </div>
                  {order.paymentBreakdown?.changeReturned &&
                    order.paymentBreakdown.changeReturned > 0 && (
                      <div>
                        Change Returned: {formatINR(order.paymentBreakdown.changeReturned)}
                      </div>
                    )}
                  <div>Ref: {order.txnId}</div>
                  <div className="pt-1 font-medium text-zinc-800">
                    Thank you for visiting {boutiqueInfo.name}
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-zinc-200">
                  <div>
                    <div className="font-display text-2xl font-semibold tracking-tight text-zinc-900">
                      {boutiqueInfo.name}
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">{boutiqueInfo.tagline}</p>
                    <div className="text-xs text-zinc-600 mt-3 space-y-0.5">
                      <div>{boutiqueInfo.address}</div>
                      <div>{boutiqueInfo.cityState}</div>
                      <div>
                        {boutiqueInfo.phone} · {boutiqueInfo.email}
                      </div>
                      <div className="font-mono text-[11px] pt-0.5">
                        GSTIN: {boutiqueInfo.gstin}
                      </div>
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <div className="text-xs font-medium text-zinc-500">Tax Invoice</div>
                    <div className="font-mono text-base font-semibold mt-0.5">
                      {order.invoiceNumber}
                    </div>
                    <div className="text-xs text-zinc-600 mt-2 space-y-0.5 tabular-nums">
                      <div>Order ID: {order.id}</div>
                      <div>Date: {formattedDate}</div>
                      <div>Channel: {order.channel === 'online' ? 'Online Storefront' : 'In-Store POS'}</div>
                      <div>Txn Ref: {order.txnId}</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-zinc-200 text-xs">
                  <div>
                    <div className="text-zinc-500 font-medium mb-1">Billed To</div>
                    <div className="text-sm font-semibold text-zinc-900">{order.customerName}</div>
                    <div className="text-zinc-600 mt-0.5">{order.customerMobile}</div>
                    {order.customerEmail && (
                      <div className="text-zinc-600">{order.customerEmail}</div>
                    )}
                    <div className="text-zinc-600 mt-1">{order.deliveryAddress}</div>
                  </div>
                  <div className="sm:text-right">
                    <div className="text-zinc-500 font-medium mb-1">Payment Details</div>
                    <div className="text-sm font-semibold text-zinc-900">
                      {order.paymentMethod} · {order.paymentStatus}
                    </div>
                    {splitSummary && (
                      <div className="font-mono text-[11px] text-zinc-800 mt-0.5">
                        {splitSummary}
                      </div>
                    )}
                    {order.paymentBreakdown?.changeReturned &&
                      order.paymentBreakdown.changeReturned > 0 && (
                        <div className="text-[11px] text-emerald-700 mt-0.5">
                          Change Returned: {formatINR(order.paymentBreakdown.changeReturned)}
                        </div>
                      )}
                    <div className="text-zinc-600 mt-0.5">Gateway: {order.paymentGateway}</div>
                    {order.staffName && (
                      <div className="text-zinc-600 mt-0.5">
                        Billed By: {order.staffName}
                        {order.staffLoginId ? ` (${order.staffLoginId})` : ''}
                      </div>
                    )}
                    <div className="text-zinc-600 mt-0.5">Status: {order.status}</div>
                  </div>
                </div>

                <div className="overflow-x-auto py-4">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500">
                        <th className="py-2.5 text-left font-medium">Product</th>
                        <th className="py-2.5 text-left font-medium">Variant</th>
                        <th className="py-2.5 text-right font-medium">Qty</th>
                        <th className="py-2.5 text-right font-medium">Rate</th>
                        <th className="py-2.5 text-right font-medium">GST</th>
                        <th className="py-2.5 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 tabular-nums">
                      {order.items.map((item) => (
                        <tr key={`${item.productId}-${item.variantId}`}>
                          <td className="py-3 pr-4">
                            <div className="font-medium text-zinc-900">{item.name}</div>
                            <div className="font-mono text-[11px] text-zinc-500">{item.sku}</div>
                          </td>
                          <td className="py-3 text-zinc-600">
                            {item.size} / {item.colour}
                          </td>
                          <td className="py-3 text-right">{item.quantity}</td>
                          <td className="py-3 text-right">{formatINR(item.unitPrice)}</td>
                          <td className="py-3 text-right text-zinc-600">{item.gstRate}%</td>
                          <td className="py-3 text-right font-medium text-zinc-900">
                            {formatINR(item.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end pt-4 border-t border-zinc-200">
                  <div className="w-full max-w-[260px] space-y-2 text-xs tabular-nums">
                    <div className="flex justify-between text-zinc-600">
                      <span>Subtotal</span>
                      <span>{formatINR(order.subtotal)}</span>
                    </div>
                    {order.discount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>
                          Discount {order.couponCode ? `(${order.couponCode})` : ''}
                        </span>
                        <span>-{formatINR(order.discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-zinc-600">
                      <span>Applicable GST</span>
                      <span>{formatINR(order.taxAmount)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>Delivery Charges</span>
                      <span>
                        {order.deliveryCharge === 0 ? 'Complimentary' : formatINR(order.deliveryCharge)}
                      </span>
                    </div>
                    <div className="flex justify-between text-base font-semibold text-zinc-900 pt-2.5 border-t border-zinc-900">
                      <span>Grand Total</span>
                      <span>{formatINR(order.grandTotal)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-10 pt-4 border-t border-zinc-100 flex flex-col sm:flex-row justify-between gap-2 text-[11px] text-zinc-500">
                  <span>Exchange eligible within 7 days with original tags & invoice.</span>
                  <span>Authorized computer-generated invoice · {boutiqueInfo.branchCode}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
