import React from 'react';
import { ShieldCheck, CloudOff, Trees, Wallet } from 'lucide-react';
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
            <div className="form-label-caps text-sky mb-0">
              How Your Choices Help Today
            </div>
            <h3 className="h4 mb-0">
              Real Impact of Your {ledger.adoptedCount} Active Habit
              {ledger.adoptedCount === 1 ? '' : 's'}
            </h3>
          </div>
          {ledger.upfrontInvestmentUsd > 0 && (
            <span className="badge rounded-pill bg-ochre-soft text-ochre px-3 py-2 mono">
              Setup: ~${ledger.upfrontInvestmentUsd} · Saves ${ledger.monthlyNetSavingsUsd}/mo
            </span>
          )}
        </div>

        <div className="row g-3">
          <div className="col-12 col-sm-6 col-xl-3">
            <div
              className="p-3 rounded-3 bg-pine-soft h-100"
              style={{ borderLeft: '4px solid var(--accent-pine)' }}
            >
              <div className="d-flex align-items-center gap-2 mb-2">
                <span className="icon-tile bg-white text-pine">
                  <ShieldCheck size={18} />
                </span>
                <span className="fw-bold small text-pine">Cleaner Home Air</span>
              </div>
              <div className="mono fw-bold fs-4 text-pine">
                -{ledger.personalPm25AvoidedUg} µg/m³
              </div>
              <div className="small text-body-secondary">
                🚬 Skips ~{ledger.cigarettesAvoidedPerWeek} cig-eq/week indoors
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div
              className="p-3 rounded-3 bg-terracotta-soft h-100"
              style={{ borderLeft: '4px solid var(--accent-terracotta)' }}
            >
              <div className="d-flex align-items-center gap-2 mb-2">
                <span className="icon-tile bg-white text-terracotta">
                  <CloudOff size={18} />
                </span>
                <span className="fw-bold small text-terracotta">
                  Street Smoke Stopped
                </span>
              </div>
              <div className="mono fw-bold fs-4 text-terracotta">
                {ledger.neighborhoodPm25AvoidedGWeek} g/wk
              </div>
              <div className="small text-body-secondary">
                🌫️ Toxic soot kept off your street
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div
              className="p-3 rounded-3 bg-sky-soft h-100"
              style={{ borderLeft: '4px solid var(--accent-sky)' }}
            >
              <div className="d-flex align-items-center gap-2 mb-2">
                <span className="icon-tile bg-white text-sky">
                  <Trees size={18} />
                </span>
                <span className="fw-bold small text-sky">Climate &amp; Trees</span>
              </div>
              <div className="mono fw-bold fs-4 text-sky">
                {ledger.co2eAvoidedKgMonth} kg/mo
              </div>
              <div className="small text-body-secondary">
                🌳 Like planting {ledger.annualTreesEquivalent} trees/year
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div
              className="p-3 rounded-3 bg-violet-soft h-100"
              style={{ borderLeft: '4px solid var(--accent-violet)' }}
            >
              <div className="d-flex align-items-center gap-2 mb-2">
                <span className="icon-tile bg-white text-violet">
                  <Wallet size={18} />
                </span>
                <span className="fw-bold small text-violet">Money Saved</span>
              </div>
              <div className="mono fw-bold fs-4 text-violet">
                +${ledger.monthlyNetSavingsUsd}/mo
              </div>
              <div className="small text-body-secondary">
                💰 Lower fuel &amp; heating bills
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
