
import React, { useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastProps {
  toast: ToastMessage;
  onClose: (id: string) => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// TOAST COMPONENT - DISEÑO 2025 CON GLASSMORPHISM
// ═══════════════════════════════════════════════════════════════════════════
const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(toast.id);
    }, 2000); // Reducido a 2 segundos

    return () => clearTimeout(timer);
  }, [toast.id, onClose]);

  const getToastConfig = () => {
    switch (toast.type) {
      case 'success':
        return {
          bg: 'bg-emerald-500/90',
          border: 'border-emerald-400/20',
          glow: 'shadow-emerald-900/10',
          icon: (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          )
        };
      case 'error':
        return {
          bg: 'bg-red-500/90',
          border: 'border-red-400/20',
          glow: 'shadow-red-900/10',
          icon: (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          )
        };
      default:
        return {
          bg: 'bg-slate-800/90',
          border: 'border-slate-500/20',
          glow: 'shadow-slate-900/10',
          icon: (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          )
        };
    }
  };

  const config = getToastConfig();

  return (
    <div className={`
      flex items-center gap-3 px-4 py-2.5
      rounded-xl shadow-lg ${config.glow}
      backdrop-blur-md border ${config.border}
      ${config.bg} text-white
      mb-2 animate-slideInRight max-w-xs ml-auto
      hover:brightness-110 transition-all duration-300
    `}>
      <div className="flex-shrink-0 bg-white/15 p-1.5 rounded-lg">
        {config.icon}
      </div>
      <p className="font-bold text-xs leading-tight flex-grow pr-1">{toast.message}</p>
      <button
        onClick={() => onClose(toast.id)}
        className="flex-shrink-0 text-white/50 hover:text-white p-1 rounded-lg hover:bg-white/20 transition-all duration-200"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>
    </div>
  );
};

interface ToastContainerProps {
  toasts: ToastMessage[];
  removeToast: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, removeToast }) => {
  return (
    <div className="fixed top-6 right-6 z-[300] flex flex-col items-end pointer-events-none px-4">
      <div className="pointer-events-auto w-full max-w-xs">
        {toasts.map(toast => (
          <Toast key={toast.id} toast={toast} onClose={removeToast} />
        ))}
      </div>
      <style>{`
        @keyframes slideInRight {
          0% { 
            transform: translateX(120%) scale(0.9); 
            opacity: 0; 
          }
          100% { 
            transform: translateX(0) scale(1); 
            opacity: 1; 
          }
        }
        .animate-slideInRight {
          animation: slideInRight 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.1) forwards;
        }
      `}</style>
    </div>
  );
};

export default Toast;
