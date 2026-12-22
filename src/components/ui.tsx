"use client";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { X, type Icon } from "@/icons";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { label: string; icon: Icon; size?: number; danger?: boolean }

/** Icon-only button: the label is both the accessible name and the tooltip. */
export function IconButton({ label, icon: Ic, size = 18, danger, className = "", ...rest }: IconButtonProps) {
  return (
    <button type="button" aria-label={label} data-tooltip={label} data-danger={danger || undefined} className={`pr-icon-btn tip ${className}`} {...rest}>
      <Ic size={size} />
    </button>
  );
}

/** Native modal dialog: focus stays inside, Escape closes it, focus returns afterwards. */
export function Dialog({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const back = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    return () => { el.close(); back?.focus?.(); };
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="dialog-inner">
        <header className="dialog-head">
          <h2 id={id}>{title}</h2>
          <IconButton label="Close" icon={X} onClick={onClose} />
        </header>
        <div className="dialog-body" tabIndex={0} role="group" aria-labelledby={id}>{children}</div>
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}
