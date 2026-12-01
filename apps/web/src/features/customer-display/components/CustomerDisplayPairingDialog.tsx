import * as React from 'react';
import { Tablet, X, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { generatePairingCode } from '../services/customerDisplayApi';

interface Props {
  counterId: string;
  counterName: string;
  isOpen: boolean;
  isDisplayConnected: boolean;
  onClose: () => void;
}

export const CustomerDisplayPairingDialog: React.FC<Props> = ({
  counterId,
  counterName,
  isOpen,
  isDisplayConnected,
  onClose,
}) => {
  const [pairingCode, setPairingCode] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const loadCode = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await generatePairingCode(counterId, counterName);
      const data = res as { pairingCode: string };
      setPairingCode(data.pairingCode);
    } finally {
      setLoading(false);
    }
  }, [counterId, counterName]);

  React.useEffect(() => {
    if (isOpen) void loadCode();
  }, [isOpen, loadCode]);

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] bg-black/50 flex items-center justify-center p-4 overscroll-contain">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#EBDDE8] overflow-hidden">
        <div className="p-4 bg-gradient-to-r from-[#4B173C] to-[#70204F] text-white flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Tablet size={18} />
            <span className="font-bold text-sm">Customer Display Pairing</span>
          </div>
          <button type="button" onClick={onClose} className="text-pink-200 hover:text-white"><X size={16} /></button>
        </div>
        <div className="p-6 text-center space-y-4">
          <p className="text-xs text-stone-500">
            Open <span className="font-mono">/customer-display</span> in the <strong>other Chrome profile</strong> and enter this code once.
          </p>
          <div className="text-4xl font-mono font-black tracking-widest text-[#70204F] py-2">
            {loading ? <Loader2 className="mx-auto animate-spin" size={28} /> : pairingCode || '------'}
          </div>
          <div className="flex items-center justify-between text-xs p-3 rounded-xl border bg-stone-50">
            <span>{isDisplayConnected ? 'Customer screen online' : 'Customer screen offline'}</span>
            <Button size="sm" variant="outline" onClick={() => void loadCode()} disabled={loading} className="h-7 text-xs gap-1">
              <RotateCcw size={12} /> New Code
            </Button>
          </div>
          <Button onClick={onClose} className="w-full bg-[#70204F] hover:bg-[#5C1B42] text-white">Close</Button>
        </div>
      </div>
    </div>
    </AppModalPortal>
  );
};