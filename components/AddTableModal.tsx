
import React, { useState } from 'react';

interface AddTableModalProps {
    onClose: () => void;
    onSave: (name: string, orderType: 'mesa' | 'para llevar' | 'delivery', phone?: string, isNewClient?: boolean) => void;
    existingTableNumbers?: number[];
    prefillClient?: import('../types').Client;
}

// ═══════════════════════════════════════════════════════════════════════════
// ORDER TYPE CONFIG - DISEÑO 2025
// ═══════════════════════════════════════════════════════════════════════════
const ORDER_TYPES = [
    {
        id: 'mesa',
        icon: '🍽️',
        label: 'Local',
        description: 'Consumo en el lugar',
        gradient: 'from-orange-500 to-amber-500',
        lightBg: 'bg-orange-50 border-orange-200',
        hoverBg: 'hover:bg-orange-50 hover:border-orange-400',
        glow: 'shadow-orange-300/50'
    },
    {
        id: 'para llevar',
        icon: '🛍️',
        label: 'Llevar',
        description: 'Pick-up en tienda',
        gradient: 'from-emerald-500 to-teal-500',
        lightBg: 'bg-emerald-50 border-emerald-200',
        hoverBg: 'hover:bg-emerald-50 hover:border-emerald-400',
        glow: 'shadow-emerald-300/50'
    },
    {
        id: 'delivery',
        icon: '🛵',
        label: 'Delivery',
        description: 'Envío a domicilio',
        gradient: 'from-blue-500 to-indigo-500',
        lightBg: 'bg-blue-50 border-blue-200',
        hoverBg: 'hover:bg-blue-50 hover:border-blue-400',
        glow: 'shadow-blue-300/50'
    }
];

