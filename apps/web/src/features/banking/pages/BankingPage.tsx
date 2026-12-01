import * as React from 'react';
import {
  Building2,
  CreditCard,
  Layers,
  Shuffle,
  ShieldCheck,
} from 'lucide-react';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { BankAccountsTab } from '../components/BankAccountsTab';
import { CardTerminalsTab } from '../components/CardTerminalsTab';
import { SectionRoutingTab } from '../components/SectionRoutingTab';
import { RetailRoutingTab } from '../components/RetailRoutingTab';

type TabKey = 'bank-accounts' | 'card-terminals' | 'section-routing' | 'retail-routing';

export const BankingPage: React.FC = () => {
  const canReadBankAccounts = usePermission('bank_accounts.read');
  const canReadTerminals = usePermission('card_terminals.read');
  const canReadRouting = usePermission('payment_routing.read');

  // Determine initial default tab based on user permissions
  const initialTab: TabKey = canReadBankAccounts
    ? 'bank-accounts'
    : canReadTerminals
      ? 'card-terminals'
      : 'section-routing';

  const [activeTab, setActiveTab] = React.useState<TabKey>(initialTab);

  React.useEffect(() => {
    if (!canReadBankAccounts && activeTab === 'bank-accounts') {
      if (canReadTerminals) setActiveTab('card-terminals');
      else if (canReadRouting) setActiveTab('section-routing');
    }
  }, [canReadBankAccounts, canReadTerminals, canReadRouting, activeTab]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Banking &amp; Card Terminals
            </h1>
            <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              <ShieldCheck size={12} className="text-emerald-600" />
              Master Data &amp; Routing
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Configure business bank accounts, physical card terminals, section tender assignments, and retail tender routing.
          </p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-6">
          {canReadBankAccounts && (
            <button
              onClick={() => setActiveTab('bank-accounts')}
              className={`flex items-center gap-2 pb-3.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'bank-accounts'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Building2 size={16} />
              <span>Bank Accounts</span>
            </button>
          )}

          {canReadTerminals && (
            <button
              onClick={() => setActiveTab('card-terminals')}
              className={`flex items-center gap-2 pb-3.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'card-terminals'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <CreditCard size={16} />
              <span>Card Terminals</span>
            </button>
          )}

          {canReadRouting && (
            <button
              onClick={() => setActiveTab('section-routing')}
              className={`flex items-center gap-2 pb-3.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'section-routing'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Layers size={16} />
              <span>Section Payment Routing</span>
            </button>
          )}

          {canReadRouting && (
            <button
              onClick={() => setActiveTab('retail-routing')}
              className={`flex items-center gap-2 pb-3.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'retail-routing'
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Shuffle size={16} />
              <span>Retail Routing</span>
            </button>
          )}
        </nav>
      </div>

      {/* Tab Panels */}
      <div>
        {activeTab === 'bank-accounts' && canReadBankAccounts && <BankAccountsTab />}
        {activeTab === 'card-terminals' && canReadTerminals && <CardTerminalsTab />}
        {activeTab === 'section-routing' && canReadRouting && (
          <SectionRoutingTab onSwitchToRetailTab={() => setActiveTab('retail-routing')} />
        )}
        {activeTab === 'retail-routing' && canReadRouting && <RetailRoutingTab />}
      </div>
    </div>
  );
};
