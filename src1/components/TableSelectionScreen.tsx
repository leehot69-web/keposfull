
import React, { useState, useEffect, useMemo } from 'react';
import { Table, TableStatus, WaiterAssignments, OrderItem, Employee } from '../types';
import Dashboard from './Dashboard';

interface TableSelectionScreenProps {
    waiter: string;
    currentEmployee: Employee; // Rol del usuario actual
    tables: Table[];
    waiterAssignments: WaiterAssignments;
    onSelectTable: (tableNumber: string) => void;
    onOpenAddTableModal: () => void;
    getTable: (tableNumber: string) => Table;
    businessLogo?: string;
    onFreeTable: (table: Table) => void;
    onOpenConfirmPayModal: (table: Table) => void;
    onVoidTable: (table: Table) => void;
    onOpenQuote: () => void;
}

const orderTypeConfig = {
    'mesa': { icon: '🍽️', label: 'Mesa', color: 'text-gray-600 bg-gray-100 border-gray-200' },
    'para llevar': { icon: '🛍️', label: 'Llevar', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
    'delivery': { icon: '🛵', label: 'Delivery', color: 'text-blue-600 bg-blue-50 border-blue-200' }
};

const OrderTicketCard: React.FC<{
    table: Table;
    onSelect: () => void;
    onFreeTable: (table: Table) => void;
    onOpenPay: (table: Table) => void;
    onVoidTable: (table: Table) => void;
    showWaiterName: boolean; // Para mostrar el nombre del mesonero en vista global
}> = ({ table, onSelect, onFreeTable, onOpenPay, onVoidTable, showWaiterName }) => {
    const [now, setNow] = useState(Date.now());
    
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    const activeOrder = table.order.filter(item => item.status !== 'cancelled');
    const fullTotal = activeOrder.reduce((acc, item) => {
        const modTotal = item.selectedModifiers.reduce((mAcc: number, m: any) => mAcc + m.price, 0);
        return acc + (item.price + modTotal) * item.quantity;
    }, 0) + (table.deliveryFee || 0);
    
    const sentItems = table.lastSentOrder || [];
    const pendingServiceCount = sentItems.filter(i => !i.isServed).length;
    const hasPendingService = pendingServiceCount > 0;

    const hasSentItems = table.sentToKitchenAt && table.lastSentOrder && table.lastSentOrder.length > 0;
    const isOrderServed = !hasPendingService && hasSentItems;
    
    let elapsedMs = 0;
    if (hasSentItems && !isOrderServed) {
        elapsedMs = now - (table.sentToKitchenAt || now);
    }

    const formatTime = (ms: number) => {
        const totalSeconds = Math.floor(Math.abs(ms) / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    let timerBgClass = 'bg-emerald-500';
    let timerShadowClass = 'shadow-emerald-200';
    const minutesElapsed = Math.floor(elapsedMs / 60000);

    if (minutesElapsed >= 30) {
        timerBgClass = 'bg-red-600 animate-pulse';
        timerShadowClass = 'shadow-red-200';
    } else if (minutesElapsed >= 15) {
        timerBgClass = 'bg-orange-500';
        timerShadowClass = 'shadow-orange-200';
    }

    const isPaid = table.status === 'pagada';
    const typeInfo = orderTypeConfig[table.orderType || 'mesa'];

    let borderClass = 'border-transparent';
    let bgClass = 'bg-white';
    let shadowClass = 'shadow-md hover:shadow-xl shadow-gray-200';

    if (isPaid) {
        borderClass = 'border-emerald-500';
        bgClass = 'bg-emerald-50';
        shadowClass = 'shadow-lg shadow-emerald-100';
    } else if (minutesElapsed >= 30 && hasSentItems && !isOrderServed) {
        borderClass = 'border-red-500';
        bgClass = 'bg-red-50';
        shadowClass = 'shadow-xl shadow-red-200';
    }

    return (
        <div 
            onClick={onSelect}
            className={`relative w-full ${bgClass} rounded-[2rem] cursor-pointer transition-all duration-300 border-2 ${borderClass} flex flex-col p-5 min-h-[13rem] group hover:-translate-y-1 ${shadowClass}`}
        >
            {(hasSentItems && !isOrderServed) && (
                <div className={`absolute top-4 right-4 text-white px-3 py-1 rounded-full shadow-lg z-20 flex items-center gap-1 transition-colors duration-500 ${timerBgClass} ${timerShadowClass}`}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    <span className="text-xs font-black font-mono">{formatTime(elapsedMs)}</span>
                </div>
            )}

            <div className="flex justify-between items-start mb-2 pr-8">
                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-[10px] font-black border uppercase tracking-wide ${typeInfo.color}`}>
                    <span>{typeInfo.icon} {table.number}</span>
                </div>
            </div>

            <div className="flex-grow flex flex-col justify-center">
                <h4 className="font-black text-gray-800 text-lg truncate uppercase tracking-tight leading-none mb-1">{table.customerName || `Cliente Nuevo`}</h4>
                <div className="flex justify-between items-baseline mt-1">
                    <p className="text-xs text-gray-400 font-bold uppercase">{activeOrder.length} Productos</p>
                    <p className="font-black text-2xl text-gray-900 tracking-tighter">${fullTotal.toFixed(2)}</p>
                </div>
                
                {showWaiterName && (
                    <div className="mt-2 text-center bg-gray-100 rounded-full py-1">
                        <p className="text-[9px] font-black text-gray-500 uppercase">RESP: {table.waiterName}</p>
                    </div>
                )}
            </div>

            <div className="mt-3 pt-3 border-t border-gray-100/50">
                {isPaid ? (
                    <button onClick={(e) => { e.stopPropagation(); onFreeTable(table); }} className="w-full py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs font-black rounded-xl uppercase tracking-widest shadow-lg shadow-emerald-200 transition-transform active:scale-95">LIBERAR</button>
                ) : (table.status === 'no pagada') ? (
                    <button onClick={(e) => { e.stopPropagation(); onOpenPay(table); }} className="w-full py-3 bg-gradient-to-r from-red-500 to-red-600 text-white text-xs font-black rounded-xl uppercase tracking-widest shadow-lg shadow-red-200 transition-transform active:scale-95">COBRAR</button>
                ) : (
                    <div className="flex gap-2 px-1 items-center h-8">
                        <div className={`h-2 flex-1 rounded-full transition-colors ${activeOrder.length > 0 ? 'bg-slate-300' : 'bg-gray-100'}`}></div>
                        <div className={`h-2 flex-1 rounded-full transition-colors ${table.sentToKitchenAt ? 'bg-orange-400' : 'bg-gray-100'}`}></div>
                        <div className={`h-2 flex-1 rounded-full transition-colors ${activeOrder.some(i => i.isServed) ? 'bg-emerald-400' : 'bg-gray-100'}`}></div>
                    </div>
                )}
            </div>
        </div>
    );
};

const TableSelectionScreen: React.FC<TableSelectionScreenProps> = (props) => {
    const { onSelectTable, onOpenAddTableModal, tables, onFreeTable, onOpenConfirmPayModal, onVoidTable, onOpenQuote, currentEmployee } = props;
    const [activeFilter, setActiveFilter] = useState<'all' | 'mesa' | 'para llevar' | 'delivery'>('all');
    const [searchTerm, setSearchTerm] = useState('');

    const isGlobalView = currentEmployee.role === 'admin' || currentEmployee.role === 'supervisor';

    const visibleTables = useMemo(() => {
        if (isGlobalView) {
            return tables; // Admin/Super ve todo
        }
        // Mesonero solo ve sus tickets
        return tables.filter(t => t.waiterName === currentEmployee.name);
    }, [tables, currentEmployee, isGlobalView]);

    const filteredTables = useMemo(() => {
        return visibleTables.filter(t => {
            const matchesType = activeFilter === 'all' || (t.orderType || 'mesa') === activeFilter;
            if (!matchesType) return false;
            if (searchTerm) {
                const lowerSearch = searchTerm.toLowerCase();
                return t.number.toLowerCase().includes(lowerSearch) || 
                       (t.customerName && t.customerName.toLowerCase().includes(lowerSearch)) ||
                       (isGlobalView && t.waiterName?.toLowerCase().includes(lowerSearch));
            }
            return true;
        });
    }, [visibleTables, activeFilter, searchTerm, isGlobalView]);

    const getFilterStyle = (filter: string, isActive: boolean) => {
        if (!isActive) return 'bg-white text-gray-400 shadow-[0_4px_0_#e5e7eb] border-2 border-gray-100 hover:bg-gray-50';
        
        switch (filter) {
            case 'mesa': return 'bg-orange-400 text-white shadow-[0_4px_0_#c2410c] border-2 border-orange-300';
            case 'para llevar': return 'bg-emerald-400 text-white shadow-[0_4px_0_#059669] border-2 border-emerald-300';
            case 'delivery': return 'bg-blue-400 text-white shadow-[0_4px_0_#2563eb] border-2 border-blue-300';
            default: return 'bg-gray-800 text-white shadow-[0_4px_0_#374151] border-2 border-gray-600';
        }
    };

    return (
        <div className="p-4 sm:p-8 max-w-[1600px] mx-auto h-full flex flex-col bg-[var(--page-bg-color)]">
            <header className="mb-8 flex flex-col gap-6">
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                    <div>
                        <h2 className="text-4xl font-black text-gray-900 tracking-tighter uppercase mb-1">CONTROL DE PEDIDOS</h2>
                        <p className="text-sm text-gray-500 font-bold">{isGlobalView ? "Vista Global de Tickets Activos" : "Mis Tickets Activos"}</p>
                    </div>
                    <div className="flex flex-wrap gap-3 w-full lg:w-auto">
                        <button 
                            onClick={onOpenQuote} 
                            className="flex-1 lg:flex-none bg-orange-500 text-white px-6 py-4 rounded-2xl font-black shadow-[0_4px_0_#c2410c] hover:shadow-[0_2px_0_#c2410c] hover:translate-y-[2px] active:translate-y-[4px] active:shadow-none uppercase tracking-wide transition-all text-xs border-2 border-orange-400"
                        >
                            Lista Precios
                        </button>
                        <button 
                            onClick={onOpenAddTableModal} 
                            className="flex-1 lg:flex-none bg-emerald-500 text-white px-8 py-4 rounded-2xl font-black shadow-[0_4px_0_#047857] hover:shadow-[0_2px_0_#047857] hover:translate-y-[2px] active:translate-y-[4px] active:shadow-none uppercase tracking-wide transition-all text-xs flex items-center justify-center gap-2 border-2 border-emerald-400"
                        >
                            <span>+</span> Nuevo Ticket
                        </button>
                    </div>
                </div>
                
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="flex flex-1 gap-3 overflow-x-auto pb-2 scrollbar-hide">
                        {['all', 'mesa', 'para llevar', 'delivery'].map((f) => (
                            <button 
                                key={f} 
                                onClick={() => setActiveFilter(f as any)} 
                                className={`
                                    flex-1 px-4 py-3 rounded-full font-black text-[10px] tracking-widest uppercase transition-all transform active:translate-y-[2px] active:shadow-none whitespace-nowrap min-w-[100px]
                                    ${getFilterStyle(f, activeFilter === f)}
                                `}
                            >
                                {f === 'all' ? 'TODOS' : f}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full md:w-96">
                        <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full py-4 px-6 text-sm font-bold bg-white border-2 border-gray-100 rounded-[1.5rem] focus:ring-4 focus:ring-orange-100 outline-none shadow-[0_4px_0_#e5e7eb] placeholder:text-gray-300 text-gray-700 transition-all" placeholder="Buscar cliente, ticket o mesonero..." />
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute right-5 top-1/2 -translate-y-1 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </div>
                </div>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-5 pb-32">
                {filteredTables.map((table) => (
                    <OrderTicketCard key={table.number} table={table} onSelect={() => onSelectTable(table.number)} onFreeTable={onFreeTable} onOpenPay={onOpenConfirmPayModal} onVoidTable={onVoidTable} showWaiterName={isGlobalView} />
                ))}
                
                {filteredTables.length === 0 && (
                    <div className="col-span-full py-32 text-center text-gray-300">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-24 w-24 mx-auto mb-4 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 00-2-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                        <p className="text-xl font-black uppercase tracking-widest opacity-50">No hay tickets activos</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default TableSelectionScreen;
