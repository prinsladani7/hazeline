import React, { useState } from 'react';
import { Share2, Copy, Check, ShoppingBag, Users, HeartHandshake } from 'lucide-react';
import type { HouseholdProfile, ImpactLedger, LocationTarget } from '@shared/types';

interface ReferralPartnerPanelProps {
  location: LocationTarget;
  ledger: ImpactLedger;
  profile: HouseholdProfile;
}

const VETTED_GEAR = [
  {
    id: 'merv13_pack',
    badge: 'DIY Air Cube Core',
    badgeCls: 'bg-teal-soft text-teal',
    title: '4× MERV-13 / ePM1 Pleated Filter Pack (20×20×1")',
    priceRange: '₹2,800 – ₹4,200 (Bulk 4-pack)',
    why: 'Core media for a 450 CFM Corsi-Rosenthal air purifier cube — traps ~88% of fine PM₂.₅ per pass.',
    tier: 'low_budget',
  },
  {
    id: 'n95_multipack',
    badge: 'Outdoor Shield',
    badgeCls: 'bg-pine-soft text-pine',
    title: 'BIS / NIOSH N95 Headband Respirator (10-Pack)',
    priceRange: '₹450 – ₹900',
    why: 'Cuts inhaled street PM₂.₅ during school walks and two-wheeler commutes by ~90%.',
    tier: 'zero_cost',
  },
  {
    id: 'induction_cooktop',
    badge: 'Kitchen Clean Swap',
    badgeCls: 'bg-violet-soft text-violet',
    title: '1800W Portable Electric Induction Plate',
    priceRange: '₹2,200 – ₹3,800',
    why: 'Eliminates indoor NO₂ spikes from morning tea, water boiling, and simmering without changing your main stove.',
    tier: 'low_budget',
  },
  {
    id: 'lifepo4_station',
    badge: 'Outage Clean Backup',
    badgeCls: 'bg-sky-soft text-sky',
    title: '1 kWh LiFePO4 Silent Inverter / Power Station',
    priceRange: '₹28,000 – ₹42,000',
    why: 'Keeps bedroom air purifiers and Wi-Fi running silently during grid outages without burning diesel outside windows.',
    tier: 'moderate_upgrade',
  },
];

export const ReferralPartnerPanel: React.FC<ReferralPartnerPanelProps> = ({
  location,
  ledger,
  profile,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const citySlug = location.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?city=${encodeURIComponent(location.name)}&ref=block-${citySlug}`
      : `https://hazeline.in/?city=${encodeURIComponent(location.name)}&ref=block-${citySlug}`;

  const shareText = `Check today's smog & safe window hours in ${location.name} on HazeLine India. With ${ledger.adoptedCount} simple habits, our home cut indoor smoke by ${ledger.personalPm25AvoidedUg} ug/m3! Join our street plan: ${inviteUrl}`;

  async function copyText(text: string, which: 'link' | 'msg') {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'link') {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedMsg(true);
        setTimeout(() => setCopiedMsg(false), 2000);
      }
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  return (
    <div className="d-grid gap-3">
      {/* Neighbor Referral Card */}
      <div className="card" style={{ borderTop: '5px solid var(--accent-sky)' }}>
        <div className="card-body p-3 p-md-4">
          <div className="d-flex align-items-center gap-2 mb-2">
            <span className="icon-tile bg-sky-soft text-sky">
              <Share2 size={19} />
            </span>
            <div>
              <div className="form-label-caps text-sky mb-0">
                Community Referral Program
              </div>
              <h2 className="h3 mb-0">
                Invite 5 Neighbors in {location.name} — Multiply Clean Air
              </h2>
            </div>
          </div>

          <p className="small text-body-secondary">
            Winter smog is shared across your entire street. When 5 neighboring families join your active habits, your block prevents roughly{' '}
            <strong className="text-pine">
              {(ledger.neighborhoodPm25AvoidedGWeek * 5).toFixed(1)} g/week
            </strong>{' '}
            of primary street soot and saves{' '}
            <strong className="text-pine">
              ~${ledger.monthlyNetSavingsUsd * 5}/month
            </strong>{' '}
            combined.
          </p>

          <div className="input-group input-group-sm mt-3">
            <input
              type="text"
              readOnly
              className="form-control mono bg-paper-soft"
              value={inviteUrl}
              aria-label="Your neighborhood referral link"
            />
            <button
              type="button"
              className="btn btn-dark d-inline-flex align-items-center gap-1"
              onClick={() => void copyText(inviteUrl, 'link')}
            >
              {copiedLink ? <Check size={14} /> : <Copy size={14} />}
              {copiedLink ? 'Copied Link!' : 'Copy Invite Link'}
            </button>
          </div>

          <div className="mt-3 p-3 rounded-3 bg-paper-soft border d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="small text-body-secondary" style={{ flex: '1 1 260px' }}>
              <Users size={14} className="text-pine me-1" />
              <em>“{shareText}”</em>
            </div>
            <button
              type="button"
              className="btn btn-outline-pine btn-sm d-inline-flex align-items-center gap-1"
              onClick={() => void copyText(shareText, 'msg')}
            >
              {copiedMsg ? <Check size={14} /> : <Copy size={14} />}
              {copiedMsg ? 'Copied Message!' : 'Copy WhatsApp Message'}
            </button>
          </div>
        </div>
      </div>

      {/* Transparent Vetted Equipment & Partner Directory */}
      <div className="card">
        <div className="card-body p-3 p-md-4">
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              <span className="icon-tile bg-violet-soft text-violet">
                <ShoppingBag size={19} />
              </span>
              <div>
                <div className="form-label-caps text-violet mb-0">
                  Vetted Clean-Air Hardware &amp; Partner Guide
                </div>
                <h3 className="h4 mb-0">
                  Equipment Matched to Your Budget Tier ({profile.budgetTier.replace(/_/g, ' ')})
                </h3>
              </div>
            </div>

            <span className="badge rounded-pill bg-muted-warm text-body-secondary">
              <HeartHandshake size={12} className="me-1" />
              Zero Paid Placements · Physics-Verified Specs
            </span>
          </div>

          <div className="row g-3">
            {VETTED_GEAR.map((item) => {
              const matchesBudget =
                item.tier === 'zero_cost' || item.tier === profile.budgetTier;
              return (
                <div key={item.id} className="col-12 col-md-6">
                  <div
                    className={`p-3 rounded-3 border h-100 ${
                      matchesBudget ? 'bg-paper-soft' : 'bg-white'
                    }`}
                  >
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <span className={`badge rounded-pill ${item.badgeCls}`}>
                        {item.badge}
                      </span>
                      <span className="mono small fw-bold text-body">
                        {item.priceRange}
                      </span>
                    </div>
                    <h4 className="h6 fw-bold mt-2 mb-1">{item.title}</h4>
                    <p className="small text-body-secondary mb-2">{item.why}</p>
                    {matchesBudget && (
                      <span className="badge bg-pine-soft text-pine">
                        ✅ Fits Your Budget Comfort
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

