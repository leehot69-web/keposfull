
import React, { useState } from 'react';

interface CashInjectionModalProps {
  onClose: () => void;
  onSave: (amount: number, description: string) => void;
}

const CashInjectionModal: React.FC<CashInjectionModalProps> = ({ onClose, onSave }) => {
  const [amount, setAmount] = useState<number>(0);
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0 || !description.trim()) return;
    onSave(amount, description);
    onClose();
  };

  const blockInvalidChar = (e: React.KeyboardEvent) => {
    if (['e', 'E', '+', '-'].includes(e.key)) {
        e.preventDefault();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[80] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-md flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-emerald-50 p-6 rounded-t-2xl border-b border-emerald-100">
            <h2 className="text-2xl font-bold text-emerald-900 flex items-center gap-2">
                <span>💵</span> Ingreso de Efectivo
            </h2>
            <p className="text-emerald-700 text-sm mt-1">
                Dinero para cambio o fondo de caja (No es venta).
            </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Monto a Ingresar ($)</label>
                <input 
                    type="number" 
                    value={amount || ''}
                    onChange={(e) => setAmount(parseFloat(e.target.value))}
                    className="w-full p-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-2xl font-black text-gray-900 bg-white"
                    placeholder="0.00"
                    step="0.01"
                    autoFocus
                    required
                    onKeyDown={blockInvalidChar}
                />
            </div>

            <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Motivo / Descripción</label>
                <input 
                    type="text" 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-400 outline-none bg-white text-gray-900"
                    placeholder="Ej: Cambio traído del banco, Sencillo..."
                    required
                />
            </div>

            <div className="flex gap-3 pt-4">
                <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-3 font-bold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    className="flex-1 py-3 font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 shadow-lg transition-colors"
                >
                    Registrar Ingreso
                </button>
            </div>
        </form>
      </div>
    </div>
  );
};

export default CashInjectionModal;
