import * as React from 'react';
import { AlertTriangle, HelpCircle, Loader2, X } from 'lucide-react';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { Button } from '@/components/ui/button';

export type AppConfirmVariant = 'danger' | 'warning' | 'default';

export interface AppConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: AppConfirmVariant;
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

const variantStyles: Record<
  AppConfirmVariant,
  { icon: typeof AlertTriangle; iconWrap: string; iconColor: string; confirm: string }
> = {
  danger: {
    icon: AlertTriangle,
    iconWrap: 'bg-rose-50 border-rose-100',
    iconColor: 'text-rose-600',
    confirm: 'bg-rose-600 hover:bg-rose-700 text-white',
  },
  warning: {
    icon: AlertTriangle,
    iconWrap: 'bg-amber-50 border-amber-100',
    iconColor: 'text-amber-600',
    confirm: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  default: {
    icon: HelpCircle,
    iconWrap: 'bg-[#F6EAF2] border-[#F3E8EE]',
    iconColor: 'text-[#70204F]',
    confirm: 'bg-[#70204F] hover:bg-[#5C1A41] text-white',
  },
};

export const AppConfirmDialog: React.FC<AppConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  const styles = variantStyles[variant];
  const Icon = styles.icon;

  return (
    <AppModalPortal isOpen={isOpen}>
      <div
        className="fixed inset-0 z-[250] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="app-confirm-title"
        aria-describedby={description ? 'app-confirm-desc' : undefined}
      >
        <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="p-6 pt-7">
            <div
              className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border ${styles.iconWrap}`}
            >
              <Icon className={`h-6 w-6 ${styles.iconColor}`} />
            </div>
            <h2 id="app-confirm-title" className="text-center text-base font-bold text-slate-900">
              {title}
            </h2>
            {description ? (
              <p id="app-confirm-desc" className="mt-2 text-center text-xs leading-relaxed text-slate-600">
                {description}
              </p>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isLoading}
                className="rounded-xl text-xs h-10"
              >
                {cancelLabel}
              </Button>
              <Button
                type="button"
                onClick={() => void onConfirm()}
                disabled={isLoading}
                className={`rounded-xl text-xs h-10 gap-1.5 ${styles.confirm}`}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Working...
                  </>
                ) : (
                  confirmLabel
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </AppModalPortal>
  );
};