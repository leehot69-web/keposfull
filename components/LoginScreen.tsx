
import React, { useState, useEffect } from 'react';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { db, initializeEmployees } from '../db';
import { StoreProfile, Employee, EmployeeRole } from '../types';
import PinPadModal from './PinPadModal';
import { UserIcon, SettingsIcon, AuditIcon } from './Icons';

interface LoginScreenProps {
  onLogin: (name: string, storeId: string) => void;
  storeProfiles: StoreProfile[];
  onUpdateStoreProfiles: (updater: (profiles: StoreProfile[]) => StoreProfile[]) => void;
  onFactoryReset?: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// LOGIN SCREEN - DISEÑO 2025 CON GLASSMORPHISM
// ═══════════════════════════════════════════════════════════════════════════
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
    if (String(pin).trim() === String(selectedEmployee?.pin).trim()) {
      setShowPinModal(false);
      const storeId = storeProfiles[0]?.id || 'default-store';
      onLogin(selectedEmployee!.name, storeId);
    } else {
      alert('PIN Incorrecto. Intente de nuevo.');
    }
  };

  const handleGuestAccess = () => {
    const storeId = storeProfiles[0]?.id || 'default-store';
    onLogin('VISITANTE', storeId);
  };

  const getRoleConfig = (role: EmployeeRole) => {
    switch (role) {
      case 'admin':
        return {
          Icon: SettingsIcon,
          label: 'Admin',
          gradient: 'from-rose-500 to-red-600',
          glow: 'shadow-rose-300/50',
          bg: 'bg-rose-50 border-rose-200'
        };
      case 'supervisor':
        return {
          Icon: AuditIcon,
          label: 'Supervisor',
          gradient: 'from-blue-500 to-indigo-600',
          glow: 'shadow-blue-300/50',
          bg: 'bg-blue-50 border-blue-200'
        };
      case 'waiter':
        return {
          Icon: UserIcon,
          label: 'Staff',
          gradient: 'from-emerald-500 to-teal-600',
          glow: 'shadow-emerald-300/50',
          bg: 'bg-emerald-50 border-emerald-200'
        };
      default:
        return {
          Icon: UserIcon,
          label: 'Usuario',
          gradient: 'from-slate-500 to-slate-600',
          glow: 'shadow-slate-300/50',
          bg: 'bg-slate-50 border-slate-200'
        };
    }
  };

  const mainStore = storeProfiles[0];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-slate-50 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decorations */}
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-gradient-to-br from-orange-200/30 to-amber-200/30 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-br from-blue-200/20 to-indigo-200/20 rounded-full blur-3xl translate-x-1/3 translate-y-1/3" />

      <div className="w-full max-w-lg space-y-8 relative z-10">

        {/* ═══ LOGO & BRANDING ═══ */}
        <div className="text-center mb-12 animate-fadeIn">
          <div className="w-32 h-32 mx-auto bg-white/80 backdrop-blur-xl rounded-[3rem] p-5 shadow-2xl shadow-slate-200/50 mb-8 flex items-center justify-center border-2 border-white/50 ring-4 ring-slate-100/50 hover:scale-105 transition-transform duration-500">
            {mainStore?.logo
              ? <img src={mainStore.logo} alt="Logo" className="w-full h-full object-contain" />
              : <span className="text-6xl">🏪</span>
            }
          </div>
          <h2 className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 uppercase tracking-tighter leading-none mb-4">
            KePos
          </h2>
          <p className="text-sm font-bold text-slate-400 uppercase tracking-[0.3em]">
            {mainStore?.name || 'Sistema de Ventas'}
          </p>
        </div>

        {/* ═══ USER SELECTION ═══ */}
        <div className="bg-white/70 backdrop-blur-xl rounded-[2.5rem] p-8 shadow-2xl shadow-slate-200/50 border border-white/50">
          <div className="text-center mb-8">
            <h3 className="text-lg font-black text-slate-700 uppercase tracking-tight">Acceso de Personal</h3>
            <p className="text-xs text-slate-400 font-medium mt-1">Selecciona tu perfil para continuar</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {employees.map(emp => {
              const config = getRoleConfig(emp.role);
              return (
                <button
                  key={emp.id}
                  onClick={() => handleUserSelect(emp)}
                  className={`
                    group relative flex flex-col items-center justify-center p-5 
                    rounded-[2rem] bg-white border-2 border-slate-100 
                    hover:border-orange-400 hover:bg-orange-50/50 
                    transition-all duration-300 active:scale-95 
                    shadow-lg shadow-slate-100/50
                    hover:shadow-xl hover:shadow-orange-200/30
                    hover:-translate-y-1
                  `}
                >
                  <div className={`
                    w-16 h-16 rounded-2xl flex items-center justify-center mb-3
                    bg-gradient-to-br ${config.gradient} text-white
                    shadow-lg ${config.glow}
                    group-hover:scale-110 transition-transform duration-300
                  `}>
                    <config.Icon size={32} isActive={true} />
                  </div>
                  <span className="font-black text-sm text-slate-800 uppercase tracking-tight text-center">
                    {emp.name}
                  </span>
                  <span className={`
                    text-[10px] font-bold uppercase tracking-widest mt-2 px-3 py-1 rounded-full
                    ${config.bg}
                  `}>
                    {config.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ═══ GUEST ACCESS ═══ */}
        <div className="pt-6 text-center">
          <button
            onClick={handleGuestAccess}
            className="group text-sm font-bold text-slate-400 hover:text-orange-500 uppercase tracking-wide flex items-center justify-center gap-3 mx-auto py-3 px-6 rounded-2xl transition-all duration-300 hover:bg-white/50"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 transition-transform group-hover:scale-110" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path fillRule="evenodd" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            CONSULTAR MENÚ / PRECIOS
          </button>
        </div>

        {/* ═══ VERSION BADGE ═══ */}
        <div className="text-center pt-4">
          <span className="text-[10px] font-medium text-slate-300 uppercase tracking-widest">
            KePos v1.1 • 2025
          </span>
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
