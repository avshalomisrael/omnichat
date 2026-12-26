import React from 'react';
import { ChatPlatform, PLATFORM_CONFIGS } from '../../shared/types';

interface PlatformIconProps {
  platform: ChatPlatform;
  size?: number;
  className?: string;
}

export const PlatformIcon: React.FC<PlatformIconProps> = ({
  platform,
  size = 22,
  className = '',
}) => {
  const color = PLATFORM_CONFIGS[platform]?.color || '#38BDF8';

  const renderMark = () => {
    switch (platform) {
      case 'whatsapp':
        return (
          <path
            d="M12 3.2c-4.86 0-8.8 3.9-8.8 8.7 0 1.65.46 3.2 1.26 4.52L3.2 20.8l4.52-1.18a8.85 8.85 0 0 0 4.28 1.1c4.86 0 8.8-3.9 8.8-8.72 0-4.8-3.94-8.8-8.8-8.8zm4.8 12.24c-.2.57-1.18 1.1-1.62 1.16-.42.06-.95.09-1.53-.1-.36-.11-.82-.26-1.4-.52-2.46-1.06-4.06-3.54-4.18-3.7-.12-.17-1-1.32-1-2.52 0-1.2.63-1.79.85-2.03.22-.24.49-.3.65-.3h.47c.15 0 .35-.06.55.42.2.49.68 1.68.74 1.8.06.12.1.27.02.43-.08.16-.12.26-.24.4-.12.14-.26.32-.37.43-.12.12-.25.25-.11.49.14.24.64 1.05 1.37 1.7.94.84 1.73 1.1 1.98 1.22.24.12.39.1.53-.06.14-.16.61-.71.77-.95.16-.24.33-.2.55-.12.22.08 1.43.67 1.67.8.24.12.4.18.46.28.06.1.06.59-.14 1.16z"
            fill="#FFFFFF"
          />
        );
      case 'telegram':
        return (
          <path
            d="M19.85 5.45 4.35 11.42c-1.05.42-1.04 1.01-.19 1.27l3.98 1.24 9.2-5.8c.43-.26.83-.12.5.17l-7.45 6.73-.28 4.18c.41 0 .59-.19.82-.41l1.97-1.91 4.1 3.03c.75.42 1.3.2 1.49-.7l2.69-12.67c.27-1.1-.42-1.6-1.13-1.1z"
            fill="#FFFFFF"
          />
        );
      case 'discord':
        return (
          <path
            d="M18.93 6.26a13.3 13.3 0 0 0-3.28-1.02c-.14.25-.3.59-.42.86a12.3 12.3 0 0 0-3.66 0c-.11-.27-.28-.61-.42-.86-1.15.2-2.25.55-3.29 1.03-2.08 3.1-2.64 6.13-2.36 9.11a13.4 13.4 0 0 0 4.02 2.03c.32-.44.61-.91.86-1.4-.47-.18-.92-.4-1.35-.65.11-.08.22-.17.33-.26 2.6 1.2 5.42 1.2 7.99 0 .11.09.22.18.33.26-.43.25-.88.47-1.35.65.25.49.54.96.86 1.4a13.3 13.3 0 0 0 4.02-2.03c.33-3.46-.56-6.46-2.36-9.12zM9.7 13.55c-.79 0-1.44-.73-1.44-1.62s.63-1.62 1.44-1.62c.81 0 1.45.73 1.44 1.62 0 .89-.63 1.62-1.44 1.62zm5.33 0c-.79 0-1.44-.73-1.44-1.62s.63-1.62 1.44-1.62c.81 0 1.45.73 1.44 1.62 0 .89-.63 1.62-1.44 1.62z"
            fill="#FFFFFF"
          />
        );
      case 'slack':
        return (
          <g fill="#FFFFFF">
            <rect x="6" y="10.2" width="5.2" height="2.4" rx="1.2" />
            <circle cx="9.8" cy="7.6" r="1.3" />
            <rect x="11.6" y="5.8" width="2.4" height="5.2" rx="1.2" />
            <circle cx="16.4" cy="9.8" r="1.3" />
            <rect x="12.8" y="11.4" width="5.2" height="2.4" rx="1.2" />
            <circle cx="14.2" cy="16.4" r="1.3" />
            <rect x="10" y="13" width="2.4" height="5.2" rx="1.2" />
            <circle cx="7.6" cy="14.2" r="1.3" />
          </g>
        );
      case 'messenger':
        return (
          <path
            d="M12 3.5c-4.7 0-8.5 3.5-8.5 7.9 0 2.48 1.22 4.7 3.12 6.14v3.02l2.86-1.58c.8.22 1.65.34 2.52.34 4.7 0 8.5-3.52 8.5-7.92s-3.8-7.9-8.5-7.9zm.87 10.63-2.16-2.3-4.22 2.3 4.64-4.93 2.22 2.3 4.16-2.3-4.64 4.93z"
            fill="#FFFFFF"
          />
        );
      case 'matrix':
        return (
          <g fill="#FFFFFF">
            <path d="M5.5 5.5H8v1.4H6.9v10.2H8v1.4H5.5v-13zm13 0v13H16v-1.4h1.1V6.9H16V5.5h2.5z" />
            <circle cx="10.2" cy="10.2" r="1.15" />
            <circle cx="13.8" cy="10.2" r="1.15" />
            <circle cx="10.2" cy="13.8" r="1.15" />
            <circle cx="13.8" cy="13.8" r="1.15" />
          </g>
        );
      case 'teams':
        return (
          <g fill="#FFFFFF">
            <circle cx="15.8" cy="8.2" r="1.9" opacity="0.85" />
            <rect x="6.2" y="8.2" width="7.8" height="7.8" rx="1.6" />
            <path
              d="M8.6 10.8h3v.95h-1.02v2.9h-.96v-2.9H8.6v-.95z"
              fill={color}
            />
            <path d="M14.7 11.2h2.7a1 1 0 0 1 1 1v2.2a2 2 0 0 1-2 2h-1.1" opacity="0.85" />
          </g>
        );
      case 'gchat':
        return (
          <path
            d="M6.5 6.5h11A2.5 2.5 0 0 1 20 9v5.2a2.5 2.5 0 0 1-2.5 2.5H10l-4 3.1V16.7H6.5A2.5 2.5 0 0 1 4 14.2V9a2.5 2.5 0 0 1 2.5-2.5z"
            fill="#FFFFFF"
          />
        );
      case 'x':
        return (
          <path
            d="M15.9 6h2.2l-4.8 5.48L18.9 18h-4.4l-3.45-4.51L7.1 18H4.9l5.13-5.86L4.6 6h4.52l3.12 4.12L15.9 6zm-.77 10.7h1.22L8.4 7.22H7.09l8.04 9.48z"
            fill="#FFFFFF"
          />
        );
      case 'custom':
      default:
        return (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="7" />
            <path d="M5 12h14M12 5a10 10 0 0 1 0 14M12 5a10 10 0 0 0 0 14" />
          </g>
        );
    }
  };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      style={{ flexShrink: 0, display: 'block' }}
      aria-hidden="true"
    >
      <rect
        x="0.5"
        y="0.5"
        width="23"
        height="23"
        rx="6"
        fill={platform === 'x' ? '#0f172a' : color}
        stroke={platform === 'x' ? 'rgba(255,255,255,0.22)' : 'none'}
      />
      {renderMark()}
    </svg>
  );
};
