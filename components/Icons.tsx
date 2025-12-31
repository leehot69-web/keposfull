import React from 'react';

interface IconProps extends React.SVGProps<SVGSVGElement> {
    size?: number | string;
    isActive?: boolean;
}

export const HomeIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <defs>
            <linearGradient id="homeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#4f46e5" />
            </linearGradient>
        </defs>
        <path d="M12 3L4 9V21H9V15H15V21H20V9L12 3Z" fill={isActive ? "currentColor" : "url(#homeGradient)"} />
    </svg>
);

export const ReportsIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <defs>
            <linearGradient id="reportsGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
        </defs>
        <path d="M19 3H5C3.89 3 3 3.9 3 5V19C3 20.1 3.89 21 5 21H19C20.1 21 21 20.1 21 19V5C21 3.9 20.1 3 19 3ZM19 19H5V5H19V19ZM7 10H17V12H7V10ZM7 14H17V16H7V14ZM7 6H17V8H7V6Z" fill={isActive ? "currentColor" : "url(#reportsGradient)"} />
    </svg>
);

export const UserIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <defs>
            <linearGradient id="userGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#059669" />
            </linearGradient>
        </defs>
        <path d="M12 12C14.21 12 16 10.21 16 8C16 5.79 14.21 4 12 4C9.79 4 8 5.79 8 8C8 10.21 9.79 12 12 12ZM12 14C9.33 14 4 15.34 4 18V20H20V18C20 15.34 14.67 14 12 14Z" fill={isActive ? "currentColor" : "url(#userGradient)"} />
    </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <defs>
            <linearGradient id="settingsGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#475569" />
            </linearGradient>
        </defs>
        <path d="M19.14 12.94C19.18 12.63 19.2 12.32 19.2 12C19.2 11.68 19.18 11.37 19.14 11.06L21.31 9.37C21.51 9.21 21.57 8.94 21.44 8.71L19.39 5.16C19.26 4.93 18.99 4.84 18.76 4.93L16.2 5.96C15.67 5.56 15.1 5.22 14.48 4.97L14.1 2.25C14.06 2.01 13.85 1.83 13.6 1.83H9.49C9.24 1.83 9.03 2.01 8.99 2.25L8.61 4.97C7.99 5.22 7.42 5.56 6.89 5.96L4.33 4.93C4.1 4.84 3.83 4.93 3.7 5.16L1.65 8.71C1.52 8.94 1.58 9.21 1.78 9.37L3.95 11.06C3.91 11.37 3.89 11.68 3.89 12C3.89 12.32 3.91 12.63 3.95 12.94L1.78 14.63C1.58 14.79 1.52 15.06 1.65 15.29L3.7 18.84C3.83 19.07 4.1 19.16 4.33 19.07L6.89 18.04C7.42 18.44 7.99 18.78 8.61 19.03L8.99 21.75C9.03 21.99 9.24 22.17 9.49 22.17H13.6C13.85 22.17 14.06 21.99 14.1 21.75L14.48 19.03C15.1 18.78 15.67 18.44 16.2 18.04L18.76 19.07C18.99 19.16 19.26 19.07 19.39 18.84L21.44 15.29C21.57 15.06 21.51 14.79 21.31 14.63L19.14 12.94ZM11.55 15.14C9.8 15.14 8.39 13.73 8.39 11.98C8.39 10.23 9.8 8.82 11.55 8.82C13.3 8.82 14.71 10.23 14.71 11.98C14.71 13.73 13.3 15.14 11.55 15.14Z" fill={isActive ? "currentColor" : "url(#settingsGradient)"} />
    </svg>
);

export const EditIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <defs>
            <linearGradient id="editGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ec4899" />
                <stop offset="100%" stopColor="#db2777" />
            </linearGradient>
        </defs>
        <path d="M3 17.25V21H6.75L17.81 9.94L14.06 6.19L3 17.25ZM20.71 7.04C21.1 6.65 21.1 6.02 20.71 5.63L18.37 3.29C17.98 2.9 17.35 2.9 16.96 3.29L15.13 5.12L18.88 8.87L20.71 7.04Z" fill={isActive ? "currentColor" : "url(#editGradient)"} />
    </svg>
);

export const AuditIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <defs>
            <linearGradient id="auditGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f43f5e" />
                <stop offset="100%" stopColor="#e11d48" />
            </linearGradient>
        </defs>
        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" fill={isActive ? "currentColor" : "url(#auditGradient)"} />
    </svg>
);

export const LogoutIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" stroke={isActive ? "currentColor" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <path d="M12 5V19M5 12H19" stroke={isActive ? "currentColor" : "currentColor"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

export const MinusIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <path d="M5 12H19" stroke={isActive ? "currentColor" : "currentColor"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

export const ListIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <path d="M8 6H21M8 12H21M8 18H21M3 6H3.01M3 12H3.01M3 18H3.01" stroke={isActive ? "currentColor" : "currentColor"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

export const GiftIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <path d="M20 12V22H4V12M2 7H22V12H2V7ZM12 22V7M12 7C12 7 9.5 3 12 3C14.5 3 12 7 12 7ZM12 7C12 7 14.5 3 12 3C9.5 3 12 7 12 7Z" stroke={isActive ? "currentColor" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

export const WalletIcon: React.FC<IconProps> = ({ size = 24, isActive, ...props }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
        <path d="M20 7V5C20 3.89543 19.1046 3 18 3H5C3.89543 3 3 3.89543 3 5V19C3 20.1046 3.89543 21 5 21H18C19.1046 21 20 20.1046 20 19V17M20 7H14C12.8954 7 12 7.89543 12 9V15C12 16.1046 12.8954 17 14 17H20M20 7V17M20 12H18" stroke={isActive ? "currentColor" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);
