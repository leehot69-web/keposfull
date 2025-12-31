
import React, { useState, useEffect } from 'react';
import { Table, OrderItem, AppSettings } from '../types';

interface ConfirmPayModalProps {
  table: Table;
  settings: AppSettings;
  storeWhatsappNumber?: string;
  onClose: () => void;
  onConfirm: (amount: number, method: string, reference?: string, includeDrafts?: boolean) => void;
  onMarkAsDebt?: (table: Table) => void;
}

const PAYMENT_METHODS = [
    { id: 'Efectivo ($)', label: 'Efectivo $', icon: '💵', color: 'bg-green-100 text-green-800 border-green-300', needsRef: false },
    { id: 'Efectivo (Bs)', label: 'Efectivo Bs', icon: '🇻🇪', color: 'bg-green-50 text-green-800 border-green-200', needsRef: false },
    { id: 'Pago Móvil', label: 'Pago Móvil', icon: '📱', color: 'bg-blue-100 text-blue-800 border-blue-300', needsRef: true },
    { id: 'Zelle', label: 'Zelle', icon: '🇺🇸', color: 'bg-purple-100 text-purple-800 border-purple-300', needsRef: true },
    { id: 'Tarjeta', label: 'Tarjeta', icon: '💳', color: 'bg-gray-100 text-gray-800 border-gray-300', needsRef: true },
    { id: 'Transferencia', label: 'Transf.', icon: '🏦', color: 'bg-gray-100 text-gray-800 border-gray-300', needsRef: true },
];

