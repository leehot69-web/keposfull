
import React, { useState, useEffect } from 'react';
import { Table, OrderItem, AppSettings } from '../types';
import SplitBillModal from './SplitBillModal';

interface ConfirmPayModalProps {
    table: Table;
    settings: AppSettings;
    storeWhatsappNumber?: string;
    onClose: () => void;
    onConfirm: (amount: number, method: string, reference?: string, includeDrafts?: boolean, tipAmount?: number, exchangeRate?: number, exchangeRateType?: 'bcv' | 'parallel') => void;
    onMarkAsDebt?: (table: Table) => void;
    onPrintReceipt?: (amount: number, method: string, reference?: string, tipAmount?: number) => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// PAYMENT METHODS CONFIG - DISEÑO 2025
// ═══════════════════════════════════════════════════════════════════════════
const PAYMENT_METHODS = [
    { id: 'Efectivo ($)', label: 'Efectivo $', icon: '💵', gradient: 'from-emerald-500 to-green-600', lightBg: 'bg-emerald-50 border-emerald-200 text-emerald-700', needsRef: false },
    { id: 'Efectivo (Bs)', label: 'Efectivo Bs', icon: '🇻🇪', gradient: 'from-emerald-400 to-teal-500', lightBg: 'bg-teal-50 border-teal-200 text-teal-700', needsRef: false },
    { id: 'Pago Móvil', label: 'Pago Móvil', icon: '📱', gradient: 'from-blue-500 to-indigo-600', lightBg: 'bg-blue-50 border-blue-200 text-blue-700', needsRef: true },
    { id: 'Zelle', label: 'Zelle', icon: '🇺🇸', gradient: 'from-purple-500 to-violet-600', lightBg: 'bg-purple-50 border-purple-200 text-purple-700', needsRef: true },
    { id: 'Tarjeta', label: 'Tarjeta', icon: '💳', gradient: 'from-slate-500 to-slate-700', lightBg: 'bg-slate-50 border-slate-200 text-slate-700', needsRef: true },
    { id: 'Transferencia', label: 'Transf.', icon: '🏦', gradient: 'from-amber-500 to-orange-600', lightBg: 'bg-amber-50 border-amber-200 text-amber-700', needsRef: true },
];

const ConfirmPayModal: React.FC<ConfirmPayModalProps> = ({ table, settings, storeWhatsappNumber, onClose, onConfirm, onMarkAsDebt, onPrintReceipt }) => {

    // 🧮 CALCULO ROBUSTO DE TOTALES (Unificado con App)
    const calculateDetailedTotals = (items: OrderItem[], delFee: number) => {
        const activeItems = items.filter(item => item.status !== 'cancelled');

        let subtotalBase = activeItems.reduce((acc, item) => {
            const modsPrice = item.selectedModifiers.reduce((modAcc, mod) => modAcc + mod.price, 0);
            let itemPriceTotal = (item.price + modsPrice) * item.quantity;

            if (item.discount && item.discount > 0) {
                if (item.discountType === 'percentage') {
                    itemPriceTotal -= (itemPriceTotal * (item.discount / 100));
                } else {
                    itemPriceTotal -= (item.discount * item.quantity);
                }
            }
            return acc + Math.max(0, itemPriceTotal);
        }, 0);

        let globalDiscAmount = 0;
        if (table.globalDiscount && table.globalDiscount > 0) {
            if (table.globalDiscountType === 'percentage') {
                globalDiscAmount = subtotalBase * (table.globalDiscount / 100);
            } else {
                globalDiscAmount = table.globalDiscount;
            }
        }

        const subAfterGlobal = Math.max(0, subtotalBase - globalDiscAmount);

        let taxAmount = 0;
        const enableTaxes = table.enableTaxes ?? settings.enableTaxes;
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

    const [includeDrafts, setIncludeDrafts] = useState(true);

    const activeOrder = table.order.filter(i => i.status !== 'cancelled');
    const draftItems = activeOrder.filter(item => {
        const sentItem = table.lastSentOrder?.find(i => i.id === item.id);
        return !sentItem || item.quantity > (sentItem.quantity || 0);
    });

    const currentTotals = calculateDetailedTotals(
        includeDrafts ? activeOrder : activeOrder.filter(i => table.lastSentOrder?.some(s => s.id === i.id) || i.isPaid),
        table.deliveryFee || 0
    );

    const pendingAmount = Math.max(0, currentTotals.total - (table.paidAmount || 0));

    const [paymentAmount, setPaymentAmount] = useState<number>(pendingAmount);
    const [tipAmount, setTipAmount] = useState<number>(0);
    const [receivedCash, setReceivedCash] = useState<number | ''>('');
    const [selectedMethod, setSelectedMethod] = useState<string>('Efectivo ($)');
    const [paymentReference, setPaymentReference] = useState<string>('');
    const [sendWelcomeMessage, setSendWelcomeMessage] = useState(table.isNewClient || false);

    // Local toggle for rate (defaults to global setting)
    const [localRateType, setLocalRateType] = useState<'bcv' | 'parallel'>(settings.activeExchangeRate || 'bcv');
    const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);

    useEffect(() => {
        // Solo resetear automáticamente si el monto actual era el previo o si estaba en 0 (inicialización)
        setPaymentAmount(prev => (prev === 0 || isNaN(prev)) ? pendingAmount : pendingAmount);
        // Nota: Mantenemos el reset por ahora para que el cambio de includeDrafts se refleje, 
        // pero con la lógica de cálculo arreglada, pendingAmount ya no será 0.
    }, [pendingAmount, includeDrafts]);

    const rate = localRateType === 'bcv' ? settings.exchangeRateBCV : settings.exchangeRateParallel;
    const totalToCollect = paymentAmount + tipAmount;
    const pendingInBs = (rate && rate > 0) ? totalToCollect * rate : 0;
    const changeAmount = (receivedCash && typeof receivedCash === 'number') ? receivedCash - totalToCollect : 0;

    const generateWhatsAppReceipt = () => {
        const now = new Date();
        const timeStr = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        let msg = '';
        if (sendWelcomeMessage) {
            msg += `🎉 *¡Bienvenido a la Familia!* 🎉\n`;
            msg += `Hola ${table.customerName || ''}, gracias por visitarnos hoy.\n\n`;
        } else {
            msg += `👋 Hola ${table.customerName || ''}, gracias por tu visita!\n`;
        }
        msg += `🧾 *Aquí tienes tu factura digital:*\n`;
        msg += `*Ticket:* #${table.orderCode || table.number}\n*Fecha:* ${now.toLocaleDateString()} ${timeStr}\n--------------------------\n`;
        msg += `*DETALLE DEL PEDIDO:*\n\n`;

        let itemsToReceipt = includeDrafts ? activeOrder : (table.lastSentOrder || []);
        // LOGIC CHANGE: If there are unpaid items, only show those (New Order). 
        // If all are paid (paying balance), show all.
        const unpaidItems = itemsToReceipt.filter(i => !i.isPaid);
        if (unpaidItems.length > 0) {
            itemsToReceipt = unpaidItems;
        }

        itemsToReceipt.forEach(item => {
            const itemTotal = (item.price + item.selectedModifiers.reduce((a, m) => a + m.price, 0)) * item.quantity;
            msg += `• ${item.quantity}x ${item.name.toUpperCase()} ($${itemTotal.toFixed(2)})\n`;
            if (item.selectedModifiers.length > 0) {
                msg += `  _${item.selectedModifiers.map(m => m.name).join(', ')}_\n`;
            }
        });

        // Show delivery fee if it's being paid now or if it's the only thing? 
        // Simplification: Always show if present, user can ignore. 
        // Or cleaner: If we filtered items, we might assume delivery fee follows the order.
        if (table.deliveryFee && table.deliveryFee > 0) msg += `\n• ENVÍO / DELIVERY (${settings.primaryCurrencySymbol}${table.deliveryFee.toFixed(2)})\n`;

        msg += `--------------------------\n`;
        msg += `*Subtotal:* ${settings.primaryCurrencySymbol}${currentTotals.subtotal.toFixed(2)}\n`;
        if (currentTotals.discount > 0) msg += `*Descuento:* -${settings.primaryCurrencySymbol}${currentTotals.discount.toFixed(2)}\n`;
        if (currentTotals.tax > 0) msg += `*Impuestos:* +${settings.primaryCurrencySymbol}${currentTotals.tax.toFixed(2)}\n`;
        if (currentTotals.delivery > 0) msg += `*Delivery:* +${settings.primaryCurrencySymbol}${currentTotals.delivery.toFixed(2)}\n`;
        if (tipAmount > 0) msg += `*Propina:* +${settings.primaryCurrencySymbol}${tipAmount.toFixed(2)}\n`;
        msg += `*TOTAL A PAGAR:* ${settings.primaryCurrencySymbol}${(currentTotals.total + tipAmount).toFixed(2)}\n`;
        if (table.paidAmount && table.paidAmount > 0) msg += `*Abonado:* -${settings.primaryCurrencySymbol}${table.paidAmount.toFixed(2)}\n`;
        msg += `*PAGADO AHORA:* ${settings.primaryCurrencySymbol}${totalToCollect.toFixed(2)}\n`;

        if (rate && rate > 0) msg += `*Referencia ${settings.secondaryCurrencySymbol} (${localRateType === 'bcv' ? (settings.rateALabel || 'Tasa A') : (settings.rateBLabel || 'Tasa B')}):* ${settings.secondaryCurrencySymbol} ${pendingInBs.toFixed(2)}\n`;
        msg += `*Método:* ${selectedMethod}\n`;
        if (paymentReference) msg += `*Referencia:* ${paymentReference}\n`;
        msg += `--------------------------\n_¡Gracias por su preferencia!_`;
        return encodeURIComponent(msg);
    };

    const handleSendWhatsapp = () => {
        let phone = table.customerPhone ? table.customerPhone.replace(/\D/g, '') : '';
        if (phone.length === 10 && phone.startsWith('4')) phone = '58' + phone;
        const message = generateWhatsAppReceipt();
        const whatsappLink = `https://wa.me/${phone}?text=${message}`;
        window.open(whatsappLink, '_blank');
    };

    const handleSystemOnlyConfirm = () => {
        if (paymentAmount <= 0 && pendingAmount > 0) return;
        if (paymentAmount > pendingAmount + 0.01) {
            alert(`⚠️ No se puede cobrar más del saldo pendiente ($${pendingAmount.toFixed(2)})`);
            return;
        }
        onConfirm(Math.min(paymentAmount, pendingAmount), selectedMethod, paymentReference, includeDrafts, tipAmount, rate, localRateType);
    };

    const handlePrintLocal = () => {
        if (onPrintReceipt && paymentAmount > 0) {
            onPrintReceipt(paymentAmount, selectedMethod, paymentReference, tipAmount);
        }
    };

    const applyTipPercent = (percent: number) => {
        const calculatedTip = Math.round((pendingAmount * (percent / 100)) * 100) / 100;
        setTipAmount(calculatedTip);
    };

    const isCash = selectedMethod.includes('Efectivo');
    const hasClientPhone = table.customerPhone && table.customerPhone.length >= 7;
    const currentMethod = PAYMENT_METHODS.find(m => m.id === selectedMethod);

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center z-[200] p-0 sm:p-4" onClick={onClose}>
            <div
                className="bg-white/95 backdrop-blur-xl sm:rounded-[2.5rem] rounded-t-[2.5rem] shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh] overflow-hidden border border-white/20"
                onClick={(e) => e.stopPropagation()}
            >

                {/* ═══ HEADER ═══ */}
                <div className="bg-gradient-to-r from-slate-50 to-white px-6 py-4 flex justify-between items-center border-b border-slate-100/80 shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-200/50">
                            <span className="text-2xl">💰</span>
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight truncate max-w-[180px] sm:max-w-md">
                                {table.customerName || `Mesa ${table.number}`}
                            </h2>
                            <p className="text-xs text-slate-400 font-bold">Ticket #{table.orderCode || table.number}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {onPrintReceipt && (
                            <button
                                onClick={handlePrintLocal}
                                className="p-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl transition-all active:scale-95"
                                title="Imprimir Recibo"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="bg-slate-100 hover:bg-red-100 text-slate-400 hover:text-red-500 rounded-2xl p-3 transition-all duration-300 hover:scale-110"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* ═══ CONTENT ═══ */}
                <div className="flex-grow overflow-y-auto custom-scrollbar bg-gradient-to-b from-white to-slate-50">
                    <div className="p-6">
                        {/* Draft Items Toggle */}
                        {draftItems.length > 0 && (
                            <div className="bg-gradient-to-r from-amber-50 to-orange-50 p-4 rounded-2xl border-2 border-amber-200/50 mb-6 transition-all hover:shadow-lg hover:shadow-amber-100/50">
                                <label className="flex items-center gap-4 cursor-pointer">
                                    <div className="relative">
                                        <input
                                            type="checkbox"
                                            checked={includeDrafts}
                                            onChange={(e) => setIncludeDrafts(e.target.checked)}
                                            className="sr-only"
                                        />
                                        <div className={`w-14 h-8 rounded-full transition-all duration-300 ${includeDrafts ? 'bg-gradient-to-r from-amber-500 to-orange-500' : 'bg-slate-200'}`}>
                                            <div className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow-md transition-all duration-300 ${includeDrafts ? 'left-7' : 'left-1'}`} />
                                        </div>
                                    </div>
                                    <div>
                                        <p className="font-black text-sm text-amber-900">INCLUIR {draftItems.length} BORRADOR(ES)</p>
                                        <p className="text-xs text-amber-700 font-semibold">Se sumarán al saldo pendiente</p>
                                    </div>
                                </label>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {/* Left Column - Amount */}
                            <div className="flex flex-col gap-5">
                                <div className="flex flex-col gap-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Monto a Pagar</label>
                                        {rate && rate > 0 && (
                                            <div className="flex bg-slate-100 rounded-lg p-0.5 shadow-inner">
                                                <button onClick={() => setLocalRateType('bcv')} className={`px-3 py-1 text-[10px] font-black rounded-md transition-all ${localRateType === 'bcv' ? 'bg-white shadow-sm text-emerald-600 scale-105' : 'text-slate-400 hover:text-slate-600'}`}>{settings.rateALabel || 'Tasa A'}</button>
                                                <button onClick={() => setLocalRateType('parallel')} className={`px-3 py-1 text-[10px] font-black rounded-md transition-all ${localRateType === 'parallel' ? 'bg-white shadow-sm text-indigo-600 scale-105' : 'text-slate-400 hover:text-slate-600'}`}>{settings.rateBLabel || 'Tasa B'}</button>
                                            </div>
                                        )}
                                        <button
                                            onClick={() => setIsSplitModalOpen(true)}
                                            className="text-[10px] font-black uppercase text-indigo-500 bg-indigo-50 px-3 py-1 rounded-lg hover:bg-indigo-100 transition-colors ml-auto mr-2"
                                        >
                                            ⚡ Dividir
                                        </button>
                                    </div>
                                    <div className="relative flex flex-col gap-3">
                                        <div className="grid grid-cols-2 gap-3 mb-1">
                                            <div className="bg-white border border-slate-100 p-3 rounded-2xl shadow-sm">
                                                <p className="text-[10px] font-black text-slate-400 uppercase">Subtotal</p>
                                                <p className="font-bold text-slate-700">${currentTotals.subtotal.toFixed(2)}</p>
                                            </div>
                                            {currentTotals.discount > 0 && (
                                                <div className="bg-rose-50 border border-rose-100 p-3 rounded-2xl shadow-sm">
                                                    <p className="text-[10px] font-black text-rose-400 uppercase">Dcto.</p>
                                                    <p className="font-bold text-rose-600">-${currentTotals.discount.toFixed(2)}</p>
                                                </div>
                                            )}
                                            {currentTotals.tax > 0 && (
                                                <div className="bg-blue-50 border border-blue-100 p-3 rounded-2xl shadow-sm">
                                                    <p className="text-[10px] font-black text-blue-400 uppercase">Imp.</p>
                                                    <p className="font-bold text-blue-600">+${currentTotals.tax.toFixed(2)}</p>
                                                </div>
                                            )}
                                            {currentTotals.delivery > 0 && (
                                                <div className="bg-amber-50 border border-amber-100 p-3 rounded-2xl shadow-sm">
                                                    <p className="text-[10px] font-black text-amber-400 uppercase">Envío</p>
                                                    <p className="font-bold text-amber-600">+${currentTotals.delivery.toFixed(2)}</p>
                                                </div>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-2xl text-slate-400 font-bold">{settings.primaryCurrencySymbol}</span>
                                            <input
                                                type="number"
                                                value={paymentAmount}
                                                onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                                                className={`w-full pl-12 pr-4 py-5 bg-white border-2 rounded-2xl text-4xl font-black focus:ring-4 outline-none transition-all text-right shadow-sm ${paymentAmount > pendingAmount + 0.01
                                                    ? 'border-red-500 text-red-600 focus:ring-red-100 focus:border-red-600'
                                                    : 'border-slate-200 text-slate-900 focus:ring-orange-100 focus:border-orange-400'
                                                    }`}
                                                step="0.01"
                                            />
                                        </div>
                                    </div>
                                    {rate && rate > 0 && (
                                        <div className="flex justify-between items-center px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 border-2 border-emerald-100 rounded-2xl mt-1 cursor-pointer hover:shadow-md transition-all select-none group" onClick={() => setLocalRateType(prev => prev === 'bcv' ? 'parallel' : 'bcv')}>
                                            <div className="flex flex-col">
                                                <span className="text-xs font-bold text-emerald-600 uppercase group-hover:text-emerald-700">En {settings.secondaryCurrencySymbol} ({localRateType === 'bcv' ? (settings.rateALabel || 'Tasa A') : (settings.rateBLabel || 'Tasa B')})</span>
                                                <span className="text-[9px] font-bold text-emerald-400">Tasa: {rate.toFixed(2)}</span>
                                            </div>
                                            <span className="text-lg font-black text-emerald-700">{settings.secondaryCurrencySymbol} {pendingInBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Cash Calculator */}
                                {isCash && (
                                    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 animate-slideUp">
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-3">Efectivo Recibido</label>
                                        <div className="flex gap-4 items-center">
                                            <div className="relative flex-1">
                                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400 font-bold">$</span>
                                                <input
                                                    type="number"
                                                    value={receivedCash}
                                                    onChange={(e) => setReceivedCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                                                    className="w-full pl-10 pr-4 py-4 bg-white border-2 border-slate-200 rounded-2xl text-2xl font-black outline-none focus:border-emerald-500 text-center transition-all"
                                                    placeholder="0.00"
                                                />
                                            </div>
                                            <div className="text-right bg-white p-4 rounded-2xl border-2 border-slate-200 min-w-[120px]">
                                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Vuelto</label>
                                                <p className={`text-2xl font-black ${changeAmount >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                                                    ${changeAmount.toFixed(2)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Welcome Message Toggle */}
                                {hasClientPhone && (
                                    <div className="bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100 mt-auto">
                                        <label className="flex items-center gap-4 cursor-pointer">
                                            <input type="checkbox" checked={sendWelcomeMessage} onChange={(e) => setSendWelcomeMessage(e.target.checked)} className="w-5 h-5 text-indigo-600 rounded-lg focus:ring-indigo-500 border-2 border-indigo-300" />
                                            <div>
                                                <p className="text-sm font-bold text-indigo-900">Mensaje de Bienvenida</p>
                                                <p className="text-[10px] text-indigo-500">Saludo especial para nuevos clientes</p>
                                            </div>
                                        </label>
                                    </div>
                                )}

                                {/* Propina / Tip Section */}
                                <div className="bg-amber-50/50 p-5 rounded-[2rem] border border-amber-100 shadow-sm animate-slideUp">
                                    <div className="flex justify-between items-center mb-3">
                                        <label className="text-xs font-black text-amber-800 uppercase tracking-widest">¿Propina Sugerida?</label>
                                        <span className="text-[10px] font-bold text-amber-600">Opcional</span>
                                    </div>
                                    <div className="grid grid-cols-4 gap-2 mb-3">
                                        {[5, 10, 15].map(p => (
                                            <button
                                                key={p}
                                                onClick={() => applyTipPercent(p)}
                                                className="py-2.5 bg-white border border-amber-200 rounded-xl font-bold text-xs text-amber-800 hover:bg-amber-100 transition-colors"
                                            >
                                                {p}%
                                            </button>
                                        ))}
                                        <button
                                            onClick={() => setTipAmount(0)}
                                            className="py-2.5 bg-amber-200 border border-amber-300 rounded-xl font-bold text-xs text-amber-900 hover:bg-amber-300 transition-colors"
                                        >
                                            Borrar
                                        </button>
                                    </div>
                                    <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-amber-400 font-bold">$</span>
                                        <input
                                            type="number"
                                            value={tipAmount}
                                            onChange={(e) => setTipAmount(parseFloat(e.target.value) || 0)}
                                            className="w-full pl-8 pr-4 py-3 bg-white border-2 border-amber-100 rounded-xl font-black text-lg text-amber-700 outline-none focus:border-amber-400 transition-all"
                                            placeholder="Monto propina..."
                                            step="0.01"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Right Column - Payment Methods */}
                            <div className="flex flex-col gap-5">
                                <div>
                                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3">Método de Pago</label>
                                    <div className="grid grid-cols-3 gap-3">
                                        {PAYMENT_METHODS.map(method => {
                                            const isSelected = selectedMethod === method.id;
                                            return (
                                                <button
                                                    key={method.id}
                                                    onClick={() => setSelectedMethod(method.id)}
                                                    className={`
                                                relative flex flex-col items-center justify-center p-4 rounded-2xl border-2 
                                                transition-all duration-300 h-24 group
                                                ${isSelected
                                                            ? `bg-gradient-to-br ${method.gradient} text-white border-transparent shadow-xl scale-105`
                                                            : `bg-white ${method.lightBg} border-slate-100 hover:border-slate-200 hover:shadow-md hover:scale-[1.02]`
                                                        }
                                            `}
                                                >
                                                    <span className={`text-3xl mb-1.5 transition-transform duration-300 ${isSelected ? 'scale-110' : 'group-hover:scale-110'}`}>
                                                        {method.icon}
                                                    </span>
                                                    <span className="text-[10px] font-black uppercase leading-tight text-center tracking-wide">
                                                        {method.label}
                                                    </span>
                                                    {isSelected && (
                                                        <div className="absolute -top-1 -right-1 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-md">
                                                            <svg className="w-3 h-3 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}>
                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                            </svg>
                                                        </div>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Reference Input */}
                                {currentMethod?.needsRef && (
                                    <div className="animate-slideUp">
                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Referencia / Nota</label>
                                        <input
                                            type="text"
                                            value={paymentReference}
                                            onChange={(e) => setPaymentReference(e.target.value)}
                                            className="w-full p-4 bg-white border-2 border-slate-200 rounded-2xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 font-bold text-sm text-slate-800 transition-all"
                                            placeholder="Número de referencia..."
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* ═══ FOOTER ACTIONS ═══ */}
                <div className="p-5 bg-white/80 backdrop-blur-sm border-t border-slate-200/50 flex flex-col gap-3 shrink-0 z-20">
                    <div className="flex flex-col md:flex-row gap-3">
                        {hasClientPhone && (
                            <button
                                onClick={handleSendWhatsapp}
                                disabled={paymentAmount <= 0}
                                className="flex-1 py-4 font-black rounded-2xl shadow-lg flex items-center justify-center gap-3 text-sm uppercase tracking-wide active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:shadow-xl hover:shadow-green-200/50"
                            >
                                <span className="text-xl">📲</span> Enviar Recibo
                            </button>
                        )}
                        <button
                            onClick={handleSystemOnlyConfirm}
                            disabled={paymentAmount <= 0 && pendingAmount > 0}
                            className="flex-[2] py-5 font-black text-white bg-gradient-to-r from-orange-500 to-amber-500 rounded-2xl hover:from-orange-600 hover:to-amber-600 shadow-xl shadow-orange-200/50 text-base uppercase tracking-widest active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale hover:shadow-2xl flex flex-col items-center justify-center leading-tight"
                        >
                            <span>{(includeDrafts && draftItems.length > 0 && pendingAmount <= 0) ? 'Producto Pagado / Favor Enviar' : 'Cobrar Total'}</span>
                            {(paymentAmount + tipAmount) > 0 && <span className="text-xl">{settings.primaryCurrencySymbol}{(paymentAmount + tipAmount).toFixed(2)}</span>}
                            {tipAmount > 0 && <span className="text-[9px] opacity-80 uppercase">Incluye {settings.primaryCurrencySymbol}{tipAmount.toFixed(2)} de propina</span>}
                        </button>
                    </div>
                    <button
                        onClick={onClose}
                        className="py-3 font-bold text-slate-400 bg-transparent hover:text-red-500 uppercase text-xs tracking-widest transition-colors"
                    >
                        Cancelar
                    </button>
                </div>
            </div>

            {isSplitModalOpen && (
                <SplitBillModal
                    onClose={() => setIsSplitModalOpen(false)}
                    total={pendingAmount}
                    order={table.order}
                    onApplySplit={(amt) => {
                        setPaymentAmount(amt);
                        // Optional: Reset method to avoid confusion? No, keep as is.
                        setIsSplitModalOpen(false);
                    }}
                />
            )}
        </div>
    );
};

export default ConfirmPayModal;
