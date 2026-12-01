import * as React from 'react';
import { Scissors } from 'lucide-react';
import { normalizeServiceImageUrl } from '../utils/serviceImageUrl';
import { cn } from '@/lib/utils';

type ServiceThumbProps = {
  name: string;
  imageUrl?: string | null;
  size?: 'sm' | 'md';
  className?: string;
};

const SIZE_CLASS = {
  sm: 'h-9 w-9 rounded-lg',
  md: 'h-[72px] w-[72px] rounded-lg',
} as const;

export const ServiceThumb: React.FC<ServiceThumbProps> = ({
  name,
  imageUrl,
  size = 'md',
  className,
}) => {
  const [failed, setFailed] = React.useState(false);
  const src = normalizeServiceImageUrl(imageUrl);
  const showImage = Boolean(src) && !failed;

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden bg-[#F3F4F6] ring-1 ring-[#E8EAED]',
        SIZE_CLASS[size],
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <Scissors size={size === 'sm' ? 16 : 26} className="text-[#9CA3AF]" aria-hidden />
      )}
    </div>
  );
};