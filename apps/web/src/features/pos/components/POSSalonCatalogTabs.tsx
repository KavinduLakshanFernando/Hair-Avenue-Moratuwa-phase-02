import * as React from 'react';
import { FilterSegmentGroup } from '@/components/shared/FilterSegmentGroup';

const SALON_PAIR = ['GENTS', 'LADIES'] as const;

export type SalonCatalogCode = (typeof SALON_PAIR)[number];

interface Props {
  billingSectionCode: string;
  catalogSectionCode: SalonCatalogCode;
  onCatalogSectionChange: (code: SalonCatalogCode) => void;
}

export function isSalonCombinedPos(billingSectionCode: string): boolean {
  return billingSectionCode === 'GENTS' || billingSectionCode === 'LADIES';
}

export const POSSalonCatalogTabs: React.FC<Props> = ({
  billingSectionCode,
  catalogSectionCode,
  onCatalogSectionChange,
}) => {
  if (!isSalonCombinedPos(billingSectionCode)) {
    return null;
  }

  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
      <FilterSegmentGroup
        scrollable
        aria-label="Service catalog section"
        value={catalogSectionCode}
        onChange={(v) => onCatalogSectionChange(v as SalonCatalogCode)}
        options={SALON_PAIR.map((code) => ({
          value: code,
          label: code.charAt(0) + code.slice(1).toLowerCase(),
        }))}
      />
      <span className="text-[10px] text-slate-500">
        Billing / default payment:{' '}
        <span className="font-semibold text-[#70204F]">{billingSectionCode}</span>
      </span>
    </div>
  );
};