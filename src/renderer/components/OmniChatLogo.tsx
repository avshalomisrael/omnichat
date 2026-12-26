import React from 'react';

interface OmniChatLogoProps {
  size?: number;
  className?: string;
}

export const OmniChatLogo: React.FC<OmniChatLogoProps> = ({ size = 32, className = '' }) => {
  const uid = React.useId().replace(/:/g, '');
  const bgId = `oc-bg-${uid}`;
  const backId = `oc-back-${uid}`;
  const frontId = `oc-front-${uid}`;
  const borderId = `oc-border-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      className={className}
      aria-label="OmniChat logo"
      role="img"
    >
      <defs>
        <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0B1120" />
          <stop offset="55%" stopColor="#141C3A" />
          <stop offset="100%" stopColor="#241B52" />
        </linearGradient>
        <linearGradient id={borderId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#C084FC" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={backId} x1="15%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id={frontId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="48%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="120" height="120" rx="28" fill={`url(#${bgId})`} />
      <rect
        x="5"
        y="5"
        width="118"
        height="118"
        rx="27"
        fill="none"
        stroke={`url(#${borderId})`}
        strokeWidth="2.5"
      />

      {/* Subtle orbital ring */}
      <circle
        cx="64"
        cy="64"
        r="45"
        fill="none"
        stroke={`url(#${frontId})`}
        strokeWidth="1.5"
        opacity="0.35"
      />

      {/* Back speech bubble */}
      <path
        d="M59 30 H90 C98.5 30 105 36.5 105 45 V62 C105 70.5 98.5 77 90 77 H88 L94 88 C95 89.8 93.2 91.6 91.4 90.8 L77 77 H59 C50.5 77 44 70.5 44 62 V45 C44 36.5 50.5 30 59 30 Z"
        fill={`url(#${backId})`}
        opacity="0.95"
      />

      {/* Front primary omni chat bubble */}
      <path
        d="M39 49 H72 C81 49 88 56 88 65 V79 C88 88 81 95 72 95 H48 L33 106 C31.2 107.2 28.8 105.6 29.4 103.5 L33 93.6 C26.5 91.2 22.5 85.4 22.5 79 V65 C22.5 56 29.8 49 39 49 Z"
        fill={`url(#${frontId})`}
      />

      {/* Three unified dots */}
      <circle cx="42.5" cy="72" r="4.8" fill="#FFFFFF" />
      <circle cx="55.3" cy="72" r="4.8" fill="#FFFFFF" />
      <circle cx="68.1" cy="72" r="4.8" fill="#FFFFFF" />
    </svg>
  );
};
