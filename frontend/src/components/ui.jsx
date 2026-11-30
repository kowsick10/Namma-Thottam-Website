import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { statusColor, statusLabel } from '../utils/format';

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin text-leaf-600 ${className}`} aria-label="Loading" />;
}

export function PageLoader({ label = 'Loading fresh goodness...' }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-earth-500">
      <Spinner className="h-8 w-8" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton rounded-xl ${className}`} />;
}

export function ProductCardSkeleton() {
  return (
    <div className="card w-full p-3">
      <Skeleton className="aspect-square w-full" />
      <Skeleton className="mt-3 h-3 w-3/4" />
      <Skeleton className="mt-2 h-3 w-1/2" />
      <Skeleton className="mt-4 h-8 w-full" />
    </div>
  );
}

export function EmptyState({ icon = '🌱', title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-earth-200 bg-white px-6 py-14 text-center">
      <div className="text-5xl">{icon}</div>
      <h3 className="mt-4 text-lg font-bold">{title}</h3>
      {message && <p className="mt-1 max-w-md text-sm text-earth-500">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <EmptyState
      icon="🍂"
      title="Oops! Something went wrong"
      message={message}
      action={onRetry && <button className="btn-primary" onClick={onRetry}>Try again</button>}
    />
  );
}

export function StatusBadge({ status }) {
  return <span className={`chip ${statusColor(status)}`}>{statusLabel(status)}</span>;
}

export function Modal({ open, onClose, title, children, size = 'max-w-lg', footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  // Portal to <body>: a parent with backdrop-filter/transform (e.g. the sticky header) would otherwise
  // become the containing block for this fixed overlay and clip the dialog.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[92vh] w-full ${size} flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-earth-100 px-5 py-4">
          <h3 className="text-base font-bold">{title}</h3>
          <button className="rounded-full p-1.5 text-earth-500 hover:bg-earth-100" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-earth-100 bg-earth-50 px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="max-w-md"
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={busy}>
            {busy && <Spinner className="h-4 w-4 text-white" />} {confirmLabel}
          </button>
        </div>
      }
    >
      <p className="text-sm text-earth-600">{message}</p>
    </Modal>
  );
}

export function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-2 text-sm">
      <button className="btn-ghost px-2" disabled={page === 0} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="text-earth-600">
        Page <b>{page + 1}</b> of {totalPages}
      </span>
      <button className="btn-ghost px-2" disabled={page + 1 >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Field({ label, error, children, hint }) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-earth-400">{hint}</span>}
      {error && <span className="field-error block">{error}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-earth-700">
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-5 w-9 rounded-full bg-earth-200 transition peer-checked:bg-leaf-600" />
        <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
      {label}
    </label>
  );
}
