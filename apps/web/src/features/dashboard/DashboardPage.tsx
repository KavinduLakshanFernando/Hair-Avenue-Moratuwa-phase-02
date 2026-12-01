import * as React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  Users,
  Coins,
  Scissors,
  ChevronRight,
  TrendingUp,
  BarChart3,
  Zap,
  Star,
  LayoutGrid,
  CalendarPlus,
  ShoppingCart,
  UserPlus,
  PackagePlus,
  Activity,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { HealthDashboard } from '@/features/health/components/HealthDashboard';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';

interface DashboardSummaryResponse {
  totalCustomers: number;
  todaysAppointmentsCount: number;
  totalServicesCount: number;
  revenue: {
    totalRevenue: string;
    timeframe: string;
    points: { label: string; amount: number }[];
  };
  todaysAppointments: {
    id: string;
    appointmentNumber: string;
    time: string;
    customer: string;
    initials: string;
    service: string;
    staff: string;
    status: string;
    statusVariant: 'confirmed' | 'in_progress' | 'pending';
  }[];
}

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const isCashier = user?.roles?.includes('CASHIER') && !user?.roles?.includes('ADMIN');

  if (isCashier) {
    return <Navigate to="/pos" replace />;
  }

  const [selectedTimeframe, setSelectedTimeframe] = React.useState<'TODAY' | 'THIS_WEEK' | 'THIS_MONTH'>('THIS_MONTH');
  const [isDropdownOpen, setIsDropdownOpen] = React.useState(false);
  const [showHealthDiagnostics, setShowHealthDiagnostics] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data: summaryData, isLoading } = useQuery<DashboardSummaryResponse>({
    queryKey: ['dashboard-summary', selectedTimeframe],
    queryFn: async () => {
      const res = await customAxiosInstance<DashboardSummaryResponse>({
        url: '/api/v1/dashboard/summary',
        method: 'GET',
        params: { timeframe: selectedTimeframe },
      });
      return (res as any)?.data || res;
    },
  });

  const greetingName = user?.fullName || 'Andrew';

  const kpiMetrics = [
    {
      title: "Today's Appointments",
      value: isLoading ? '...' : String(summaryData?.todaysAppointmentsCount ?? 0),
      trend: 'Active Bookings',
      icon: Calendar,
      link: '/appointments',
    },
    {
      title: 'Total Customers',
      value: isLoading ? '...' : (summaryData?.totalCustomers ?? 0).toLocaleString(),
      trend: 'Authorized CRM Records',
      icon: Users,
      link: '/customers',
    },
    {
      title: 'Total Revenue',
      value: isLoading
        ? '...'
        : `LKR ${Number(summaryData?.revenue?.totalRevenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      trend: selectedTimeframe === 'TODAY' ? 'Today (Colombo)' : selectedTimeframe === 'THIS_WEEK' ? 'This Week' : 'This Month',
      icon: Coins,
      link: '/invoices',
    },
    {
      title: 'Total Services',
      value: isLoading ? '...' : String(summaryData?.totalServicesCount ?? 0),
      trend: 'Active Catalog',
      icon: Scissors,
      link: '/services',
    },
  ];

  const todaysAppointments = summaryData?.todaysAppointments || [];

  const recentActivities = [
    {
      title: 'New customer added',
      subtitle: 'Kavindi Perera',
      time: '10 min ago',
      icon: UserPlus,
    },
    {
      title: 'Appointment confirmed',
      subtitle: 'Hair Cut & Style - 10:30 AM',
      time: '25 min ago',
      icon: Calendar,
    },
    {
      title: 'POS sale completed',
      subtitle: 'LKR 12,500',
      time: '40 min ago',
      icon: ShoppingCart,
    },
  ];

  const topServices = [
    {
      name: 'Hair Cut & Style',
      bookings: '128 bookings',
      revenue: 'LKR 256,000',
    },
    {
      name: 'Hair Coloring',
      bookings: '96 bookings',
      revenue: 'LKR 192,000',
    },
    {
      name: 'Facial Treatment',
      bookings: '64 bookings',
      revenue: 'LKR 128,000',
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Title & Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 font-sans">
            Dashboard
          </h1>
          <p className="text-sm font-medium text-stone-500 mt-1">
            Welcome back, {greetingName}!
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHealthDiagnostics(!showHealthDiagnostics)}
            className="rounded-xl border-[#EBDDE8] bg-white text-stone-700 hover:bg-[#F6EAF2]/50 gap-1.5 shadow-2xs text-xs font-semibold"
          >
            <Activity size={14} className="text-[#70204F]" />
            <span>{showHealthDiagnostics ? 'Hide Health Diagnostics' : 'System Health Probe'}</span>
          </Button>

          <Link to="/appointments">
            <Button
              size="sm"
              className="rounded-xl bg-[#70204F] hover:bg-[#5C1B42] text-white shadow-xs gap-1.5 text-xs font-semibold"
            >
              <CalendarPlus size={14} />
              <span>Book Appointment</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Optional System Diagnostics Collapse */}
      {showHealthDiagnostics && (
        <div className="rounded-2xl border border-[#EBDDE8] bg-white p-6 shadow-sm animate-in fade-in">
          <div className="flex items-center justify-between mb-4 border-b border-[#EBDDE8] pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#70204F]" />
              <h2 className="text-base font-bold text-stone-900">System Foundation & Diagnostics</h2>
            </div>
            <span className="text-xs text-stone-400">PostgreSQL + NestJS Probe</span>
          </div>
          <HealthDashboard />
        </div>
      )}

      {/* 1. Top Row: 4 Metric Cards (Matching Reference Mockup) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiMetrics.map((kpi) => (
          <Link
            key={kpi.title}
            to={kpi.link}
            className="group rounded-2xl border border-[#EBDDE8] bg-white p-5 shadow-[0_2px_12px_rgba(112,32,79,0.03)] hover:shadow-[0_4px_20px_rgba(112,32,79,0.08)] transition-all duration-200 block relative overflow-hidden"
          >
            <div className="flex items-start justify-between">
              <div className="h-10 w-10 rounded-xl bg-[#F6EAF2] text-[#70204F] flex items-center justify-center border border-[#EBDDE8] group-hover:scale-105 transition-transform">
                <kpi.icon size={20} strokeWidth={2} />
              </div>
              <ChevronRight
                size={16}
                className="text-stone-300 group-hover:text-[#70204F] group-hover:translate-x-0.5 transition-all"
              />
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium text-stone-500">{kpi.title}</p>
              <h3 className="text-2xl font-extrabold text-stone-900 mt-1 tracking-tight">
                {kpi.value}
              </h3>
            </div>

            <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <TrendingUp size={13} className="text-emerald-600" />
              <span>{kpi.trend}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* 2. Middle Row: Today's Appointments & Revenue Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Today's Appointments Widget (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-[#EBDDE8] bg-white p-6 shadow-[0_2px_12px_rgba(112,32,79,0.03)]">
          <div className="flex items-center justify-between pb-4 border-b border-[#EBDDE8]">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-[#F6EAF2] text-[#70204F] flex items-center justify-center border border-[#EBDDE8]">
                <Calendar size={15} />
              </div>
              <h2 className="text-base font-bold text-stone-900">Today's Appointments</h2>
            </div>
            <Link
              to="/appointments"
              className="text-xs font-semibold text-[#70204F] hover:text-[#4B173C] flex items-center gap-1 group"
            >
              <span>View Calendar</span>
              <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-stone-400 uppercase font-semibold text-[10px] tracking-wider border-b border-[#F6EAF2]">
                  <th className="pb-3 font-semibold">Time</th>
                  <th className="pb-3 font-semibold">Customer</th>
                  <th className="pb-3 font-semibold">Service</th>
                  <th className="pb-3 font-semibold">Staff</th>
                  <th className="pb-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6EAF2]">
                {todaysAppointments.map((apt, idx) => (
                  <tr key={idx} className="hover:bg-[#F6EAF2]/40 transition-colors">
                    <td className="py-3.5 font-bold text-stone-800 whitespace-nowrap">
                      {apt.time}
                    </td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-[#F6EAF2] text-[#70204F] font-bold text-[10px] flex items-center justify-center border border-[#EBDDE8]">
                          {apt.initials}
                        </div>
                        <span className="font-semibold text-stone-900">{apt.customer}</span>
                      </div>
                    </td>
                    <td className="py-3.5 text-stone-600 font-medium">
                      {apt.service}
                    </td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-1.5">
                        <div className="h-5 w-5 rounded-full bg-stone-200 text-stone-700 font-bold text-[9px] flex items-center justify-center">
                          {apt.staff[0]}
                        </div>
                        <span className="text-stone-700 font-medium">{apt.staff}</span>
                      </div>
                    </td>
                    <td className="py-3.5 text-right">
                      {apt.statusVariant === 'confirmed' && (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200/60">
                          {apt.status}
                        </span>
                      )}
                      {apt.statusVariant === 'in_progress' && (
                        <span className="inline-flex items-center rounded-full bg-[#F6EAF2] px-2.5 py-0.5 text-[11px] font-semibold text-[#70204F] border border-[#EBDDE8]">
                          {apt.status}
                        </span>
                      )}
                      {apt.statusVariant === 'pending' && (
                        <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 border border-stone-200">
                          {apt.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Revenue Overview Widget (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-[#EBDDE8] bg-white p-6 shadow-[0_2px_12px_rgba(112,32,79,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#EBDDE8]">
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-[#F6EAF2] text-[#70204F] flex items-center justify-center border border-[#EBDDE8]">
                  <BarChart3 size={15} />
                </div>
                <h2 className="text-base font-bold text-stone-900">Revenue Overview</h2>
              </div>

              {/* Timeframe Dropdown Menu */}
              <div ref={dropdownRef} className="relative z-20">
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 rounded-full border border-[#EBDDE8] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-[#F6EAF2] hover:border-[#DCB0CC] transition-all cursor-pointer shadow-2xs"
                  title="Select revenue date range"
                >
                  <span>
                    {selectedTimeframe === 'TODAY'
                      ? 'Today'
                      : selectedTimeframe === 'THIS_WEEK'
                        ? 'This Week'
                        : 'This Month'}
                  </span>
                  <ChevronDown size={13} className={`text-stone-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {isDropdownOpen && (
                  <div className="absolute right-0 mt-1.5 w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-lg animate-in fade-in zoom-in-95 duration-100">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTimeframe('TODAY');
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        selectedTimeframe === 'TODAY'
                          ? 'bg-[#F6EAF2] text-[#70204F] font-bold'
                          : 'text-stone-700 hover:bg-slate-50'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTimeframe('THIS_WEEK');
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        selectedTimeframe === 'THIS_WEEK'
                          ? 'bg-[#F6EAF2] text-[#70204F] font-bold'
                          : 'text-stone-700 hover:bg-slate-50'
                      }`}
                    >
                      This Week
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTimeframe('THIS_MONTH');
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        selectedTimeframe === 'THIS_MONTH'
                          ? 'bg-[#F6EAF2] text-[#70204F] font-bold'
                          : 'text-stone-700 hover:bg-slate-50'
                      }`}
                    >
                      This Month
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Big Revenue Stat & Trend */}
            <div className="mt-4 flex items-baseline gap-3">
              <h3 className="text-2xl font-extrabold text-stone-900 tracking-tight">
                {isLoading
                  ? 'Calculating...'
                  : `LKR ${Number(summaryData?.revenue?.totalRevenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </h3>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <TrendingUp size={12} />
                {selectedTimeframe === 'TODAY' ? 'Live Business Day' : 'Settled Revenue'}
              </span>
            </div>
          </div>

          {/* System Purple Curved Line Chart SVG Matching Reference Image */}
          <div className="mt-6 w-full">
            <div className="relative w-full h-44">
              <svg viewBox="0 0 400 160" className="w-full h-full overflow-visible">
                <defs>
                  {/* System Purple Plum Gradient Area */}
                  <linearGradient id="purpleGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#70204F" stopOpacity="0.25" />
                    <stop offset="65%" stopColor="#70204F" stopOpacity="0.06" />
                    <stop offset="100%" stopColor="#70204F" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Subtle horizontal grid lines */}
                <line x1="30" y1="20" x2="390" y2="20" stroke="#F6EAF2" strokeDasharray="3 3" />
                <line x1="30" y1="55" x2="390" y2="55" stroke="#F6EAF2" strokeDasharray="3 3" />
                <line x1="30" y1="90" x2="390" y2="90" stroke="#F6EAF2" strokeDasharray="3 3" />
                <line x1="30" y1="125" x2="390" y2="125" stroke="#F6EAF2" strokeDasharray="3 3" />

                {/* Area under the curve */}
                <path
                  d="M 50 120 C 110 110, 140 100, 160 95 C 200 90, 240 85, 270 80 C 310 70, 340 30, 380 40 L 380 150 L 50 150 Z"
                  fill="url(#purpleGradient)"
                />

                {/* The Plum Line */}
                <path
                  d="M 50 120 C 110 110, 140 100, 160 95 C 200 90, 240 85, 270 80 C 310 70, 340 30, 380 40"
                  fill="none"
                  stroke="#70204F"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Purple Data Dots with White Centers */}
                <circle cx="50" cy="120" r="4.5" fill="#FFFFFF" stroke="#70204F" strokeWidth="2.5" />
                <circle cx="160" cy="95" r="4.5" fill="#FFFFFF" stroke="#70204F" strokeWidth="2.5" />
                <circle cx="270" cy="80" r="4.5" fill="#FFFFFF" stroke="#70204F" strokeWidth="2.5" />
                <circle cx="380" cy="40" r="4.5" fill="#FFFFFF" stroke="#70204F" strokeWidth="2.5" />

                {/* X-axis labels based on timeframe points */}
                {(summaryData?.revenue?.points || [
                  { label: 'W1' },
                  { label: 'W2' },
                  { label: 'W3' },
                  { label: 'W4' },
                ]).slice(0, 4).map((pt, idx) => (
                  <text key={idx} x={45 + idx * 110} y="160" fontSize="10" fill="#78716C" fontWeight="600">
                    {pt.label}
                  </text>
                ))}
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Bottom Row: Recent Activity, Top Services & Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
        {/* Recent Activity (4 cols) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#EBDDE8] bg-white p-6 shadow-[0_2px_12px_rgba(112,32,79,0.03)]">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#EBDDE8]">
            <div className="h-7 w-7 rounded-lg bg-[#F6EAF2] text-[#70204F] flex items-center justify-center border border-[#EBDDE8]">
              <Zap size={15} />
            </div>
            <h2 className="text-base font-bold text-stone-900">Recent Activity</h2>
          </div>

          <div className="mt-4 space-y-4">
            {recentActivities.map((act, i) => (
              <div key={i} className="flex items-start justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <div className="h-8 w-8 rounded-full bg-[#F6EAF2] text-[#70204F] flex items-center justify-center border border-[#EBDDE8] shrink-0 mt-0.5">
                    <act.icon size={15} />
                  </div>
                  <div>
                    <p className="font-bold text-stone-900 leading-snug">{act.title}</p>
                    <p className="text-stone-500 text-[11px] mt-0.5">{act.subtitle}</p>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-stone-400 whitespace-nowrap">
                  {act.time}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Services (4 cols) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#EBDDE8] bg-white p-6 shadow-[0_2px_12px_rgba(112,32,79,0.03)]">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#EBDDE8]">
            <div className="h-7 w-7 rounded-lg bg-[#F6EAF2] text-[#70204F] flex items-center justify-center border border-[#EBDDE8]">
              <Star size={15} />
            </div>
            <h2 className="text-base font-bold text-stone-900">Top Services</h2>
          </div>

          <div className="mt-4 space-y-3.5">
            {topServices.map((srv, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[#F6EAF2]/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-[#F6EAF2] text-[#70204F] font-bold text-xs flex items-center justify-center border border-[#EBDDE8]">
                    {srv.name.split(' ').map((w) => w[0]).join('')}
                  </div>
                  <div>
                    <p className="font-bold text-xs text-stone-900 leading-snug">{srv.name}</p>
                    <p className="text-[11px] font-medium text-stone-400 mt-0.5">{srv.bookings}</p>
                  </div>
                </div>
                <span className="font-bold text-xs text-stone-900">{srv.revenue}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions (4 cols) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#EBDDE8] bg-white p-6 shadow-[0_2px_12px_rgba(112,32,79,0.03)]">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#EBDDE8]">
            <div className="h-7 w-7 rounded-lg bg-[#F6EAF2] text-[#70204F] flex items-center justify-center border border-[#EBDDE8]">
              <LayoutGrid size={15} />
            </div>
            <h2 className="text-base font-bold text-stone-900">Quick Actions</h2>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
            <Link
              to="/appointments"
              className="flex flex-col items-center justify-center p-3.5 rounded-xl border border-[#EBDDE8] bg-[#F6EAF2]/30 hover:bg-[#F6EAF2]/70 hover:border-[#70204F]/40 transition-all text-center group"
            >
              <CalendarPlus size={22} className="text-[#70204F] group-hover:scale-110 transition-transform mb-1.5" />
              <span className="text-xs font-bold text-stone-800">New Appointment</span>
            </Link>

            <Link
              to="/pos"
              className="flex flex-col items-center justify-center p-3.5 rounded-xl border border-[#EBDDE8] bg-[#F6EAF2]/30 hover:bg-[#F6EAF2]/70 hover:border-[#70204F]/40 transition-all text-center group"
            >
              <ShoppingCart size={22} className="text-[#70204F] group-hover:scale-110 transition-transform mb-1.5" />
              <span className="text-xs font-bold text-stone-800">POS Sale</span>
            </Link>

            <Link
              to="/customers"
              className="flex flex-col items-center justify-center p-3.5 rounded-xl border border-[#EBDDE8] bg-[#F6EAF2]/30 hover:bg-[#F6EAF2]/70 hover:border-[#70204F]/40 transition-all text-center group"
            >
              <UserPlus size={22} className="text-[#70204F] group-hover:scale-110 transition-transform mb-1.5" />
              <span className="text-xs font-bold text-stone-800">Add Customer</span>
            </Link>

            <Link
              to="/inventory"
              className="flex flex-col items-center justify-center p-3.5 rounded-xl border border-[#EBDDE8] bg-[#F6EAF2]/30 hover:bg-[#F6EAF2]/70 hover:border-[#70204F]/40 transition-all text-center group"
            >
              <PackagePlus size={22} className="text-[#70204F] group-hover:scale-110 transition-transform mb-1.5" />
              <span className="text-xs font-bold text-stone-800">Add Product</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
