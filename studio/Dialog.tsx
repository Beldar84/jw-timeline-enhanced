import React, { useEffect, useId, useRef } from 'react';

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  wide?: boolean;
  /** false impide cerrar pulsando fuera (p. ej. durante la publicación) */
  dismissible?: boolean;
  children: React.ReactNode;
}

// <dialog> modal nativo: foco atrapado, Esc y cierre al pulsar el fondo
// (closedby="any" y, en Safari, el mismo comportamiento con un listener).
const Dialog: React.FC<DialogProps> = ({ open, title, onClose, wide = false, dismissible = true, children }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !dismissible || 'closedBy' in HTMLDialogElement.prototype) return;
    const onClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside = rect.top <= event.clientY && event.clientY <= rect.bottom
        && rect.left <= event.clientX && event.clientX <= rect.right;
      if (!inside) dialog.close();
    };
    dialog.addEventListener('click', onClick);
    return () => dialog.removeEventListener('click', onClick);
  }, [dismissible]);

  return (
    <dialog
      ref={ref}
      className={`dialog${wide ? ' dialog--wide' : ''}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => { if (!dismissible) event.preventDefault(); }}
      {...({ closedby: dismissible ? 'any' : 'none' } as Record<string, string>)}
    >
      <header className="dialog__header">
        <h2 id={titleId}>{title}</h2>
        {dismissible && (
          <button type="button" className="icon-button" aria-label="Cerrar" onClick={() => ref.current?.close()}>×</button>
        )}
      </header>
      <div className="dialog__body">{open && children}</div>
    </dialog>
  );
};

export default Dialog;
