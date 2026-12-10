import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export function Badge({ children, tone = 'gray', dot = false }) {
  return (
    <span className={`badge badge-${tone}`}>
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function SemaphoreBadge({ status }) {
  const map = {
    green: { label: 'En meta', tone: 'green' },
    amber: { label: 'En observación', tone: 'orange' },
    red: { label: 'Fuera de meta', tone: 'red' }
  };
  const info = map[status] || map.green;
  return (
    <Badge tone={info.tone} dot>
      {info.label}
    </Badge>
  );
}

export function PageTitle({ eyebrow, title, description, action }) {
  return (
    <div className="page-title">
      <div className="page-title-copy">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="page-title-actions">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'blue', onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button', onClick } : {})}
      className={`stat-card ${onClick ? 'stat-card-interactive' : ''}`}
    >
      <div className="stat-card-top">
        <span className="stat-label">{label}</span>
        <div className={`stat-icon ${tone}`} aria-hidden="true">
          <Icon size={18} />
        </div>
      </div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </Tag>
  );
}

// Modal nativo <dialog> accesible con soporte declarativo closedby="any" y fallback para navegadores sin closedBy
export function Modal({ title, subtitle, size = 'md', onClose, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    dialog.addEventListener('close', handleClose);

    // Fallback para navegadores que aún no soportan el atributo closedby="any"
    let handleBackdropClick = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      handleBackdropClick = (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (isDialogContent) return;
        dialog.close();
      };
      dialog.addEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (handleBackdropClick) {
        dialog.removeEventListener('click', handleBackdropClick);
      }
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      {...{ closedby: 'any' }}
      aria-labelledby={titleId}
      className={`native-dialog dialog-${size}`}
    >
      <div className="modal-head">
        <div>
          <h1 id={titleId} className="modal-heading">
            {title}
          </h1>
          {subtitle && <p className="modal-subtitle">{subtitle}</p>}
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => dialogRef.current?.close()}
          aria-label="Cerrar ventana"
        >
          <X size={18} />
        </button>
      </div>
      <div className="modal-content">{children}</div>
    </dialog>
  );
}
