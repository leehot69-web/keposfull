
import React, { useState, useEffect, useMemo } from 'react';
import { Table, TableStatus, WaiterAssignments, OrderItem, Employee, WorkShift } from '../types';
import Dashboard from './Dashboard';
import { db } from '../db';

interface TableSelectionScreenProps {
    waiter: string;
    currentEmployee: Employee;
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

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURACIÓN DE TIPOS DE ORDEN - DISEÑO 2025
// ═══════════════════════════════════════════════════════════════════════════
const orderTypeConfig = {
    'mesa': {
        icon: '🍽️',
        label: 'Mesa',
        gradient: 'from-slate-500 to-slate-600',
        glow: 'shadow-slate-300/50',
        badge: 'bg-slate-100/80 text-slate-700 border-slate-200/50 backdrop-blur-sm'
    },
    'para llevar': {
        icon: '🛍️',
        label: 'Llevar',
        gradient: 'from-emerald-500 to-teal-600',
        glow: 'shadow-emerald-300/50',
        badge: 'bg-emerald-100/80 text-emerald-700 border-emerald-200/50 backdrop-blur-sm'
    },
    'delivery': {
        icon: '🛵',
        label: 'Delivery',
        gradient: 'from-blue-500 to-indigo-600',
        glow: 'shadow-blue-300/50',
        badge: 'bg-blue-100/80 text-blue-700 border-blue-200/50 backdrop-blur-sm'
    }
};

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENTE TICKET CARD - GLASSMORPHISM 2025
// ═══════════════════════════════════════════════════════════════════════════
const OrderTicketCard: React.FC<{
    table: Table;
    onSelect: () => void;
    onFreeTable: (table: Table) => void;
    onOpenPay: (table: Table) => void;
    onVoidTable: (table: Table) => void;
    showWaiterName: boolean;
}> = ({ table, onSelect, onFreeTable, onOpenPay, onVoidTable, showWaiterName }) => {
    const [now, setNow] = useState(Date.now());
    const [isCollapsed, setIsCollapsed] = useState(false);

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
    const kitchenItems = activeOrder.filter(item => sentItems.some(s => s.id === item.id) && !item.isServed);
    const servedItems = activeOrder.filter(item => item.isServed);

    const pendingServiceCount = kitchenItems.length;
    const hasPendingService = pendingServiceCount > 0;
    const hasTimedItems = table.order.some(i => i.delayUntil && i.delayUntil > now);
    const hasSentItems = table.sentToKitchenAt && table.lastSentOrder && table.lastSentOrder.length > 0;
    const isOrderServed = !hasPendingService && hasSentItems;

    const hasItemsInKitchenOrServed = kitchenItems.length > 0 || servedItems.length > 0;
    const canReleaseWithoutPayment = !hasItemsInKitchenOrServed;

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

    const minutesElapsed = Math.floor(elapsedMs / 60000);
    const isPaid = table.status === 'pagada';
    const typeInfo = orderTypeConfig[table.orderType || 'mesa'];

    // ═══ ESTADOS VISUALES DINÁMICOS ═══
    let cardStyles = {
        container: 'bg-white/70 backdrop-blur-xl border-white/20',
        glow: '',
        accent: ''
    };

    if (isPaid) {
        cardStyles = {
            container: 'bg-gradient-to-br from-emerald-50/90 to-teal-50/90 backdrop-blur-xl border-emerald-300/50',
            glow: 'shadow-[0_0_40px_rgba(16,185,129,0.2)]',
            accent: 'before:absolute before:inset-0 before:bg-gradient-to-r before:from-emerald-500/10 before:to-transparent before:rounded-[2rem]'
        };
    } else if (minutesElapsed >= 30 && hasSentItems && !isOrderServed) {
        cardStyles = {
            container: 'bg-gradient-to-br from-red-50/90 to-orange-50/90 backdrop-blur-xl border-red-300/50 animate-pulse',
            glow: 'shadow-[0_0_50px_rgba(239,68,68,0.3)]',
            accent: ''
        };
    } else if (minutesElapsed >= 15 && hasSentItems && !isOrderServed) {
        cardStyles = {
            container: 'bg-gradient-to-br from-amber-50/90 to-orange-50/90 backdrop-blur-xl border-amber-300/50',
            glow: 'shadow-[0_0_30px_rgba(245,158,11,0.2)]',
            accent: ''
        };
    }

    // ═══ TIMER BADGE STYLES ═══
    let timerStyles = 'from-emerald-500 to-emerald-600';
    if (minutesElapsed >= 30) {
        timerStyles = 'from-red-500 to-red-600 animate-pulse';
    } else if (minutesElapsed >= 15) {
        timerStyles = 'from-amber-500 to-orange-500';
    }

    // ═══ RENDER ACTION BUTTON ═══
    const renderActionButton = () => {
        const baseButtonClass = `w-full ${isCollapsed ? 'py-2 px-3' : 'py-3.5'} text-[10px] font-black rounded-xl uppercase tracking-widest transition-all duration-300 transform active:scale-[0.98] relative overflow-hidden`;

        if (isPaid) {
            return (
                <button
                    onClick={(e) => { e.stopPropagation(); onFreeTable(table); }}
                    className={`${baseButtonClass} bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-200/50 hover:shadow-emerald-300/70 hover:scale-[1.02]`}
                >
                    <span className="relative z-10 flex items-center justify-center gap-2">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                        LIBERAR
                    </span>
                </button>
            );
        }

        if (canReleaseWithoutPayment) {
            return (
                <button
                    onClick={(e) => { e.stopPropagation(); onFreeTable(table); }}
                    className={`${baseButtonClass} bg-gradient-to-r from-slate-400 to-slate-500 text-white shadow-lg shadow-slate-200/50 hover:shadow-slate-300/70`}
                >
                    <span className="relative z-10">🗑️ LIBERAR</span>
                </button>
            );
        }

        if (table.status === 'no pagada' || hasItemsInKitchenOrServed) {
            return (
                <button
                    onClick={(e) => { e.stopPropagation(); onOpenPay(table); }}
                    className={`${baseButtonClass} bg-gradient-to-r from-rose-500 to-red-500 text-white shadow-lg shadow-red-200/50 hover:shadow-red-300/70 hover:scale-[1.02]`}
                >
                    <span className="relative z-10 flex items-center justify-center gap-2">
                        💰 COBRAR
                    </span>
                </button>
            );
        }

        if (isCollapsed) return null;

        // Progress bar
        return (
            <div className="flex gap-2 px-2 items-center h-8">
                <div className={`h-2 flex-1 rounded-full transition-all duration-500 ${activeOrder.length > 0 ? 'bg-gradient-to-r from-slate-300 to-slate-400' : 'bg-slate-100'}`} />
                <div className={`h-2 flex-1 rounded-full transition-all duration-500 ${table.sentToKitchenAt ? 'bg-gradient-to-r from-emerald-400 to-emerald-600' : 'bg-slate-100'}`} />
                <div className={`h-2 flex-1 rounded-full transition-all duration-500 ${activeOrder.some(i => i.isServed) ? 'bg-gradient-to-r from-cyan-400 to-blue-500' : 'bg-slate-100'}`} />
            </div>
        );
    };

    return (
        <div
            onClick={onSelect}
            className={`
                relative w-full rounded-[2rem] cursor-pointer 
                transition-all duration-500 ease-out
                border-2 flex flex-col p-4 ${isCollapsed ? 'min-h-[auto]' : 'min-h-[12.5rem]'} 
                group hover:-translate-y-2 hover:scale-[1.01]
                ${cardStyles.container} ${cardStyles.glow}
                shadow-xl shadow-slate-200/40
                hover:shadow-2xl hover:shadow-slate-300/50
                ${cardStyles.accent}
            `}
        >
            {/* ═══ TIMER BADGE ═══ */}
            {(hasSentItems && !isOrderServed) && (
                <div className={`
                    absolute -top-1.5 -right-1.5 z-30
                    bg-gradient-to-r ${timerStyles}
                    text-white px-3 py-1.5 rounded-xl
                    shadow-lg flex items-center gap-1.5
                    border-2 border-white/30
                `}>
                    <div className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />
                    <span className="text-xs font-black font-mono tracking-tight">{formatTime(elapsedMs)}</span>
                </div>
            )}

            {/* ═══ HEADER: TYPE BADGE & COLLAPSE ═══ */}
            <div className="flex justify-between items-center mb-3">
                <div className={`
                    inline-flex items-center gap-1.5 px-3 py-1.5 
                    rounded-xl text-[10px] font-black border
                    ${typeInfo.badge}
                    shadow-sm
                `}>
                    <span className="text-sm">{typeInfo.icon}</span>
                    <span className="uppercase tracking-wider">{table.number}</span>
                </div>

                <button
                    onClick={(e) => { e.stopPropagation(); setIsCollapsed(!isCollapsed); }}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors"
                >
                    <svg className={`h-4 w-4 transition-transform ${isCollapsed ? '-rotate-90' : 'rotate-0'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
            </div>

            {/* ═══ CONTENT ═══ */}
            <div className={`${isCollapsed ? 'flex flex-col' : 'flex-grow flex flex-col'}`}>
                <div className="flex justify-between items-start mb-1">
                    <h4 className={`font-black text-slate-800 ${isCollapsed ? 'text-base' : 'text-lg'} truncate uppercase tracking-tight leading-none`}>
                        {table.customerName || `Ticket #${table.number}`}
                    </h4>
                </div>

                {!isCollapsed && (
                    <>
                        <div className="flex items-center gap-2 mb-3">
                            {/* Status Badge */}
                            {hasTimedItems ? (
                                <div className="flex items-center gap-1 bg-orange-100/60 px-2 py-0.5 rounded-lg border border-orange-200/50">
                                    <span className="flex h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse" />
                                    <p className="text-[8px] font-black text-orange-700 uppercase tracking-wide">Temporizador</p>
                                </div>
                            ) : hasPendingService ? (
                                <div className="flex items-center gap-1 bg-emerald-100/60 px-2 py-0.5 rounded-lg border border-emerald-200/50">
                                    <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    <p className="text-[8px] font-black text-emerald-700 uppercase tracking-wide">En Cocina</p>
                                </div>
                            ) : isOrderServed ? (
                                <div className="flex items-center gap-1 bg-indigo-100/80 px-2 py-0.5 rounded-lg border border-indigo-200/50">
                                    <span className="flex h-1.5 w-1.5 rounded-full bg-indigo-500" />
                                    <p className="text-[8px] font-black text-indigo-700 uppercase tracking-wide">En Mesa</p>
                                </div>
                            ) : (
                                <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/50">
                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-wide">Pidiendo</p>
                                </div>
                            )}
                        </div>

                        {/* ═══ INTERNAL ORDER INFO (ITEMS LIST) ═══ */}
                        <div className="relative flex-grow mb-4 group/list">
                            <div
                                id={`scroll-list-${table.number}`}
                                className="max-h-[110px] overflow-y-auto pr-1.5 custom-scrollbar-slim transition-all"
                                onScroll={(e) => {
                                    const target = e.currentTarget;
                                    const topIndicator = target.parentElement?.querySelector('.scroll-indicator-top');
                                    const bottomIndicator = target.parentElement?.querySelector('.scroll-indicator-bottom');

                                    if (topIndicator) (topIndicator as HTMLElement).style.opacity = target.scrollTop > 10 ? '1' : '0';
                                    if (bottomIndicator) (bottomIndicator as HTMLElement).style.opacity = (target.scrollHeight - target.scrollTop - target.clientHeight) > 10 ? '1' : '0';
                                }}
                            >
                                {activeOrder.map((item, idx) => (
                                    <div key={idx} className="flex flex-col border-b border-slate-50 last:border-0 pb-1 pt-0.5">
                                        <div className="flex items-center gap-1.5">
                                            <span className="bg-slate-900 text-white text-[8px] font-black h-3.5 w-3.5 rounded flex items-center justify-center flex-shrink-0">
                                                {item.quantity}
                                            </span>
                                            <p className="text-[10px] font-black text-slate-700 uppercase truncate flex-grow">
                                                {item.name}
                                            </p>
                                            {item.isServed && <span className="text-[9px]" title="Servido">✅</span>}
                                        </div>
                                    </div>
                                ))}
                                {activeOrder.length === 0 && (
                                    <p className="text-[9px] text-slate-300 italic font-medium uppercase text-center py-3 tracking-widest">Sin productos</p>
                                )}
                            </div>
                        </div>

                        {/* Progress Mini Bar */}
                        <div className="flex gap-1 mb-3 border-t border-slate-50 pt-3">
                            <div className={`h-1 flex-1 rounded-full ${activeOrder.length > 0 ? 'bg-orange-400' : 'bg-slate-100'}`} />
                            <div className={`h-1 flex-1 rounded-full ${table.sentToKitchenAt ? 'bg-emerald-500' : 'bg-slate-100'}`} />
                            <div className={`h-1 flex-1 rounded-full ${isOrderServed ? 'bg-blue-500' : 'bg-slate-100'}`} />
                        </div>

                        <div className="flex justify-between items-end">
                            <div className="flex flex-col">
                                <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest">{activeOrder.length} Items</p>
                                {showWaiterName && (
                                    <p className="text-[9px] text-slate-600 font-extrabold uppercase mt-0.5">
                                        {table.waiterName}
                                    </p>
                                )}
                            </div>
                            <div className="text-right">
                                <p className="font-black text-2xl text-slate-900 tracking-tighter leading-none">
                                    ${fullTotal.toFixed(2)}
                                </p>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* ═══ ACTION FOOTER ═══ */}
            <div className={`mt-3 ${isCollapsed ? 'pt-0' : 'pt-3 border-t border-slate-200/50'}`}>
                {renderActionButton()}
            </div>
        </div>
    );
};

// ═══════════════════════════════════════════════════════════════════════════
// PANTALLA PRINCIPAL - SELECCIÓN DE TICKETS
// ═══════════════════════════════════════════════════════════════════════════
const TableSelectionScreen: React.FC<TableSelectionScreenProps> = (props) => {
    const { onSelectTable, onOpenAddTableModal, tables, onFreeTable, onOpenConfirmPayModal, onVoidTable, onOpenQuote, currentEmployee } = props;
    const [activeFilter, setActiveFilter] = useState<'all' | 'mesa' | 'para llevar' | 'delivery'>('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [currentShift, setCurrentShift] = useState<WorkShift | undefined>(undefined);

    // HR Logic: Fetch Current Shift
    useEffect(() => {
        const fetchShift = async () => {
            if (!currentEmployee) return;
            const shift = await db.workShifts
                .where('employeeId').equals(currentEmployee.id || currentEmployee.name)
                .and(s => s.status === 'open')
                .first();
            setCurrentShift(shift);
        };
        fetchShift();
        // Poll every 10 seconds to keep it sync (optional but good)
        const interval = setInterval(fetchShift, 10000);
        return () => clearInterval(interval);
    }, [currentEmployee]);

    const handleClockAction = async () => {
        if (currentShift) {
            // Clock Out
            if (!confirm(`Hola ${currentEmployee.name}, ¿quieres registrar tu SALIDA?`)) return;
            try {
                await db.workShifts.update(currentShift.id!, {
                    endTime: new Date().toISOString(),
                    status: 'closed',
                    totalHours: (Date.now() - new Date(currentShift.startTime).getTime()) / 3600000
                });
                setCurrentShift(undefined);
                alert('¡Salida registrada correctamente! 🌙');
            } catch (e) {
                console.error(e);
                alert('Error al cerrar turno');
            }
        } else {
            // Clock In
            if (!confirm(`Hola ${currentEmployee.name}, ¿quieres registrar tu ENTRADA?`)) return;
            try {
                const id = await db.workShifts.add({
                    employeeId: currentEmployee.id || currentEmployee.name,
                    employeeName: currentEmployee.name,
                    startTime: new Date().toISOString(),
                    status: 'open'
                });
                setCurrentShift({
                    id: id.toString(), // Dexie returns auto-increment ID
                    employeeId: currentEmployee.id || currentEmployee.name,
                    employeeName: currentEmployee.name,
                    startTime: new Date().toISOString(),
                    status: 'open'
                });
                alert('¡Entrada registrada! ☀️ a trabajar');
            } catch (e) {
                console.error(e);
                alert('Error al registrar entrada');
            }
        }
    };

    const isGlobalView = currentEmployee.role === 'admin' || currentEmployee.role === 'supervisor';

    const visibleTables = useMemo(() => {
        if (isGlobalView) return tables;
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

    const filterConfig = {
        'all': { label: 'TODOS', icon: '📋', gradient: 'from-slate-600 to-slate-700', glow: 'shadow-slate-400/30' },
        'mesa': { label: 'MESAS', icon: '🍽️', gradient: 'from-orange-500 to-amber-500', glow: 'shadow-orange-400/30' },
        'para llevar': { label: 'LLEVAR', icon: '🛍️', gradient: 'from-emerald-500 to-teal-500', glow: 'shadow-emerald-400/30' },
        'delivery': { label: 'DELIVERY', icon: '🛵', gradient: 'from-blue-500 to-indigo-500', glow: 'shadow-blue-400/30' }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 p-4 sm:p-8">
            <div className="max-w-[1800px] mx-auto">

                {/* ═══ HEADER ═══ */}
                <header className="mb-10">
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8 mb-8">
                        <div>
                            <h2 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-800 via-slate-700 to-slate-600 tracking-tighter uppercase mb-2">
                                Control de Pedidos
                            </h2>
                            <p className="text-base text-slate-500 font-semibold flex items-center gap-2">
                                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                                {isGlobalView ? "Vista Global" : "Mis Tickets"} • {filteredTables.length} activos
                            </p>
                        </div>

                        {/* ═══ ACTION BUTTONS ═══ */}
                        <div className="flex flex-wrap gap-4 w-full lg:w-auto">
                            <button
                                onClick={handleClockAction}
                                className={`btn-pill px-6 shadow-lg transition-all ${currentShift ? 'bg-white border-2 border-red-100 text-red-500 hover:bg-red-50' : 'bg-white border-2 border-slate-100 text-slate-400 hover:text-indigo-600 hover:border-indigo-100'}`}
                            >
                                <span className="text-xl">{currentShift ? '⏱️' : '⏰'}</span>
                                <span className="text-sm font-black">{currentShift ? 'Fichar Salida' : 'Fichar Entrada'}</span>
                            </button>

                            <button
                                onClick={onOpenQuote}
                                className="btn-pill btn-pill-orange px-8 shadow-lg shadow-orange-200/50"
                            >
                                <div className="icon-circle text-[#e89641]">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                </div>
                                <span className="text-sm font-black">Lista Precios</span>
                            </button>

                            <button
                                onClick={onOpenAddTableModal}
                                className="btn-pill btn-pill-turquoise px-8 shadow-lg shadow-teal-200/50"
                            >
                                <div className="icon-circle text-[#11a89d]">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" /></svg>
                                </div>
                                <span className="text-sm font-black">Nuevo Ticket</span>
                            </button>
                        </div>
                    </div>

                    {/* ═══ FILTERS & SEARCH ═══ */}
                    <div className="flex flex-col md:flex-row gap-4">
                        {/* Filter Pills */}
                        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide px-1">
                            {(Object.keys(filterConfig) as Array<keyof typeof filterConfig>).map((filter) => {
                                const isActive = activeFilter === filter;
                                const config = filterConfig[filter];

                                // Map filter keys to btn-pill variants
                                const variantMap: Record<string, string> = {
                                    'all': 'btn-pill-magenta',
                                    'mesa': 'btn-pill-orange',
                                    'para llevar': 'btn-pill-turquoise',
                                    'delivery': 'btn-pill-green'
                                };

                                return (
                                    <button
                                        key={filter}
                                        onClick={() => setActiveFilter(filter)}
                                        className={`btn-pill ${variantMap[filter]} ${isActive ? 'active' : 'opacity-40 hover:opacity-100 shadow-none'} !px-6`}
                                    >
                                        <div className="icon-circle shadow-none w-8 h-8">
                                            <span className="text-lg">{config.icon}</span>
                                        </div>
                                        <span className="text-[10px] whitespace-nowrap">{config.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Search */}
                        <div className="relative flex-1 md:max-w-md">
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full py-4 pl-14 pr-6 text-sm font-bold bg-white/70 backdrop-blur-xl border-2 border-slate-200/50 rounded-2xl focus:ring-4 focus:ring-orange-200/50 focus:border-orange-400 outline-none placeholder:text-slate-300 text-slate-700 transition-all duration-300 shadow-sm hover:shadow-md"
                                placeholder="Buscar cliente, ticket..."
                            />
                            <svg className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                    </div>
                </header>

                {/* ═══ TICKETS GRID ═══ */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6 items-start pb-32">
                    {filteredTables.map((table) => (
                        <OrderTicketCard
                            key={table.number}
                            table={table}
                            onSelect={() => onSelectTable(table.number)}
                            onFreeTable={onFreeTable}
                            onOpenPay={onOpenConfirmPayModal}
                            onVoidTable={onVoidTable}
                            showWaiterName={isGlobalView}
                        />
                    ))}

                    {/* Empty State */}
                    {filteredTables.length === 0 && (
                        <div className="col-span-full py-24 text-center">
                            <div className="inline-flex flex-col items-center p-12 bg-white/60 backdrop-blur-xl rounded-[3rem] border border-slate-200/50 shadow-xl">
                                <div className="w-24 h-24 mb-6 bg-gradient-to-br from-slate-100 to-slate-200 rounded-full flex items-center justify-center">
                                    <svg className="w-12 h-12 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                </div>
                                <p className="text-2xl font-black text-slate-400 uppercase tracking-wider mb-2">Sin Tickets</p>
                                <p className="text-sm text-slate-400 font-medium">Crea un nuevo ticket para comenzar</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TableSelectionScreen;
