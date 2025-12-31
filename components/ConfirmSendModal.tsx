
import React, { useState, useEffect } from 'react';
import { Table, OrderItem, StoreProfile, AuditAction, AppSettings, ModifierOption } from '../types';

const getGroupedModifiersText = (modifiers: ModifierOption[]): string => {
    if (modifiers.length === 0) return '';
    
    const groups: Record<string, ModifierOption[]> = {};
    modifiers.forEach(m => {
        const title = m.groupTitle || 'Extras';
        if (!groups[title]) groups[title] = [];
        groups[title].push(m);
    });

    let res = '';
    Object.entries(groups).forEach(([title, mods]) => {
        const showTitle = title.toLowerCase().includes('burger') || title.toLowerCase().includes('proteína') || title.toLowerCase().includes('masa') || title.toLowerCase().includes('toppings');
        if (showTitle) {
            res += `  > *[${title}]*\n`;
        }
        mods.forEach(mod => {
            let label = mod.zone === 'left' ? "(1/2) Izq" : mod.zone === 'right' ? "(1/2) Der" : "";
            res += `    - ${label ? label + ': ' : ''}${mod.name}\n`;
        });
    });
    return res;
};

const generateKitchenDetailedTextMessage = (table: Table, waiter: string, isCancellation: boolean, itemToCancel?: OrderItem, isModification?: boolean, oldItem?: OrderItem, voidReason?: string): string => {
    const { orderCode, observations } = table;
    const isInitialOrder = !table.lastSentOrder || table.lastSentOrder.length === 0;
    const now = new Date();
    const timeStr = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    let message = '';

    if (orderCode) {
        message += `*🎫 TICKET ${orderCode}*\n`;
    }

    if (isCancellation && itemToCancel) {
        message += `*--- ‼️ CANCELACIÓN ‼️ ---*\n`;
        message += `*HORA: ${timeStr}*\n\n`;
        message += `*${itemToCancel.quantity}x ${itemToCancel.name}*\n`;
        message += getGroupedModifiersText(itemToCancel.selectedModifiers);
        if (voidReason) {
            message += `\n*MOTIVO:* ${voidReason.toUpperCase()}\n`;
        }
    } else if (isModification && oldItem) {
        const newItem = table.order.find(i => i.id === oldItem.id);
        message += `*--- ⚠️ MODIFICACIÓN ⚠️ ---*\n`;
        message += `*HORA: ${timeStr}*\n\n`;
        
        message += `*FUE:* ${oldItem.quantity}x ${oldItem.name}\n`;
        message += getGroupedModifiersText(oldItem.selectedModifiers);
        
        message += `\n*AHORA ES:* ${newItem?.quantity}x ${newItem?.name}\n`;
        if (newItem) message += getGroupedModifiersText(newItem.selectedModifiers);
    } else {
        message += isInitialOrder ? `*--- NUEVO PEDIDO ---*\n` : `*--- ADICIONAL ---*\n`;
        message += `*HORA: ${timeStr}*\n\n`;

        const itemsToSend: OrderItem[] = [];
        if (isInitialOrder) {
            itemsToSend.push(...table.order.filter(i => i.status !== 'cancelled'));
        } else {
            const lastSentMap = new Map<string, OrderItem>();
            (table.lastSentOrder || []).forEach(item => lastSentMap.set(item.id, item));
            table.order.filter(i => i.status !== 'cancelled').forEach(item => {
                const lastItem = lastSentMap.get(item.id);
                if (!lastItem) {
                    itemsToSend.push(item);
                } else if (item.quantity > lastItem.quantity) {
                    itemsToSend.push({ ...item, quantity: item.quantity - lastItem.quantity });
                }
            });
        }

        if (itemsToSend.length === 0) return encodeURIComponent("Error: No hay items.");

        message += '*--- PRODUCTOS ---*\n';
        itemsToSend.forEach(item => {
            message += `*${item.quantity}x ${item.name}*\n`;
            message += getGroupedModifiersText(item.selectedModifiers);
        });
    }
    
    if (table.customerName) message += `\n*Cliente:* ${table.customerName}\n`;
    message += `*Caja:* ${waiter}\n`;
    if (observations?.trim()) message += `\n*OBS:* ${observations.trim()}`;

    return encodeURIComponent(message);
};

interface ConfirmSendModalProps {
  table: Table;
  waiter: string;
  storeProfile: StoreProfile;
  settings?: AppSettings; 
  isCancellation?: boolean;
  isModification?: boolean;
  itemToCancel?: OrderItem;
  oldItemState?: OrderItem;
  voidReason?: string;
  onClose: () => void;
  onLockOrder: () => void;
  onFinalizeOrder: (itemsToCommit?: OrderItem[], isMod?: boolean, oldIt?: OrderItem) => void;
  onAuditLog: (action: AuditAction, details: string, orderCode?: string) => void;
}

