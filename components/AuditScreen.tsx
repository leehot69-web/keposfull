
import React, { useState, useMemo } from 'react';
import { AuditLogEntry, DailyClosure } from '../types';

interface AuditScreenProps {
    auditLogs: AuditLogEntry[];
    closureHistory: DailyClosure[];
    onCloseDay: () => void;
    onGoToTables: () => void;
    onOpenHistory?: () => void;
}

const AuditDashboard: React.FC<{ logs: AuditLogEntry[], title?: string, onOpenHistory?: () => void }> = ({ logs, title = "Auditoría Operativa", onOpenHistory }) => {
    const [searchTerm, setSearchTerm] = useState('');

    const ticketCreatedCount = logs.filter(l => l.action === 'TICKET_CREATED').length;
    const sentKitchenCount = logs.filter(l => l.action === 'SENT_KITCHEN').length;
    const paymentCount = logs.filter(l => l.action === 'PAYMENT').length;

    const filteredLogs = useMemo(() => {
        if (!searchTerm.trim()) return logs;
        const q = searchTerm.toLowerCase();
        return logs.filter(l =>
            l.details.toLowerCase().includes(q) ||
            l.orderCode?.toLowerCase().includes(q) ||
            l.user.toLowerCase().includes(q) ||
            l.action.toLowerCase().includes(q)
        );
    }, [logs, searchTerm]);

    const getActionInfo = (action: string) => {
        switch (action) {
            case 'SENT_KITCHEN': return { label: 'COCINA', color: 'bg-orange-100 text-orange-700 border-orange-200' };
            case 'PAYMENT': return { label: 'PAGO', color: 'bg-green-100 text-green-700 border-green-200' };
            case 'VOID': return { label: 'ANULACIÓN', color: 'bg-red-100 text-red-700 border-red-200' };
            case 'TICKET_CREATED': return { label: 'TICKET', color: 'bg-indigo-100 text-indigo-700 border-indigo-200' };
            case 'OPEN_DAY': return { label: 'APERTURA', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
            case 'CLOSE_DAY': return { label: 'CIERRE', color: 'bg-gray-800 text-white border-gray-900' };
            default: return { label: action, color: 'bg-slate-100 text-slate-700 border-slate-200' };
        }
    };

    return (
        <div className="mb-8">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tighter">{title}</h2>
                {onOpenHistory && (
                    <button
                        onClick={onOpenHistory}
                        className="px-4 py-2 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl text-xs uppercase tracking-wide hover:bg-gray-50 shadow-sm transition-all flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        Historial Cierres
                    </button>
                )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="bg-white border border-gray-100 p-4 rounded-2xl shadow-sm">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Generados</p>
                    <p className="text-2xl font-black text-indigo-600 tracking-tighter">{ticketCreatedCount}</p>
                </div>
                <div className="bg-white border border-gray-100 p-4 rounded-2xl shadow-sm">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Enviados</p>
                    <p className="text-2xl font-black text-orange-600 tracking-tighter">{sentKitchenCount}</p>
                </div>
                <div className="bg-white border border-gray-100 p-4 rounded-2xl shadow-sm">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Cobros</p>
                    <p className="text-2xl font-black text-emerald-600 tracking-tighter">{paymentCount}</p>
                </div>
            </div>

            <div className="relative mb-6">
                <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Filtrar por acción, responsable o ticket..."
                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm shadow-sm text-gray-900"
                />
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>

            <div className="space-y-3">
                {filteredLogs.slice(0, 100).map(log => {
                    const { label, color } = getActionInfo(log.action);
                    return (
                        <div key={log.id} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm hover:border-indigo-200 transition-colors">
                            <div className="flex justify-between items-center mb-2">
                                <div className="flex items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-tighter ${color}`}>{label}</span>
                                    {log.orderCode && <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Ticket #{log.orderCode}</span>}
                                </div>
                                <span className="text-[10px] font-bold text-gray-400">{log.time}</span>
                            </div>
                            <p className="text-gray-800 font-bold text-sm leading-snug">{log.details}</p>
                            <div className="flex justify-between items-center border-t border-gray-50 mt-2 pt-2">
                                <div className="flex items-center gap-1.5">
                                    <div className="w-4 h-4 rounded-full bg-indigo-50 flex items-center justify-center text-[8px] font-black text-indigo-600 border border-indigo-100">
                                        {log.user.charAt(0).toUpperCase()}
                                    </div>
                                    <span className="text-[10px] font-black text-gray-500 uppercase tracking-tighter">Ejecutado por: {log.user}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

const AuditScreen: React.FC<AuditScreenProps> = ({ auditLogs, closureHistory, onCloseDay, onGoToTables, onOpenHistory }) => {
    return (
        <div className="max-w-4xl mx-auto h-full overflow-y-auto p-4 sm:p-6 pb-24 bg-gray-50">
            <AuditDashboard logs={auditLogs} onOpenHistory={onOpenHistory} />

            <div className="mt-12 bg-gray-900 p-8 rounded-3xl shadow-2xl text-center border-t-8 border-indigo-600">
                <h3 className="text-2xl font-black text-white mb-2 uppercase tracking-tighter">Bitácora</h3>
                <p className="text-sm text-gray-400 mb-8 font-medium">Registro detallado de eventos y transacciones del sistema.</p>
                <button
                    onClick={onGoToTables}
                    className="w-full py-5 font-black text-white bg-indigo-600 rounded-2xl hover:bg-indigo-700 shadow-xl text-lg uppercase tracking-tighter active:scale-95 transition-all"
                >
                    Volver a Mesas
                </button>
            </div>
        </div>
    );
};

export default AuditScreen;
