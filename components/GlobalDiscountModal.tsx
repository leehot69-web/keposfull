
import React, { useState } from 'react';
import { Table } from '../types';

interface GlobalDiscountModalProps {
    table: Table;
    onClose: () => void;
    onApply: (amount: number, type: 'percentage' | 'flat') => void;
}

const GlobalDiscountModal: React.FC<GlobalDiscountModalProps> = ({ table, onClose, onApply }) => {
    const [amount, setAmount] = useState(table.globalDiscount || 0);
    const [type, setType] = useState<'percentage' | 'flat'>(table.globalDiscountType || 'percentage');

    const presets = type === 'percentage' ? [5, 10, 15, 20, 50] : [1, 5, 10, 20];

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[300] p-4" onClick={onClose}>
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-slideUp" onClick={e => e.stopPropagation()}>
                <div className="bg-gradient-to-r from-rose-500 to-rose-600 p-6 text-white text-center">
                    <h2 className="text-xl font-black uppercase tracking-tight">Descuento Global</h2>
                    <p className="text-xs text-rose-100 font-bold uppercase tracking-widest mt-1">Aplicar a toda la cuenta</p>
                </div>

                <div className="p-6 space-y-6">
                    <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
                        <button
                            onClick={() => setType('percentage')}
                            className={`flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${type === 'percentage' ? 'bg-white text-rose-600 shadow-md' : 'text-slate-400'}`}
                        >
                            Porcentaje (%)
                        </button>
                        <button
                            onClick={() => setType('flat')}
                            className={`flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${type === 'flat' ? 'bg-white text-rose-600 shadow-md' : 'text-slate-400'}`}
                        >
                            Monto Fijo ($)
                        </button>
                    </div>

                    <div className="relative">
                        <input
                            type="number"
                            value={amount}
                            onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                            className="w-full p-6 bg-slate-50 border-2 border-slate-100 rounded-[2rem] font-black text-4xl text-center outline-none focus:border-rose-400 transition-all"
                            placeholder="0"
                            autoFocus
                        />
                        <span className="absolute right-8 top-1/2 -translate-y-1/2 font-black text-slate-300 text-2xl">
                            {type === 'percentage' ? '%' : '$'}
                        </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                        {presets.map(p => (
                            <button
                                key={p}
                                onClick={() => setAmount(p)}
                                className="py-3 bg-slate-50 hover:bg-rose-50 border border-slate-100 hover:border-rose-200 rounded-xl font-black text-slate-600 hover:text-rose-600 transition-all"
                            >
                                {type === 'percentage' ? `${p}%` : `$${p}`}
                            </button>
                        ))}
                        <button
                            onClick={() => setAmount(0)}
                            className="py-3 bg-slate-50 hover:bg-slate-200 border border-slate-100 rounded-xl font-black text-slate-400 transition-all col-span-4 mt-2 uppercase text-[10px] tracking-widest"
                        >
                            Quitar Descuento
                        </button>
                    </div>
                </div>

                <div className="p-6 bg-slate-50 flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-4 font-black text-slate-400 uppercase text-[10px] tracking-widest"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={() => onApply(amount, type)}
                        className="flex-1 py-4 bg-rose-500 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-rose-200 active:scale-95 transition-all"
                    >
                        Aplicar Descuento
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GlobalDiscountModal;
