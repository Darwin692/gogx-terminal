import React from 'react';
import {WillLogo} from './WillLogo';

export interface GOGXBrokerLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Self-contained inline SVG wordmark for GOGX Terminal (zero external images).
 */
export const GOGXBrokerLogo: React.FC<GOGXBrokerLogoProps> = ({
  size = 'sm',
  className = '',
}) => {
  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <WillLogo size={size} showWordmark={false} />
      <span className="font-extrabold tracking-tight text-white text-sm">
        GOGX <span className="text-[#3B82F6] font-semibold">Terminal</span>
      </span>
    </span>
  );
};

export const WillvestiaBrokerLogo = GOGXBrokerLogo;
