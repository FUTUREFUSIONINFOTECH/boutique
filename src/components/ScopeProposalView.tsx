import React from 'react';
import { formatINR } from '../context/BoutiqueContext';
import {
  COST_BREAKDOWN,
  DELIVERABLES,
  PAYMENT_MILESTONES,
  SCOPE_PHASES,
} from '../data/seedData';

export function ScopeProposalView() {
  const baseTotal = COST_BREAKDOWN.reduce((s, c) => s + c.amount, 0);

  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-10 py-10 space-y-12">
      {/* Editorial Header */}
      <header className="pb-8 border-b b360-border space-y-3">
        <div className="text-xs b360-muted">
          Single Boutique Retail Management System · Full Custom Development
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold b360-ink text-balance">
          Boutique Project Scope, Estimation & Implementation Plan
        </h1>
        <p className="text-sm b360-muted max-w-2xl leading-relaxed">
          Centralized online and offline retail platform unifying customer shopping apps,
          responsive web storefront, admin operations, offline-capable POS billing with
          duplicate-safe sync, GST invoicing, and multi-theme customization.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 text-sm tabular-nums">
          <div>
            <div className="text-xs b360-muted">Base Cost</div>
            <div className="text-lg font-semibold b360-ink mt-0.5">{formatINR(baseTotal)}</div>
          </div>
          <div>
            <div className="text-xs b360-muted">Estimated Budget</div>
            <div className="text-lg font-semibold b360-primary-text mt-0.5">₹14.5–16 Lakhs</div>
          </div>
          <div>
            <div className="text-xs b360-muted">Timeline</div>
            <div className="text-lg font-semibold b360-ink mt-0.5">24–30 Weeks</div>
          </div>
          <div>
            <div className="text-xs b360-muted">Deliverables</div>
            <div className="text-lg font-semibold b360-ink mt-0.5">9 Applications</div>
          </div>
        </div>
      </header>

      {/* Deliverables */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold b360-ink">01. Project Deliverables</h2>
        <div className="rounded-lg border b360-border b360-surface overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b b360-border b360-muted">
                <th className="px-5 py-3 text-left font-medium">Application</th>
                <th className="px-5 py-3 text-right font-medium">Target Platform</th>
              </tr>
            </thead>
            <tbody className="divide-y b360-border">
              {DELIVERABLES.map((d, i) => (
                <tr key={`${d.app}-${d.platform}-${i}`}>
                  <td className="px-5 py-2.5 font-medium b360-ink">{d.app}</td>
                  <td className="px-5 py-2.5 text-right b360-muted">{d.platform}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 12-Phase Timeline */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold b360-ink">
          02. 12-Phase Development Timeline
        </h2>
        <div className="rounded-lg border b360-border b360-surface overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b b360-border b360-muted">
                <th className="px-5 py-3 text-left font-medium">Phase</th>
                <th className="px-5 py-3 text-left font-medium">Key Activities</th>
                <th className="px-5 py-3 text-right font-medium">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y b360-border tabular-nums">
              {SCOPE_PHASES.map((p) => (
                <tr key={p.phase}>
                  <td className="px-5 py-2.5 font-mono font-medium b360-ink whitespace-nowrap">
                    {p.phase}
                  </td>
                  <td className="px-5 py-2.5 b360-ink">{p.activities}</td>
                  <td className="px-5 py-2.5 text-right b360-muted whitespace-nowrap">
                    {p.duration}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Cost Estimation */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold b360-ink">
          03. Detailed Development Cost Estimation
        </h2>
        <div className="rounded-lg border b360-border b360-surface overflow-hidden">
          <table className="w-full text-xs tabular-nums">
            <thead>
              <tr className="border-b b360-border b360-muted">
                <th className="px-5 py-3 text-left font-medium">Module</th>
                <th className="px-5 py-3 text-right font-medium">Estimated Cost (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y b360-border">
              {COST_BREAKDOWN.map((row) => (
                <tr key={row.module}>
                  <td className="px-5 py-2.5 b360-ink">{row.module}</td>
                  <td className="px-5 py-2.5 text-right font-mono font-medium b360-ink">
                    {formatINR(row.amount)}
                  </td>
                </tr>
              ))}
              <tr className="b360-surface-strong font-semibold">
                <td className="px-5 py-3 b360-ink">Base Development Cost</td>
                <td className="px-5 py-3 text-right font-mono b360-ink">
                  {formatINR(baseTotal)}
                </td>
              </tr>
              <tr>
                <td className="px-5 py-2.5 b360-muted">Contingency Provision</td>
                <td className="px-5 py-2.5 text-right font-mono b360-muted">
                  ₹1,60,000 – ₹3,10,000
                </td>
              </tr>
              <tr className="font-semibold text-sm">
                <td className="px-5 py-3.5 b360-ink">
                  Total Estimated Project Budget (+ Applicable GST)
                </td>
                <td className="px-5 py-3.5 text-right font-mono b360-primary-text">
                  ₹14,50,000 – ₹16,00,000
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment Milestones */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold b360-ink">
          04. Suggested Payment Milestones
        </h2>
        <div className="rounded-lg border b360-border b360-surface overflow-hidden">
          <table className="w-full text-xs tabular-nums">
            <thead>
              <tr className="border-b b360-border b360-muted">
                <th className="px-5 py-3 text-left font-medium">Milestone</th>
                <th className="px-5 py-3 text-right font-medium">Share</th>
                <th className="px-5 py-3 text-right font-medium">On Base Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y b360-border">
              {PAYMENT_MILESTONES.map((m) => (
                <tr key={m.milestone}>
                  <td className="px-5 py-2.5 b360-ink">{m.milestone}</td>
                  <td className="px-5 py-2.5 text-right font-mono b360-muted">{m.percentage}%</td>
                  <td className="px-5 py-2.5 text-right font-mono font-medium b360-ink">
                    {formatINR(m.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
