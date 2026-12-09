/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { AdminView } from './components/AdminView';
import { CustomerMobileApp } from './components/CustomerMobileApp';
import { AndroidPhoneFrame, DesktopMonitorFrame } from './components/DeviceFrames';
import { InvoiceModal } from './components/InvoiceModal';
import { PosBillingView } from './components/PosBillingView';
import { StaffLoginGate } from './components/StaffLoginGate';
import { StorefrontView } from './components/StorefrontView';
import { SuperAdminView } from './components/SuperAdminView';
import { BoutiqueProvider, useBoutique } from './context/BoutiqueContext';
import { AppModule } from './types/boutique';

const NAV_LINKS: Array<{ id: AppModule; label: string }> = [
  { id: 'website', label: 'Customer Website' },
  { id: 'customer', label: 'Customer App' },
  { id: 'admin', label: 'Store Admin' },
  { id: 'pos', label: 'POS Billing' },
  { id: 'superadmin', label: 'Super Admin' },
];

function BoutiqueShell() {
  const {
    boutiqueInfo,
    cart,
    loggedInStaff,
    posShift,
    isOffline,
    offlineQueue,
    invoiceOrder,
    setInvoiceOrder,
    toasts,
  } = useBoutique();
  const [activeModule, setActiveModule] = useState<AppModule>('website');
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pendingSync = offlineQueue.filter((q) => q.syncStatus !== 'synced').length;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const primaryAction =
    activeModule === 'website'
      ? { label: 'Customer App', target: 'customer' as AppModule }
      : activeModule === 'customer'
        ? { label: 'Store Admin', target: 'admin' as AppModule }
        : activeModule === 'admin'
          ? { label: 'Open POS', target: 'pos' as AppModule }
          : { label: 'Customer Website', target: 'website' as AppModule };

  return (
    <div className="min-h-screen b360-surface-strong b360-ink flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-14 border-b b360-border b360-bg/95 backdrop-blur-xs">
        <div className="max-w-[1400px] mx-auto h-full px-5 lg:px-8 flex items-center justify-between gap-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveModule('website')}
            className="font-display text-lg font-semibold tracking-tight b360-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            {boutiqueInfo.name}
          </button>

          {/* Zone 2: clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium"
          >
            {NAV_LINKS.map((link) => {
              const active = activeModule === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => setActiveModule(link.id)}
                  className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
                    active
                      ? 'b360-ink border-[var(--b360-primary)]'
                      : 'b360-muted border-transparent hover:b360-ink'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModule(primaryAction.target)}
              className="px-4 py-1.5 rounded-lg b360-btn-primary text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryAction.label}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-1.5 rounded-lg border b360-border b360-ink cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-x-0 top-14 z-30 border-b b360-border b360-bg px-5 py-3 shadow-lg">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  setActiveModule(link.id);
                  setMobileMenuOpen(false);
                }}
                className={`text-left px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                  activeModule === link.id
                    ? 'b360-secondary-bg b360-ink'
                    : 'b360-muted hover:b360-ink'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>
        </div>
      )}

      {/* Framed Device Workspaces */}
      <main className="flex-1 flex flex-col justify-center">
        {activeModule === 'website' && (
          <DesktopMonitorFrame
            title="Customer Website — Responsive Web"
            url="https://www.Boutique.in"
            rightMeta={
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white cursor-pointer"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>Bag ({cartCount})</span>
              </button>
            }
          >
            <StorefrontView cartOpen={cartOpen} setCartOpen={setCartOpen} />
          </DesktopMonitorFrame>
        )}

        {activeModule === 'customer' && (
          <AndroidPhoneFrame caption="Android Customer App · Orders sync live to Store Admin & Super Admin">
            <CustomerMobileApp />
          </AndroidPhoneFrame>
        )}

        {activeModule === 'admin' && (
          <DesktopMonitorFrame
            title="Store Admin — Web App"
            url="https://admin.Boutique.in"
            rightMeta={
              loggedInStaff ? (
                <span className="font-mono text-zinc-300 hidden sm:inline">
                  {loggedInStaff.loginId} · {loggedInStaff.name}
                </span>
              ) : (
                <span className="hidden sm:inline">Staff Sign In</span>
              )
            }
          >
            {loggedInStaff ? (
              <AdminView
                activeStaff={loggedInStaff}
                onOpenPos={() => setActiveModule('pos')}
                onOpenSuperAdmin={() => setActiveModule('superadmin')}
              />
            ) : (
              <StaffLoginGate
                portalLabel="Store Admin Web App"
                subtitle="Enter the Staff Login ID and passcode generated by the Store Owner (Super Admin) to process online orders, manage stock, and approve exchanges or refunds."
                onOpenSuperAdmin={() => setActiveModule('superadmin')}
              />
            )}
          </DesktopMonitorFrame>
        )}

        {activeModule === 'pos' && (
          <DesktopMonitorFrame
            title="POS Billing Terminal — Web + Offline"
            url="https://pos.Boutique.in"
            rightMeta={
              <span className="font-mono text-zinc-300 hidden sm:inline">
                {isOffline ? 'Offline Queue' : 'Online'}
                {pendingSync > 0 ? ` · ${pendingSync} pending` : ''}
                {posShift ? ` · ${posShift.loginId} (${posShift.counterName})` : ' · Shift Locked'}
              </span>
            }
          >
            <PosBillingView onOpenSuperAdmin={() => setActiveModule('superadmin')} />
          </DesktopMonitorFrame>
        )}

        {activeModule === 'superadmin' && (
          <DesktopMonitorFrame
            title="Super Admin — Store Owner Web App"
            url="https://owner.Boutique.in"
            rightMeta={
              <span className="font-mono text-zinc-300 hidden sm:inline">
                B360-OWN-001 · Owner
              </span>
            }
          >
            <SuperAdminView />
          </DesktopMonitorFrame>
        )}
      </main>

      {/* Universal GST Invoice Modal (Print A4 / 80mm / 58mm, WhatsApp, Email ID) */}
      {invoiceOrder && (
        <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}

      {/* Quiet Toast Feedback */}
      {toasts.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2 pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="px-4 py-2.5 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-xs font-medium shadow-lg"
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <BoutiqueProvider>
      <BoutiqueShell />
    </BoutiqueProvider>
  );
}
