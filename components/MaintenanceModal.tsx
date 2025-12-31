
import React from 'react';

interface MaintenanceModalProps {
  onClose: () => void;
  onConfirm: () => void;
}

const MaintenanceModal: React.FC<MaintenanceModalProps> = ({ onClose, onConfirm }) => {
  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-[150] p-4"
      aria-modal="true"
      role="dialog"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-pulse-soft">
        <div className="bg-orange-500 p-6 text-white text-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
            </svg>
            <h2 className="text-2xl font-black uppercase tracking-wide">Mantenimiento Requerido</h2>
        </div>
        
        <div className="p-6 text-center space-y-4">
            <p className="text-gray-700 font-medium">
                Ha pasado más de una semana o has realizado muchas ventas sin limpiar la memoria del sistema.
            </p>
            <div className="bg-orange-50 border-l-4 border-orange-500 p-3 text-sm text-orange-800 text-left">
                <strong>¿Por qué veo esto?</strong><br/>
                Para evitar que la aplicación se ponga lenta o pierda datos, es necesario descargar un respaldo y liberar espacio regularmente.
            </div>
            
            <p className="text-sm text-gray-500">
                Al confirmar, se descargará un archivo con todas tus ventas y el sistema quedará limpio y rápido nuevamente.
            </p>

            <button
                onClick={onConfirm}
                className="w-full py-4 bg-green-600 hover:bg-green-700 text-white font-black rounded-xl text-lg shadow-lg transform transition hover:scale-105"
            >
                ⬇️ RESPALDAR Y LIMPIAR AHORA
            </button>
            
            <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 text-xs underline mt-2"
            >
                Recordar más tarde (No recomendado)
            </button>
        </div>
      </div>
      <style>{`
        @keyframes pulse-soft {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.02); }
        }
        .animate-pulse-soft {
            animation: pulse-soft 2s infinite;
        }
      `}</style>
    </div>
  );
};

export default MaintenanceModal;
