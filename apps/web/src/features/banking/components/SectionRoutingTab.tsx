import * as React from 'react';
import {
  Building2,
  CreditCard,
  Settings2,
  ShieldCheck,
  Star,
  Info,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { customAxiosInstance } from '@/lib/axios';
import { SectionBankAssignmentDialog } from './SectionBankAssignmentDialog';
import { SectionTerminalAssignmentDialog } from './SectionTerminalAssignmentDialog';
import type { SectionRoutingResponseDto } from '@/generated/api/model';

interface SectionRoutingTabProps {
  onSwitchToRetailTab?: () => void;
}

export const SectionRoutingTab: React.FC<SectionRoutingTabProps> = ({ onSwitchToRetailTab }) => {
  const [sections, setSections] = React.useState<SectionRoutingResponseDto[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Dialog states
  const [bankDialogSection, setBankDialogSection] = React.useState<SectionRoutingResponseDto | null>(null);
  const [terminalDialogSection, setTerminalDialogSection] = React.useState<SectionRoutingResponseDto | null>(null);

  const fetchSectionRoutings = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await customAxiosInstance<SectionRoutingResponseDto[]>({
        url: '/api/v1/payment-routing/sections',
        method: 'GET',
      });
      // Filter out RETAIL from section assignment view, as retail routes through a parent
      const filtered = (res || []).filter((s) => s.section.code !== 'RETAIL');
      setSections(filtered);
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || 'Failed to load section routing configuration');
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchSectionRoutings();
  }, [fetchSectionRoutings]);

  return (
    <div className="space-y-6">
      {/* Information Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-sm text-blue-900">
        <Info size={18} className="mt-0.5 shrink-0 text-blue-600" />
        <div className="flex-1 text-xs leading-relaxed">
          <span className="font-semibold text-blue-950">Section Payment Architecture: </span>
          Each service section maintains isolated bank accounts and card payment terminals for accounting separation.
          Direct tender assignments to <strong>RETAIL</strong> are strictly prohibited by business rule; retail tender routes dynamically to a designated parent section.
        </div>
        {onSwitchToRetailTab && (
          <Button
            variant="outline"
            size="sm"
            onClick={onSwitchToRetailTab}
            className="shrink-0 text-xs border-blue-200 bg-white hover:bg-blue-50 text-blue-700"
          >
            <span>Configure Retail Routing</span>
            <ArrowRight size={12} className="ml-1" />
          </Button>
        )}
      </div>

      {errorMessage && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Sections Grid */}
      {isLoading ? (
        <div className="p-12 text-center text-slate-400">Loading section routing...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {sections.map((sec) => (
            <Card key={sec.section.id} className="flex flex-col justify-between overflow-hidden border-slate-200 shadow-sm">
              <div>
                {/* Section Header */}
                <div className="border-b border-slate-100 bg-slate-50/50 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-slate-900 p-1.5 text-white">
                        <Layers size={16} />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900">{sec.section.name}</h3>
                        <span className="font-mono text-[11px] text-slate-500">{sec.section.code}</span>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-xs bg-white text-emerald-700 border-emerald-200">
                      Active Section
                    </Badge>
                  </div>
                </div>

                <div className="p-4 space-y-5">
                  {/* Bank Accounts Section */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <Building2 size={14} className="text-blue-600" />
                        <span>Bank Accounts ({sec.bankAccounts?.length || 0})</span>
                      </div>
                      <PermissionGate permission="payment_routing.update">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setBankDialogSection(sec)}
                          className="h-7 px-2 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                        >
                          <Settings2 size={12} className="mr-1" />
                          <span>Assign</span>
                        </Button>
                      </PermissionGate>
                    </div>

                    {sec.bankAccounts && sec.bankAccounts.length > 0 ? (
                      <div className="space-y-1.5">
                        {sec.bankAccounts.map((acc) => {
                          const isDefault = acc.isDefault;
                          return (
                            <div
                              key={acc.id}
                              className={`flex items-center justify-between p-2 rounded-lg border text-xs ${
                                isDefault
                                  ? 'border-amber-200 bg-amber-50/40 text-slate-900'
                                  : 'border-slate-100 bg-slate-50/50 text-slate-700'
                              }`}
                            >
                              <div className="truncate pr-2">
                                <div className="font-medium truncate">{acc.accountAlias}</div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-1">
                                  <span>{acc.bankName}</span>
                                  <span>•</span>
                                  <span className="font-mono">{acc.accountNumberMasked}</span>
                                </div>
                              </div>
                              {isDefault && (
                                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold shrink-0">
                                  <Star size={10} className="fill-amber-600 text-amber-600" />
                                  Default
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400">
                        No bank accounts assigned
                      </div>
                    )}
                  </div>

                  {/* Card Terminals Section */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <CreditCard size={14} className="text-indigo-600" />
                        <span>Card Terminals ({sec.cardTerminals?.length || 0})</span>
                      </div>
                      <PermissionGate permission="payment_routing.update">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setTerminalDialogSection(sec)}
                          className="h-7 px-2 text-xs text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50"
                        >
                          <Settings2 size={12} className="mr-1" />
                          <span>Assign</span>
                        </Button>
                      </PermissionGate>
                    </div>

                    {sec.cardTerminals && sec.cardTerminals.length > 0 ? (
                      <div className="space-y-1.5">
                        {sec.cardTerminals.map((term) => {
                          const isDefault = term.isDefault;
                          return (
                            <div
                              key={term.id}
                              className={`flex items-center justify-between p-2 rounded-lg border text-xs ${
                                isDefault
                                  ? 'border-amber-200 bg-amber-50/40 text-slate-900'
                                  : 'border-slate-100 bg-slate-50/50 text-slate-700'
                              }`}
                            >
                              <div className="truncate pr-2">
                                <div className="font-medium font-mono truncate">{term.terminalCode}</div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {term.terminalName} ({term.provider})
                                </div>
                              </div>
                              {isDefault && (
                                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold shrink-0">
                                  <Star size={10} className="fill-amber-600 text-amber-600" />
                                  Default
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400">
                        No card terminals assigned
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 bg-slate-50/30 p-3 flex justify-between items-center text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  <ShieldCheck size={12} className="text-emerald-500" />
                  Routing Enforced
                </span>
                <span>
                  {(sec.bankAccounts?.length || 0) + (sec.cardTerminals?.length || 0)} tenders linked
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <SectionBankAssignmentDialog
        isOpen={Boolean(bankDialogSection)}
        onClose={() => setBankDialogSection(null)}
        onSuccess={fetchSectionRoutings}
        section={bankDialogSection}
      />

      <SectionTerminalAssignmentDialog
        isOpen={Boolean(terminalDialogSection)}
        onClose={() => setTerminalDialogSection(null)}
        onSuccess={fetchSectionRoutings}
        section={terminalDialogSection}
      />
    </div>
  );
};
