import * as React from 'react';
import { cn } from '@/lib/utils';
import { POS_TERMINAL_VIEWPORT } from '../types/posTerminal';

export const POSTerminalShell: React.FC<{
  children: React.ReactNode;
  className?: string;
  /** Cashier terminal: edge-to-edge, no gray frame or 1366px cap */
  fullBleed?: boolean;
}> = ({ children, className, fullBleed = false }) => (
  <div
    className={cn(
      'flex h-full min-h-0 w-full flex-col overflow-hidden',
      fullBleed
        ? 'rounded-none bg-[#FBF7FA] dark:bg-[#120A14] p-0'
        : 'rounded-2xl bg-[#F3F4F6] dark:bg-[#180E1B] p-1.5 sm:p-2',
      className,
    )}
    data-pos-terminal
    data-pos-terminal-viewport={`${POS_TERMINAL_VIEWPORT.width}x${POS_TERMINAL_VIEWPORT.height}`}
    data-pos-terminal-full-bleed={fullBleed ? 'true' : undefined}
  >
    <div
      className={cn(
        'flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden',
        fullBleed
          ? 'max-w-none px-2 pb-2 pt-1.5 sm:px-3 min-[1366px]:px-4 min-[1366px]:pb-2.5'
          : 'mx-auto max-w-[1366px]',
      )}
    >
      {children}
    </div>
  </div>
);