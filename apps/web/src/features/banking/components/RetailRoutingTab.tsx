import * as React from 'react';
import {
  Shuffle,
  Building2,
  CreditCard,
  CheckCircle2,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
  Star,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { customAxiosInstance } from '@/lib/axios';
import { RetailRoutingDialog } from './RetailRoutingDialog';
import { RetailRoutingHistoryTimeline } from './RetailRoutingHistoryTimeline';
import type {
  RetailRoutingResponseDto,
  SectionRoutingResponseDto,
  ResolvedPaymentRoutingResponseDto,
} from '@/generated/api/model';

export const RetailRoutingTab: React.FC = () => {
  const [retailRouting, setRetailRouting] = React.useState<RetailRoutingResponseDto | null>(null);
  const [allSections, setAllSections] = React.useState<SectionRoutingResponseDto[]>([]);
  const [resolvedConfig, setResolvedConfig] = React.useState<ResolvedPaymentRoutingResponseDto | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [historyRefreshKey, setHistoryRefreshKey] = React.useState(0);

  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [routingRes, sectionsRes] = await Promise.all([
        customAxiosInstance<RetailRoutingResponseDto>({
          url: '/api/v1/payment-routing/retail',
          method: 'GET',
        }),
        customAxiosInstance<SectionRoutingResponseDto[]>({
          url: '/api/v1/payment-routing/sections',
          method: 'GET',
        }),
      ]);

      setRetailRouting(routingRes);
      setAllSections(sectionsRes || []);

      // If retail section exists, resolve its payment configuration
      const retailSec = (sectionsRes || []).find((s) => s.section.code === 'RETAIL');
      if (retailSec) {
        try {
          const resolved = await customAxiosInstance<ResolvedPaymentRoutingResponseDto>({
            url: `/api/v1/payment-routing/resolve/${retailSec.section.id}`,
            method: 'GET',
          });
          setResolvedConfig(resolved);
        } catch (e) {
          console.error('Failed to resolve retail payment configuration', e);
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || 'Failed to load retail routing configuration');
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSuccess = () => {
    fetchData();
    setHistoryRefreshKey((k) => k + 1);
  };

  return (
    <div className="space-y-6">
      {/* Policy Explanation Banner */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-emerald-600 p-2 text-white shrink-0 mt-0.5">
            <Shuffle size={20} />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-emerald-950">
              Retail Section Tender Routing Invariant
            </h3>
            <p className="text-xs text-emerald-800 leading-relaxed">
              Unlike Service sections (Gents, Ladies, Weddings) which own dedicated bank accounts and card terminals,
              <strong> Retail Inventory &amp; Products</strong> do not have isolated checkout hardware.
              Retail transactions route tender settlements dynamically through exactly one administrator-configured parent section.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-emerald-900 font-medium">
              <span className="flex items-center gap-1 bg-white/80 px-2 py-1 rounded border border-emerald-200">
                <CheckCircle2 size={12} className="text-emerald-600" />
                Sales Reporting: Classified as Retail
              </span>
              <span className="flex items-center gap-1 bg-white/80 px-2 py-1 rounded border border-emerald-200">
                <CheckCircle2 size={12} className="text-emerald-600" />
                Cash / Card Tender: Routes to Parent Section
              </span>
              <span className="flex items-center gap-1 bg-white/80 px-2 py-1 rounded border border-emerald-200">
                <CheckCircle2 size={12} className="text-emerald-600" />
                Direct Retail Assignment: Strictly Prohibited
              </span>
            </div>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Main Configuration & Effective Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Current Active Parent Section */}
        <Card className="p-6 border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-slate-900 p-2 text-white">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">Current Parent Section</h4>
                  <p className="text-xs text-slate-500">Target for Retail tender settlements</p>
                </div>
              </div>

              <PermissionGate permission="payment_routing.update">
                <Button
                  onClick={() => setIsDialogOpen(true)}
                  className="bg-[#70204F] hover:bg-[#5C1B42] text-white text-xs h-8 rounded-xl shadow-xs"
                >
                  <Shuffle size={14} className="mr-1.5" />
                  <span>Change Parent</span>
                </Button>
              </PermissionGate>
            </div>

            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading current routing...</div>
            ) : retailRouting?.parentSection ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400 font-semibold uppercase">Configured Parent</span>
                    <div className="text-lg font-bold text-slate-900">
                      {retailRouting.parentSection.name}
                    </div>
                  </div>
                  <Badge className="bg-emerald-100 text-emerald-800 font-mono text-xs">
                    {retailRouting.parentSection.code}
                  </Badge>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-600 pt-2 border-t border-slate-200">
                  <span className="text-slate-400">Last updated:</span>
                  <span className="font-medium">
                    {typeof retailRouting.lastUpdatedAt === 'string' && retailRouting.lastUpdatedAt
                      ? new Date(retailRouting.lastUpdatedAt).toLocaleString()
                      : 'Initial bootstrap'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-400">
                No parent section configured. Click &ldquo;Change Parent&rdquo; to set one.
              </div>
            )}

            <div className="rounded-lg bg-slate-50 p-3 border border-slate-200 text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                <HelpCircle size={14} className="text-slate-400" />
                <span>Invoice / Tender Behavior</span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                When a cashier processes a Retail sale, the system looks up the current parent section and selects its active bank accounts and terminals.
                Sales records remain attributable to Retail.
              </p>
            </div>
          </div>
        </Card>

        {/* Right: Live Resolved Tender Configuration Preview */}
        <Card className="p-6 border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold text-slate-900">Effective Resolved Tender Preview</h4>
                <p className="text-xs text-slate-500">
                  Live response from <code className="text-slate-700 bg-slate-100 px-1 rounded">resolvePaymentConfiguration</code>
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchData}
                className="h-8 w-8 p-0"
                title="Refresh preview"
              >
                <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
              </Button>
            </div>

            {resolvedConfig ? (
              <div className="space-y-4">
                {/* Routing status pill */}
                <div className="flex items-center justify-between rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs">
                  <span className="text-blue-900 font-medium">
                    Sale: <strong>{resolvedConfig.originalSection.name}</strong>
                  </span>
                  <ArrowRight size={14} className="text-blue-400" />
                  <span className="text-blue-900 font-medium">
                    Settles via: <strong>{resolvedConfig.effectiveSection.name}</strong>
                  </span>
                  <Badge variant="outline" className="text-[10px] bg-white text-blue-700 border-blue-300">
                    Routed
                  </Badge>
                </div>

                {/* Effective Bank Accounts */}
                <div>
                  <div className="text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                    <Building2 size={13} className="text-blue-600" />
                    <span>Effective Bank Accounts ({resolvedConfig.bankAccounts.length})</span>
                  </div>
                  {resolvedConfig.bankAccounts.length > 0 ? (
                    <div className="space-y-1">
                      {resolvedConfig.bankAccounts.map((acc) => {
                        const def = resolvedConfig.defaultBankAccount as { id: string } | null | undefined;
                        const isDef = def?.id === acc.id;
                        return (
                          <div
                            key={acc.id}
                            className={`flex items-center justify-between p-2 rounded border text-xs ${
                              isDef
                                ? 'border-amber-200 bg-amber-50/50'
                                : 'border-slate-100 bg-slate-50'
                            }`}
                          >
                            <span className="font-medium text-slate-800">{acc.accountAlias}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] text-slate-500">
                                {acc.accountNumberMasked}
                              </span>
                              {isDef && (
                                <Star size={11} className="fill-amber-500 text-amber-500" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-2 border border-dashed text-center text-xs text-slate-400 rounded">
                      No active bank accounts on parent section
                    </div>
                  )}
                </div>

                {/* Effective Card Terminals */}
                <div>
                  <div className="text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                    <CreditCard size={13} className="text-indigo-600" />
                    <span>Effective Card Terminals ({resolvedConfig.cardTerminals.length})</span>
                  </div>
                  {resolvedConfig.cardTerminals.length > 0 ? (
                    <div className="space-y-1">
                      {resolvedConfig.cardTerminals.map((term) => {
                        const def = resolvedConfig.defaultCardTerminal as { id: string } | null | undefined;
                        const isDef = def?.id === term.id;
                        return (
                          <div
                            key={term.id}
                            className={`flex items-center justify-between p-2 rounded border text-xs ${
                              isDef
                                ? 'border-amber-200 bg-amber-50/50'
                                : 'border-slate-100 bg-slate-50'
                            }`}
                          >
                            <span className="font-mono font-medium text-slate-800">
                              {term.terminalCode} — {term.terminalName}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-slate-500">{term.provider}</span>
                              {isDef && (
                                <Star size={11} className="fill-amber-500 text-amber-500" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-2 border border-dashed text-center text-xs text-slate-400 rounded">
                      No active card terminals on parent section
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-400">
                Payment resolution engine unconfigured or awaiting parent selection.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Audit History Timeline */}
      <Card className="p-6 border-slate-200 shadow-sm">
        <RetailRoutingHistoryTimeline refreshTrigger={historyRefreshKey} />
      </Card>

      <RetailRoutingDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSuccess={handleSuccess}
        currentParentId={retailRouting?.parentSection?.id}
        availableSections={allSections}
      />
    </div>
  );
};
