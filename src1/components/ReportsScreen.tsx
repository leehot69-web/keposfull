
import React, { useState, useMemo } from 'react';
import { SaleRecord, OrderItem, StoreProfile, Employee } from '../types';

interface ReportsScreenProps {
  reports: SaleRecord[];
  currentEmployee: Employee; // Para filtrar por rol
  onGoToTables: () => void;
  onDeleteReports: (idsToDelete: string[]) => Promise<boolean> | boolean;
  onAnulateReport: (saleId: string, reason: string) => void;
  storeProfile?: StoreProfile;
}

type FilterPeriod = 'today' | 'week' | 'month' | 'year' | 'all';

const VOID_REASONS = [
    "Error en el monto cobrado",
    "Cliente devolvió el pedido",
    "Error de digitación/Mesonero",
    "Cambio de método de pago",
    "Cortesía de la casa (Post-pago)",
    "Ticket Duplicado",
    "Prueba de sistema",
    "Otro"
];

const ReportsScreen: React.FC<ReportsScreenProps> = ({ reports, currentEmployee, onGoToTables, onDeleteReports, onAnulateReport, storeProfile }) => {
  const [activeSale, setActiveSale] = useState<SaleRecord | null>(null);
  const [filterPeriod, setFilterPeriod] = useState<FilterPeriod>('today');
  const [searchTerm, setSearchTerm] = useState('');
  const [showReasonsModal, setShowReasonsModal] = useState(false);

  const reportsForUser = useMemo(() => {
      if (currentEmployee.role === 'admin' || currentEmployee.role === 'supervisor') {
          return reports; // Vista global
      }
      return reports.filter(r => r.waiter === currentEmployee.name); // Vista personal
  }, [reports, currentEmployee]);

  const filteredReports = useMemo(() => {
    let base = reportsForUser;
    if (filterPeriod !== 'all') {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        base = base.filter(report => {
            const reportDate = new Date(report.date);
            switch(filterPeriod) {
                case 'today': return reportDate >= today;
                case 'week': {
                    const startOfWeek = new Date(today);
                    startOfWeek.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1));
                    return reportDate >= startOfWeek;
                }
                case 'month': return reportDate >= new Date(today.getFullYear(), today.getMonth(), 1);
                case 'year': return reportDate >= new Date(today.getFullYear(), 0, 1);
                default: return true;
            }
        });
    }

    if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        base = base.filter(r => 
            r.orderCode?.toLowerCase().includes(q) || 
            r.customerName?.toLowerCase().includes(q) ||
            r.tableNumber.toLowerCase().includes(q) ||
            r.waiter.toLowerCase().includes(q) ||
            r.total.toString().includes(q)
        );
    }

    return base;
  }, [reportsForUser, filterPeriod, searchTerm]);

  const sortedReports = useMemo(() => {
      return [...filteredReports].sort((a,b) => {
          const dateA = new Date(a.date + ' ' + a.time);
          const dateB = new Date(b.date + ' ' + b.time);
          return dateB.getTime() - dateA.getTime();
      });
  }, [filteredReports]);
  
  const totalSales = useMemo(() => {
      return filteredReports.reduce((sum, report) => {
        if (report.type === 'void') return sum;
        if (report.type === 'refund') return sum - report.total;
        return sum + report.total;
      }, 0);
  }, [filteredReports]);

  const handleAnulateConfirm = (reason: string) => {
      if (!activeSale) return;
      onAnulateReport(activeSale.id, reason);
      setShowReasonsModal(false);
      setActiveSale(null);
  };

  return (
    <>
      <div className="max-w-7xl mx-auto h-full flex flex-col bg-gray-50 p-4">
        <div className="mb-4 flex flex-col md:flex-row gap-4 justify-between items-center">
            <div className="flex bg-white p-1 rounded-lg border border-gray-200 shadow-sm overflow-x-auto max-w-full">
                {(['today', 'week', 'month', 'all'] as FilterPeriod[]).map(period => (
                    <button key={period} onClick={() => setFilterPeriod(period)}
                    className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all whitespace-nowrap ${filterPeriod === period ? 'bg-red-600 text-white shadow-sm' : 'text-gray-400 hover:bg-gray-50'}`}>
                        { {today: 'Hoy', week: 'Semana', month: 'Mes', all: 'Todo'}[period] }
                    </button>
                ))}
            </div>
            <div className="bg-gray-900 text-white px-5 py-3 rounded-2xl shadow-lg flex flex-col items-end">
                <span className="text-[8px] font-black uppercase tracking-[0.2em] opacity-50">Venta Neta Periodo</span>
                <span className="text-2xl font-black">${totalSales.toFixed(2)}</span>
            </div>
        </div>

        <div className="relative mb-4">
              <input 
                type="text" 
                placeholder="Buscar por ticket, cliente, responsable o monto..." 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full py-3 px-10 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-red-500 shadow-sm"
              />
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
        </div>

        <div className="flex-grow overflow-hidden">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden h-full flex flex-col">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[800px] text-left border-collapse">
                        <thead className="bg-gray-50 text-gray-400 text-[10px] uppercase font-black border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-4">Estado</th>
                                <th className="px-6 py-4">Ticket / Cliente</th>
                                <th className="px-6 py-4">Fecha / Hora</th>
                                <th className="px-6 py-4">Responsable</th>
                                <th className="px-6 py-4">Pago</th>
                                <th className="px-6 py-4 text-right">Total</th>
                                <th className="px-6 py-4 text-center">Acción</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                            {sortedReports.length === 0 ? (
                                <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-400 font-bold uppercase text-xs">No se encontraron ventas</td></tr>
                            ) : (
                                sortedReports.map(report => {
                                    const isVoid = report.type === 'void';
                                    return (
                                        <tr key={report.id} className={`hover:bg-gray-50 transition-colors ${isVoid ? 'bg-red-50/20' : ''}`}>
                                            <td className="px-6 py-3">
                                                <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${isVoid ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'}`}>
                                                    {isVoid ? 'ANULADA' : 'PAGADO'}
                                                </span>
                                            </td>
                                            <td className={`px-6 py-3 ${isVoid ? 'line-through text-gray-400 opacity-50' : 'text-gray-900'}`}>
                                                <div className="flex flex-col">
                                                    <span className="font-black">#{report.orderCode || report.id.slice(-4)}</span>
                                                    <span className="text-[10px] font-bold text-gray-500 uppercase">{report.customerName || 'Particular'}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-3 text-xs font-bold uppercase text-gray-500">
                                                {report.date.split('T')[0]} • {report.time}
                                            </td>
                                            <td className="px-6 py-3">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-600">
                                                        {report.waiter.charAt(0)}
                                                    </div>
                                                    <span className="text-xs font-black text-gray-700 uppercase">{report.waiter}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-3">
                                                <span className="text-[10px] font-black px-2 py-0.5 rounded uppercase bg-gray-100 text-gray-600">
                                                    {report.paymentMethod || 'Efectivo'}
                                                </span>
                                            </td>
                                            <td className={`px-6 py-3 text-right font-black ${isVoid ? 'text-red-300' : 'text-gray-900'}`}>
                                                ${report.total.toFixed(2)}
                                            </td>
                                            <td className="px-6 py-3 text-center">
                                                <button onClick={() => setActiveSale(report)} className="text-blue-600 hover:bg-blue-50 p-2 rounded-full transition-colors">
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></svg>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
      </div>

      {activeSale && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => { setActiveSale(null); setShowReasonsModal(false); }}>
            <div className="bg-white rounded-[2rem] shadow-2xl p-6 sm:p-8 w-full max-w-md max-h-[90vh] overflow-y-auto animate-slideUp" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tighter">Detalles del Pedido</h2>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Ticket #{activeSale.orderCode || activeSale.id.slice(-4)}</p>
                    </div>
                    <button onClick={() => setActiveSale(null)} className="p-2 text-gray-400 hover:text-gray-900">✕</button>
                </div>
                
                <div className="mb-6 bg-gray-50 p-5 rounded-2xl border border-gray-100 space-y-2 text-xs font-bold uppercase tracking-tight">
                    <div className="flex justify-between"><span className="text-gray-400">Cliente:</span><span className="text-gray-900 font-black">{activeSale.customerName || 'Particular'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Fecha:</span><span className="text-gray-800">{activeSale.date.split('T')[0]} {activeSale.time}</span></div>
                    <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
                        <span className="text-indigo-600 font-black">Vendedor:</span>
                        <span className="text-indigo-900 font-black">{activeSale.waiter}</span>
                    </div>
                    {activeSale.notes && <div className="mt-3 pt-3 border-t border-gray-200 text-red-600 italic">Motivo: {activeSale.notes}</div>}
                </div>

                <div className="space-y-4 mb-8">
                    <h3 className="font-black text-gray-400 text-[10px] uppercase tracking-[0.2em] border-b pb-1">Productos</h3>
                    {activeSale.order.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-start">
                            <div>
                                <p className="text-sm font-black text-gray-800 uppercase leading-tight">{item.quantity}x {item.name}</p>
                                {item.selectedModifiers.length > 0 && <p className="text-[10px] text-gray-400 font-bold mt-0.5">{item.selectedModifiers.map(m => m.name).join(', ')}</p>}
                            </div>
                            <span className="font-black text-gray-900">${(item.price * item.quantity).toFixed(2)}</span>
                        </div>
                    ))}
                </div>

                <div className="pt-6 border-t border-gray-200 flex justify-between items-baseline mb-8">
                    <span className="text-gray-400 font-black text-xs uppercase tracking-widest">Total Cobrado</span>
                    <span className={`text-4xl font-black tracking-tighter ${activeSale.type === 'void' ? 'text-red-300 line-through' : 'text-gray-900'}`}>
                        ${activeSale.total.toFixed(2)}
                    </span>
                </div>
                
                <div className="space-y-3">
                    {activeSale.type !== 'void' && !showReasonsModal && (
                        <button 
                            onClick={() => setShowReasonsModal(true)} 
                            className="w-full py-4 bg-red-600 text-white font-black rounded-2xl hover:bg-red-700 shadow-lg uppercase text-xs tracking-widest"
                        >
                           ⚠️ ANULAR VENTA
                        </button>
                    )}

                    {showReasonsModal && (
                        <div className="space-y-3 animate-slideUp">
                            <p className="text-[10px] font-black text-gray-400 uppercase text-center mb-2 tracking-widest">Selecciona el Motivo:</p>
                            <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                                {VOID_REASONS.map(reason => (
                                    <button 
                                        key={reason} 
                                        onClick={() => handleAnulateConfirm(reason)}
                                        className="text-left px-4 py-3 bg-gray-50 hover:bg-red-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700"
                                    >
                                        {reason}
                                    </button>
                                ))}
                            </div>
                            <button onClick={() => setShowReasonsModal(false)} className="w-full py-2 text-[10px] font-black text-gray-400 uppercase">Cancelar</button>
                        </div>
                    )}
                    
                    {!showReasonsModal && (
                        <button onClick={() => setActiveSale(null)} className="w-full py-4 font-black text-gray-400 bg-gray-100 rounded-2xl uppercase text-xs">Cerrar</button>
                    )}
                </div>
            </div>
        </div>
      )}
    </>
  );
};

export default ReportsScreen;
