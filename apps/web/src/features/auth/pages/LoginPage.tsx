import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, Lock, User, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { loginSchema, LoginFormData } from '../schemas/login.schema';
import { useAuth } from '@/features/auth/context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const LoginPage: React.FC = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [showPassword, setShowPassword] = React.useState(false);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';

  React.useEffect(() => {
    if (isAuthenticated) {
      const isCashier = user?.roles?.includes('CASHIER') && !user?.roles?.includes('ADMIN');
      const target = from === '/' && isCashier ? '/pos' : from;
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, navigate, from, user]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  const handleQuickFill = (role: 'ADMIN' | 'CASHIER') => {
    if (role === 'ADMIN') {
      setValue('username', 'admin', { shouldValidate: true });
      setValue('password', 'Admin@1234', { shouldValidate: true });
    } else {
      setValue('username', 'kavindu', { shouldValidate: true });
      setValue('password', 'Kavindu009', { shouldValidate: true });
    }
    setErrorMessage(null);
  };

  const onSubmit = async (data: LoginFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const loggedInUser = await login(data.username, data.password);
      const isCashier = loggedInUser?.roles?.includes('CASHIER') && !loggedInUser?.roles?.includes('ADMIN');
      const target = from === '/' && isCashier ? '/pos' : from;
      navigate(target, { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Invalid credentials. Please verify your login.');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#FAF7F2] via-[#FAF4EB] to-[#F1E8DC] p-4 relative overflow-hidden">
      {/* Decorative Warm Gold Ambient Lines */}
      <div className="absolute top-0 right-0 pointer-events-none opacity-20 text-[#C59B51]">
        <svg width="350" height="350" viewBox="0 0 300 300" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="200" cy="100" r="140" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="230" cy="80" r="180" stroke="currentColor" strokeWidth="1" />
        </svg>
      </div>

      <Card className="w-full max-w-md rounded-3xl border border-[#EFE8DD] bg-white/95 backdrop-blur-md shadow-[0_8px_30px_rgb(197,155,81,0.08)] relative z-10">
        <CardHeader className="space-y-2 text-center pb-6">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-white border border-[#EFE8DD] shadow-sm overflow-hidden p-1.5">
            <img
              src="/hair-avanue-logo.png"
              alt="Hair Avanue"
              className="h-full w-full object-contain"
            />
          </div>
          <CardTitle className="text-2xl font-extrabold tracking-tight text-stone-900 font-sans">
            Hair Avanue
          </CardTitle>
          <CardDescription className="text-xs font-medium text-stone-500 uppercase tracking-widest">
            Hair &amp; Beauty Unisex Salon
          </CardDescription>
        </CardHeader>
        <CardContent>
          {errorMessage && (
            <div
              className="mb-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
              role="alert"
            >
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="username"
                className="text-xs font-bold uppercase tracking-wider text-stone-700"
              >
                Username or Email
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-stone-400">
                  <User size={16} />
                </div>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Enter username or email"
                  className="w-full rounded-xl border border-[#E5DAC8] bg-[#FAF7F2]/50 py-2.5 pl-10 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#70204F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#70204F] transition-all"
                  {...register('username')}
                />
              </div>
              {errors.username && (
                <p className="text-xs text-rose-600 font-medium">{errors.username.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="text-xs font-bold uppercase tracking-wider text-stone-700"
              >
                Password
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-stone-400">
                  <Lock size={16} />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-[#E5DAC8] bg-[#FAF7F2]/50 py-2.5 pl-10 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#70204F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#70204F] transition-all"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-stone-400 transition-colors hover:text-stone-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-rose-600 font-medium">{errors.password.message}</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 rounded-xl bg-[#70204F] hover:bg-[#5C1B42] text-white font-bold text-sm shadow-sm transition-all"
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          {/* Quick Demo Access Shortcuts */}
          <div className="mt-5 pt-4 border-t border-[#EFE8DD] space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 uppercase tracking-wider">
              <span>Quick Login Shortcuts</span>
              <span className="text-[10px] text-stone-400 font-normal">Auto-fill credentials</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleQuickFill('ADMIN')}
                className="rounded-xl border-[#E5DAC8] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-stone-700 h-9 transition-colors"
              >
                <ShieldCheck size={14} className="mr-1.5 text-[#70204F]" />
                Admin
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleQuickFill('CASHIER')}
                className="rounded-xl border-[#E5DAC8] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-stone-700 h-9 transition-colors"
              >
                <User size={14} className="mr-1.5 text-[#C59B51]" />
                Cashier
              </Button>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-stone-400">
            <ShieldCheck size={14} className="text-[#C59B51]" />
            <span>Role-Based Access Control • Internal Salon Portal</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