const AddTableModal: React.FC<AddTableModalProps> = ({ onClose, onSave, prefillClient }) => {
    const [step, setStep] = useState<'type_selection' | 'details'>('type_selection');
    const [orderType, setOrderType] = useState<'mesa' | 'para llevar' | 'delivery'>('mesa');
    const [customerName, setCustomerName] = useState('');
    const [customerPhone, setCustomerPhone] = useState('');
    const [isNewClient, setIsNewClient] = useState(false);

    // 🧠 CRM: Auto-fill if prefillClient exists
    React.useEffect(() => {
        if (prefillClient) {
            setCustomerName(prefillClient.name);
            setCustomerPhone(prefillClient.phone || '');
            setIsNewClient(false); // Already exists in CRM
            // We wait for the user to select the order type first, 
            // but we could also default to 'mesa' and jump to 'details'
        }
    }, [prefillClient]);

    const handleTypeSelect = (type: 'mesa' | 'para llevar' | 'delivery') => {
        setOrderType(type);
        setStep('details');
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!customerName.trim()) return;
        onSave(customerName.trim(), orderType, customerPhone.trim(), isNewClient);
    };

    const selectedTypeConfig = ORDER_TYPES.find(t => t.id === orderType);

    return (
        <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[200] p-4"
            onClick={onClose}
        >
            <div
                className="bg-white/95 backdrop-blur-xl rounded-[3rem] shadow-2xl border border-white/20 p-8 sm:p-10 w-full max-w-xl animate-slideUp"
                onClick={(e) => e.stopPropagation()}
            >
                {/* ═══ HEADER ═══ */}
                <div className="text-center mb-10">
                    <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-slate-100 to-slate-200 rounded-3xl flex items-center justify-center shadow-lg">
                        <span className="text-4xl">🎫</span>
                    </div>
                    <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-800 to-slate-600 uppercase tracking-tight">
                        Nuevo Pedido
                    </h2>
                    <p className="text-sm text-slate-400 font-medium mt-2">Selecciona el tipo de orden</p>
                </div>

                {step === 'type_selection' ? (
                    <>
                        {/* ═══ ORDER TYPE SELECTION ═══ */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {ORDER_TYPES.map((type) => (
                                <button
                                    key={type.id}
                                    onClick={() => handleTypeSelect(type.id as any)}
                                    className={`
                                group relative flex flex-col items-center justify-center p-6 
                                bg-white border-2 border-slate-100 rounded-[2rem] 
                                ${type.hoverBg}
                                transition-all duration-300
                                hover:scale-105 hover:shadow-xl hover:${type.glow}
                                active:scale-[0.98]
                            `}
                                >
                                    <div className="text-5xl mb-3 transition-transform duration-300 group-hover:scale-125 group-hover:-translate-y-1">
                                        {type.icon}
                                    </div>
                                    <span className="font-black text-sm uppercase text-slate-600 group-hover:text-slate-800">
                                        {type.label}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-medium mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        {type.description}
                                    </span>
                                </button>
                            ))}
                        </div>

                        <div className="mt-10 text-center">
                            <button
                                onClick={onClose}
                                className="text-slate-400 font-bold uppercase text-xs tracking-widest hover:text-red-500 transition-colors py-2 px-4"
                            >
                                Cancelar
                            </button>
                        </div>
                    </>
                ) : (
                    <form className="space-y-6" onSubmit={handleSubmit}>
                        {/* ═══ ORDER TYPE BADGE ═══ */}
                        <div className={`flex items-center justify-center gap-3 py-3 px-5 rounded-2xl ${selectedTypeConfig?.lightBg} border`}>
                            <span className="text-2xl">{selectedTypeConfig?.icon}</span>
                            <span className="font-black text-sm uppercase tracking-wider text-slate-700">
                                {selectedTypeConfig?.label || orderType}
                            </span>
                        </div>

                        {/* ═══ CUSTOMER NAME ═══ */}
                        <div>
                            <label htmlFor="customer-name" className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3">
                                Nombre del Cliente
                            </label>
                            <input
                                id="customer-name"
                                type="text"
                                value={customerName}
                                onChange={(e) => setCustomerName(e.target.value)}
                                className="w-full px-6 py-5 text-xl font-black text-slate-900 bg-slate-50 border-2 border-slate-200 rounded-2xl focus:ring-4 focus:ring-orange-100 focus:border-orange-400 outline-none transition-all placeholder:text-slate-300 shadow-sm"
                                placeholder="Ej: Juan Pérez..."
                                autoFocus
                                required
                            />
                        </div>

                        {/* ═══ PHONE NUMBER ═══ */}
                        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-5 rounded-2xl border border-blue-100">
                            <label htmlFor="customer-phone" className="flex items-center gap-2 text-xs font-black text-blue-600 uppercase tracking-widest mb-3">
                                <span className="text-lg">📱</span> WhatsApp (Opcional)
                            </label>
                            <input
                                id="customer-phone"
                                type="tel"
                                inputMode="numeric"
                                value={customerPhone}
                                onChange={(e) => setCustomerPhone(e.target.value.replace(/[^0-9]/g, ''))}
                                className="w-full px-5 py-4 text-lg font-bold text-slate-900 bg-white border-2 border-blue-200 rounded-xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 outline-none placeholder:text-slate-300 transition-all"
                                placeholder="0412 123 4567"
                            />
                            <p className="text-[10px] text-blue-500 font-medium mt-2">
                                Para enviar recibos y promociones
                            </p>
                        </div>

                        {/* ═══ ACTIONS ═══ */}
                        <div className="mt-10 flex flex-col sm:flex-row gap-4">
                            <button
                                type="button"
                                onClick={() => setStep('type_selection')}
                                className="w-full py-4 font-black text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-2xl uppercase text-xs tracking-widest transition-all active:scale-[0.98]"
                            >
                                ← Atrás
                            </button>
                            <button
                                type="submit"
                                disabled={!customerName.trim()}
                                className={`
                            w-full py-5 font-black text-white rounded-[2rem] 
                            uppercase tracking-tight text-lg 
                            transition-all duration-300
                            active:scale-[0.98]
                            disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none
                            ${customerName.trim()
                                        ? `bg-gradient-to-r ${selectedTypeConfig?.gradient} shadow-xl ${selectedTypeConfig?.glow} hover:scale-[1.02] hover:shadow-2xl`
                                        : ''
                                    }
                        `}
                            >
                                🚀 INICIAR PEDIDO
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default AddTableModal;
