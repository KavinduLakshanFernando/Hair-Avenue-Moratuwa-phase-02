import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';

const STEPS = [
  {
    n: 1,
    title: 'Add Category',
    hint: 'Auto code (0001, 0002, …)',
    to: '/inventory',
    action: 'categories' as const,
  },
  {
    n: 2,
    title: 'Add Brand',
    hint: 'Global brand code',
    to: '/inventory/brands',
  },
  {
    n: 3,
    title: 'Add Product',
    hint: 'Category and brand required for RETAIL',
    to: '/inventory',
    action: 'product' as const,
  },
  {
    n: 4,
    title: 'Opening Stock / Receive',
    hint: 'Creates unit barcodes',
    to: '/inventory/opening-stock',
  },
  {
    n: 5,
    title: 'View & Print Barcode',
    hint: 'Units page or product menu → Barcode',
    to: '/inventory/units',
  },
] as const;

export const RetailSetupGuidePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <RetailInventorySubNav />
      <h1 className="text-xl font-semibold text-[#281B2A]">Retail setup guide</h1>
      <p className="mt-1 text-sm text-slate-600">
        Follow this order: Category → Brand → Product → Stock receipt → Print barcodes.
      </p>

      <div className="mt-6 space-y-3">
        {STEPS.map((s) => (
          <Card key={s.n} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#70204F] text-xs font-bold text-white">
                {s.n}
              </span>
              <span className="font-medium">{s.title}</span>
              <p className="mt-1 text-xs text-slate-500">{s.hint}</p>
            </div>
            {'action' in s && s.action === 'categories' ? (
              <Button size="sm" onClick={() => navigate('/inventory', { state: { tab: 'categories' } })}>
                Open categories
              </Button>
            ) : 'action' in s && s.action === 'product' ? (
              <Button size="sm" onClick={() => navigate('/inventory', { state: { openProductForm: true } })}>
                Add product
              </Button>
            ) : (
              <Link
                to={s.to}
                className="inline-flex h-8 items-center rounded-xl border border-[#EBDDE8] px-3 text-xs font-semibold hover:bg-[#F6EAF2]"
              >
                Go
              </Link>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
};