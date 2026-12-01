import * as React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  Package,
  FolderTree,
  Award,
  ArrowLeftRight,
  Barcode,
  CheckCircle2,
  RotateCcw,
  PackagePlus,
} from 'lucide-react';

interface SubNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

const LINKS: SubNavItem[] = [
  { to: '/inventory', label: 'Overview', icon: LayoutGrid, exact: true },
  { to: '/inventory/grn', label: 'Goods Received (GRN)', icon: PackagePlus },
  { to: '/inventory?tab=products', label: 'Products', icon: Package },
  { to: '/inventory/categories', label: 'Categories', icon: FolderTree },
  { to: '/inventory/brands', label: 'Brands', icon: Award },
  { to: '/inventory?tab=movements', label: 'Stock Movements', icon: ArrowLeftRight },
  { to: '/inventory/units', label: 'Units & Barcodes', icon: Barcode },
  { to: '/inventory/barcode-verify', label: 'Verify Stock', icon: CheckCircle2 },
  { to: '/inventory/legacy-conversion', label: 'Legacy', icon: RotateCcw },
];

export const RetailInventorySubNav: React.FC = () => {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const currentTab = searchParams.get('tab');

  return (
    <nav className="mb-5 flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3 text-xs font-semibold">
      {LINKS.map((l) => {
        const Icon = l.icon;
        let active = false;

        if (l.to.includes('?tab=')) {
          const tabName = l.to.split('?tab=')[1];
          active = location.pathname === '/inventory' && currentTab === tabName;
        } else if (l.exact) {
          active = location.pathname === '/inventory' && (!currentTab || currentTab === 'overview');
        } else {
          active = location.pathname.startsWith(l.to);
        }

        return (
          <Link
            key={l.to}
            to={l.to}
            className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 transition-all ${
              active
                ? 'bg-[#70204F] text-white shadow-xs font-bold'
                : 'text-slate-600 hover:text-[#70204F] hover:bg-[#F6EAF2]/60'
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-slate-500'}`} />
            <span>{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};
