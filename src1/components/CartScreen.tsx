
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Table, AppSettings, OrderItem } from '../types';
import DeliveryConfigModal from './DeliveryConfigModal';

interface CartScreenProps {
  table: Table | null;
  waiter: string;
  settings: AppSettings;
  onUpdateQuantity: (orderItemId: string, newQuantity: number) => void;
  onRemoveItem: (orderItemId:string) => void;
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
  onEditItem: (orderItemId: string) => void; 
  onShowToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void; 
  onForceConfirmOrder: (table: Table) => void;
  onConvertToOrder?: () => void; 
  onUpdateDeliveryDetails: (tableNumber: string, details: { address: string; distance: number; fee: number; phone: string; coordinates: { lat: number; lng: number } }) => void;
  storeCoordinates?: { lat: number; lng: number };
  isCashRegisterOpen?: boolean;
}

const PRESET_TIMES = [5, 10, 15, 20, 25, 30, 45, 60];

const CartScreen: React.FC<CartScreenProps> = ({ 
  table, waiter, settings, onUpdateQuantity, onRemoveItem, onOpenConfirmPayModal, onFreeTable, 
  onOpenConfirmSendModal, onUpdateOrderType, onEditItem, onShowToast, onMarkItemAsServed, onMarkTableAsServed,
  onVoidTable, onPrintComanda, onPrintDeliveryGuide, isPrinterConnected, onForceConfirmOrder, onConvertToOrder, onUpdateTable,
  onUpdateDeliveryDetails, storeCoordinates, isCashRegisterOpen
}) => {
  const [activeTab, setActiveTab] = useState<'pedido' | 'cuenta'>(() => {
      if (table && table.lastSentOrder && table.lastSentOrder.length > 0) return 'cuenta';
      return 'pedido';
  });
  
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
  
  const activeOrderItems = useMemo(() => 
      table ? table.order.filter(item => item.status !== 'cancelled') : [], 
  [table]);

  const isDeliveryMissingData = isDelivery && (!table?.deliveryAddress || !table?.customerPhone || !table?.deliveryCoordinates);

  const calculateItemTotal = (item: any) => {
    const modifiersTotal = item.selectedModifiers.reduce((acc: number, mod: any) => acc + mod.price, 0);
    return (item.price + modifiersTotal) * item.quantity;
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

  const draftTotal = useMemo(() => {
      return draftItems.reduce((acc, item) => acc + calculateItemTotal(item), 0);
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

  const selectionSubtotal = useMemo(() => {
      return draftItems.filter(item => selectedIds.has(item.id)).reduce((acc, item) => acc + calculateItemTotal(item), 0);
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

  const confirmedDebt = activeOrderItems.reduce((acc, i) => {
      const isSent = table.lastSentOrder?.some(s => i.id === s.id);
      if (isSent || i.isPaid) return acc + calculateItemTotal(i);
      return acc;
  }, 0) + (table.deliveryFee || 0);

  const pendingToPay = Math.max(0, confirmedDebt - (table.paidAmount || 0));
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
      if (type === 'delivery') return 'bg-blue-400 text-white shadow-[0_3px_0_#2563eb] border-2 border-blue-300';
      if (type === 'para llevar') return 'bg-emerald-400 text-white shadow-[0_3px_0_#059669] border-2 border-emerald-300';
      return 'bg-orange-400 text-white shadow-[0_3px_0_#c2410c] border-2 border-orange-300';
  };

  return (
    <div className="flex flex-col h-full bg-[#FAFAFA] relative">
      <div className="flex-shrink-0 px-6 py-5 bg-white border-b border-gray-100 flex justify-between items-center z-10 shadow-sm">
            <div className="min-w-0">
                <h1 className="text-xl font-black text-gray-800 truncate uppercase tracking-tighter leading-tight">
                    {isQuote ? '📝 COTIZADOR / MENÚ' : (table.customerName || `Ticket ${table.number}`)}
                </h1>
                
                <div className="flex items-center gap-2 mt-1">
                    <button 
                        onClick={handleCycleOrderType}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-full transition-all active:scale-95 active:translate-y-[2px] active:shadow-none transform ${getOrderTypeStyle(table.orderType)}`}
                        title="Cambiar tipo de pedido (Click para alternar)"
                    >
                        <span className="text-sm">
                            {table.orderType === 'delivery' ? '🛵' : table.orderType === 'para llevar' ? '🛍️' : '🍽️'}
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-widest">
                            {table.orderType === 'para llevar' ? 'Para Llevar' : (table.orderType || 'Mesa')}
                        </span>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" /></svg>
                    </button>
                    
                    {isDelivery && (
                        <div className="flex gap-1">
                            <button onClick={() => setShowDeliveryModal(true)} className="p-1.5 bg-blue-100 text-blue-600 rounded-full hover:bg-blue-200 shadow-sm" title="Editar Dirección">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                            </button>
                            {onPrintDeliveryGuide && !isGuestMode && (
                                <button 
                                    onClick={() => onPrintDeliveryGuide(table)}
                                    className="px-3 py-1.5 bg-green-500 text-white font-bold rounded-full hover:bg-green-600 shadow-sm flex items-center gap-1 active:scale-95 transition-all text-xs" 
                                    title="Imprimir Guía + WhatsApp"
                                >
                                    <span>🖨️</span>
                                    <span>+</span>
                                    <span>📲</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
            {!isQuote && !isGuestMode && (
                <button onClick={() => onVoidTable(table)} className="p-3 text-red-400 hover:bg-red-50 hover:text-red-600 rounded-2xl transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
            )}
      </div>

      {!isQuote && (
          <div className="flex-shrink-0 px-4 mt-2">
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 mb-2 flex justify-between items-center shadow-sm">
                  <div>
                      <p className="text-[10px] font-black text-orange-400 uppercase tracking-widest">Saldo Pendiente</p>
                      <p className="text-xs text-orange-300 font-bold">Por cobrar</p>
                  </div>
                  <p className="text-3xl font-black text-orange-600">${pendingToPay.toFixed(2)}</p>
              </div>

              <div className="flex bg-white p-1 rounded-2xl border border-gray-100 shadow-sm gap-2">
                  <button 
                    onClick={() => setActiveTab('pedido')} 
                    className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all relative flex items-center justify-center gap-2 transform active:translate-y-[2px] active:shadow-none border-2 ${
                        activeTab === 'pedido' 
                        ? 'bg-[var(--brand-color)] text-white shadow-[0_3px_0_var(--brand-color-dark)] border-[var(--brand-color-light)]' 
                        : 'bg-white text-gray-400 shadow-[0_3px_0_#e5e7eb] border-gray-100 hover:bg-gray-50'
                    }`}
                  >
                      PEDIDO {draftItems.length > 0 && <span className="bg-white text-[var(--brand-color)] w-5 h-5 flex items-center justify-center rounded-full font-bold text-[9px] shadow-sm">{draftItems.length}</span>}
                  </button>
                  <button 
                    onClick={() => setActiveTab('cuenta')} 
                    className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all relative flex items-center justify-center gap-2 transform active:translate-y-[2px] active:shadow-none border-2 ${
                        activeTab === 'cuenta' 
                        ? 'bg-[var(--brand-color)] text-white shadow-[0_3px_0_var(--brand-color-dark)] border-[var(--brand-color-light)]' 
                        : 'bg-white text-gray-400 shadow-[0_3px_0_#e5e7eb] border-gray-100 hover:bg-gray-50'
                    }`}
                  >
                      CUENTA {(kitchenItems.length + servedItems.length) > 0 && <span className="bg-gray-200 text-gray-500 w-5 h-5 flex items-center justify-center rounded-full font-bold text-[9px]">{kitchenItems.length + servedItems.length}</span>}
                  </button>
              </div>
          </div>
      )}

      <div className="flex-grow overflow-y-auto px-4 py-4 custom-scrollbar">
          {(activeTab === 'pedido' || isQuote) && (
              <div className="space-y-4 pb-4">
                  {/* Resumen de Proyección de Cobro */}
                  {draftItems.length > 0 && (
                    <div className="flex flex-col gap-1 px-4 py-3 bg-gray-50 rounded-2xl border border-gray-200 shadow-sm">
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-gray-500 font-bold uppercase">Nuevos Items (Borrador)</span>
                            <span className="text-xs font-bold text-gray-900">${draftTotal.toFixed(2)}</span>
                        </div>
                        {confirmedDebt > 0 && (
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500 font-bold uppercase">Cuenta Previa (Cocina)</span>
                                <span className="text-xs font-bold text-gray-900">${confirmedDebt.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="border-t border-gray-200 my-1"></div>
                        <div className="flex justify-between items-center">
                            <span className="text-sm font-black text-gray-800 uppercase tracking-tight">Total a Cobrar (Proyectado)</span>
                            <span className="text-xl font-black text-[var(--brand-color)]">${(draftTotal + confirmedDebt).toFixed(2)}</span>
                        </div>
                        {selectedIds.size > 0 && selectedIds.size !== draftItems.length && (
                            <div className="flex justify-between items-center mt-1 pt-1 border-t border-gray-200 border-dashed">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Solo Seleccionado ({selectedIds.size})</span>
                                <span className="text-xs font-bold text-gray-500">${selectionSubtotal.toFixed(2)}</span>
                            </div>
                        )}
                    </div>
                  )}

                  {draftItems.map(item => {
                    const isExpired = item.delayUntil && item.delayUntil <= now;
                    return (
                        <div key={item.id} className={`bg-white rounded-[1.5rem] p-5 flex flex-col gap-3 shadow-sm hover:shadow-md transition-all border-2 ${item.delayUntil ? 'border-orange-200 bg-orange-50/30' : 'border-transparent'}`}>
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-3">
                                    <button 
                                        onClick={() => toggleSelection(item.id)}
                                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${selectedIds.has(item.id) ? 'bg-[var(--brand-color)] text-white shadow-md transform scale-110' : 'bg-gray-100 text-gray-300 border border-gray-200'}`}
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                                    </button>
                                    <div>
                                        <span className="font-black text-gray-800 text-sm uppercase tracking-tighter leading-tight block">{item.name}</span>
                                        {item.isPaid ? (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-100 text-[8px] font-black text-emerald-600 uppercase tracking-wider mt-1">
                                                <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                                                PAGADO
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-50 border border-red-100 text-[8px] font-black text-red-400 uppercase tracking-wider mt-1">
                                               SIN PAGAR
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <span className="font-black text-gray-900 text-sm">${calculateItemTotal(item).toFixed(2)}</span>
                            </div>
                            
                            <div className="flex flex-wrap gap-2 ml-10">
                                {item.selectedModifiers.map((mod, idx) => (
                                    <span key={idx} className="text-[9px] font-bold text-gray-500 bg-gray-50 px-2 py-1 rounded-lg border border-gray-100 uppercase">
                                        {formatModifier(mod)}
                                    </span>
                                ))}
                            </div>

                            <div className="flex justify-between items-center pt-2 pl-2">
                                <div className="flex gap-2">
                                    <button onClick={() => onEditItem(item.id)} className="w-9 h-9 flex items-center justify-center rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg></button>
                                    <button onClick={() => onRemoveItem(item.id)} className="w-9 h-9 flex items-center justify-center rounded-full bg-red-50 text-red-500 hover:bg-red-100 transition-colors"><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                                    
                                    <button 
                                        onClick={() => setTimerTargetId(item.id)}
                                        className={`w-9 h-9 flex flex-col items-center justify-center rounded-full transition-all 
                                            ${isExpired ? 'bg-red-600 text-white animate-pulse shadow-lg shadow-red-200' : 
                                              item.delayUntil ? 'bg-orange-500 text-white' : 
                                              'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                        {item.delayUntil && <span className="text-[7px] font-black mt-0.5 leading-none">{formatCountdown(item.delayUntil - now)}</span>}
                                    </button>
                                </div>
                                <div className="flex items-center bg-gray-100 rounded-full p-1">
                                    <button onClick={() => onUpdateQuantity(item.id, item.quantity - 1)} className="w-8 h-8 flex items-center justify-center text-gray-500 font-black hover:bg-white hover:shadow-sm rounded-full transition-all">-</button>
                                    <span className="px-3 font-black text-gray-800 text-sm">{item.quantity}</span>
                                    <button onClick={() => onUpdateQuantity(item.id, item.quantity + 1)} className="w-8 h-8 flex items-center justify-center bg-[var(--brand-color)] rounded-full text-white shadow-md font-black hover:scale-105 transition-transform">+</button>
                                </div>
                            </div>
                        </div>
                    );
                  })}
                  
                  {draftItems.length === 0 && (
                      <div className="flex flex-col items-center justify-center py-20 text-gray-300 gap-4">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
                          <p className="font-bold text-sm uppercase tracking-widest opacity-70">Agrega productos del menú</p>
                      </div>
                  )}
              </div>
          )}

          {activeTab === 'cuenta' && !isQuote && (
              <div className="space-y-4">
                  {(kitchenItems.length > 0 || servedItems.length > 0) && (
                      <div className="flex justify-between items-center bg-gray-100 p-4 rounded-2xl border border-gray-200">
                          <div className="flex flex-col">
                              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Total Consumido</span>
                              <span className="text-lg font-black text-gray-800">${confirmedDebt.toFixed(2)}</span>
                          </div>
                          <div className="h-8 w-px bg-gray-300"></div>
                          <div className="flex flex-col items-end">
                              <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Abonado / Pagado</span>
                              <span className="text-lg font-black text-emerald-600">${(table.paidAmount || 0).toFixed(2)}</span>
                          </div>
                      </div>
                  )}

                  {kitchenItems.length === 0 && servedItems.length === 0 ? (
                      <div className="py-20 text-center text-gray-300 font-black text-xs uppercase tracking-[0.3em] opacity-50">Sin Pedidos Enviados</div>
                  ) : (
                      <>
                        {kitchenItems.length > 0 && (
                            <button 
                                onClick={() => onMarkTableAsServed(table)}
                                className="w-full py-4 bg-emerald-100 text-emerald-700 font-black rounded-2xl border border-emerald-200 shadow-sm uppercase text-xs tracking-widest hover:bg-emerald-200 transition-colors flex items-center justify-center gap-2 mb-2 active:scale-95"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                                SERVIR TODO ({kitchenItems.length})
                            </button>
                        )}

                        {kitchenItems.map(item => {
                            const { time, mins } = getItemWaitTime(item.sentAt);
                            let cardStyle = "border-orange-100 bg-white";
                            let badgeStyle = "bg-gray-100 text-gray-500";
                            
                            if (mins >= 15) {
                                cardStyle = "border-red-300 bg-red-50 animate-pulse ring-2 ring-red-100 shadow-lg shadow-red-100";
                                badgeStyle = "bg-red-600 text-white animate-bounce";
                            } else if (mins >= 5) {
                                cardStyle = "border-yellow-300 bg-yellow-50";
                                badgeStyle = "bg-yellow-500 text-white";
                            }

                            return (
                                <div key={item.id} className={`border-2 rounded-[1.5rem] p-5 flex flex-col gap-3 shadow-sm relative overflow-hidden transition-all ${cardStyle}`}>
                                    <div className="flex justify-between items-start w-full">
                                        <div className="flex flex-col">
                                            <p className="font-black text-gray-800 text-sm uppercase">{item.quantity}x {item.name}</p>
                                            <span className="text-[10px] font-bold text-gray-500 mb-2">${calculateItemTotal(item).toFixed(2)}</span>
                                            <span className={`self-start text-[10px] font-black px-2 py-1 rounded-md flex items-center gap-1 ${badgeStyle}`}>
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" /></svg>
                                                {time}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 z-10">
                                            <button onClick={() => onEditItem(item.id)} className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 shadow-sm transition-colors"><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg></button>
                                            <button onClick={() => onMarkItemAsServed(table, item.id)} className="px-4 py-2 bg-emerald-50 text-emerald-600 text-[10px] font-black rounded-xl border border-emerald-100 uppercase hover:bg-emerald-100 transition-colors shadow-sm">Servir</button>
                                        </div>
                                    </div>
                                    {item.selectedModifiers.length > 0 && (
                                        <div className="flex flex-wrap gap-1 px-3 py-2 bg-orange-50/50 rounded-xl mt-1 border border-orange-100">
                                            {item.selectedModifiers.map((mod, idx) => (
                                                <span key={idx} className="text-[9px] font-bold text-orange-700 uppercase">• {formatModifier(mod)}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                        {servedItems.map(item => (
                            <div key={item.id} className="border border-gray-100 bg-gray-50 rounded-[1.5rem] p-4 flex flex-col gap-1 opacity-60">
                                <div className="flex justify-between items-center w-full">
                                    <p className="font-black text-gray-600 text-sm uppercase">{item.quantity}x {item.name}</p>
                                    <span className="text-[10px] font-bold text-gray-400">${calculateItemTotal(item).toFixed(2)}</span>
                                </div>
                                <div className="flex flex-wrap gap-1 px-2">
                                    {item.selectedModifiers.map((mod, idx) => (
                                        <span key={idx} className="text-[9px] font-bold text-gray-400 uppercase">{formatModifier(mod)}</span>
                                    ))}
                                </div>
                            </div>
                        ))}
                      </>
                  )}
              </div>
          )}
      </div>

      <div className="flex-shrink-0 p-5 border-t border-gray-100 bg-white rounded-t-[2rem] shadow-[0_-5px_20px_rgba(0,0,0,0.03)] z-20">
          {isDelivery && isDeliveryMissingData && (
              <div 
                className="mb-4 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 animate-pulse cursor-pointer hover:bg-red-100"
                onClick={() => setShowDeliveryModal(true)}
              >
                  <span className="text-2xl">⚠️</span>
                  <p className="text-[10px] font-black text-red-700 uppercase leading-tight">Configura la dirección de delivery para poder enviar.</p>
              </div>
          )}
          
          <div className="flex gap-3">
              {isGuestMode ? (
                  <button 
                    onClick={onConvertToOrder} 
                    className={`w-full py-5 font-black rounded-[2rem] shadow-xl uppercase text-lg active:scale-95 transition-all flex items-center justify-center gap-3 bg-gradient-to-r from-blue-600 to-blue-700 shadow-blue-200 text-white`}
                  >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                        INICIAR TURNO PARA VENDER
                  </button>
              ) : (
                  <>
                    {isQuote ? (
                        <button 
                            onClick={onConvertToOrder} 
                            className={`w-full py-5 font-black rounded-[2rem] shadow-xl uppercase text-lg active:scale-95 transition-all flex items-center justify-center gap-3 bg-gradient-to-r ${isCashRegisterOpen ? 'from-emerald-500 to-emerald-600 shadow-emerald-200' : 'from-orange-500 to-orange-600 shadow-orange-200'} text-white`}
                        >
                            {isCashRegisterOpen ? '✅ CONVERTIR EN PEDIDO' : '⚠️ ABRIR CAJA PARA PROCESAR'}
                        </button>
                    ) : (
                        <>
                            {isPaidFull && !hasPaidDrafts ? (
                                kitchenItems.length > 0 ? (
                                    <button 
                                        onClick={() => { onMarkTableAsServed(table); onFreeTable(table); }}
                                        className="flex-1 py-4 bg-gradient-to-r from-teal-500 to-teal-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center shadow-lg shadow-teal-200 transition-all active:scale-95 hover:brightness-110"
                                    >
                                        SERVIR Y LIBERAR
                                    </button>
                                ) : (
                                    <button 
                                        onClick={() => onFreeTable(table)}
                                        className="flex-1 py-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center shadow-lg shadow-emerald-200 transition-all active:scale-95 hover:brightness-110"
                                    >
                                        LIBERAR MESA
                                    </button>
                                )
                            ) : (
                                isPaidFull && hasPaidDrafts ? (
                                    <div className="flex-1 py-4 bg-orange-100 text-orange-600 rounded-2xl font-black text-[10px] uppercase tracking-widest flex flex-col items-center justify-center border border-orange-200 opacity-80 cursor-not-allowed">
                                        <span>⚠️ Falta Enviar</span>
                                        <span className="text-[8px]">Productos PAGADOS en borrador</span>
                                    </div>
                                ) : (
                                    <button 
                                        onClick={() => onOpenConfirmPayModal(table)}
                                        className="flex-1 py-4 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-red-200 transition-all active:scale-95 hover:brightness-110"
                                    >
                                        <span>💰</span> COBRAR
                                    </button>
                                )
                            )}
                            
                            <button 
                                onClick={handleFinalSend}
                                disabled={selectedIds.size === 0 || isDeliveryMissingData}
                                className={`flex-[1.5] py-4 rounded-2xl font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-xl transition-all active:scale-95 ${draftItems.length > 0 && isPaidFull ? 'bg-orange-500 text-white animate-pulse' : 'bg-gray-900 text-white hover:bg-black'} disabled:opacity-30 disabled:grayscale`}
                            >
                                {draftItems.length > 0 && isPaidFull ? 'CONFIRMAR ENVÍO' : `ENVIAR A COCINA (${selectedIds.size})`}
                            </button>
                        </>
                    )}
                  </>
              )}
          </div>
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
                        onKeyDown={(e) => { if(e.key === 'Enter') handleSetTimer(Number(customTime)) }}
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
