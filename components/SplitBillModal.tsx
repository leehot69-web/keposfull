import React, { useState } from 'react';
import { OrderItem } from '../types';

interface SplitBillModalProps {
    onClose: () => void;
    onApplySplit: (amount: number) => void;
    total: number;
    order: OrderItem[];
}

const SplitBillModal: React.FC<SplitBillModalProps> = ({ onClose, onApplySplit, total, order }) => {
    const [mode, setMode] = useState<'equal' | 'items'>('equal');
    const [splitCount, setSplitCount] = useState(2);
    const [selectedItems, setSelectedItems] = useState<number[]>([]); // Array of indices

    // Logic: Equal Split
    const amountPerPerson = total / splitCount;

    // Logic: Item Split
    const toggleItem = (index: number) => {
        if (selectedItems.includes(index)) {
            setSelectedItems(selectedItems.filter(i => i !== index));
        } else {
            setSelectedItems([...selectedItems, index]);
        }
    };

    const selectedTotal = selectedItems.reduce((acc, idx) => {
        const item = order[idx];
        const modifiersPrice = item.selectedModifiers.reduce((sum, mod) => sum + mod.price, 0);
        return acc + ((item.price + modifiersPrice) * item.quantity);
    }, 0);

    const handleConfirm = () => {
        if (mode === 'equal') {
            onApplySplit(amountPerPerson);
        } else {
            onApplySplit(selectedTotal);
        }
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[200] p-4 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-lg overflow-hidden animate-slideUp" onClick={e => e.stopPropagation()}>

                <div className="bg-indigo-600 p-5 text-white flex justify-between items-center">
                    <h2 className="text-xl font-black uppercase tracking-tight">Dividir Cuenta</h2>
                    <button onClick={onClose} className="bg-white/20 hover:bg-white/30 p-2 rounded-full transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                <div className="p-2 border-b border-gray-100 flex">
                    <button
                        onClick={() => setMode('equal')}
                        className={`flex-1 py-3 text-sm font-black uppercase tracking-wide rounded-xl transition-all ${mode === 'equal' ? 'bg-indigo-50 text-indigo-600 ring-2 ring-indigo-100' : 'text-gray-400 hover:bg-gray-50'}`}
                    >
                        👥 Partes Iguales
                    </button>
                    <button
                        onClick={() => setMode('items')}
                        className={`flex-1 py-3 text-sm font-black uppercase tracking-wide rounded-xl transition-all ${mode === 'items' ? 'bg-indigo-50 text-indigo-600 ring-2 ring-indigo-100' : 'text-gray-400 hover:bg-gray-50'}`}
                    >
                        🍕 Por Ítems
                    </button>
                </div>

                <div className="p-6">
                    {mode === 'equal' ? (
                        <div className="flex flex-col items-center py-8">
                            <span className="text-gray-400 font-bold uppercase text-xs mb-4">¿Entre cuántas personas?</span>
                            <div className="flex items-center gap-6 mb-8">
                                <button onClick={() => setSplitCount(Math.max(2, splitCount - 1))} className="w-12 h-12 rounded-full bg-gray-100 hover:bg-red-100 text-gray-600 hover:text-red-600 font-black text-2xl flex items-center justify-center transition-colors">-</button>
                                <span className="text-5xl font-black text-gray-800 w-16 text-center">{splitCount}</span>
                                <button onClick={() => setSplitCount(splitCount + 1)} className="w-12 h-12 rounded-full bg-gray-100 hover:bg-green-100 text-gray-600 hover:text-green-600 font-black text-2xl flex items-center justify-center transition-colors">+</button>
                            </div>
                            <div className="text-center">
                                <p className="text-gray-400 text-sm font-bold uppercase">Monto por persona</p>
                                <p className="text-4xl font-black text-indigo-600">${amountPerPerson.toFixed(2)}</p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col h-80">
                            <span className="text-gray-400 font-bold uppercase text-xs mb-2">Selecciona lo que va a pagar:</span>
                            <div className="flex-grow overflow-y-auto custom-scrollbar border border-gray-100 rounded-xl">
                                {order.map((item, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => toggleItem(idx)}
                                        className={`p-3 border-b border-gray-50 last:border-0 flex justify-between items-center cursor-pointer transition-colors ${selectedItems.includes(idx) ? 'bg-indigo-50' : 'hover:bg-gray-50'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center ${selectedItems.includes(idx) ? 'bg-indigo-500 border-indigo-500' : 'border-gray-300'}`}>
                                                {selectedItems.includes(idx) && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" /></svg>}
                                            </div>
                                            <div>
                                                <p className={`font-black text-sm uppercase ${selectedItems.includes(idx) ? 'text-indigo-900' : 'text-gray-700'}`}>{item.quantity}x {item.name}</p>
                                            </div>
                                        </div>
                                        <span className="font-mono font-bold text-gray-600 text-sm">
                                            ${((item.price + item.selectedModifiers.reduce((a, b) => a + b.price, 0)) * item.quantity).toFixed(2)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-4 flex justify-between items-end border-t border-gray-100 pt-4">
                                <span className="text-gray-400 font-bold uppercase text-xs">Total Seleccionado</span>
                                <span className="text-3xl font-black text-indigo-600">${selectedTotal.toFixed(2)}</span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-4 bg-gray-50 border-t border-gray-100">
                    <button
                        onClick={handleConfirm}
                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl uppercase tracking-widest transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2"
                    >
                        <span>Cobrar Est{mode === 'equal' ? 'a Parte' : 'o'}</span>
                        <span className="bg-white/20 px-2 py-0.5 rounded text-sm">
                            ${(mode === 'equal' ? amountPerPerson : selectedTotal).toFixed(2)}
                        </span>
                    </button>
                    <p className="text-center text-[10px] text-gray-400 font-bold mt-2 uppercase">
                        Esto solo prepara el monto en la pantalla de pago
                    </p>
                </div>

            </div>
        </div>
    );
};

export default SplitBillModal;