const ConfirmPayModal: React.FC<ConfirmPayModalProps> = ({ table, settings, storeWhatsappNumber, onClose, onConfirm, onMarkAsDebt }) => {
  
  const calculateListTotal = (items: OrderItem[]) => {
      const activeItems = items.filter(item => item.status !== 'cancelled');
      return activeItems.reduce((acc, item) => {
          const modifiersTotal = item.selectedModifiers.reduce((modAcc, mod) => modAcc + mod.price, 0);
          return acc + (item.price + modifiersTotal) * item.quantity;
      }, 0);
  };
  
  const activeOrder = table.order.filter(i => i.status !== 'cancelled');
  const draftItems = activeOrder.filter(item => {
      const sentItem = table.lastSentOrder?.find(i => i.id === item.id);
      return !sentItem || item.quantity > (sentItem.quantity || 0);
  });

  const [includeDrafts, setIncludeDrafts] = useState(false);
  const confirmedDebt = calculateListTotal(table.lastSentOrder || []) + (table.deliveryFee || 0);
  const totalWithDrafts = confirmedDebt + calculateListTotal(draftItems.filter(i => !i.isPaid));
  
  const pendingAmount = Math.max(0, (includeDrafts ? totalWithDrafts : confirmedDebt) - (table.paidAmount || 0));

  const [paymentAmount, setPaymentAmount] = useState<number>(pendingAmount);
  const [receivedCash, setReceivedCash] = useState<number | ''>(''); 
  const [selectedMethod, setSelectedMethod] = useState<string>('Efectivo ($)');
  const [paymentReference, setPaymentReference] = useState<string>('');
  
  // States for 2-step sending
  const [clientMessageSent, setClientMessageSent] = useState(false);
  const [sendWelcomeMessage, setSendWelcomeMessage] = useState(table.isNewClient || false);

  useEffect(() => {
      setPaymentAmount(pendingAmount);
  }, [pendingAmount, includeDrafts]);

  const rate = settings.activeExchangeRate === 'bcv' ? settings.exchangeRateBCV : settings.exchangeRateParallel;
  const pendingInBs = (rate && rate > 0) ? paymentAmount * rate : 0;
  
  const changeAmount = (receivedCash && typeof receivedCash === 'number') ? receivedCash - paymentAmount : 0;

  const generateWhatsAppReceipt = (isForClient: boolean) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    
    let msg = '';

    // Lógica de Bienvenida (SOLO para el cliente y si está activado)
    if (isForClient && sendWelcomeMessage) {
        msg += `🎉 *¡Bienvenido a la Familia!* 🎉\n`;
        msg += `Hola ${table.customerName || ''}, gracias por visitarnos hoy. Nos encanta tenerte aquí. 🥳\n`;
        msg += `Hemos guardado tu número para que participes en nuestros sorteos y premios especiales.\n\n`;
        msg += `🧾 *Aquí tienes tu factura digital:*\n`;
    } else if (isForClient) {
        msg += `👋 Hola ${table.customerName || ''}, gracias por tu visita!\n`;
        msg += `Aquí tienes tu recibo digital:\n`;
    } else {
        msg += `🧾 *COMPROBANTE DE PAGO* 🧾\n`;
        msg += `(Copia Sistema)\n`;
    }

    msg += `*Ticket:* #${table.orderCode || table.number}\n`;
    msg += `*Cliente:* ${table.customerName || 'Cliente Particular'}\n`;
    msg += `*Fecha:* ${now.toLocaleDateString()} ${timeStr}\n`;
    msg += `--------------------------\n`;
    
    const itemsToReceipt = includeDrafts ? activeOrder : (table.lastSentOrder || []);
    itemsToReceipt.forEach(item => {
        msg += `• ${item.quantity}x ${item.name} ($${(item.price * item.quantity).toFixed(2)})\n`;
    });
    
    if (table.deliveryFee && table.deliveryFee > 0) {
        msg += `• Envío / Delivery ($${table.deliveryFee.toFixed(2)})\n`;
    }

    msg += `--------------------------\n`;
    msg += `*MONTO PAGADO:* $${paymentAmount.toFixed(2)}\n`;
    if (rate && rate > 0) {
        msg += `*Tasa:* ${rate.toFixed(2)} (Bs ${pendingInBs.toLocaleString('es-VE')})\n`;
    }
    msg += `*Método:* ${selectedMethod}\n`;
    if (paymentReference) msg += `*Ref:* ${paymentReference}\n`;
    msg += `--------------------------\n`;
    
    if (isForClient) {
        msg += `_¡Gracias por su preferencia!_`;
    } else {
        msg += `_Registro Interno_`;
    }

    return encodeURIComponent(msg);
  };

  const handleConfirmAndWhatsApp = (target: 'client' | 'system') => {
      if (paymentAmount <= 0) return;
      
      let phone = '';
      if (target === 'client') {
          phone = table.customerPhone ? table.customerPhone.replace(/\D/g, '') : '';
          if (phone.length === 10 && phone.startsWith('4')) {
              phone = '58' + phone; 
          }
      } else {
          phone = storeWhatsappNumber ? storeWhatsappNumber.replace(/\D/g, '') : '';
      }

      const message = generateWhatsAppReceipt(target === 'client');
      const whatsappLink = phone 
        ? `https://wa.me/${phone}?text=${message}` 
        : `https://wa.me/?text=${message}`; 
      
      window.open(whatsappLink, '_blank');

      if (target === 'client') {
          setClientMessageSent(true);
      } else {
          onConfirm(Math.min(paymentAmount, pendingAmount), selectedMethod, paymentReference, includeDrafts);
      }
  };

  const handleSystemOnlyConfirm = () => {
    if (paymentAmount <= 0) return;
    onConfirm(Math.min(paymentAmount, pendingAmount), selectedMethod, paymentReference, includeDrafts);
  };

  const isCash = selectedMethod.includes('Efectivo');
  const hasClientPhone = table.customerPhone && table.customerPhone.length >= 7;

  return (
    <div className="fixed inset-0 bg-black/90 flex items-end sm:items-center justify-center z-[200] p-0 sm:p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white sm:rounded-[2rem] rounded-t-[2rem] shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
        
        {/* Header Compacto */}
        <div className="bg-gray-50 px-5 py-3 flex justify-between items-center border-b border-gray-100 shrink-0">
            <div>
                <h2 className="text-lg font-black text-gray-800 uppercase tracking-tight truncate max-w-[200px] sm:max-w-md">{table.customerName || `Mesa ${table.number}`}</h2>
                <div className="text-[10px] font-bold text-gray-400">Total Ticket: <span className="text-gray-900">${confirmedDebt.toFixed(2)}</span></div>
            </div>
            <button onClick={onClose} className="bg-gray-200 hover:bg-gray-300 text-gray-600 rounded-full p-2 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
            </button>
        </div>

        {/* Contenido Principal con Layout Inteligente */}
        <div className="flex-grow overflow-y-auto custom-scrollbar bg-white">
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                
                {/* COLUMNA IZQUIERDA: MONTOS */}
                <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Monto a Pagar</label>
                            {rate && rate > 0 && (
                                <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                                    Tasa: {rate}
                                </span>
                            )}
                        </div>
                        <div className="flex gap-2 items-stretch">
                            <div className="relative flex-grow">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl text-gray-400 font-bold">$</span>
                                <input 
                                    type="number" 
                                    value={paymentAmount} 
                                    onChange={(e) => {
                                        const val = parseFloat(e.target.value) || 0;
                                        setPaymentAmount(val > pendingAmount ? pendingAmount : val);
                                    }}
                                    className="w-full pl-8 pr-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-2xl text-3xl font-black text-gray-900 focus:ring-4 focus:ring-orange-50 focus:border-orange-500 outline-none transition-all text-right"
                                    step="0.01"
                                />
                            </div>
                        </div>
                        {/* Visualización de Bolívares */}
                        {rate && rate > 0 && (
                            <div className="flex justify-between items-center px-3 py-2 bg-emerald-50/50 border-2 border-emerald-100 rounded-xl mt-1">
                                <span className="text-[9px] font-bold text-emerald-600 uppercase">En Bolívares</span>
                                <span className="text-sm font-black text-emerald-800">Bs {pendingInBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                        )}
                    </div>

                    {isCash && (
                        <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 animate-fadeIn">
                            <label className="block text-[9px] font-bold text-gray-400 uppercase mb-1">Efectivo Recibido ($)</label>
                            <div className="flex gap-4 items-center">
                                <input 
                                    type="number"
                                    value={receivedCash}
                                    onChange={(e) => setReceivedCash(e.target.value === '' ? '' : parseFloat(e.target.value))}
                                    className="flex-1 p-2 bg-white border border-gray-300 rounded-lg text-xl font-bold outline-none focus:border-green-500 text-center"
                                    placeholder="0"
                                />
                                <div className="text-right">
                                    <label className="block text-[8px] font-bold text-gray-400 uppercase">Vuelto</label>
                                    <p className={`text-xl font-black ${changeAmount >= 0 ? 'text-blue-600' : 'text-red-500'}`}>
                                        ${changeAmount.toFixed(2)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {hasClientPhone && (
                        <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-100 mt-auto">
                            <label className="flex items-center gap-3 cursor-pointer">
                                <input 
                                    type="checkbox" 
                                    checked={sendWelcomeMessage} 
                                    onChange={(e) => setSendWelcomeMessage(e.target.checked)}
                                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500" 
                                />
                                <div>
                                    <p className="text-xs font-bold text-indigo-900">Incluir Mensaje de Bienvenida</p>
                                    <p className="text-[9px] text-indigo-500">Saludo especial + Invitación al club</p>
                                </div>
                            </label>
                        </div>
                    )}
                </div>

                {/* COLUMNA DERECHA: MÉTODOS */}
                <div className="flex flex-col gap-4 border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-6">
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Método de Pago</label>
                        <div className="grid grid-cols-3 gap-2">
                            {PAYMENT_METHODS.map(method => (
                                <button 
                                    key={method.id} 
                                    onClick={() => setSelectedMethod(method.id)} 
                                    className={`flex flex-col items-center justify-center p-2 rounded-xl border-2 transition-all relative overflow-hidden ${selectedMethod === method.id ? `${method.color} border-current shadow-md` : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50 hover:border-gray-200'}`}
                                >
                                    <span className="text-xl mb-1 filter drop-shadow-sm">{method.icon}</span>
                                    <span className="text-[9px] font-black uppercase leading-tight text-center">{method.label}</span>
                                    {selectedMethod === method.id && (
                                        <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-current"></div>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>

                    {PAYMENT_METHODS.find(m => m.id === selectedMethod)?.needsRef && (
                        <div className="animate-fadeIn mt-auto">
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Referencia / Nota</label>
                            <input type="text" value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} className="w-full p-3 bg-gray-50 border-2 border-gray-100 rounded-xl outline-none focus:border-blue-500 focus:bg-white font-bold text-sm text-gray-800 transition-colors" placeholder="Número de referencia..." />
                        </div>
                    )}
                </div>
            </div>
        </div>

        {/* Footer de Acciones Fijo */}
        <div className="p-4 bg-white border-t border-gray-100 flex flex-col gap-2 shrink-0 z-20 shadow-[0_-5px_15px_rgba(0,0,0,0.05)]">
            
            <div className="flex flex-col md:flex-row gap-2">
                {/* 1. Botón WhatsApp (Si aplica) */}
                {hasClientPhone && (
                    <button 
                        onClick={() => handleConfirmAndWhatsApp('client')} 
                        disabled={paymentAmount <= 0} 
                        className={`flex-1 py-4 font-black rounded-xl shadow-md flex items-center justify-center gap-2 text-xs uppercase tracking-wide active:scale-95 transition-all disabled:opacity-50 disabled:grayscale ${
                            clientMessageSent 
                            ? 'bg-gray-100 text-gray-400 border border-gray-200' 
                            : 'bg-green-500 hover:bg-green-600 text-white'
                        }`}
                    >
                        <span className="text-xl">📲</span>
                        {clientMessageSent ? 'Enviado' : 'Enviar Recibo'}
                    </button>
                )}
                
                {/* 2. Botón SOLO COBRAR (Sin Iconos, Texto Puro, Color Marca) */}
                <button 
                    onClick={handleSystemOnlyConfirm} 
                    disabled={paymentAmount <= 0} 
                    className="flex-[2] py-4 font-black text-white bg-[var(--brand-color)] rounded-xl hover:bg-[var(--brand-color-dark)] shadow-lg shadow-orange-100 text-sm uppercase tracking-widest active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
                >
                    COBRAR Y CERRAR
                </button>
            </div>

            <button onClick={onClose} className="py-3 font-bold text-gray-400 bg-transparent hover:text-red-500 uppercase text-[10px] tracking-widest transition-colors">
                Cancelar
            </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmPayModal;
