import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.99]',
  {
    variants: {
      variant: {
        default: 'bg-[#70204F] text-white shadow-xs hover:bg-[#5C1B42] hover:shadow-sm focus-visible:ring-[#70204F]',
        destructive: 'bg-rose-600 text-white shadow-xs hover:bg-rose-700 focus-visible:ring-rose-500',
        outline: 'border border-[#EBDDE8] bg-white text-[#281B2A] shadow-xs hover:bg-[#F6EAF2] hover:text-[#70204F] hover:border-[#DCB0CC]',
        secondary: 'bg-[#F6EAF2] text-[#281B2A] shadow-xs hover:bg-[#ECCFE2] hover:text-[#70204F]',
        ghost: 'text-[#281B2A] hover:bg-[#F6EAF2] hover:text-[#70204F]',
        link: 'text-[#70204F] underline-offset-4 hover:underline hover:text-[#5C1B42]',
        gold: 'bg-gradient-to-r from-[#70204F] to-[#4B173C] text-white shadow-sm hover:opacity-95',
        plum: 'bg-gradient-to-r from-[#70204F] to-[#4B173C] text-white shadow-sm hover:opacity-95',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-7 text-base font-semibold',
        icon: 'h-9 w-9 rounded-xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
