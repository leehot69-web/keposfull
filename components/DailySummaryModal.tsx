
import React, { useMemo, useState } from 'react';
import { SaleRecord, ExpenseRecord, CashInjectionRecord, Employee } from '../types';

interface DailySummaryModalProps {
    onClose: () => void;
    onCloseShift: (isShift: boolean) => void;
    sales: SaleRecord[];
    expenses: ExpenseRecord[];
    injections: CashInjectionRecord[];
    openingBalance: number;
    currentEmployee: Employee;
}

const DailySummaryModal: React.FC<DailySummaryModalProps> = ({ onClose, onCloseShift, sales, expenses, injections, openingBalance, currentEmployee }) => {
    const [orderToView, setOrderToView] = useState<SaleRecord | null>(null);

    const today = new Date().toLocaleDateString('es-ES');
    const isGlobalView = currentEmployee.role === 'admin' || currentEmployee.role === 'supervisor';

    const todaysSales = useMemo(() => {
        return sales.filter(s => {
            const saleDate = new Date(s.date).toLocaleDateString('es-ES');
            const matchesUser = isGlobalView || s.waiter === currentEmployee.name;
            return saleDate === today && s.type !== 'void' && matchesUser;
        }).sort((a, b) => new Date(b.date + ' ' + b.time).getTime() - new Date(a.date + ' ' + a.time).getTime());
    }, [sales, today, isGlobalView, currentEmployee.name]);

    const todaysExpensesForUser = useMemo(() => {
        return expenses.filter(e => {
            let recordDate = '';
            if (e.date) {
                recordDate = new Date(e.date).toLocaleDateString('es-ES');
            } else {
                // Fallback for old records: try to match time if it was magically saved?? No, old records just have time.
                // Assuming old records without date might not be filterable correctly unless we assume they are today if created in current session.
                // But generally, converting Time String "HH:MM:SS" to Date results in "Invalid Date" or today.
                // Best effort: if no date, skip or try strict string match? 
                // Previous code: new Date(e.time).toLocaleDateString('es-ES') === today.
                // new Date("14:30") gives Invalid Date usually.
                // Let's assume if e.date is missing, we check if we can parse e.time or just include it if session persistent?
                return false;
            }
            const isToday = recordDate === today;
            if (isGlobalView) return isToday;
            return isToday && e.user === currentEmployee.name;
        });
    }, [expenses, today, isGlobalView, currentEmployee.name]);

    const todaysInjectionsForUser = useMemo(() => {
        return injections.filter(i => {
            let recordDate = '';
            if (i.date) {
                recordDate = new Date(i.date).toLocaleDateString('es-ES');
            } else {
                // Fallback
                return false;
            }
            const isToday = recordDate === today;
            if (isGlobalView) return isToday;
            return isToday && i.user === currentEmployee.name;
        });
    }, [injections, today, isGlobalView, currentEmployee.name]);

    const totalSales = todaysSales.reduce((acc, s) => acc + s.total, 0);
    const cashSales = todaysSales
        .filter(s => s.paymentMethod?.toLowerCase().includes('efectivo') || s.paymentMethod?.toLowerCase().includes('cash'))
        .reduce((acc, s) => acc + s.total, 0);
    const totalInjections = todaysInjectionsForUser.reduce((acc, i) => acc + i.amount, 0);
    const totalExpenses = todaysExpensesForUser.reduce((acc, e) => acc + e.amount, 0);
    const totalDiscounts = todaysSales.reduce((acc, s) => acc + (s.discountAmount || 0), 0);

    const expectedCashInDrawer = openingBalance + cashSales + totalInjections - totalExpenses;

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[150] p-4 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-slideUp" onClick={e => e.stopPropagation()}>

                <div className="bg-gray-900 p-6 flex justify-between items-center text-white shrink-0">
                    <div>
                        <h2 className="text-2xl font-black uppercase tracking-tighter">{isGlobalView ? "Resumen Global del Día" : "Mi Resumen del Turno"}</h2>
                        <p className="text-gray-400 text-sm font-bold mt-1">Solo visualización • {today}</p>
                    </div>
                    <button onClick={onClose} className="bg-gray-800 hover:bg-gray-700 text-white p-2 rounded-full transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                <div className="flex-grow overflow-y-auto p-6 bg-gray-50">

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{isGlobalView ? 'Total Ventas' : 'Mis Ventas'}</span>
                            <span className="text-2xl font-black text-gray-900">${totalSales.toFixed(2)}</span>
                            <span className="text-xs text-green-600 font-bold">{todaysSales.length} Pedidos</span>
                        </div>

                        <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-sm flex flex-col relative overflow-hidden">
                            <div className="absolute right-0 top-0 p-2 opacity-10"><svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-blue-600" viewBox="0 0 20 20" fill="currentColor"><path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z" /><path fillRule="evenodd" d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z" clipRule="evenodd" /></svg></div>
                            <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Base Inicial</span>
                            <span className="text-2xl font-black text-blue-700">${openingBalance.toFixed(2)}</span>
                            <span className="text-[9px] font-bold text-gray-400">Del Día</span>
                        </div>

                        {isGlobalView ? (
                            <>
                                <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm flex flex-col relative overflow-hidden">
                                    <div className="absolute right-0 top-0 p-2 opacity-10"><svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-emerald-600" viewBox="0 0 20 20" fill="currentColor"><path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.69c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" /><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" /></svg></div>
                                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Efectivo en Caja</span>
                                    <span className="text-2xl font-black text-emerald-800">${expectedCashInDrawer.toFixed(2)}</span>
                                    <span className="text-[9px] font-bold text-gray-400">Calculado</span>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-red-200 shadow-sm flex flex-col">
                                    <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">Gastos Globales</span>
                                    <span className="text-2xl font-black text-red-600">${totalExpenses.toFixed(2)}</span>
                                    <span className="text-xs text-gray-400 font-bold">{todaysExpensesForUser.length} Registros</span>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-orange-200 shadow-sm flex flex-col">
                                    <span className="text-[10px] font-black text-orange-400 uppercase tracking-widest">Dsctos. Aplicados</span>
                                    <span className="text-2xl font-black text-orange-600">${totalDiscounts.toFixed(2)}</span>
                                    <span className="text-[9px] font-bold text-gray-400">Total en Descuentos</span>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm flex flex-col">
                                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Mi Efectivo (Ventas)</span>
                                    <span className="text-2xl font-black text-emerald-800">${cashSales.toFixed(2)}</span>
                                </div>
                                {todaysInjectionsForUser.length > 0 && (
                                    <div className="bg-white p-4 rounded-2xl border border-teal-200 shadow-sm flex flex-col">
                                        <span className="text-[10px] font-black text-teal-600 uppercase tracking-widest">Mis Ingresos Extra</span>
                                        <span className="text-2xl font-black text-teal-800">${totalInjections.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="bg-white p-4 rounded-2xl border border-red-200 shadow-sm flex flex-col">
                                    <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">Mis Gastos</span>
                                    <span className="text-2xl font-black text-red-600">${totalExpenses.toFixed(2)}</span>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                            <h3 className="font-black text-gray-800 uppercase tracking-tight">{isGlobalView ? "Todos los Pedidos (Hoy)" : "Mis Pedidos (Hoy)"}</h3>
                            <span className="bg-gray-200 text-gray-600 text-[10px] font-bold px-2 py-1 rounded uppercase">{todaysSales.length} Ventas</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-white text-gray-400 text-[10px] uppercase font-black border-b border-gray-100">
                                    <tr>
                                        <th className="px-6 py-3">Hora</th>
                                        <th className="px-6 py-3">Ticket / Cliente</th>
                                        {isGlobalView && <th className="px-6 py-3">Responsable</th>}
                                        <th className="px-6 py-3">Pago</th>
                                        <th className="px-6 py-3">Tasa</th>
                                        <th className="px-6 py-3 text-right">Total</th>
                                        <th className="px-6 py-3 text-center">Ver</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 text-sm">
                                    {todaysSales.length === 0 ? (
                                        <tr><td colSpan={isGlobalView ? 7 : 6} className="px-6 py-8 text-center text-gray-400 font-bold text-xs uppercase">Sin ventas registradas hoy</td></tr>
                                    ) : (
                                        todaysSales.map(sale => (
                                            <tr key={sale.id} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-6 py-3 text-xs font-bold text-gray-500">{sale.time}</td>
                                                <td className="px-6 py-3">
                                                    <div className="flex flex-col">
                                                        <span className="font-black text-gray-800">#{sale.orderCode || 'S/N'}</span>
                                                        <span className="text-[10px] text-gray-500 uppercase font-bold">{sale.customerName || 'Particular'}</span>
                                                    </div>
                                                </td>
                                                {isGlobalView && <td className="px-6 py-3 text-xs font-bold uppercase text-gray-600">{sale.waiter}</td>}
                                                <td className="px-6 py-3">
                                                    <span className="text-[9px] font-black px-2 py-1 rounded bg-gray-100 text-gray-600 uppercase border border-gray-200">
                                                        {sale.paymentMethod}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-3">
                                                    {sale.exchangeRate ? (
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-gray-500 uppercase">{sale.exchangeRateType || 'Tasa'}</span>
                                                            <span className="text-xs font-bold text-gray-700">{sale.exchangeRate.toFixed(2)}</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-[10px] text-gray-300 font-bold">-</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 text-right font-black text-gray-900">
                                                    ${sale.total.toFixed(2)}
                                                </td>
                                                <td className="px-6 py-3 text-center">
                                                    <button
                                                        onClick={() => setOrderToView(sale)}
                                                        className="bg-indigo-50 hover:bg-indigo-100 text-indigo-500 p-2 rounded-xl transition-all shadow-sm active:scale-95"
                                                        title="Ver Detalle Completo"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                        </svg>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div className="p-4 bg-white border-t border-gray-200 shrink-0">
                    {isGlobalView ? (
                        <button onClick={() => onCloseShift(false)} className="w-full mb-3 py-5 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl uppercase tracking-[0.2em] transition-all shadow-xl active:scale-95 border-b-4 border-red-800">
                            🔒 REALIZAR CIERRE DE CAJA (Z-CUT)
                        </button>
                    ) : (
                        <button onClick={() => onCloseShift(true)} className="w-full mb-3 py-5 bg-orange-600 hover:bg-orange-700 text-white font-black rounded-2xl uppercase tracking-[0.2em] transition-all shadow-xl active:scale-95 border-b-4 border-orange-800">
                            🔒 CERRAR MI TURNO Y SALIR
                        </button>
                    )}
                    <button onClick={onClose} className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold rounded-xl uppercase text-[10px] tracking-[0.2em] transition-all">
                        Cerrar Ventana
                    </button>
                </div>
            </div>

            {orderToView && (
                <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn" onClick={() => setOrderToView(null)}>
                    <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] border-4 border-white ring-4 ring-black/10" onClick={e => e.stopPropagation()}>
                        <div className="bg-gray-100 p-5 border-b border-gray-200 flex justify-between items-start">
                            <div>
                                <span className="text-[10px] font-black bg-gray-200 text-gray-500 px-2 py-1 rounded uppercase tracking-widest mb-2 inline-block">Detalle Venta</span>
                                <h3 className="font-black text-gray-800 text-2xl tracking-tighter">Ticket #{orderToView.orderCode || '---'}</h3>
                            </div>
                            <button onClick={() => setOrderToView(null)} className="bg-white hover:bg-red-50 p-2 rounded-full text-gray-400 hover:text-red-500 transition-colors shadow-sm border border-gray-200">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto bg-white custom-scrollbar flex-grow">
                            {orderToView.exchangeRate && (
                                <div className="mb-4 p-3 bg-blue-50 rounded-xl border border-blue-100 flex justify-between items-center">
                                    <span className="text-xs font-black text-blue-400 uppercase tracking-widest">Tasa de Cambio ({orderToView.exchangeRateType?.toUpperCase() || 'CALC.'})</span>
                                    <span className="text-lg font-black text-blue-600">Bs. {orderToView.exchangeRate.toFixed(2)}</span>
                                </div>
                            )}
                            <div className="space-y-4">
                                {orderToView.order.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-start border-b border-gray-50 pb-3 last:border-0 last:pb-0">
                                        <div className="pr-4">
                                            <p className="font-black text-gray-800 text-sm uppercase leading-tight">{item.quantity}x {item.name}</p>
                                        </div>
                                        <span className="font-mono font-bold text-gray-700 text-sm">${((item.price + item.selectedModifiers.reduce((a, b) => a + b.price, 0)) * item.quantity).toFixed(2)}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="bg-gray-50 p-5 border-t border-gray-200 space-y-2">
                            {orderToView.discountAmount ? (
                                <>
                                    <div className="flex justify-between items-center text-xs">
                                        <span className="font-bold text-gray-400 uppercase tracking-widest">Subtotal</span>
                                        <span className="font-bold text-gray-600">${(orderToView.total + orderToView.discountAmount).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-xs">
                                        <span className="font-bold text-rose-500 uppercase tracking-widest">Descuento Global</span>
                                        <span className="font-bold text-rose-500">-${orderToView.discountAmount.toFixed(2)}</span>
                                    </div>
                                </>
                            ) : null}
                            {orderToView.taxAmount ? (
                                <div className="flex justify-between items-center text-xs">
                                    <span className="font-bold text-blue-500 uppercase tracking-widest">Impuestos (IVA)</span>
                                    <span className="font-bold text-blue-500">+$${orderToView.taxAmount.toFixed(2)}</span>
                                </div>
                            ) : null}
                            {orderToView.deliveryFee ? (
                                <div className="flex justify-between items-center text-xs">
                                    <span className="font-bold text-amber-500 uppercase tracking-widest">Delivery</span>
                                    <span className="font-bold text-amber-500">+$${orderToView.deliveryFee.toFixed(2)}</span>
                                </div>
                            ) : null}
                            <div className="flex justify-between items-center pt-2">
                                <span className="font-black text-gray-400 uppercase text-xs tracking-widest">Total Pagado</span>
                                <span className="font-black text-3xl text-emerald-600 tracking-tighter">${orderToView.total.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );

};

export default DailySummaryModal;
