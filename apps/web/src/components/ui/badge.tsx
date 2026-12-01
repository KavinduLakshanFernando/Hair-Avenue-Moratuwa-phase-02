import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-[#EBDDE8] bg-[#F6EAF2] text-[#70204F] shadow-2xs',
        secondary:
          'border-[#EBDDE8] bg-[#FAF7F2] text-stone-700 hover:bg-[#F6EAF2]/60',
        destructive:
          'border-rose-200/80 bg-rose-50 text-rose-700 shadow-2xs hover:bg-rose-100',
        success:
          'border-emerald-200/80 bg-emerald-50 text-emerald-700 shadow-2xs hover:bg-emerald-100',
        gold:
          'border-[#70204F]/40 bg-[#70204F] text-white shadow-2xs',
        outline:
          'border-[#EBDDE8] text-stone-800 bg-white/80',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
