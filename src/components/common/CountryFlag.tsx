import React, { useId } from 'react';

interface CountryFlagProps {
  countryCode: string;
  className?: string;
}

export const getCountryCodeFromLocale = (localeCode: string): string => {
  const parts = localeCode.split('-');
  return (parts[1] || parts[0] || 'GB').toUpperCase();
};

export const CountryFlag: React.FC<CountryFlagProps> = ({
  countryCode,
  className = 'w-6 h-4',
}) => {
  const uid = useId().replace(/:/g, '');
  const code = countryCode.toUpperCase();

  const renderSvgContent = () => {
    switch (code) {
      case 'US':
        return (
          <>
            <rect width="36" height="24" fill="#B22234" />
            <rect y="1.85" width="36" height="1.85" fill="#FFFFFF" />
            <rect y="5.54" width="36" height="1.85" fill="#FFFFFF" />
            <rect y="9.23" width="36" height="1.85" fill="#FFFFFF" />
            <rect y="12.92" width="36" height="1.85" fill="#FFFFFF" />
            <rect y="16.62" width="36" height="1.85" fill="#FFFFFF" />
            <rect y="20.31" width="36" height="1.85" fill="#FFFFFF" />
            <rect width="15" height="12.92" fill="#3C3B6E" />
            <g fill="#FFFFFF">
              <circle cx="2.5" cy="2.2" r="0.7" />
              <circle cx="6.2" cy="2.2" r="0.7" />
              <circle cx="9.9" cy="2.2" r="0.7" />
              <circle cx="13.2" cy="2.2" r="0.7" />
              <circle cx="4.3" cy="4.4" r="0.7" />
              <circle cx="8" cy="4.4" r="0.7" />
              <circle cx="11.7" cy="4.4" r="0.7" />
              <circle cx="2.5" cy="6.6" r="0.7" />
              <circle cx="6.2" cy="6.6" r="0.7" />
              <circle cx="9.9" cy="6.6" r="0.7" />
              <circle cx="13.2" cy="6.6" r="0.7" />
              <circle cx="4.3" cy="8.8" r="0.7" />
              <circle cx="8" cy="8.8" r="0.7" />
              <circle cx="11.7" cy="8.8" r="0.7" />
              <circle cx="2.5" cy="10.9" r="0.7" />
              <circle cx="6.2" cy="10.9" r="0.7" />
              <circle cx="9.9" cy="10.9" r="0.7" />
              <circle cx="13.2" cy="10.9" r="0.7" />
            </g>
          </>
        );

      case 'GB':
        return (
          <>
            <defs>
              <clipPath id={`gb-${uid}`}>
                <rect width="36" height="24" />
              </clipPath>
            </defs>
            <g clipPath={`url(#gb-${uid})`}>
              <rect width="36" height="24" fill="#012169" />
              <path d="M0,0 L36,24 M36,0 L0,24" stroke="#FFFFFF" strokeWidth="4.8" />
              <path d="M0,0 L36,24 M36,0 L0,24" stroke="#C8102E" strokeWidth="2.4" />
              <path d="M18,0 V24 M0,12 H36" stroke="#FFFFFF" strokeWidth="7.2" />
              <path d="M18,0 V24 M0,12 H36" stroke="#C8102E" strokeWidth="4.2" />
            </g>
          </>
        );

      case 'BD':
        return (
          <>
            <rect width="36" height="24" fill="#006A4E" />
            <circle cx="16.2" cy="12" r="7.2" fill="#F42A41" />
          </>
        );

      case 'IN':
        return (
          <>
            <rect width="36" height="8" fill="#FF9933" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#138808" />
            <circle cx="18" cy="12" r="3.1" fill="none" stroke="#000080" strokeWidth="0.7" />
            <circle cx="18" cy="12" r="0.7" fill="#000080" />
            <path
              d="M18,8.9 V15.1 M14.9,12 H21.1 M15.8,9.8 L20.2,14.2 M20.2,9.8 L15.8,14.2"
              stroke="#000080"
              strokeWidth="0.45"
            />
          </>
        );

      case 'PK':
        return (
          <>
            <rect width="9" height="24" fill="#FFFFFF" />
            <rect x="9" width="27" height="24" fill="#01411C" />
            <circle cx="22.5" cy="12" r="5.5" fill="#FFFFFF" />
            <circle cx="24" cy="10.9" r="4.7" fill="#01411C" />
            <polygon
              points="26,8.2 26.6,9.8 28.3,9.8 27,10.8 27.5,12.4 26,11.4 24.5,12.4 25,10.8 23.7,9.8 25.4,9.8"
              fill="#FFFFFF"
            />
          </>
        );

      case 'CN':
        return (
          <>
            <rect width="36" height="24" fill="#DE2910" />
            <polygon
              points="6.5,3.2 7.4,5.9 10.2,5.9 7.9,7.6 8.8,10.3 6.5,8.6 4.2,10.3 5.1,7.6 2.8,5.9 5.6,5.9"
              fill="#FFDE00"
            />
            <circle cx="12.2" cy="3.2" r="0.9" fill="#FFDE00" />
            <circle cx="14.2" cy="5.4" r="0.9" fill="#FFDE00" />
            <circle cx="14.2" cy="8.4" r="0.9" fill="#FFDE00" />
            <circle cx="12.2" cy="10.6" r="0.9" fill="#FFDE00" />
          </>
        );

      case 'JP':
        return (
          <>
            <rect width="36" height="24" fill="#FFFFFF" />
            <circle cx="18" cy="12" r="6.8" fill="#BC002D" />
          </>
        );

      case 'KR':
        return (
          <>
            <rect width="36" height="24" fill="#FFFFFF" />
            <g transform="translate(18 12)">
              <path d="M-5.5,0 A5.5,5.5 0 0,1 5.5,0 A2.75,2.75 0 0,1 0,0 A2.75,2.75 0 0,0 -5.5,0 Z" fill="#CD2E3A" />
              <path d="M5.5,0 A5.5,5.5 0 0,1 -5.5,0 A2.75,2.75 0 0,1 0,0 A2.75,2.75 0 0,0 5.5,0 Z" fill="#0047A0" />
            </g>
            <g stroke="#111827" strokeWidth="1.2" strokeLinecap="butt">
              <line x1="6.5" y1="7.2" x2="10.2" y2="4.4" />
              <line x1="7.7" y1="8.7" x2="11.4" y2="5.9" />
              <line x1="25.8" y1="4.4" x2="29.5" y2="7.2" />
              <line x1="24.6" y1="5.9" x2="28.3" y2="8.7" />
              <line x1="6.5" y1="16.8" x2="10.2" y2="19.6" />
              <line x1="7.7" y1="15.3" x2="11.4" y2="18.1" />
              <line x1="25.8" y1="19.6" x2="29.5" y2="16.8" />
              <line x1="24.6" y1="18.1" x2="28.3" y2="15.3" />
            </g>
          </>
        );

      case 'SA':
        return (
          <>
            <rect width="36" height="24" fill="#006C35" />
            <path
              d="M10.5,9.5 H25.5 M12,7.5 V10.5 M15,7.2 V10.5 M18.5,7.4 V10.5 M21.5,7.2 V10.5 M24.5,7.6 V10.5"
              stroke="#FFFFFF"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <line x1="10" y1="15.5" x2="26" y2="15.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="23.5" y1="14" x2="23.5" y2="17" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />
          </>
        );

      case 'AE':
        return (
          <>
            <rect x="9" y="0" width="27" height="8" fill="#00732F" />
            <rect x="9" y="8" width="27" height="8" fill="#FFFFFF" />
            <rect x="9" y="16" width="27" height="8" fill="#000000" />
            <rect width="9.5" height="24" fill="#FF0000" />
          </>
        );

      case 'QA':
        return (
          <>
            <rect width="36" height="24" fill="#8D1B3D" />
            <polygon
              points="0,0 11,0 13.5,1.5 11,3 13.5,4.5 11,6 13.5,7.5 11,9 13.5,10.5 11,12 13.5,13.5 11,15 13.5,16.5 11,18 13.5,19.5 11,21 13.5,22.5 11,24 0,24"
              fill="#FFFFFF"
            />
          </>
        );

      case 'KW':
        return (
          <>
            <rect width="36" height="8" fill="#007A3D" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#CE1126" />
            <polygon points="0,0 10.5,8 10.5,16 0,24" fill="#000000" />
          </>
        );

      case 'TR':
        return (
          <>
            <rect width="36" height="24" fill="#E30A17" />
            <circle cx="14.5" cy="12" r="5.6" fill="#FFFFFF" />
            <circle cx="15.9" cy="12" r="4.5" fill="#E30A17" />
            <polygon
              points="21.5,9.4 22.1,11.1 23.9,11.1 22.4,12.1 23,13.8 21.5,12.8 20,13.8 20.6,12.1 19.1,11.1 20.9,11.1"
              fill="#FFFFFF"
            />
          </>
        );

      case 'DE':
        return (
          <>
            <rect width="36" height="8" fill="#000000" />
            <rect y="8" width="36" height="8" fill="#DD0000" />
            <rect y="16" width="36" height="8" fill="#FFCE00" />
          </>
        );

      case 'FR':
        return (
          <>
            <rect width="12" height="24" fill="#002395" />
            <rect x="12" width="12" height="24" fill="#FFFFFF" />
            <rect x="24" width="12" height="24" fill="#ED2939" />
          </>
        );

      case 'ES':
        return (
          <>
            <rect width="36" height="6" fill="#AA151B" />
            <rect y="6" width="36" height="12" fill="#F1BF00" />
            <rect y="18" width="36" height="6" fill="#AA151B" />
            <rect x="8.5" y="9" width="4" height="5.5" rx="1" fill="#AA151B" />
            <rect x="9" y="8" width="3" height="1.2" fill="#B45309" />
          </>
        );

      case 'IT':
        return (
          <>
            <rect width="12" height="24" fill="#009246" />
            <rect x="12" width="12" height="24" fill="#FFFFFF" />
            <rect x="24" width="12" height="24" fill="#CE2B37" />
          </>
        );

      case 'PT':
        return (
          <>
            <rect width="14" height="24" fill="#006600" />
            <rect x="14" width="22" height="24" fill="#FF0000" />
            <circle cx="14" cy="12" r="4.5" fill="#FFFF00" />
            <rect x="12" y="10" width="4" height="4" rx="1" fill="#FF0000" />
            <rect x="12.8" y="10.8" width="2.4" height="2.4" fill="#FFFFFF" />
          </>
        );

      case 'NL':
        return (
          <>
            <rect width="36" height="8" fill="#AE1C28" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#21468B" />
          </>
        );

      case 'RU':
        return (
          <>
            <rect width="36" height="8" fill="#FFFFFF" />
            <rect y="8" width="36" height="8" fill="#0039A6" />
            <rect y="16" width="36" height="8" fill="#D52B1E" />
          </>
        );

      case 'BR':
        return (
          <>
            <rect width="36" height="24" fill="#009C3B" />
            <polygon points="18,3 32,12 18,21 4,12" fill="#FFDF00" />
            <circle cx="18" cy="12" r="4.8" fill="#002776" />
            <path d="M13.5,11.2 Q18,9.8 22.5,12.5" stroke="#FFFFFF" strokeWidth="1" fill="none" />
          </>
        );

      case 'CA':
        return (
          <>
            <rect width="9" height="24" fill="#FF0000" />
            <rect x="9" width="18" height="24" fill="#FFFFFF" />
            <rect x="27" width="9" height="24" fill="#FF0000" />
            <polygon
              points="18,5.5 19.3,8.8 21.8,8 20.6,11.2 23.2,11.8 21.3,13.8 21.7,15.5 18.6,14.9 18.6,18.2 17.4,18.2 17.4,14.9 14.3,15.5 14.7,13.8 12.8,11.8 15.4,11.2 14.2,8 16.7,8.8"
              fill="#FF0000"
            />
          </>
        );

      case 'AU':
        return (
          <>
            <defs>
              <clipPath id={`au-${uid}`}>
                <rect width="18" height="12" />
              </clipPath>
            </defs>
            <rect width="36" height="24" fill="#00008B" />
            <g clipPath={`url(#au-${uid})`}>
              <path d="M0,0 L18,12 M18,0 L0,12" stroke="#FFFFFF" strokeWidth="2.6" />
              <path d="M0,0 L18,12 M18,0 L0,12" stroke="#FF0000" strokeWidth="1.3" />
              <path d="M9,0 V12 M0,6 H18" stroke="#FFFFFF" strokeWidth="3.8" />
              <path d="M9,0 V12 M0,6 H18" stroke="#FF0000" strokeWidth="2.2" />
            </g>
            <g fill="#FFFFFF">
              <circle cx="9" cy="17.8" r="1.9" />
              <circle cx="27" cy="5.5" r="1.1" />
              <circle cx="23" cy="10.5" r="1.1" />
              <circle cx="30.5" cy="9.8" r="1.1" />
              <circle cx="27" cy="16.8" r="1.2" />
              <circle cx="29.5" cy="13.5" r="0.8" />
            </g>
          </>
        );

      case 'SG':
        return (
          <>
            <rect width="36" height="12" fill="#EF3340" />
            <rect y="12" width="36" height="12" fill="#FFFFFF" />
            <circle cx="8.5" cy="6" r="4.1" fill="#FFFFFF" />
            <circle cx="10.2" cy="6" r="3.6" fill="#EF3340" />
            <g fill="#FFFFFF">
              <circle cx="12.2" cy="4.2" r="0.7" />
              <circle cx="14.2" cy="5.6" r="0.7" />
              <circle cx="13.4" cy="7.9" r="0.7" />
              <circle cx="11" cy="7.9" r="0.7" />
              <circle cx="10.2" cy="5.6" r="0.7" />
            </g>
          </>
        );

      case 'MY':
        return (
          <>
            <rect width="36" height="24" fill="#CC0001" />
            <rect y="1.7" width="36" height="1.7" fill="#FFFFFF" />
            <rect y="5.1" width="36" height="1.7" fill="#FFFFFF" />
            <rect y="8.5" width="36" height="1.7" fill="#FFFFFF" />
            <rect y="12" width="36" height="1.7" fill="#FFFFFF" />
            <rect y="15.4" width="36" height="1.7" fill="#FFFFFF" />
            <rect y="18.8" width="36" height="1.7" fill="#FFFFFF" />
            <rect y="22.3" width="36" height="1.7" fill="#FFFFFF" />
            <rect width="18" height="13.7" fill="#010066" />
            <circle cx="7.4" cy="6.8" r="3.8" fill="#FFCC00" />
            <circle cx="8.8" cy="6.8" r="3.2" fill="#010066" />
            <circle cx="12.2" cy="6.8" r="2.1" fill="#FFCC00" />
          </>
        );

      case 'ID':
        return (
          <>
            <rect width="36" height="12" fill="#CE1126" />
            <rect y="12" width="36" height="12" fill="#FFFFFF" />
          </>
        );

      case 'TH':
        return (
          <>
            <rect width="36" height="4" fill="#A51931" />
            <rect y="4" width="36" height="4" fill="#F4F5F8" />
            <rect y="8" width="36" height="8" fill="#2D2A4A" />
            <rect y="16" width="36" height="4" fill="#F4F5F8" />
            <rect y="20" width="36" height="4" fill="#A51931" />
          </>
        );

      case 'VN':
        return (
          <>
            <rect width="36" height="24" fill="#DA251D" />
            <polygon
              points="18,5.5 19.6,10.2 24.6,10.2 20.6,13.1 22.1,17.8 18,14.9 13.9,17.8 15.4,13.1 11.4,10.2 16.4,10.2"
              fill="#FFFF00"
            />
          </>
        );

      case 'PH':
        return (
          <>
            <rect width="36" height="12" fill="#0038A8" />
            <rect y="12" width="36" height="12" fill="#CE1126" />
            <polygon points="0,0 16.5,12 0,24" fill="#FFFFFF" />
            <circle cx="6" cy="12" r="2.7" fill="#FCD116" />
            <circle cx="2" cy="3.6" r="0.9" fill="#FCD116" />
            <circle cx="2" cy="20.4" r="0.9" fill="#FCD116" />
            <circle cx="12.8" cy="12" r="0.9" fill="#FCD116" />
          </>
        );

      case 'EG':
        return (
          <>
            <rect width="36" height="8" fill="#CE1126" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#000000" />
            <path d="M16.5,9.5 H19.5 L19,14.5 H17 Z" fill="#C09300" />
            <circle cx="18" cy="9.2" r="0.9" fill="#C09300" />
          </>
        );

      case 'NG':
        return (
          <>
            <rect width="12" height="24" fill="#008751" />
            <rect x="12" width="12" height="24" fill="#FFFFFF" />
            <rect x="24" width="12" height="24" fill="#008751" />
          </>
        );

      case 'ZA':
        return (
          <>
            <defs>
              <clipPath id={`za-${uid}`}>
                <rect width="36" height="24" />
              </clipPath>
            </defs>
            <g clipPath={`url(#za-${uid})`}>
              <rect width="36" height="12" fill="#E03C31" />
              <rect y="12" width="36" height="12" fill="#001489" />
              <path d="M0,0 L16,12 L0,24 M16,12 H36" stroke="#FFFFFF" strokeWidth="6.8" fill="none" />
              <path d="M0,0 L16,12 L0,24 M16,12 H36" stroke="#007749" strokeWidth="4.4" fill="none" />
              <polygon points="0,3.2 11.4,12 0,20.8" fill="#FFB81C" />
              <polygon points="0,5.2 8.8,12 0,18.8" fill="#000000" />
            </g>
          </>
        );

      case 'KE':
        return (
          <>
            <rect width="36" height="6.8" fill="#000000" />
            <rect y="6.8" width="36" height="1.3" fill="#FFFFFF" />
            <rect y="8.1" width="36" height="7.8" fill="#BB0000" />
            <rect y="15.9" width="36" height="1.3" fill="#FFFFFF" />
            <rect y="17.2" width="36" height="6.8" fill="#006600" />
            <ellipse cx="18" cy="12" rx="3" ry="5.5" fill="#BB0000" stroke="#FFFFFF" strokeWidth="0.9" />
            <ellipse cx="18" cy="12" rx="1.1" ry="2.2" fill="#FFFFFF" />
          </>
        );

      case 'MX':
        return (
          <>
            <rect width="12" height="24" fill="#006847" />
            <rect x="12" width="12" height="24" fill="#FFFFFF" />
            <rect x="24" width="12" height="24" fill="#CE1126" />
            <circle cx="18" cy="12" r="2.7" fill="#8B5E34" />
            <path d="M15.8,13.5 Q18,15 20.2,13.5" stroke="#006847" strokeWidth="1" fill="none" />
          </>
        );

      case 'AR':
        return (
          <>
            <rect width="36" height="8" fill="#74ACDF" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#74ACDF" />
            <circle cx="18" cy="12" r="2.5" fill="#F6B40E" />
          </>
        );

      case 'SE':
        return (
          <>
            <rect width="36" height="24" fill="#006AA7" />
            <rect x="10" width="4.8" height="24" fill="#FECC02" />
            <rect y="9.6" width="36" height="4.8" fill="#FECC02" />
          </>
        );

      case 'SY':
        return (
          <>
            <rect width="36" height="8" fill="#CE1126" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#000000" />
            <polygon points="12.5,10 13,11.4 14.4,11.4 13.3,12.2 13.7,13.6 12.5,12.8 11.3,13.6 11.7,12.2 10.6,11.4 12,11.4" fill="#007A3D" />
            <polygon points="23.5,10 24,11.4 25.4,11.4 24.3,12.2 24.7,13.6 23.5,12.8 22.3,13.6 22.7,12.2 21.6,11.4 23,11.4" fill="#007A3D" />
          </>
        );

      case 'LB':
        return (
          <>
            <rect width="36" height="6" fill="#EE161F" />
            <rect y="6" width="36" height="12" fill="#FFFFFF" />
            <rect y="18" width="36" height="6" fill="#EE161F" />
            <polygon points="18,7 13,15.5 23,15.5" fill="#00A651" />
            <rect x="17" y="15.3" width="2" height="2" fill="#00A651" />
          </>
        );

      case 'IQ':
        return (
          <>
            <rect width="36" height="8" fill="#CE1126" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#000000" />
            <path d="M12,12 H15.5 M17.2,12 H20 M21.5,12 H24" stroke="#007A3D" strokeWidth="1.5" strokeLinecap="round" />
          </>
        );

      case 'IR':
        return (
          <>
            <rect width="36" height="8" fill="#239F40" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#DA0000" />
            <circle cx="18" cy="12" r="2.2" fill="none" stroke="#DA0000" strokeWidth="1.1" />
            <line x1="18" y1="9.6" x2="18" y2="14.4" stroke="#DA0000" strokeWidth="1" />
          </>
        );

      default:
        return (
          <>
            <rect width="36" height="24" fill="#E2E8F0" />
            <circle cx="18" cy="12" r="6" fill="#94A3B8" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 36 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`inline-block shrink-0 overflow-hidden rounded-[3px] border border-slate-300/70 shadow-2xs ${className}`}
    >
      {renderSvgContent()}
    </svg>
  );
};
