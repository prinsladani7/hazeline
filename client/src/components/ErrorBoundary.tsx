import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error?.message || 'An unexpected rendering error occurred in HazeLine.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[HazeLine] UI ErrorBoundary caught:', error, info);
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="container-xl py-5">
          <div className="card border-danger">
            <div className="card-body p-4">
              <div className="d-flex align-items-center gap-2 text-danger mb-2">
                <AlertTriangle size={22} />
                <h2 className="h4 mb-0">Something went wrong in the UI</h2>
              </div>
              <p className="text-body-secondary mb-3">
                {this.state.errorMessage}
              </p>
              <button
                type="button"
                className="btn btn-dark d-inline-flex align-items-center gap-2"
                onClick={() => window.location.reload()}
              >
                <RotateCcw size={15} /> Reload HazeLine
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

