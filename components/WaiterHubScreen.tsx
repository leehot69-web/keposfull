
import React from 'react';
import { Employee } from '../types';

interface WaiterHubScreenProps {
    employees: Employee[];
    onSelectWaiter: (employee: Employee) => void;
    onAdminExit: () => void;
    businessName: string;
}

const WAITER_COLORS = [
    'from-pink-500 to-rose-600',
    'from-violet-500 to-purple-600',
    'from-blue-500 to-indigo-600',
    'from-cyan-500 to-teal-600',
    'from-emerald-500 to-green-600',
    'from-amber-500 to-orange-600',
    'from-orange-500 to-red-600',
    'from-slate-600 to-slate-800'
];

const WaiterHubScreen: React.FC<WaiterHubScreenProps> = ({ employees, onSelectWaiter, onAdminExit, businessName }) => {
    // Filtrar solo meseros o supervisores, pero mostrar todos los que no sean el admin principal si se desea
    const waiters = employees.filter(e => e.name !== 'Administrador');

    return (
        <div className="min-h-screen bg-[#f8fafc] p-8 flex flex-col items-center justify-center animate-fadeIn">
            <div className="max-w-6xl w-full">

                {/* Header Estilo Premium */}
                <div className="text-center mb-16 relative">
                    <div className="inline-block px-4 py-1.5 bg-indigo-100 text-indigo-600 rounded-full text-[10px] font-black uppercase tracking-[0.3em] mb-4 shadow-sm">
                        Modo Estación Central • Hora Pico
                    </div>
                    <h1 className="text-6xl font-black text-slate-900 tracking-tighter uppercase mb-2">
                        {businessName}
                    </h1>
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">
                        Toca tu perfil para comenzar a facturar
                    </p>

                    {/* Botón de Salida (Admin) */}
                    <button
                        onClick={onAdminExit}
                        className="absolute -top-4 -right-4 p-4 bg-white hover:bg-red-50 text-slate-300 hover:text-red-500 rounded-2xl transition-all shadow-xl shadow-slate-200/50 border border-slate-100 group"
                        title="Salir del Modo Estación"
                    >
                        <svg className="w-6 h-6 group-active:scale-90 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                    </button>
                </div>

                {/* Grid de Meseros */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-8">
                    {waiters.map((waiter, index) => {
                        const colorClass = WAITER_COLORS[index % WAITER_COLORS.length];
                        const initials = waiter.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

                        return (
                            <button
                                key={waiter.id || waiter.name}
                                onClick={() => onSelectWaiter(waiter)}
                                className="group relative transition-all duration-300 transform hover:-translate-y-2 hover:scale-105"
                            >
                                <div className={`
                                    w-full aspect-square rounded-[2.5rem] p-1
                                    bg-gradient-to-br ${colorClass}
                                    shadow-2xl shadow-indigo-100/50
                                    flex flex-col items-center justify-center
                                    relative overflow-hidden
                                `}>
                                    {/* Glass Overlay Element */}
                                    <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                                    {/* Initials Circle */}
                                    <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-3xl flex items-center justify-center mb-4 border border-white/30 shadow-inner">
                                        <span className="text-3xl font-black text-white">{initials}</span>
                                    </div>

                                    <h3 className="text-white font-black uppercase tracking-widest text-sm text-center px-4 drop-shadow-lg">
                                        {waiter.name}
                                    </h3>

                                    <div className="mt-4 px-3 py-1 bg-black/20 backdrop-blur-sm rounded-full pointer-events-none">
                                        <span className="text-[8px] text-white/80 font-black uppercase tracking-tighter">Entrar</span>
                                    </div>

                                    {/* Decorative Sparkle */}
                                    <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-all" />
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Footer Info */}
                <div className="mt-20 text-center">
                    <div className="inline-flex items-center gap-6 px-8 py-4 bg-white border border-slate-100 rounded-3xl shadow-lg shadow-slate-100/50">
                        <div className="flex flex-col items-start border-r border-slate-100 pr-6">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Estado</span>
                            <span className="text-xs font-black text-emerald-500 uppercase flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                                Estación Activa
                            </span>
                        </div>
                        <div className="flex flex-col items-start">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Terminal</span>
                            <span className="text-xs font-black text-slate-700 uppercase">Caja Central</span>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default WaiterHubScreen;
