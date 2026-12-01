import * as React from 'react';
import { User, Mail, Shield, KeyRound, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { useAuth } from '@/features/auth/context/AuthContext';
import { ChangePasswordDialog } from './ChangePasswordDialog';

interface UserProfileDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserProfileDialog: React.FC<UserProfileDialogProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const [isChangePasswordOpen, setIsChangePasswordOpen] = React.useState(false);

  if (!isOpen || !user) return null;

  return (
    <>
      <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
        <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#70204F] text-white font-bold text-sm shadow-xs">
                {user.fullName
                  ? user.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()
                  : <User size={20} />}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 leading-tight">{user.fullName}</h2>
                <p className="text-xs text-slate-500">@{user.username}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-4 space-y-3.5">
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <Mail size={16} className="text-slate-400 shrink-0" />
              <div className="text-xs">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Email</span>
                <span className="font-medium text-slate-800">{user.email}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <Shield size={16} className="text-[#70204F] shrink-0" />
              <div className="text-xs">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Assigned Roles</span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {user.roles && user.roles.length > 0 ? (
                    user.roles.map((r) => (
                      <span
                        key={r}
                        className="rounded-full bg-[#F6EAF2] text-[#70204F] border border-[#EBDDE8] px-2 py-0.5 text-[10px] font-bold"
                      >
                        {r.replace(/_/g, ' ')}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500">Staff Account</span>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsChangePasswordOpen(true)}
                className="w-full justify-center gap-2 rounded-xl border-[#EBDDE8] hover:bg-[#F6EAF2] text-[#70204F] font-semibold text-xs h-9"
              >
                <KeyRound size={15} />
                <span>Change Password</span>
              </Button>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="rounded-xl border-slate-200 text-xs px-4"
            >
              Close
            </Button>
          </div>
        </div>
      </div>
      </AppModalPortal>

      <ChangePasswordDialog
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </>
  );
};

