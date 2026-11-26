import React from 'react';

export const SkeletonDashboard: React.FC<{ cityName?: string }> = ({
  cityName,
}) => {
  return (
    <div className="mt-3 d-grid gap-3" aria-busy="true" aria-label="Loading air quality data">
      {cityName && (
        <div className="small text-body-secondary fw-semibold">
          Loading live telemetry &amp; 30-day history for {cityName}...
        </div>
      )}
      <div className="row g-3 placeholder-glow">
        <div className="col-12 col-xl-7">
          <div className="card p-4">
            <span className="placeholder col-4 mb-2 rounded" />
            <span className="placeholder col-7 placeholder-lg mb-3 rounded" />
            <span className="placeholder col-12 mb-3 rounded" style={{ height: 12 }} />
            <div className="row g-2">
              {[1, 2, 3, 4].map((k) => (
                <div key={k} className="col-6 col-md-3">
                  <div className="p-3 rounded-3 bg-muted-warm">
                    <span className="placeholder col-8 mb-2 rounded" />
                    <span className="placeholder col-10 placeholder-lg rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="col-12 col-xl-5">
          <div className="card p-4 h-100">
            <span className="placeholder col-5 mb-2 rounded" />
            <span className="placeholder col-8 placeholder-lg mb-3 rounded" />
            <div className="row g-2">
              <div className="col-6">
                <span className="placeholder col-12 rounded-3" style={{ height: 84 }} />
              </div>
              <div className="col-6">
                <span className="placeholder col-12 rounded-3" style={{ height: 84 }} />
              </div>
            </div>
            <span className="placeholder col-12 mt-3 rounded-3" style={{ height: 56 }} />
          </div>
        </div>
      </div>

      <div className="card p-4 placeholder-glow">
        <span className="placeholder col-4 mb-3 rounded" />
        <div className="row g-2">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="col-12 col-sm-6 col-xl-3">
              <span className="placeholder col-12 rounded-3" style={{ height: 88 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

