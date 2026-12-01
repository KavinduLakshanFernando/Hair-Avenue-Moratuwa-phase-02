import * as React from 'react';
import { useRouteError, isRouteErrorResponse, useNavigate } from 'react-router-dom';
import { AlertTriangle, RefreshCw, Home, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const RouteErrorBoundary: React.FC = () => {
  const error = useRouteError();
  const navigate = useNavigate();
  const [showDetails, setShowDetails] = React.useState(false);

  let errorMessage = 'An unexpected error occurred while loading this section.';
  let errorStatus: number | null = null;
  let stackTrace: string | null = null;

  if (isRouteErrorResponse(error)) {
    errorStatus = error.status;
    errorMessage = error.statusText || error.data?.message || errorMessage;
  } else if (error instanceof Error) {
    errorMessage = error.message;
    stackTrace = error.stack || null;
  } else if (typeof error === 'string') {
    errorMessage = error;
  }

  const handleReload = () => {
    window.location.reload();
  };

  const handleGoHome = () => {
    navigate('/');
  };

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="mx-auto max-w-md rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600 ring-8 ring-red-50/50">
          <AlertTriangle size={28} />
        </div>

        <h2 className="mt-5 text-xl font-bold tracking-tight text-slate-900">
          {errorStatus ? `Error ${errorStatus}` : 'Something Went Wrong'}
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          {errorStatus === 404
            ? 'The requested page or resource could not be found.'
            : 'The application encountered an unexpected runtime issue while rendering this view.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button
            variant="default"
            size="sm"
            onClick={handleReload}
            className="gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
          >
            <RefreshCw size={14} />
            <span>Reload View</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleGoHome}
            className="gap-2"
          >
            <Home size={14} />
            <span>Dashboard</span>
          </Button>
        </div>

        {/* Technical Details (Collapsible) */}
        <div className="mt-6 border-t border-slate-100 pt-4 text-left">
          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            className="flex w-full items-center justify-between text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <span>Technical Information</span>
            {showDetails ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>

          {showDetails && (
            <div className="mt-2 rounded-lg bg-slate-50 p-3 font-mono text-xs text-red-600 overflow-x-auto text-left">
              <div className="font-semibold">{errorMessage}</div>
              {stackTrace && (
                <pre className="mt-2 text-[11px] text-slate-600 whitespace-pre-wrap">
                  {stackTrace}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RouteErrorBoundary;

