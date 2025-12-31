
import React, { useState } from 'react';

interface VoidReasonModalProps {
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

const VoidReasonModal: React.FC<VoidReasonModalProps> = ({ onClose, onConfirm }) => {
  const [reason, setReason] = useState('');
  const [customReason, setCustomReason] = useState('');

  const predefinedReasons = [
    "Cliente se fue sin pagar",
    "Cortesía de la Casa",
    "Familiar / Amigo",
    "Error de Mesonero (Plato errado)",
    "Calidad del producto / Queja"
  ];

  const handleConfirm = () => {
    const finalReason = reason === 'Otro' ? customReason : reason;
    if (!finalReason.trim()) return;
    onConfirm(finalReason);
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[80] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl border-l-8 border-red-600 p-6 sm:p-8 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-4 mb-6">
            <div className="bg-red-100 p-3 rounded-full">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
            </div>
            <div>
                <h2 className="text-2xl font-bold text-gray-800">Anulación Requerida</h2>
                <p className="text-sm text-gray-600 mt-1">
                    Esta mesa tiene productos <strong>enviados a cocina o servidos</strong>. Para anularla, debes especificar el motivo exacto para auditoría.
                </p>
            </div>
        </div>

        <div className="space-y-3 mb-4">
            {predefinedReasons.map(r => (
                <button
                    key={r}
                    onClick={() => { setReason(r); setCustomReason(''); }}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-all ${reason === r ? 'bg-red-50 border-red-500 text-red-800 font-bold' : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'}`}
                >
                    {r}
                </button>
            ))}
            <button
                onClick={() => setReason('Otro')}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-all ${reason === 'Otro' ? 'bg-red-50 border-red-500 text-red-800 font-bold' : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'}`}
            >
                Otro motivo...
            </button>
        </div>

        {reason === 'Otro' && (
            <textarea
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Especifique el motivo..."
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-red-500 focus:border-red-500 mb-4"
                rows={2}
                autoFocus
            />
        )}

        <div className="flex gap-4 pt-4 border-t border-gray-200 mt-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 font-bold text-gray-800 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={!reason || (reason === 'Otro' && !customReason.trim())}
            className="flex-1 py-3 font-bold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            Confirmar Anulación
          </button>
        </div>
      </div>
    </div>
  );
};

export default VoidReasonModal;
