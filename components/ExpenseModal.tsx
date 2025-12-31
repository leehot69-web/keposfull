
import React, { useState } from 'react';
import { ExpenseRecord } from '../types';

interface ExpenseModalProps {
  onClose: () => void;
  onSave: (expense: { amount: number; description: string; category: ExpenseRecord['category'] }) => void;
}

const ExpenseModal: React.FC<ExpenseModalProps> = ({ onClose, onSave }) => {
  const [amount, setAmount] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ExpenseRecord['category']>('Insumos');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0 || !description.trim()) return;
    onSave({ amount, description, category });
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
        <div className="bg-red-50 p-6 rounded-t-2xl border-b border-red-100">
            <h2 className="text-2xl font-bold text-red-900 flex items-center gap-2">
                <span>💸</span> Registrar Gasto
            </h2>
            <p className="text-red-700 text-sm mt-1">Salida de efectivo de la caja.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Monto ($)</label>
                <input 
                    type="number" 
                    value={amount || ''}
                    onChange={(e) => setAmount(parseFloat(e.target.value))}
                    className="w-full p-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 outline-none text-2xl font-black text-gray-900 bg-white"
                    placeholder="0.00"
                    step="0.01"
                    autoFocus
                    required
                    onKeyDown={blockInvalidChar}
                />
            </div>

            <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Descripción</label>
                <input 
                    type="text" 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-400 outline-none bg-white text-gray-900"
                    placeholder="Ej: Compra de Hielo, Pago Proveedor..."
                    required
                />
            </div>

            <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Categoría</label>
                <select 
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-400 outline-none bg-white text-gray-900"
                >
                    <option value="Insumos">🛒 Insumos / Compras</option>
                    <option value="Proveedores">🚛 Proveedores</option>
                    <option value="Servicios">💡 Servicios</option>
                    <option value="Personal">👷 Personal / Adelantos</option>
                    <option value="Otros">📦 Otros</option>
                </select>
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
                    className="flex-1 py-3 font-bold text-white bg-red-600 rounded-xl hover:bg-red-700 shadow-lg transition-colors"
                >
                    Registrar Salida
                </button>
            </div>
        </form>
      </div>
    </div>
  );
};

export default ExpenseModal;