const ConfirmSendModal: React.FC<ConfirmSendModalProps> = ({ 
    table, waiter, storeProfile, settings, isCancellation = false, isModification = false, itemToCancel, oldItemState, voidReason, onClose, onLockOrder, onFinalizeOrder, onAuditLog 
}) => {
  const [kitchenMessage, setKitchenMessage] = useState('');
  const mode = settings?.communicationMode || 'whatsapp';
  
  const hasKitchenNumber = !!storeProfile.kitchenWhatsappNumber && storeProfile.kitchenWhatsappNumber.trim() !== '';

  useEffect(() => {
    const textMessage = generateKitchenDetailedTextMessage(table, waiter, isCancellation, itemToCancel, isModification, oldItemState, voidReason);
    setKitchenMessage(textMessage);
  }, [table, waiter, isCancellation, itemToCancel, isModification, oldItemState, voidReason]);

  const handleConfirmAction = (useWhatsApp: boolean) => {
    // 1. Handle Communication FIRST
    if (useWhatsApp && hasKitchenNumber) {
        window.open(`https://wa.me/${storeProfile.kitchenWhatsappNumber}?text=${kitchenMessage}`, '_blank');
        onAuditLog('SENT_KITCHEN', isModification ? 'Modificación Enviada' : 'Ticket Cocina + WhatsApp Enviado', table.orderCode);
    } else {
        onAuditLog('SENT_KITCHEN', isModification ? 'Modificación Impresa' : 'Ticket Cocina Impreso (Sin WhatsApp)', table.orderCode);
    }

    // 2. Finalize Order in System (Trigger MainView logic which closes modal)
    // IMPORTANT: Do NOT call onClose() manually here, let the parent handle state update to avoid race conditions.
    if (isModification && oldItemState) {
        const newItem = table.order.find(i => i.id === oldItemState.id);
        onFinalizeOrder(newItem ? [newItem] : [], true, oldItemState);
    } else {
        onFinalizeOrder();
    }
  };

  const isPrintOnlyMode = mode === 'print_only';

  return (
    <>
        <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-[200] p-4 backdrop-blur-sm" onClick={onClose}>
        <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm border-2 border-gray-100" onClick={e => e.stopPropagation()}>
            <div className="text-center mb-6">
                <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center mb-4 ${isCancellation ? 'bg-red-100 text-red-600' : isModification ? 'bg-blue-100 text-blue-600' : 'bg-orange-100 text-orange-600'}`}>
                    {isCancellation ? '🗑️' : isModification ? '✍️' : '👨‍🍳'}
                </div>
                <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tighter">
                    {isCancellation ? 'Cancelar Producto' : isModification ? 'Confirmar Cambio' : 'Enviar Pedido'}
                </h2>
                <p className="text-gray-500 mt-2 text-sm font-bold">
                    {isModification ? 'Se notificará a cocina sobre los cambios realizados.' : 'Se generará el ticket para la cocina.'}
                </p>
                {!hasKitchenNumber && !isCancellation && (
                    <p className="text-orange-500 text-[10px] font-bold mt-2 uppercase">⚠️ Sin número de cocina (Solo local)</p>
                )}
            </div>

            <div className="space-y-3">
                {hasKitchenNumber && !isPrintOnlyMode ? (
                    <>
                        <button 
                            onClick={() => handleConfirmAction(true)} 
                            className={`w-full py-4 font-black text-white rounded-2xl shadow-lg flex items-center justify-center gap-3 transition-all active:scale-95 uppercase text-sm bg-green-600 hover:bg-green-700`}
                        >
                            📲 IMPRIMIR Y WHATSAPP
                        </button>
                        <button 
                            onClick={() => handleConfirmAction(false)} 
                            className="w-full py-3 font-black text-gray-600 bg-gray-100 border border-gray-200 rounded-2xl hover:bg-gray-200 transition-colors uppercase text-[10px] tracking-widest"
                        >
                            SOLO IMPRIMIR (SIN WHATSAPP)
                        </button>
                    </>
                ) : (
                    <button 
                        onClick={() => handleConfirmAction(false)} 
                        className="w-full py-4 font-black text-white rounded-2xl shadow-lg flex items-center justify-center gap-3 transition-all active:scale-95 uppercase text-sm bg-gray-900 hover:bg-black"
                    >
                        {isCancellation ? 'CONFIRMAR CANCELACIÓN' : '✅ CONFIRMAR PEDIDO (SIN WHATSAPP)'}
                    </button>
                )}
                
                <button 
                    onClick={onClose} 
                    className="w-full py-2 text-xs font-black text-gray-400 hover:text-red-500 uppercase tracking-widest"
                >
                    Regresar
                </button>
            </div>
        </div>
        </div>
    </>
  );
};

export default ConfirmSendModal;
