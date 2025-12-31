import React, { useState } from 'react';

interface OpeningModalProps {
  onOpenRegister: (amount: number) => void;
  // Added onClose property to fix type error in appp.tsx
  onClose: () => void;
  waiterName: string;
}

// Added onClose to destructured props
const OpeningModal: React.FC<OpeningModalProps> = ({ onOpenRegister, onClose, waiterName }) => {
  const [amount, setAmount] = useState<string>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amount);
    // Permitir 0 explícitamente
    if (amount === '' || isNaN(val) || val < 0) return;
    onOpenRegister(val);
  };

  const blockInvalidChar = (e: React.KeyboardEvent) => {
    if (['e', 'E', '+', '-'].includes(e.key)) {
        e.preventDefault();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/90 flex items-center justify-center z-[300] p-4 backdrop-blur-sm"
      aria-modal="true"
      role="dialog"
    >
      <div className="bg-white rounded-[1.5rem] shadow-2xl w-full max-w-sm overflow-hidden animate-slideUp font-sans">
        
        {/* Cabecera Verde */}
        <div className="bg-[#22c55e] p-8 text-white text-center relative">
            <div className="w-16 h-16 border-2 border-white/30 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm shadow-lg">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
            </div>
            <h2 className="text-2xl font-black uppercase tracking-tighter mb-1 drop-shadow-md">Apertura de Caja</h2>
            <p className="text-white/90 text-xs font-bold uppercase tracking-widest">¡Hola, {waiterName}! Empecemos el día.</p>
        </div>
        
        <div className="p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="text-center">
                    <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-3">
                        ¿Con cuánto dinero (base) inicias hoy?
                    </label>
                    
                    <div className="relative group">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl text-gray-400 font-bold group-focus-within:text-[#22c55e] transition-colors">$</span>
                        <input
                            type="number"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="w-full pl-10 pr-4 py-4 text-4xl font-black text-center text-gray-800 bg-gray-50 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-green-100 focus:border-[#22c55e] outline-none transition-all placeholder:text-gray-300"
                            placeholder="0.00"
                            step="0.01"
                            min="0"
                            autoFocus
                            required
                            onKeyDown={blockInvalidChar}
                        />
                    </div>
                    <p className="text-[10px] text-gray-400 mt-3 font-medium">
                        Ingresa <span className="font-bold text-gray-600">0</span> si la caja inicia vacía.
                    </p>
                </div>

                <div className="flex flex-col gap-3">
                  <button
                      type="submit"
                      disabled={amount === '' || parseFloat(amount) < 0}
                      className={`w-full py-4 rounded-xl font-black text-sm uppercase tracking-[0.2em] shadow-lg transition-all transform active:scale-95 ${
                          (amount !== '' && parseFloat(amount) >= 0) 
                          ? 'bg-[#22c55e] hover:bg-[#16a34a] text-white shadow-green-200' 
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                      }`}
                  >
                      ABRIR TURNO
                  </button>
                  {/* Added onClose button to match the root component and resolve type error */}
                  <button
                      type="button"
                      onClick={onClose}
                      className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-400 font-bold rounded-xl uppercase text-[10px] tracking-widest transition-all"
                  >
                      Cerrar sin abrir
                  </button>
                </div>
            </form>
        </div>
      </div>
    </div>
  );
};

export default OpeningModal;