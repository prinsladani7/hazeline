import React from 'react';
import { TrendingDown, Trees, Coins, Users } from 'lucide-react';
import type { ImpactLedger } from '@shared/types';

interface ImpactLedgerBarProps {
  ledger: ImpactLedger;
}

export const ImpactLedgerBar: React.FC<ImpactLedgerBarProps> = ({ ledger }) => {
  return (
    <section className="card" style={{ padding: '16px 20px', marginTop: 18 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--text-muted)',
            }}
          >
            Direct Choice Impact Ledger
          </span>
          <h3 style={{ fontSize: 19, marginTop: 2 }}>
            Cumulative Effect of Your {ledger.adoptedCount} Active Choice
            {ledger.adoptedCount === 1 ? '' : 's'}
          </h3>
        </div>
        {ledger.upfrontInvestmentUsd > 0 && (
          <div className="mono" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Est. setup cost: <strong>${ledger.upfrontInvestmentUsd}</strong> · Net savings:{' '}
            <strong>${ledger.monthlyNetSavingsUsd}/mo</strong>
          </div>
        )}
      </div>

      <div className="grid-4">
        <div
          style={{
            padding: 12,
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-pine-soft)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11.5,
              fontWeight: 700,
              color: 'var(--accent-pine)',
            }}
          >
            <TrendingDown size={14} /> PERSONAL INDOOR DROP
          </div>
          <div
            className="mono"
            style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent-pine)', marginTop: 4 }}
          >
            -{ledger.personalPm25AvoidedUg} µg/m³
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            ≈ {ledger.cigarettesAvoidedPerWeek} cig-eq/week avoided
          </div>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface-muted)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11.5,
              fontWeight: 700,
              color: 'var(--text-secondary)',
            }}
          >
            <Users size={14} /> STREET SMOG PREVENTED
          </div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {ledger.neighborhoodPm25AvoidedGWeek} g/wk
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Direct primary PM₂.₅ kept out of airshed
          </div>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface-muted)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11.5,
              fontWeight: 700,
              color: 'var(--text-secondary)',
            }}
          >
            <Trees size={14} /> CLIMATE CO-BENEFIT
          </div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {ledger.co2eAvoidedKgMonth} kg/mo
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            CO₂e cut ≈ {ledger.annualTreesEquivalent} mature trees/yr
          </div>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface-muted)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11.5,
              fontWeight: 700,
              color: 'var(--text-secondary)',
            }}
          >
            <Coins size={14} /> HOUSEHOLD BUDGET
          </div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            +${ledger.monthlyNetSavingsUsd}/mo
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Fuel &amp; efficiency savings estimate
          </div>
        </div>
      </div>
    </section>
  );
};

