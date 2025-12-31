import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Table, AppSettings, OrderItem, MenuCategory } from '../types';
import DeliveryConfigModal from './DeliveryConfigModal';
import { GiftIcon, EditIcon, ListIcon, WalletIcon } from './Icons';

interface CartScreenProps {
    table: Table | null;
    waiter: string;
    settings: AppSettings;
    onUpdateQuantity: (orderItemId: string, newQuantity: number) => void;
    onRemoveItem: (orderItemId: string) => void;
    onBackToMenu: () => void;
    onOpenConfirmPayModal: (table: Table) => void;
    onFreeTable: (table: Table) => void;
    onOpenConfirmSendModal: (table: Table, itemsToCommit?: OrderItem[], isCancellation?: boolean, itemToCancel?: OrderItem) => void;
    onUpdateObservations: (observations: string) => void;
    onUpdateCustomerName: (name: string) => void;
    onUpdateTable: (table: Table) => void;
    onOpenMoveTableModal: (table: Table) => void;
    onPrintComanda: (table: Table) => void;
    onPrintDeliveryGuide?: (table: Table) => void;
    isPrinterConnected: boolean;
    onMarkItemAsServed: (table: Table, itemId: string) => void;
    onMarkTableAsServed: (table: Table) => void;
    onVoidTable: (table: Table) => void;
    onUpdateOrderType: (tableNumber: string, type: 'mesa' | 'para llevar' | 'delivery') => void;
    onEditItem: (item: OrderItem) => void;
    onShowToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
    onForceConfirmOrder: (table: Table) => void;
    onConvertToOrder?: () => void;
    onUpdateDeliveryDetails: (tableNumber: string, details: { address: string; distance: number; fee: number; phone: string; coordinates: { lat: number; lng: number } }) => void;
    storeCoordinates?: { lat: number; lng: number };
    isCashRegisterOpen?: boolean;
    onApplyGlobalDiscount?: (table: Table) => void;
    hideHeader?: boolean;
    menu: MenuCategory[];
}

const PRESET_TIMES = [5, 10, 15, 20, 25, 30, 45, 60];

