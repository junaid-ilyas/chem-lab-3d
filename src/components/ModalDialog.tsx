import React, { useEffect, useRef, useState } from 'react';

interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Shared top-layer modal wrapper backed by native <dialog>.
 * Keeps <dialog> mounted so @starting-style and allow-discrete CSS transitions
 * play smoothly on open and close, while providing focus trapping, Esc sync,
 * and closedby="any" light-dismiss with a bounding-box fallback.
 */
export const ModalDialog: React.FC<ModalDialogProps> = ({
  isOpen,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  className = 'w-[calc(100vw-2rem)] max-w-2xl',
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  // Keep modal children mounted during the closing CSS transition so content doesn't pop out early.
  const [keepMounted, setKeepMounted] = useState(isOpen);
  if (isOpen && !keepMounted) {
    setKeepMounted(true);
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.setAttribute('closedby', 'any');

    const handleCancel = (event: Event) => {
      event.preventDefault();
      onCloseRef.current();
    };

    const handleClose = () => {
      if (isOpenRef.current) {
        onCloseRef.current();
      }
    };

    // Fallback light-dismiss when native closedby="any" is unsupported (e.g. Safari)
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleClick = (event: MouseEvent) => {
      if (supportsClosedBy || event.target !== dialog || !dialog.open) return;
      const rect = dialog.getBoundingClientRect();
      const insideContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!insideContent) {
        onCloseRef.current();
      }
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('click', handleClick);

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleClick);
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
      return undefined;
    }

    if (dialog.open) {
      dialog.close();
    }

    if (!keepMounted) return undefined;

    let finished = false;
    const finishClose = () => {
      if (finished) return;
      finished = true;
      setKeepMounted(false);
    };

    const handleTransitionEnd = (event: TransitionEvent) => {
      if (event.target === dialog) {
        finishClose();
      }
    };

    dialog.addEventListener('transitionend', handleTransitionEnd);
    const fallbackTimer = window.setTimeout(finishClose, 240);

    return () => {
      dialog.removeEventListener('transitionend', handleTransitionEnd);
      window.clearTimeout(fallbackTimer);
    };
  }, [isOpen, keepMounted]);

  const showContent = isOpen || keepMounted;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      className={`chemlab-dialog ${className}`}
    >
      {showContent ? children : null}
    </dialog>
  );
};
