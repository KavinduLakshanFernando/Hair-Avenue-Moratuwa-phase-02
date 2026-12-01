import * as React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Delete,
  ShieldCheck,
  ArrowRight,
  Smartphone,
  RotateCcw,
  UserPlus,
  PhoneCall,
  HeartHandshake,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  clearDeviceInfo,
  getStoredDeviceInfo,
  identifyCustomer,
  isDeviceUnauthorizedError,
  pairDevice,
  registerCustomerFromDisplay,
  saveDeviceInfo,
  validateStoredDevice,
  type DevicePairingInfo,
  getFriendlyApiError,
} from '../services/customerDisplayApi';
import { createClientRequestId, validateCustomerPhoneInput } from '../services/phoneValidation';

type Screen = 'PAIRING' | 'KEYPAD' | 'REGISTER' | 'THANK_YOU';

export const CustomerDisplayPage: React.FC = () => {
  const [deviceInfo, setDeviceInfo] = React.useState<DevicePairingInfo | null>(getStoredDeviceInfo);
  const [screen, setScreen] = React.useState<Screen>(deviceInfo ? 'KEYPAD' : 'PAIRING');
  const [pairingCode, setPairingCode] = React.useState('');
  const [pairingError, setPairingError] = React.useState<string | null>(null);
  const [isPairingLoading, setIsPairingLoading] = React.useState(false);

  const [phoneNumber, setPhoneNumber] = React.useState('');
  const [fullName, setFullName] = React.useState('');
  const [birthDate, setBirthDate] = React.useState('');
  const [entryError, setEntryError] = React.useState<string | null>(null);
  const [feedbackText, setFeedbackText] = React.useState<string | null>(null);
  const [thankYouMessage, setThankYouMessage] = React.useState<string>('Thank you! Your visit is being prepared.');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const resetToKeypad = React.useCallback(() => {
    setScreen('KEYPAD');
    setPhoneNumber('');
    setFullName('');
    setBirthDate('');
    setEntryError(null);
    setFeedbackText(null);
    setIsSubmitting(false);
  }, []);

  const redirectToPairing = React.useCallback((message: string) => {
    clearDeviceInfo();
    setDeviceInfo(null);
    setScreen('PAIRING');
    setPairingCode('');
    setPairingError(message);
    resetToKeypad();
  }, [resetToKeypad]);

  React.useEffect(() => {
    const stored = getStoredDeviceInfo();
    if (!stored) return;

    let cancelled = false;
    void (async () => {
      try {
        const refreshed = await validateStoredDevice(stored);
        if (cancelled) return;
        saveDeviceInfo(refreshed);
        setDeviceInfo(refreshed);
        setScreen('KEYPAD');
      } catch (err: unknown) {
        if (cancelled) return;
        if (isDeviceUnauthorizedError(err)) {
          redirectToPairing(
            'This screen is no longer connected to the POS. Enter a new pairing code from the cashier.',
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [redirectToPairing]);

  const handlePair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pairingCode.trim().length !== 6) {
      setPairingError('Enter the 6-digit code from the cashier POS.');
      return;
    }
    setIsPairingLoading(true);
    setPairingError(null);
    try {
      const paired = await pairDevice(pairingCode.trim(), navigator.userAgent.slice(0, 80));
      saveDeviceInfo(paired);
      setDeviceInfo(paired);
      setScreen('KEYPAD');
      setPairingCode('');
    } catch (err: unknown) {
      setPairingError(getFriendlyApiError(err, 'Pairing failed. Check the code and try again.'));
    } finally {
      setIsPairingLoading(false);
    }
  };

  const handleIdentify = async () => {
    if (!deviceInfo || isSubmitting) return;
    const validation = validateCustomerPhoneInput(phoneNumber);
    if (!validation.valid) {
      setEntryError(validation.error || 'Invalid phone number');
      return;
    }

    setIsSubmitting(true);
    setEntryError(null);
    setFeedbackText('Checking your number...');

    try {
      const requestId = createClientRequestId();
      const result = await identifyCustomer(deviceInfo, validation.digits, requestId);

      if (result.outcome === 'not_found') {
        setScreen('REGISTER');
        setFullName('');
        setBirthDate('');
        setFeedbackText(null);
        setIsSubmitting(false);
        return;
      }

      setThankYouMessage(result.message || 'Thank you! Your visit is being prepared.');
      setScreen('THANK_YOU');
    } catch (err: unknown) {
      if (isDeviceUnauthorizedError(err)) {
        redirectToPairing(
          'This screen is no longer connected to the POS. Enter a new pairing code from the cashier.',
        );
        return;
      }
      setEntryError(getFriendlyApiError(err, 'Could not verify your number. Please try again.'));
      setFeedbackText(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceInfo || isSubmitting) return;

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setEntryError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!birthDate) {
      setEntryError('Enter your date of birth.');
      return;
    }

    setIsSubmitting(true);
    setEntryError(null);
    setFeedbackText('Saving your details...');

    try {
      const requestId = createClientRequestId();
      const result = await registerCustomerFromDisplay(deviceInfo, {
        phoneNumber,
        fullName: trimmedName,
        birthDate,
        consentAccepted: true,
        requestId,
      });
      setThankYouMessage(result.message || 'Registration successful. Welcome to Hair Avenue!');
      setScreen('THANK_YOU');
    } catch (err: unknown) {
      if (isDeviceUnauthorizedError(err)) {
        redirectToPairing(
          'This screen is no longer connected to the POS. Enter a new pairing code from the cashier.',
        );
        return;
      }
      setEntryError(getFriendlyApiError(err, 'Registration failed. Please try again.'));
      setFeedbackText(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatPhoneDisplay = (num: string) => {
    if (num.length <= 3) return num;
    if (num.length <= 6) return `${num.slice(0, 3)} ${num.slice(3)}`;
    return `${num.slice(0, 3)} ${num.slice(3, 6)} ${num.slice(6)}`;
  };

  return (
    <div className="h-screen w-screen max-h-screen bg-[#1E0F1C] text-white flex flex-col justify-between select-none font-sans overflow-hidden">
      {/* Top Header */}
      <header className="px-5 py-2.5 flex items-center justify-between border-b border-white/10 bg-black/25 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-white border border-white/20 flex items-center justify-center shadow-xs overflow-hidden p-0.5">
            <img
              src="/hair-avanue-logo.png"
              alt="Hair Avanue"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-wider uppercase leading-tight">Hair Avanue</h1>
            <p className="text-[9px] text-pink-200/70 uppercase tracking-widest leading-none">Customer Check-In</p>
          </div>
        </div>

        {screen !== 'PAIRING' && deviceInfo && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-pink-200/90 text-[11px]">
            <ShieldCheck size={13} className="text-emerald-400" />
            <span>{deviceInfo.counterName} • Secure check-in</span>
            <button
              type="button"
              onClick={() => redirectToPairing('Enter a new pairing code from the cashier POS.')}
              title="Re-pair"
              className="hover:text-white transition-colors"
            >
              <RotateCcw size={11} className="text-white/40 hover:text-white" />
            </button>
          </div>
        )}
      </header>

      {/* Main Content Area - Optimized for 1366x768 (no overflow, touch-friendly) */}
      <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-4 min-h-0 overflow-y-auto">
        {screen === 'PAIRING' && (
          <div className="w-full max-w-sm bg-white/5 border border-white/10 rounded-3xl p-5 text-center shadow-2xl animate-in fade-in duration-200">
            <Smartphone className="mx-auto mb-2 text-pink-200" size={28} />
            <h2 className="text-lg font-bold mb-1">Pair Customer Screen</h2>
            <p className="text-xs text-pink-200/70 mb-3">Enter the 6-digit code from the cashier POS (one-time setup).</p>
            <form onSubmit={handlePair} className="space-y-3">
              <input
                value={pairingCode}
                onChange={(e) => setPairingCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                maxLength={6}
                placeholder="000 000"
                className="w-full text-center text-2xl font-mono tracking-widest py-2 rounded-2xl bg-black/40 border border-pink-300/30 text-white focus:outline-none focus:border-pink-400"
              />
              {pairingError && (
                <p className="text-xs text-rose-300 flex items-center gap-1 justify-center">
                  <AlertCircle size={13} /> {pairingError}
                </p>
              )}
              <Button
                type="submit"
                disabled={isPairingLoading || pairingCode.length !== 6}
                className="w-full h-11 bg-[#70204F] hover:bg-[#8D2B66] text-white rounded-xl text-sm font-bold shadow-md"
              >
                {isPairingLoading ? 'Pairing...' : 'Connect to POS'}
                <ArrowRight size={15} />
              </Button>
            </form>
          </div>
        )}

        {screen === 'KEYPAD' && (
          <KeypadPanel
            phoneNumber={phoneNumber}
            entryError={entryError}
            feedbackText={feedbackText}
            isSubmitting={isSubmitting}
            onKey={(v: string) => !isSubmitting && setPhoneNumber((p) => (p.length >= 12 ? p : p + v))}
            onBackspace={() => !isSubmitting && setPhoneNumber((p) => p.slice(0, -1))}
            onClear={() => !isSubmitting && setPhoneNumber('')}
            onSubmit={() => void handleIdentify()}
            formatPhoneDisplay={formatPhoneDisplay}
          />
        )}

        {screen === 'REGISTER' && (
          <RegistrationPanel
            phoneNumber={phoneNumber}
            fullName={fullName}
            birthDate={birthDate}
            entryError={entryError}
            feedbackText={feedbackText}
            isSubmitting={isSubmitting}
            formatPhoneDisplay={formatPhoneDisplay}
            onFullNameChange={setFullName}
            onBirthDateChange={setBirthDate}
            onBack={() => {
              setScreen('KEYPAD');
              setEntryError(null);
              setFeedbackText(null);
            }}
            onSubmit={handleRegister}
          />
        )}

        {screen === 'THANK_YOU' && (
          <ThankYouPanel
            message={thankYouMessage}
            onEnterNewNumber={resetToKeypad}
          />
        )}
      </main>
    </div>
  );
};

/* -------------------------------------------------------------
 * 1. KEYPAD PANEL (Touch keypad optimized for 1366x768 screens)
 * ------------------------------------------------------------- */
function KeypadPanel(props: {
  phoneNumber: string;
  entryError: string | null;
  feedbackText: string | null;
  isSubmitting: boolean;
  onKey: (v: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onSubmit: () => void;
  formatPhoneDisplay: (n: string) => string;
}) {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="w-full max-w-sm bg-white/5 border border-white/10 rounded-3xl p-4 sm:p-5 shadow-2xl animate-in fade-in duration-150">
      <h2 className="text-base sm:text-lg font-bold text-center mb-2.5">Enter Your Mobile Number</h2>

      {/* Number Display Box */}
      <div className="bg-black/50 border border-white/10 rounded-2xl p-2.5 mb-2.5 text-center text-xl sm:text-2xl font-mono tracking-widest min-h-[46px] flex items-center justify-center">
        {props.phoneNumber ? (
          <span className="text-pink-100 font-extrabold">{props.formatPhoneDisplay(props.phoneNumber)}</span>
        ) : (
          <span className="text-white/20 font-medium">07X XXX XXXX</span>
        )}
      </div>

      {props.entryError && (
        <p className="text-xs text-rose-300 text-center mb-2 flex items-center justify-center gap-1">
          <AlertCircle size={13} /> {props.entryError}
        </p>
      )}
      {props.feedbackText && (
        <p className="text-xs text-emerald-300 text-center mb-2 flex items-center justify-center gap-1 font-semibold">
          <CheckCircle2 size={13} /> {props.feedbackText}
        </p>
      )}

      {/* 3x4 Touch Keypad */}
      <div className="grid grid-cols-3 gap-2 mb-2.5">
        {digits.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => props.onKey(d)}
            className="h-11 sm:h-12 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-lg sm:text-xl font-bold transition-all border border-white/5 touch-manipulation"
          >
            {d}
          </button>
        ))}

        <button
          type="button"
          onClick={props.onClear}
          className="h-11 sm:h-12 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 active:bg-rose-500/40 text-xs font-bold text-rose-300 transition-all border border-rose-500/20 touch-manipulation"
        >
          Clear
        </button>

        <button
          type="button"
          onClick={() => props.onKey('0')}
          className="h-11 sm:h-12 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-lg sm:text-xl font-bold transition-all border border-white/5 touch-manipulation"
        >
          0
        </button>

        <button
          type="button"
          onClick={props.onBackspace}
          className="h-11 sm:h-12 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 flex justify-center items-center transition-all border border-white/5 touch-manipulation text-white/80"
          aria-label="Backspace"
        >
          <Delete size={19} />
        </button>
      </div>

      <Button
        type="button"
        onClick={props.onSubmit}
        disabled={props.isSubmitting || props.phoneNumber.length < 9}
        className="w-full h-11 bg-[#70204F] hover:bg-[#8D2B66] text-white rounded-xl text-sm font-bold shadow-md gap-1.5 transition-all"
      >
        {props.isSubmitting ? 'Please wait...' : 'Confirm'}
        <CheckCircle2 size={16} />
      </Button>
    </div>
  );
}

/* -------------------------------------------------------------
 * 2. REGISTRATION PANEL (Without Agree Checkbox, Compact 1366x768)
 * ------------------------------------------------------------- */
function RegistrationPanel(props: {
  phoneNumber: string;
  fullName: string;
  birthDate: string;
  entryError: string | null;
  feedbackText: string | null;
  isSubmitting: boolean;
  formatPhoneDisplay: (n: string) => string;
  onFullNameChange: (v: string) => void;
  onBirthDateChange: (v: string) => void;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <div className="w-full max-w-sm bg-white/5 border border-white/10 rounded-3xl p-4 sm:p-5 shadow-2xl animate-in fade-in duration-150">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-8 w-8 rounded-xl bg-pink-500/20 text-pink-200 flex items-center justify-center">
          <UserPlus size={18} />
        </div>
        <div>
          <h2 className="text-base font-bold leading-tight">New Customer Registration</h2>
          <p className="text-[10px] text-pink-200/70">Create your client profile</p>
        </div>
      </div>

      <div className="mb-2.5">
        <label className="text-[11px] font-semibold text-pink-200/80 block mb-1">Mobile Number</label>
        <div className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-center text-base font-mono font-bold tracking-widest text-pink-100">
          {props.formatPhoneDisplay(props.phoneNumber)}
        </div>
      </div>

      <form onSubmit={props.onSubmit} className="space-y-2.5">
        <div>
          <label className="text-[11px] font-semibold text-pink-200/80 block mb-1">Full Name</label>
          <input
            value={props.fullName}
            onChange={(e) => props.onFullNameChange(e.target.value)}
            maxLength={100}
            className="w-full rounded-xl bg-black/40 border border-pink-300/30 px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-pink-400"
            placeholder="Your full name"
            disabled={props.isSubmitting}
            autoFocus
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-pink-200/80 block mb-1">Date of Birth</label>
          <input
            type="date"
            value={props.birthDate}
            onChange={(e) => props.onBirthDateChange(e.target.value)}
            className="w-full rounded-xl bg-black/40 border border-pink-300/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-400"
            disabled={props.isSubmitting}
          />
        </div>

        {props.entryError && (
          <p className="text-xs text-rose-300 flex items-center gap-1">
            <AlertCircle size={13} /> {props.entryError}
          </p>
        )}
        {props.feedbackText && (
          <p className="text-xs text-emerald-300 flex items-center gap-1 font-semibold">
            <CheckCircle2 size={13} /> {props.feedbackText}
          </p>
        )}

        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1 h-10 border-white/20 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-semibold"
            onClick={props.onBack}
            disabled={props.isSubmitting}
          >
            Back
          </Button>
          <Button
            type="submit"
            className="flex-1 h-10 bg-[#70204F] hover:bg-[#8D2B66] text-white rounded-xl text-xs font-bold shadow-md"
            disabled={props.isSubmitting}
          >
            {props.isSubmitting ? 'Saving...' : 'Save & Check-In'}
          </Button>
        </div>
      </form>
    </div>
  );
}

/* -------------------------------------------------------------
 * 3. THANK YOU PANEL (Appears after check-in, includes 'Enter the Number' button)
 * ------------------------------------------------------------- */
function ThankYouPanel(props: {
  message: string;
  onEnterNewNumber: () => void;
}) {
  return (
    <div className="w-full max-w-sm bg-white/5 border border-white/10 rounded-3xl p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
      <div className="mx-auto w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center mb-3.5 shadow-lg">
        <HeartHandshake size={30} />
      </div>

      <h2 className="text-xl font-extrabold text-white mb-1.5">Thank You!</h2>
      <p className="text-xs sm:text-sm text-pink-200/90 leading-relaxed mb-6 px-2">
        {props.message}
      </p>

      <Button
        type="button"
        onClick={props.onEnterNewNumber}
        className="w-full h-11 bg-gradient-to-r from-[#70204F] to-[#8D2B66] hover:opacity-95 text-white rounded-xl text-xs font-extrabold shadow-md gap-2 tracking-wide uppercase"
      >
        <PhoneCall size={15} />
        <span>Enter the Number</span>
      </Button>
    </div>
  );
}
