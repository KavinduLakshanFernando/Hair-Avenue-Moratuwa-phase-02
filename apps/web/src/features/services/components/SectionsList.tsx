import * as React from 'react';
import { Lock, Edit2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { SECTION_BADGE_CLASSES } from './ServicesCatalogTable';
import type { SectionResponseDto } from '@/generated/api/model';

interface SectionsListProps {
  sections: SectionResponseDto[];
  isLoading: boolean;
  onEdit: (section: SectionResponseDto) => void;
}

export const SectionsList: React.FC<SectionsListProps> = ({
  sections,
  isLoading,
  onEdit,
}) => {
  if (isLoading) {
    return (
      <div className="flex h-48 w-full items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm text-slate-500">Loading business sections...</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {sections.map((section) => (
        <Card
          key={section.id}
          className="p-5 flex flex-col justify-between border-slate-200 shadow-xs hover:border-slate-300 transition-all"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <Badge
                variant="outline"
                className={`font-mono text-xs px-2.5 py-0.5 ${
                  SECTION_BADGE_CLASSES[section.code] || 'bg-slate-50 text-slate-700'
                }`}
              >
                {section.code}
              </Badge>
              {section.isSystem && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                  <Lock className="h-2.5 w-2.5" />
                  Canonical
                </span>
              )}
            </div>

            <h3 className="text-base font-bold text-slate-900 mb-1">{section.name}</h3>
            <p className="text-xs text-slate-500 min-h-[36px] line-clamp-2 leading-relaxed">
              {section.description || 'No section description configured.'}
            </p>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 p-2">
                <span className="block text-xs font-bold text-slate-900">{section.categoryCount}</span>
                <span className="text-[10px] text-slate-400">Categories</span>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <span className="block text-xs font-bold text-slate-900">{section.serviceCount}</span>
                <span className="text-[10px] text-slate-400">Services</span>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <span className="block text-xs font-bold text-slate-900">{section.assignedEmployeeCount}</span>
                <span className="text-[10px] text-slate-400">Staff</span>
              </div>
            </div>

            <PermissionGate permission="sections.manage">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEdit(section)}
                className="w-full text-xs gap-1.5 border-slate-200 hover:bg-slate-50"
              >
                <Edit2 className="h-3 w-3 text-slate-500" />
                Configure Section
              </Button>
            </PermissionGate>
          </div>
        </Card>
      ))}
    </div>
  );
};
