import * as React from 'react';
import { cn } from '@/lib/utils';
import type { BusinessDatePreset } from '@/lib/businessDateRange';
import { FilterSegmentGroup } from '@/components/shared/FilterSegmentGroup';
import { filterDateInputClass } from '@/components/shared/FilterToolbar';

const PRESET_LABELS: { id: BusinessDatePreset; label: string }[] = [
  { id: 'ALL', label: 'All dates' },
  { id: 'TODAY', label: 'Today' },
  { id: 'YESTERDAY', label: 'Yesterday' },
  { id: 'THIS_WEEK', label: 'This week' },
  { id: 'THIS_MONTH', label: 'This month' },
  { id: 'CUSTOM', label: 'Custom' },
];

export interface BusinessDateRangeFilterProps {
  preset: BusinessDatePreset;
  onPresetChange: (preset: BusinessDatePreset) => void;
  customStart: string;
  customEnd: string;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
  /** Hide the "All dates" chip when a default range is required (e.g. payments KPIs). */
  hideAllOption?: boolean;
  className?: string;
}

export const BusinessDateRangeFilter: React.FC<BusinessDateRangeFilterProps> = ({
  preset,
  onPresetChange,
  customStart,
  customEnd,
  onCustomStartChange,
  onCustomEndChange,
  hideAllOption = false,
  className,
}) => {
  const presets = hideAllOption
    ? PRESET_LABELS.filter((p) => p.id !== 'ALL')
    : PRESET_LABELS;

  return (
    <div className={cn('space-y-2', className)}>
      <FilterSegmentGroup
        scrollable
        aria-label="Date range"
        value={preset}
        onChange={onPresetChange}
        options={presets.map(({ id, label }) => ({ value: id, label }))}
      />
      {preset === 'CUSTOM' && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/50 px-2.5 py-2">
          <input
            type="date"
            value={customStart}
            onChange={(e) => onCustomStartChange(e.target.value)}
            className={filterDateInputClass}
            aria-label="Custom range start"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => onCustomEndChange(e.target.value)}
            className={filterDateInputClass}
            aria-label="Custom range end"
          />
        </div>
      )}
    </div>
  );
};