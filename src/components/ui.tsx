"use client";
import { useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode, type RefObject } from "react";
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

/** Opens a native modal, and gives focus back when it goes. A layout effect, so that whatever
 *  replaces the dialog (a new note, another dialog) takes the focus after it was given back. */
export function useModal(ref: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const back = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    el.querySelector<HTMLElement>("[data-first-focus]")?.focus();
    return () => { el.close(); back?.focus?.(); };
  }, [ref]);
}

/** Native modal dialog: focus stays inside, Escape closes it, focus returns afterwards. */
export function Dialog({ title, note, className = "", bare, onClose, children, footer }: { title: string; note?: string; className?: string; /** The children bring their own scrolling area. */ bare?: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useModal(ref);
  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="dialog-inner">
        <div className="dialog-head">
          <div><h2 id={id}>{title}</h2>{note && <p>{note}</p>}</div>
          <IconButton label="Close" icon={X} onClick={onClose} />
        </div>
        {bare ? children : <div className="dialog-body" tabIndex={0} role="group" aria-labelledby={id}>{children}</div>}
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </dialog>
  );
}

/** Asks before something big. Cancel has the focus, and the button says what will happen. */
export function Confirm({ title, children, action, extra, onConfirm, onClose }: { title: string; children: ReactNode; action: string; extra?: ReactNode; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog title={title} className="dialog-small" onClose={onClose} footer={<>
      {extra}
      <button type="button" className="btn" data-first-focus onClick={onClose}>Cancel</button>
      <button type="button" className="btn btn-danger" onClick={onConfirm}>{action}</button>
    </>}>{children}</Dialog>
  );
}
