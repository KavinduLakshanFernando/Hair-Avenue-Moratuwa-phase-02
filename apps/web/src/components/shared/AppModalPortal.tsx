import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';

export interface AppModalPortalProps {
  /** When false, nothing is rendered and body scroll is restored. */
  isOpen: boolean;
  children: React.ReactNode;
}

/**
 * Renders modal chrome into `document.body` via Radix `DialogPortal`, escaping the
 * app shell stacking context (header z-30 above `<main>` descendants).
 */
export const AppModalPortal: React.FC<AppModalPortalProps> = ({ isOpen, children }) => (
  <DialogPrimitive.Root open={isOpen} modal={isOpen}>
    {isOpen ? <DialogPrimitive.Portal>{children}</DialogPrimitive.Portal> : null}
  </DialogPrimitive.Root>
);

/** Use on nested modals opened above another portaled dialog. */
export const APP_MODAL_Z_NESTED = 'z-[210]';