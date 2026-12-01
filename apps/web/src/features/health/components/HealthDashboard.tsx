import * as React from 'react';
import { Server, Database, RefreshCw, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { useHealthControllerGetHealth } from '@/generated/api/health/health';
import type { HealthResponseDto } from '@/generated/api/model';

interface WrappedApiResponse {
  success: boolean;
  data: HealthResponseDto;
  timestamp: string;
}

export const HealthDashboard: React.FC = () => {
  const { data, isLoading, isError, error, refetch, isFetching } = useHealthControllerGetHealth({
    query: {
      refetchInterval: 30000,
    },
  });

  if (isLoading) {
    return <LoadingSpinner size={32} className="py-12" />;
  }

  if (isError) {
    return (
      <Card className="border-red-200 bg-red-50/50">
        <CardHeader>
          <div className="flex items-center gap-2 text-red-600">
            <AlertCircle size={20} />
            <CardTitle>Health Check Unavailable</CardTitle>
          </div>
          <CardDescription className="text-red-600">
            {error instanceof Error ? error.message : 'Could not reach backend health endpoint.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="border-red-300">
            <RefreshCw size={14} className="mr-2" />
            Retry Connection
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Handle both wrapped transform interceptor response and direct DTO
  const wrapped = data as unknown as WrappedApiResponse;
  const health: HealthResponseDto | undefined = wrapped?.data?.status ? wrapped.data : (data as unknown as HealthResponseDto);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">System Probe Status</h2>
            <p className="text-xs text-slate-500">Live health monitoring via NestJS REST API & Orval Client</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw size={14} className={`mr-2 ${isFetching ? 'animate-spin' : ''}`} />
          {isFetching ? 'Checking...' : 'Refresh Status'}
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* API Server Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <Server size={18} className="text-slate-500" />
              <CardTitle className="text-sm font-medium">NestJS API Service</CardTitle>
            </div>
            {health && <StatusBadge status={health.status} />}
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-2xl font-bold">{health?.service}</div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
              <div>
                <span className="font-semibold text-slate-700">Environment:</span>{' '}
                {health?.environment}
              </div>
              <div className="flex items-center gap-1">
                <Clock size={12} />
                <span>Uptime: {health?.uptime ? Math.round(health.uptime) : 0}s</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Database Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <Database size={18} className="text-slate-500" />
              <CardTitle className="text-sm font-medium">PostgreSQL Database</CardTitle>
            </div>
            {health?.database && <StatusBadge status={health.database.status} />}
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-2xl font-bold">
              {health?.database?.status === 'UP' ? 'Connected & Healthy' : 'Disconnected'}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
              <div>
                <span className="font-semibold text-slate-700">Latency:</span>{' '}
                {health?.database?.latencyMs ?? 0}ms
              </div>
              <div>
                <span className="font-semibold text-slate-700">Driver:</span> Prisma 6
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-slate-50/50">
        <CardContent className="p-4 text-xs text-slate-500 flex items-center justify-between">
          <span>Target Database: PostgreSQL (Port 5432)</span>
          <span>Last probe at: {health?.timestamp ? new Date(health.timestamp).toLocaleTimeString() : 'N/A'}</span>
        </CardContent>
      </Card>
    </div>
  );
};
