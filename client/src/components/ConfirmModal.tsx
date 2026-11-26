import React from 'react';
import { ShieldAlert, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm Reset',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="modal d-block"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      style={{ backgroundColor: 'rgba(24, 26, 29, 0.55)' }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header bg-crimson-soft border-bottom">
            <h5 className="modal-title d-flex align-items-center gap-2 text-crimson fw-bold">
              <ShieldAlert size={19} />
              {title}
            </h5>
            <button
              type="button"
              className="btn btn-sm btn-link text-body p-1"
              onClick={onCancel}
              aria-label="Close confirmation"
            >
              <X size={18} />
            </button>
          </div>
          <div className="modal-body">
            <p className="mb-0 text-body-secondary">{description}</p>
          </div>
          <div className="modal-footer bg-paper-soft">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

