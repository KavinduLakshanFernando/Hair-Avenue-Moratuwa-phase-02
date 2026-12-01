import * as React from 'react';
import { History, User, Clock, ArrowRight, FileText } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Badge } from '@/components/ui/badge';
import type { RetailRoutingHistoryResponseDto } from '@/generated/api/model';

interface RetailRoutingHistoryTimelineProps {
  refreshTrigger: number;
}

export const RetailRoutingHistoryTimeline: React.FC<RetailRoutingHistoryTimelineProps> = ({
  refreshTrigger,
}) => {
  const [history, setHistory] = React.useState<RetailRoutingHistoryResponseDto[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const fetchHistory = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await customAxiosInstance<RetailRoutingHistoryResponseDto[]>({
        url: '/api/v1/payment-routing/retail/history',
        method: 'GET',
      });
      setHistory(res || []);
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || 'Failed to load retail routing history');
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchHistory();
  }, [fetchHistory, refreshTrigger]);

  if (isLoading) {
    return (
      <div className="p-6 text-center text-xs text-slate-400">
        Loading retail routing audit history...
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="p-4 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
        {errorMessage}
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-slate-400">
        No retail parent section re-assignments recorded yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
        <History size={14} className="text-slate-400" />
        <span>Routing Change Audit Trail ({history.length} records)</span>
      </div>

      <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {history.map((record) => {
          const prev = record.previousParentSection as { name: string; code: string } | null | undefined;
          const reasonText = typeof record.reason === 'string' ? record.reason : null;

          return (
            <div key={record.id} className="relative group">
              {/* Dot */}
              <div className="absolute -left-6 top-1.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-600 shadow-sm" />

              <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-900">
                    {prev ? (
                      <>
                        <Badge variant="outline" className="text-[11px] font-mono">
                          {prev.name}
                        </Badge>
                        <ArrowRight size={12} className="text-slate-400" />
                      </>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">Initial Setup →</span>
                    )}
                    <Badge className="bg-emerald-100 text-emerald-800 text-[11px] font-mono">
                      {record.newParentSection.name}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock size={12} />
                    <span>{new Date(record.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                {reasonText && (
                  <div className="flex items-start gap-1.5 text-xs text-slate-600 bg-slate-50 p-2 rounded">
                    <FileText size={12} className="text-slate-400 mt-0.5 shrink-0" />
                    <span className="italic">&ldquo;{reasonText}&rdquo;</span>
                  </div>
                )}

                {record.changedById && (
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <User size={11} className="text-slate-400" />
                    <span>Operator ID: {String(record.changedById)}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
