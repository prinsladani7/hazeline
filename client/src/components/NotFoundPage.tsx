import React from 'react';
import { Compass, Home, CalendarRange, Sparkles } from 'lucide-react';

interface NotFoundPageProps {
  pathname: string;
  onNavigateHome: () => void;
  onNavigateTab: (tab: 'briefing' | 'outlook' | 'actions') => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({
  pathname,
  onNavigateHome,
  onNavigateTab,
}) => {
  return (
    <div className="card mt-4">
      <div className="card-body p-4 p-md-5 text-center">
        <div className="icon-tile bg-ochre-soft text-ochre mx-auto mb-3" style={{ width: 56, height: 56 }}>
          <Compass size={28} />
        </div>
        <div className="mono badge rounded-pill bg-muted-warm text-body-secondary mb-2">
          404 · Page Not Found
        </div>
        <h2 className="h2 mb-2">No Airshed View at “{pathname}”</h2>
        <p className="text-body-secondary mx-auto mb-4" style={{ maxWidth: 480 }}>
          That route does not exist in HazeLine India. Jump back to your live Indian city observatory, 30-day weather outlook, or clean-air habits.
        </p>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <button
            type="button"
            className="btn btn-dark d-inline-flex align-items-center gap-2"
            onClick={onNavigateHome}
          >
            <Home size={15} /> Return to Observatory
          </button>
          <button
            type="button"
            className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
            onClick={() => onNavigateTab('outlook')}
          >
            <CalendarRange size={15} /> Past &amp; Next Week
          </button>
          <button
            type="button"
            className="btn btn-outline-pine d-inline-flex align-items-center gap-2"
            onClick={() => onNavigateTab('actions')}
          >
            <Sparkles size={15} /> Habits &amp; Swaps
          </button>
        </div>
      </div>
    </div>
  );
};