const CartScreen: React.FC<CartScreenProps> = ({
    table, waiter, settings, onUpdateQuantity, onRemoveItem, onBackToMenu, onOpenConfirmPayModal, onFreeTable,
    onOpenConfirmSendModal, onUpdateOrderType, onEditItem, onShowToast, onMarkItemAsServed, onMarkTableAsServed,
    onVoidTable, onPrintComanda, onPrintDeliveryGuide, isPrinterConnected, onForceConfirmOrder, onConvertToOrder, onUpdateTable,
    onUpdateDeliveryDetails, storeCoordinates, isCashRegisterOpen, hideHeader, onUpdateObservations, onUpdateCustomerName,
    onApplyGlobalDiscount, isAdmin, menu
}) => {
    const [activeTab, setActiveTab] = useState<'items' | 'service' | 'ticket'>('items');

    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [now, setNow] = useState(Date.now());
    const [showDeliveryModal, setShowDeliveryModal] = useState(false);
    const [timerTargetId, setTimerTargetId] = useState<string | null>(null); // For Timer Modal
    const [customTime, setCustomTime] = useState<string>(''); // For custom input in Timer Modal
    const autoSelectedIds = useRef<Set<string>>(new Set());

    const isGuestMode = waiter === 'VISITANTE';

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, []);

    const isQuote = table?.number === 'QUOTE';
    const isDelivery = table?.orderType === 'delivery';

    const getCategoryColor = (categoryTitle?: string) => {
        if (!categoryTitle || !menu) return '#9D1A55'; // Magenta por defecto
        const idx = menu.findIndex(c => c.title === categoryTitle);
        if (idx === -1) return '#9D1A55';
        const colors = ['#11a89d', '#9d1a55', '#e89641', '#4b8d52'];
        return colors[idx % colors.length];
    };

    const activeOrderItems = useMemo(() =>
        table ? table.order.filter(item => item.status !== 'cancelled') : [],
        [table]);

    const isDeliveryMissingData = isDelivery && (!table?.deliveryAddress || !table?.customerPhone || !table?.deliveryCoordinates);

    const calculateDetailedTotals = (items: OrderItem[], delFee: number) => {
        const activeItems = items.filter(item => item.status !== 'cancelled');

        let subtotalBase = activeItems.reduce((acc, item) => {
            const modsPrice = item.selectedModifiers.reduce((modAcc, mod) => modAcc + mod.price, 0);
            let itemPriceTotal = (item.price + modsPrice) * item.quantity;
            return acc + Math.max(0, itemPriceTotal);
        }, 0);

        let globalDiscAmount = 0;
        if (table?.globalDiscount && table.globalDiscount > 0) {
            if (table.globalDiscountType === 'percentage') {
                globalDiscAmount = subtotalBase * (table.globalDiscount / 100);
            } else {
                globalDiscAmount = table.globalDiscount;
            }
        }

        const subAfterGlobal = Math.max(0, subtotalBase - globalDiscAmount);

        let taxAmount = 0;
        const enableTaxes = table?.enableTaxes ?? settings.enableTaxes;
        if (enableTaxes && settings.taxRate) {
            taxAmount = subAfterGlobal * (settings.taxRate / 100);
        }

        return {
            subtotal: subtotalBase,
            discount: globalDiscAmount,
            tax: taxAmount,
            delivery: delFee,
            total: subAfterGlobal + taxAmount + delFee
        };
    };

    const draftItems = useMemo(() => {
        if (!table) return [];
        return activeOrderItems.filter(item => {
            const sentItem = table?.lastSentOrder?.find(i => i.id === item.id);
            return !sentItem || item.quantity > (sentItem.quantity || 0);
        }).map(item => {
            const sentItem = table?.lastSentOrder?.find(i => i.id === item.id);
            const draftQuantity = sentItem ? item.quantity - sentItem.quantity : item.quantity;
            return { ...item, quantity: draftQuantity };
        });
    }, [table, activeOrderItems]);

    const totals = useMemo(() => {
        if (!table) return { subtotal: 0, discount: 0, tax: 0, delivery: 0, total: 0 };
        return calculateDetailedTotals(activeOrderItems, table.deliveryFee || 0);
    }, [table, activeOrderItems]);

    const draftTotals = useMemo(() => {
        return calculateDetailedTotals(draftItems, 0);
    }, [draftItems]);

    useEffect(() => {
        const newSelected = new Set(selectedIds);
        let changed = false;
        draftItems.forEach(item => {
            if (!autoSelectedIds.current.has(item.id)) {
                if (!item.delayUntil) newSelected.add(item.id);
                autoSelectedIds.current.add(item.id);
                changed = true;
            }
        });
        const currentDraftIds = new Set(draftItems.map(i => i.id));
        autoSelectedIds.current.forEach(id => {
            if (!currentDraftIds.has(id)) {
                autoSelectedIds.current.delete(id);
                if (newSelected.has(id)) {
                    newSelected.delete(id);
                    changed = true;
                }
            }
        });
        if (changed) setSelectedIds(newSelected);
    }, [draftItems]);

    const toggleSelection = (id: string) => {
        const next = new Set(selectedIds);
        if (next.has(id)) next.delete(id); else next.add(id);
        setSelectedIds(next);
    };

    const selectionTotals = useMemo(() => {
        return calculateDetailedTotals(draftItems.filter(item => selectedIds.has(item.id)), 0);
    }, [draftItems, selectedIds]);

    const kitchenItems = activeOrderItems.filter(item => table?.lastSentOrder?.some(s => s.id === item.id) && !item.isServed);
    const servedItems = activeOrderItems.filter(item => item.isServed);

    const handleSetTimer = (minutes: number) => {
        if (!table || !timerTargetId) return;
        const updatedOrder = table.order.map(it => {
            if (it.id === timerTargetId) {
                // Set delay minutes from NOW
                return { ...it, delayUntil: Date.now() + (minutes * 60 * 1000) };
            }
            return it;
        });
        onUpdateTable({ ...table, order: updatedOrder });
        // Ensure it's selected to send, although handleFinalSend will filter it until ready
        setSelectedIds(prev => { const next = new Set(prev); next.add(timerTargetId); return next; });
        setTimerTargetId(null);
        setCustomTime('');
    };

    const handleStopTimer = () => {
        if (!table || !timerTargetId) return;
        const updatedOrder = table.order.map(it => {
            if (it.id === timerTargetId) return { ...it, delayUntil: undefined };
            return it;
        });
        onUpdateTable({ ...table, order: updatedOrder });
        setTimerTargetId(null);
    };

    const formatCountdown = (ms: number) => {
        if (ms <= 0) return "¡YA!";
        const totalSeconds = Math.floor(ms / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const getItemWaitTime = (sentAt: number | undefined) => {
        const startTime = sentAt || table?.sentToKitchenAt;
        if (!startTime) return { time: "0:00", mins: 0 };
        const diff = now - startTime;
        const totalSeconds = Math.floor(diff / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return { time: `${mins}:${secs.toString().padStart(2, '0')}`, mins: mins };
    };

    const handleCycleOrderType = () => {
        if (isQuote || !table) return;
        const types: ('mesa' | 'para llevar' | 'delivery')[] = ['mesa', 'para llevar', 'delivery'];
        const currentType = table.orderType || 'mesa';
        const nextType = types[(types.indexOf(currentType) + 1) % types.length];
        onUpdateOrderType(table.number, nextType);
    };

    const handleFinalSend = () => {
        if (isGuestMode) return;
        // Fix: Only send items that are selected AND (have no timer OR timer has expired)
        const itemsToCommit = draftItems.filter(i => selectedIds.has(i.id) && (!i.delayUntil || i.delayUntil <= now));

        // Warn if user tries to send but everything selected is timed
        const timedItemsSelected = draftItems.filter(i => selectedIds.has(i.id) && i.delayUntil && i.delayUntil > now);
        if (itemsToCommit.length === 0 && timedItemsSelected.length > 0) {
            onShowToast("Items con temporizador activo. Espere a que finalice.", "warning");
            return;
        }

        if (table && itemsToCommit.length > 0) onOpenConfirmSendModal(table, itemsToCommit, false, undefined);
    };

    if (!table) return null;

    const pendingToPay = Math.max(0, totals.total - (table.paidAmount || 0));
    const isPaidFull = pendingToPay <= 0.05;
    const hasPaidDrafts = draftItems.some(item => item.isPaid);

    const formatModifier = (mod: any) => {
        let prefix = '';
        if (mod.groupTitle) {
            const gt = mod.groupTitle.toLowerCase();
            if (gt.includes('b1') || gt.includes('burger 1')) prefix = 'B1: ';
            else if (gt.includes('b2') || gt.includes('burger 2')) prefix = 'B2: ';
            else if (gt.includes('masa')) prefix = 'MASA: ';
        }
        return `${prefix}${mod.name}`;
    };

    const getOrderTypeStyle = (type?: string) => {
        if (type === 'delivery') return 'btn-pill-turquoise';
        if (type === 'para llevar') return 'btn-pill-orange';
        return 'btn-pill-green';
    };

    return (
        <div className="flex flex-col h-full bg-[#FAFAFA] relative">
            {!hideHeader && (
                <header className="flex-shrink-0 h-16 bg-white/80 backdrop-blur-xl border-b border-gray-100 flex items-center justify-between px-6 z-40 transition-all">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200/50 text-base">
                            {isQuote ? '📝' : (table.orderType === 'delivery' ? '🛵' : table.orderType === 'para llevar' ? '🛍️' : '🍽️')}
                        </div>
                        <div>
                            <h1 className="text-sm font-black text-gray-800 uppercase tracking-tight leading-none">
                                {isQuote ? 'Cotizador / Menú' : (table.customerName || `Ticket ${table.number}`)}
                            </h1>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className={`px-2 py-0.5 rounded-full text-[7px] font-black uppercase tracking-widest ${getOrderTypeStyle(table.orderType)} shadow-sm`}>
                                    {table.orderType === 'para llevar' ? 'Para Llevar' : table.orderType === 'delivery' ? 'Delivery' : 'En Mesa'}
                                </span>
                                <span className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter">#{table.orderCode || table.number.slice(-4)}</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {!isQuote && !isGuestMode && (
                            <button
                                onClick={() => onVoidTable(table)}
                                className="w-10 h-10 flex items-center justify-center bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-500 hover:text-white transition-all active:scale-95 shadow-sm"
                                title="Anular Mesa"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                        )}
                        {onBackToMenu && (
                            <button
                                onClick={onBackToMenu}
                                className="md:hidden flex items-center gap-2 px-4 py-2 bg-gray-900 text-white font-black text-[10px] rounded-xl shadow-lg active:scale-95 transition-all uppercase tracking-widest"
                            >
                                VOLVER
                            </button>
                        )}
                    </div>
                </header>
            )}

            {/* Mobile Quick Info Bar - Only when hideHeader is true */}
            {hideHeader && (
                <div className="flex-shrink-0 px-4 py-3 bg-white/80 backdrop-blur-md border-b border-gray-100 flex items-center justify-between z-30">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-900 rounded-xl flex items-center justify-center text-lg shadow-md">
                            {table.orderType === 'delivery' ? '🛵' : table.orderType === 'para llevar' ? '🛍️' : '🍽️'}
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-gray-800 uppercase leading-none truncate max-w-[120px]">{table.customerName || 'Cliente'}</p>
                            <p className="text-[8px] font-bold text-gray-400 mt-0.5">#{table.orderCode || table.number.slice(-4)}</p>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        {isDelivery && (
                            <button onClick={() => setShowDeliveryModal(true)} className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl shadow-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                            </button>
                        )}
                        {!isQuote && !isGuestMode && (
                            <button onClick={() => onVoidTable(table)} className="p-2.5 bg-rose-50 text-rose-500 rounded-xl shadow-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                        )}
                    </div>
                </div>
            )}


            {/* ═══ MODERN 3-TAB NAV ═══ */}
            <div className="flex-shrink-0 px-4 mt-2">
                <div className="flex bg-[#F2F2F7] p-1 rounded-[2rem] gap-1 shadow-inner border border-gray-200/50">
                    {[
                        { id: 'items', label: '🍕 PEDIDO', icon: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z' },
                        { id: 'service', label: '📍 SERVICIO', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
                        { id: 'ticket', label: '📄 TICKET', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`flex-1 py-3 px-2 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-300 ${activeTab === tab.id
                                ? 'bg-white text-gray-900 shadow-md scale-100 border border-gray-100'
                                : 'text-gray-400 hover:text-gray-600 scale-95'
                                }`}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d={tab.icon} />
                            </svg>
                            <span className="text-[9px] font-black uppercase tracking-tighter">{tab.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-grow overflow-y-auto px-4 py-2 custom-scrollbar">
                {activeTab === 'items' && (
                    <div className="space-y-6 pb-20">
                        {/* Draft Items Section */}
                        {draftItems.length > 0 && (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2 px-2">
                                    <span className="w-1.5 h-1.5 bg-orange-400 rounded-full animate-blink"></span>
                                    <h3 className="text-[10px] font-black text-orange-400 uppercase tracking-widest">Nuevos (Sin Enviar)</h3>
                                </div>
                                {draftItems.map(item => {
                                    const isExpired = item.delayUntil && item.delayUntil <= now;
                                    return (
                                        <div key={item.id} className={`bg-white rounded-[1.5rem] p-5 flex flex-col gap-3 shadow-sm hover:shadow-md transition-all border-2 ${item.delayUntil ? 'border-orange-200 bg-orange-50/30' : 'border-transparent'}`}>
                                            <div className="flex justify-between items-start">
                                                <div className="flex items-center gap-3">
                                                    <button
                                                        onClick={() => toggleSelection(item.id)}
                                                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${selectedIds.has(item.id) ? 'shadow-md transform scale-110' : 'bg-gray-100 text-gray-300 border border-gray-200'}`}
                                                        style={selectedIds.has(item.id) ? { backgroundColor: getCategoryColor(item.categoryTitle), color: 'white' } : {}}
                                                    >
                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                                                    </button>
                                                    <div>
                                                        <span className="font-black text-gray-800 text-sm uppercase tracking-tighter leading-tight block">{item.name}</span>
                                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-orange-50 text-[8px] font-black text-orange-400 uppercase tracking-wider mt-1">PENDIENTE ENVÍO</span>
                                                    </div>
                                                </div>
                                                <span className="font-black text-gray-900 text-sm">
                                                    {item.discount && item.discount > 0 && (
                                                        <span className="text-[10px] text-rose-500 line-through mr-2 opacity-50">
                                                            ${((item.price + item.selectedModifiers.reduce((a, m) => a + m.price, 0)) * item.quantity).toFixed(2)}
                                                        </span>
                                                    )}
                                                    ${calculateDetailedTotals([item], 0).total.toFixed(2)}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-2 ml-10">
                                                {item.selectedModifiers.map((mod, idx) => (
                                                    <span key={idx} className="text-[9px] font-bold text-gray-500 bg-gray-50 px-2 py-1 rounded-lg border border-gray-100 uppercase">{formatModifier(mod)}</span>
                                                ))}
                                            </div>
                                            <div className="flex justify-between items-center pt-2 pl-2">
                                                <div className="flex gap-2">
                                                    <button onClick={() => onEditItem(item)} className="w-8 h-8 flex items-center justify-center rounded-xl bg-blue-50 text-blue-600" title="Editar Modificadores"><EditIcon size={14} /></button>
                                                    <button onClick={() => onRemoveItem(item.id)} className="w-8 h-8 flex items-center justify-center rounded-xl bg-red-50 text-red-500"><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                                                    <button onClick={() => setTimerTargetId(item.id)} className={`w-8 h-8 flex flex-col items-center justify-center rounded-xl transition-all ${isExpired ? 'bg-red-600 text-white animate-pulse' : item.delayUntil ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-400'}`}>
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                                    </button>
                                                </div>
                                                <div className="flex items-center bg-gray-100 rounded-full p-0.5">
                                                    <button onClick={() => onUpdateQuantity(item.id, item.quantity - 1)} className="w-7 h-7 flex items-center justify-center text-gray-500 font-black">-</button>
                                                    <span className="px-2 font-black text-gray-800 text-xs">{item.quantity}</span>
                                                    <button onClick={() => onUpdateQuantity(item.id, item.quantity + 1)} className="w-7 h-7 flex items-center justify-center bg-gray-900 rounded-full text-white font-black hover:scale-105">+</button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Sent Items Section */}
                        {(kitchenItems.length > 0 || servedItems.length > 0) && (
                            <div className="space-y-3 mt-6">
                                <div className="flex items-center gap-2 px-2">
                                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                                    <h3 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">En Cocina / Servidos</h3>
                                </div>
                                {kitchenItems.map(item => {
                                    const { time, mins } = getItemWaitTime(item.sentAt);
                                    let badgeStyle = mins >= 15 ? "bg-red-600 text-white animate-pulse" : mins >= 5 ? "bg-amber-500 text-white" : "bg-emerald-500 text-white";
                                    return (
                                        <div key={item.id} className="bg-white rounded-[1.5rem] p-5 flex flex-col gap-2 shadow-sm border border-emerald-50 relative overflow-hidden">
                                            <div className="absolute top-0 right-0 p-2"><span className={`text-[8px] font-black px-2 py-1 rounded-bl-xl ${badgeStyle}`}>{time}</span></div>
                                            <div className="flex justify-between items-start pr-12">
                                                <div>
                                                    <p className="font-black text-slate-800 text-sm uppercase">{item.quantity}x {item.name}</p>
                                                    <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-tighter">PREPARANDO...</span>
                                                </div>
                                                <span className="font-black text-slate-900 text-sm">
                                                    {item.discount && item.discount > 0 && (
                                                        <span className="text-[10px] text-rose-500 line-through mr-2 opacity-50">
                                                            ${((item.price + item.selectedModifiers.reduce((a, m) => a + m.price, 0)) * item.quantity).toFixed(2)}
                                                        </span>
                                                    )}
                                                    ${calculateDetailedTotals([item], 0).total.toFixed(2)}
                                                </span>
                                            </div>
                                            <div className="flex gap-2 mt-2">
                                                <button onClick={() => onMarkItemAsServed(table, item.id)} className="flex-1 py-2 bg-emerald-50 text-emerald-600 text-[10px] font-black rounded-xl border border-emerald-100 uppercase hover:bg-emerald-100 transition-colors">SERVIDO ✅</button>
                                                <button onClick={() => onEditItem(item)} className="p-2 bg-blue-50 text-blue-600 rounded-xl" title="Editar Modificadores"><EditIcon size={14} /></button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {servedItems.map(item => (
                                    <div key={item.id} className="bg-slate-50 border border-slate-100 rounded-[1.5rem] p-4 flex justify-between items-center opacity-70">
                                        <div className="flex items-center gap-2">
                                            <span className="text-emerald-500">✓</span>
                                            <p className="font-black text-slate-500 text-xs uppercase">{item.quantity}x {item.name}</p>
                                        </div>
                                        <span className="text-[10px] font-bold text-slate-400">${calculateDetailedTotals([item], 0).total.toFixed(2)}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {draftItems.length === 0 && kitchenItems.length === 0 && servedItems.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-20 text-gray-300 gap-4">
                                <span className="text-6xl">📥</span>
                                <p className="font-black text-xs uppercase tracking-widest opacity-70">Tu pedido está vacío</p>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'service' && (
                    <div className="space-y-6 animate-fadeIn">
                        <section className="bg-white rounded-[2rem] p-6 shadow-sm border border-gray-100">
                            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Ubicación y Tipo</h3>
                            <div className="grid grid-cols-3 gap-3">
                                {[
                                    { id: 'mesa', label: 'Mesa', icon: '🍽️' },
                                    { id: 'para llevar', label: 'Llevar', icon: '🛍️' },
                                    { id: 'delivery', label: 'Envío', icon: '🛵' }
                                ].map(type => (
                                    <button
                                        key={type.id}
                                        onClick={() => onUpdateOrderType(table.number, type.id as any)}
                                        className={`flex flex-col items-center justify-center p-4 rounded-2xl gap-2 transition-all border-2 ${table.orderType === type.id
                                            ? 'border-indigo-500 bg-indigo-50 text-indigo-600 scale-105 shadow-md shadow-indigo-100'
                                            : 'border-gray-50 bg-gray-50 text-gray-400'
                                            }`}
                                    >
                                        <span className="text-2xl">{type.icon}</span>
                                        <span className="text-[9px] font-black uppercase">{type.label}</span>
                                    </button>
                                ))}
                            </div>
                        </section>

                        <section className="bg-white rounded-[2rem] p-6 shadow-sm border border-gray-100">
                            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Detalles del Cliente</h3>
                            <div className="space-y-4">
                                <div>
                                    <label className="text-[8px] font-black text-gray-400 uppercase ml-2">Nombre / Empresa</label>
                                    <input
                                        type="text"
                                        value={table.customerName || ''}
                                        onChange={(e) => onUpdateCustomerName(e.target.value)}
                                        placeholder="Ej: Juan Pérez"
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl font-bold text-gray-800 outline-none focus:border-indigo-400"
                                    />
                                </div>
                                {isDelivery && (
                                    <button
                                        onClick={() => setShowDeliveryModal(true)}
                                        className="w-full py-4 bg-indigo-50 text-indigo-600 font-black rounded-xl border border-indigo-100 uppercase text-[10px] tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-100 transition-all"
                                    >
                                        📍 Configurar Dirección
                                        {isDeliveryMissingData && <span className="w-2 h-2 bg-red-500 rounded-full animate-ping"></span>}
                                    </button>
                                )}
                            </div>
                        </section>
                    </div>
                )}

                {activeTab === 'ticket' && (
                    <div className="space-y-6 animate-fadeIn">
                        <section className="bg-white rounded-[2rem] p-6 shadow-sm border border-gray-100">
                            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Notas y Observaciones</h3>
                            <textarea
                                value={table.observations || ''}
                                onChange={(e) => onUpdateObservations(e.target.value)}
                                placeholder="Escribe aquí notas para cocina..."
                                className="w-full h-32 px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl font-bold text-gray-800 outline-none focus:border-indigo-400 resize-none"
                            />
                        </section>

                        <section className="bg-white rounded-[2rem] p-6 shadow-sm border border-gray-100">
                            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Acciones Críticas</h3>
                            <div className="grid grid-cols-2 gap-3">
                                {!isGuestMode && (
                                    <>
                                        <button
                                            onClick={() => onPrintComanda(table)}
                                            className="p-4 bg-gray-50 text-gray-600 rounded-2xl flex flex-col items-center gap-2 border border-gray-200 hover:bg-orange-50 hover:text-orange-600"
                                        >
                                            <span className="text-xl">👩‍🍳</span>
                                            <span className="text-[8px] font-black uppercase">Reimprimir Cocina</span>
                                        </button>
                                        <button
                                            onClick={() => onPrintComanda({ ...table, status: 'pagada' })}
                                            className="p-4 bg-gray-50 text-gray-600 rounded-2xl flex flex-col items-center gap-2 border border-gray-200 hover:bg-blue-50 hover:text-blue-600"
                                        >
                                            <span className="text-xl">🧾</span>
                                            <span className="text-[8px] font-black uppercase">Reimprimir Recibo</span>
                                        </button>
                                        <button
                                            onClick={() => onVoidTable(table)}
                                            className="col-span-2 p-4 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center gap-3 border border-red-100 hover:bg-red-600 hover:text-white transition-all"
                                        >
                                            <span className="text-xl">🗑️</span>
                                            <span className="text-[10px] font-black uppercase">Anular Todo el Ticket</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        </section>
                    </div>
                )}
            </div>

            <div className="flex-shrink-0 p-4 border-t border-gray-100 bg-white rounded-t-[2.5rem] shadow-[0_-10px_30px_rgba(0,0,0,0.05)] z-20">
                {/* ═══ UNIFIED PAYMENT BOX (DISEÑO COMPACTO MENULUX) ═══ */}
                <div className="bg-[#1C1C1E] rounded-[2.5rem] p-5 shadow-2xl relative overflow-hidden group border border-white/5">
                    {/* Reflejos de Fondo */}
                    <div className="absolute -top-12 -right-12 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl group-hover:bg-indigo-500/20 transition-all duration-700"></div>

                    <div className="relative space-y-4">
                        {/* 1. RECUADROS LATERALES (SUBTOTAL, TAX, ABONADO) */}
                        <div className="grid grid-cols-3 gap-2">
                            <div className="bg-white/5 rounded-2xl p-2 border border-white/10 flex flex-col items-center justify-center text-center">
                                <p className="text-[7px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Subtotal</p>
                                <p className="text-xs font-black text-white">${totals.subtotal.toFixed(2)}</p>
                            </div>

                            <div className="bg-white/5 rounded-2xl p-2 border border-white/10 flex flex-col items-center justify-center text-center">
                                <p className="text-[7px] font-black text-orange-400 uppercase tracking-widest leading-none mb-1">Impuestos</p>
                                <p className="text-xs font-black text-white">
                                    {totals.tax > 0 ? `+$${totals.tax.toFixed(2)}` : '$0.00'}
                                </p>
                            </div>

                            <div className="bg-white/5 rounded-2xl p-2 border border-white/10 flex flex-col items-center justify-center text-center">
                                <p className="text-[7px] font-black text-emerald-400 uppercase tracking-widest leading-none mb-1">Abonado</p>
                                <p className="text-xs font-black text-emerald-400">${(table.paidAmount || 0).toFixed(2)}</p>
                            </div>
                        </div>

                        {/* 2. FILA DE TOTAL Y ACCIÓN SECUNDARIA (DESCUENTO) */}
                        <div className="flex items-end justify-between gap-3">
                            <div className="flex-grow">
                                <p className="text-[8px] font-black text-rose-500 uppercase tracking-widest mb-1.5 ml-1">Saldo a Cobrar</p>
                                <div className="h-14 flex items-center justify-between bg-white/5 px-4 rounded-2xl border border-white/5 shadow-inner">
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-lg font-black text-rose-500">$</span>
                                        <span className="text-3xl font-black text-white tracking-tighter">{pendingToPay.toFixed(2)}</span>
                                    </div>
                                    {isPaidFull && (
                                        <div className="flex items-center gap-1.5 bg-emerald-500/10 px-2 py-1 rounded-full border border-emerald-500/20">
                                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                                            <span className="text-[7px] font-black text-emerald-400 uppercase">Pagado</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {onApplyGlobalDiscount && table && !isPaidFull && isAdmin && (
                                <button
                                    onClick={() => onApplyGlobalDiscount(table)}
                                    className="h-14 px-4 bg-white/5 border border-white/10 hover:bg-white/15 text-white rounded-2xl transition-all flex items-center gap-3 group/disc shadow-inner shrink-0"
                                    title="Aplicar Descuento"
                                >
                                    <span className="text-[9px] font-black uppercase tracking-widest hidden sm:block">Descuento</span>
                                    <div className="w-9 h-9 bg-rose-500/20 rounded-xl flex items-center justify-center group-hover/disc:scale-110 transition-transform">
                                        <GiftIcon size={18} className="text-rose-500" />
                                    </div>
                                </button>
                            )}
                        </div>

                        {/* 3. BOTONES DE ACCIÓN PRINCIPALES */}
                        <div className="flex gap-2">
                            {draftItems.length > 0 ? (
                                <button
                                    onClick={handleFinalSend}
                                    disabled={selectedIds.size === 0 || isDeliveryMissingData}
                                    className={`flex-[1.5] py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center shadow-lg transition-all active:scale-95 ${isPaidFull ? 'bg-emerald-500 text-white animate-pulse shadow-emerald-200/40' : 'bg-indigo-600 text-white shadow-indigo-200/50'
                                        } disabled:opacity-20 disabled:grayscale hover:brightness-110`}
                                >
                                    {isPaidFull ? 'CONFIRMAR ENVÍO' : `ENVIAR (${selectedIds.size})`}
                                </button>
                            ) : null}

                            {!isPaidFull && draftItems.length === 0 ? (
                                <button
                                    onClick={() => onOpenConfirmPayModal(table)}
                                    className="flex-1 py-4 bg-gradient-to-r from-rose-500 to-red-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-rose-900/20 active:scale-95 transition-all text-center hover:brightness-110"
                                >
                                    COBRAR CUENTA
                                </button>
                            ) : null}

                            {isPaidFull && draftItems.length === 0 ? (
                                <button
                                    onClick={() => { if (kitchenItems.length > 0) onMarkTableAsServed(table); onFreeTable(table); }}
                                    className="flex-1 py-4 bg-white text-gray-900 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl active:scale-95 transition-all flex items-center justify-center hover:bg-gray-100"
                                >
                                    {kitchenItems.length > 0 ? 'SERVIR Y CERRAR' : 'LIBERAR MESA'}
                                </button>
                            ) : null}
                        </div>
                    </div>
                </div>

                {/* Delivery Warning (Solo si aplica) */}
                {isDelivery && isDeliveryMissingData && (activeTab === 'items' || activeTab === 'service') && (
                    <div
                        className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 animate-pulse cursor-pointer transition-all hover:bg-red-100"
                        onClick={() => setActiveTab('service')}
                    >
                        <span className="text-xl">⚠️</span>
                        <p className="text-[9px] font-black text-red-700 uppercase leading-tight tracking-wider">Falta dirección de delivery. Configúrala en la pestaña SERVICIO.</p>
                    </div>
                )}
            </div>

            {showDeliveryModal && (
                <DeliveryConfigModal
                    onClose={() => setShowDeliveryModal(false)}
                    onSave={(details) => onUpdateDeliveryDetails(table.number, details)}
                    initialAddress={table.deliveryAddress}
                    initialPhone={table.customerPhone}
                    initialDistance={table.deliveryDistance}
                    initialFee={table.deliveryFee}
                    initialCustomerCoordinates={table.deliveryCoordinates} // Sincronización de coordenadas guardadas
                    storeCoordinates={storeCoordinates}
                    deliveryRate={settings.deliveryRatePerKm}
                />
            )}

            {/* Timer Selection Modal */}
            {timerTargetId && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[250] p-4 backdrop-blur-sm" onClick={() => setTimerTargetId(null)}>
                    <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md p-6 animate-slideUp" onClick={e => e.stopPropagation()}>
                        <div className="text-center mb-6">
                            <div className="mx-auto w-14 h-14 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mb-3">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                            <h2 className="text-xl font-black text-gray-800 uppercase tracking-tighter">Temporizador de Salida</h2>
                            <p className="text-sm text-gray-500 font-bold">Selecciona el tiempo de espera antes de enviar a cocina</p>
                        </div>

                        <div className="grid grid-cols-4 gap-2 mb-4">
                            {PRESET_TIMES.map(min => (
                                <button
                                    key={min}
                                    onClick={() => handleSetTimer(min)}
                                    className="py-3 bg-gray-50 hover:bg-orange-50 border border-gray-200 hover:border-orange-200 rounded-xl font-black text-gray-700 hover:text-orange-600 transition-colors"
                                >
                                    {min}m
                                </button>
                            ))}
                        </div>

                        <div className="flex gap-2 mb-4 items-center">
                            <input
                                type="number"
                                placeholder="Otro..."
                                className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-800 outline-none focus:border-orange-400"
                                value={customTime}
                                onChange={(e) => setCustomTime(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') handleSetTimer(Number(customTime)) }}
                            />
                            <button
                                disabled={!customTime || Number(customTime) <= 0}
                                onClick={() => handleSetTimer(Number(customTime))}
                                className="px-4 py-3 bg-orange-500 text-white font-black rounded-xl uppercase tracking-wider text-xs shadow-md disabled:opacity-50 flex-shrink-0"
                            >
                                APLICAR
                            </button>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-gray-100">
                            {draftItems.find(i => i.id === timerTargetId)?.delayUntil && (
                                <button
                                    onClick={handleStopTimer}
                                    className="w-full py-3 text-red-600 font-black uppercase tracking-widest text-xs hover:bg-red-50 rounded-xl transition-colors"
                                >
                                    Detener Cronómetro
                                </button>
                            )}
                            <button
                                onClick={() => setTimerTargetId(null)}
                                className="w-full py-3 text-gray-400 font-black uppercase tracking-widest text-xs hover:text-gray-600"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CartScreen;