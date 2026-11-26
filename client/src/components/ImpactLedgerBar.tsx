import React from 'react';
import { TrendingDown, Trees, Coins, Users } from 'lucide-react';
import type { ImpactLedger } from '@shared/types';

interface ImpactLedgerBarProps {
  ledger: ImpactLedger;
}

export const ImpactLedgerBar: React.FC<ImpactLedgerBarProps> = ({ ledger }) => {
  return (
    <section className="card mt-3">
      <div className="card-body p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <div
              className="text-uppercase fw-bold text-body-secondary"
              style={{ fontSize: '0.7rem', letterSpacing: '0.08em' }}
            >
              Direct Choice Impact Ledger
            </div>
            <h3 className="h4 mt-1 mb-0">
              Cumulative Effect of Your {ledger.adoptedCount} Active Choice
              {ledger.adoptedCount === 1 ? '' : 's'}
            </h3>
          </div>
          {ledger.upfrontInvestmentUsd > 0 && (
            <div className="mono small text-body-secondary">
              Est. setup cost: <strong>${ledger.upfrontInvestmentUsd}</strong> ·
              Net savings: <strong>${ledger.monthlyNetSavingsUsd}/mo</strong>
            </div>
          )}
        </div>

        <div className="row g-3">
          <div className="col-12 col-sm-6 col-xl-3">
            <div className="p-3 rounded-3 bg-pine-soft h-100">
              <div className="d-flex align-items-center gap-1 fw-bold text-pine form-label-caps mb-1">
                <TrendingDown size={14} /> Personal Indoor Drop
              </div>
              <div className="mono fw-bold text-pine" style={{ fontSize: '1.38rem' }}>
                -{ledger.personalPm25AvoidedUg} µg/m³
              </div>
              <div className="small text-body-secondary">
                ≈ {ledger.cigarettesAvoidedPerWeek} cig-eq/week avoided
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div className="p-3 rounded-3 bg-muted-warm h-100">
              <div className="d-flex align-items-center gap-1 fw-bold form-label-caps mb-1">
                <Users size={14} /> Street Smog Prevented
              </div>
              <div className="mono fw-bold" style={{ fontSize: '1.38rem' }}>
                {ledger.neighborhoodPm25AvoidedGWeek} g/wk
              </div>
              <div className="small text-body-secondary">
                Direct primary PM₂.₅ kept out of airshed
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div className="p-3 rounded-3 bg-muted-warm h-100">
              <div className="d-flex align-items-center gap-1 fw-bold form-label-caps mb-1">
                <Trees size={14} /> Climate Co-Benefit
              </div>
              <div className="mono fw-bold" style={{ fontSize: '1.38rem' }}>
                {ledger.co2eAvoidedKgMonth} kg/mo
              </div>
              <div className="small text-body-secondary">
                CO₂e cut ≈ {ledger.annualTreesEquivalent} mature trees/yr
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div className="p-3 rounded-3 bg-muted-warm h-100">
              <div className="d-flex align-items-center gap-1 fw-bold form-label-caps mb-1">
                <Coins size={14} /> Household Budget
              </div>
              <div className="mono fw-bold" style={{ fontSize: '1.38rem' }}>
                +${ledger.monthlyNetSavingsUsd}/mo
              </div>
              <div className="small text-body-secondary">
                Fuel &amp; efficiency savings estimate
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
