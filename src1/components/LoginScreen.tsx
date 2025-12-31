
import React, { useState, useEffect } from 'react';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { db, initializeEmployees } from '../db'; 
import { StoreProfile, Employee, EmployeeRole } from '../types';
import PinPadModal from './PinPadModal';

interface LoginScreenProps {
  onLogin: (name: string, storeId: string) => void;
  storeProfiles: StoreProfile[];
  onUpdateStoreProfiles: (updater: (profiles: StoreProfile[]) => StoreProfile[]) => void;
  onFactoryReset?: () => void; 
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, storeProfiles, onFactoryReset }) => {
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);

  const employees = useLiveQuery(() => db.employees.toArray(), []) ?? [];

  useEffect(() => {
    initializeEmployees();
  }, []);

  const handleUserSelect = (employee: Employee) => {
    setSelectedEmployee(employee);
    setShowPinModal(true);
  };

  const handlePinSubmit = (pin: string) => {
    if (pin === selectedEmployee?.pin) {
      setShowPinModal(false);
      // Forzar el acceso a la tienda demo principal
      const storeId = storeProfiles[0]?.id || 'main-store';
      onLogin(selectedEmployee.name, storeId);
    } else {
      alert('PIN Incorrecto');
    }
  };

  const handleGuestAccess = () => {
    const storeId = storeProfiles[0]?.id || 'main-store';
    onLogin('VISITANTE', storeId);
  };

  const getRoleIcon = (role: EmployeeRole) => {
    switch (role) {
      case 'admin': return '🔒';
      case 'supervisor': return '🛡️';
      case 'waiter': return '🍽️';
      default: return '👤';
    }
  };

  const mainStore = storeProfiles[0];

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 animate-fadeIn">
      <div className="w-full max-w-2xl space-y-8">
        
        <div className="text-center mb-12">
          <div className="w-24 h-24 mx-auto bg-gray-50 rounded-[2.5rem] p-4 shadow-sm mb-6 flex items-center justify-center border border-gray-100">
             {mainStore?.logo ? <img src={mainStore.logo} alt="Logo" className="w-full h-full object-contain" /> : <span className="text-4xl">🏪</span>}
          </div>
          <h2 className="text-4xl font-black text-gray-900 uppercase tracking-tighter leading-none">KePos</h2>
          <p className="text-xs font-bold text-gray-400 mt-2 uppercase tracking-[0.2em]">{mainStore?.name || 'Iniciando...'}</p>
        </div>

        <div className="text-center mb-6">
            <h3 className="text-lg font-black text-gray-700 uppercase tracking-tight">Acceso de Personal</h3>
            <p className="text-xs text-gray-400 font-bold uppercase mt-1">Selecciona tu perfil para entrar</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
          {employees.map(emp => (
            <button
              key={emp.id}
              onClick={() => handleUserSelect(emp)}
              className="flex flex-col items-center justify-center p-6 rounded-[2rem] bg-gray-50 border-2 border-transparent hover:border-orange-500 hover:bg-orange-50 transition-all active:scale-95 group shadow-sm"
            >
              <span className="text-5xl mb-3 group-hover:scale-110 transition-transform">{getRoleIcon(emp.role)}</span>
              <span className="font-black text-sm text-gray-800 uppercase tracking-tight text-center">{emp.name}</span>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
                {emp.role === 'admin' ? 'Administrador' : emp.role === 'supervisor' ? 'Supervisor' : 'Personal'}
              </span>
            </button>
          ))}
        </div>

        <div className="pt-12 text-center border-t border-gray-100">
           <button onClick={handleGuestAccess} className="text-xs font-bold text-blue-500 hover:text-blue-700 uppercase tracking-wide flex items-center justify-center gap-2 mx-auto">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path fillRule="evenodd" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
             CONSULTAR MENÚ SIN VENDER
           </button>
           
           <div className="mt-20 opacity-10 hover:opacity-100 transition-opacity">
               <button 
                onClick={() => {
                  if(confirm('¿Restablecer sistema de fábrica? Se perderá todo el historial.')) onFactoryReset?.();
                }}
                className="text-[9px] font-black text-red-300 hover:text-red-500 uppercase tracking-[0.2em] transition-colors"
               >
                 Restablecer Sistema
               </button>
           </div>
        </div>
      </div>

      <PinPadModal
        visible={showPinModal}
        userName={selectedEmployee?.name || ''}
        onSubmit={handlePinSubmit}
        onClose={() => setShowPinModal(false)}
      />
    </div>
  );
};

export default LoginScreen;
