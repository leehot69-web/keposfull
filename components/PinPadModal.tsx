
import React, { useState } from 'react';

interface PinPadModalProps {
  visible: boolean;
  onSubmit: (pin: string) => void;
  onClose: () => void;
  userName: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// PIN PAD MODAL - DISEÑO 2025 CON GLASSMORPHISM
// ═══════════════════════════════════════════════════════════════════════════
const PinPadModal: React.FC<PinPadModalProps> = ({ visible, onSubmit, onClose, userName }) => {
  const [enteredPin, setEnteredPin] = useState('');

  if (!visible) return null;

  const handlePress = (num: string) => {
    if (enteredPin.length < 4) {
      const newPin = enteredPin + num;
      setEnteredPin(newPin);
      if (newPin.length === 4) {
        setTimeout(() => {
          onSubmit(newPin);
          setEnteredPin('');
        }, 200);
      }
    }
  };

  const handleDelete = () => {
    setEnteredPin(enteredPin.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="bg-white/95 backdrop-blur-xl rounded-[3rem] shadow-2xl w-full max-w-sm p-10 flex flex-col items-center border border-white/20 animate-slideUp">
        {/* Header */}
        <div className="w-16 h-16 mb-6 bg-gradient-to-br from-orange-500 to-amber-500 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-200/50">
          <span className="text-3xl">🔐</span>
        </div>
        <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-1">Ingresar PIN</h2>
        <p className="text-sm font-bold text-slate-400 mb-8 uppercase tracking-widest">{userName}</p>

        {/* PIN Dots */}
        <div className="flex gap-5 mb-10">
          {[0, 1, 2, 3].map(i => (
            <div
              key={i}
              className={`
                  w-5 h-5 rounded-full transition-all duration-300 
                  ${enteredPin.length > i
                  ? 'bg-gradient-to-br from-orange-500 to-amber-500 scale-125 shadow-lg shadow-orange-300/50'
                  : 'border-2 border-slate-200 bg-slate-50'
                }
                `}
            />
          ))}
        </div>

        {/* Number Pad */}
        <div className="grid grid-cols-3 gap-4 w-full">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
            <button
              key={num}
              onClick={() => handlePress(num.toString())}
              className="
                aspect-square rounded-2xl 
                bg-white border-2 border-slate-100
                text-3xl font-black text-slate-700 
                hover:bg-orange-50 hover:border-orange-200 hover:text-orange-600 
                active:scale-90 transition-all duration-200
                shadow-sm hover:shadow-md
              "
            >
              {num}
            </button>
          ))}

          {/* Close Button */}
          <button
            onClick={onClose}
            className="
              aspect-square rounded-2xl 
              bg-red-50 border-2 border-red-100
              text-xs font-black text-red-500 
              hover:bg-red-100 hover:border-red-200
              active:scale-95 transition-all duration-200
              uppercase tracking-wide
            "
          >
            ✕
          </button>

          {/* Zero */}
          <button
            onClick={() => handlePress('0')}
            className="
              aspect-square rounded-2xl 
              bg-white border-2 border-slate-100
              text-3xl font-black text-slate-700 
              hover:bg-orange-50 hover:border-orange-200 hover:text-orange-600 
              active:scale-90 transition-all duration-200
              shadow-sm hover:shadow-md
            "
          >
            0
          </button>

          {/* Delete Button */}
          <button
            onClick={handleDelete}
            className="
              aspect-square rounded-2xl 
              bg-slate-100 border-2 border-slate-200
              text-slate-500 
              hover:bg-slate-200 hover:text-slate-700
              active:scale-95 transition-all duration-200
              flex items-center justify-center
            "
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PinPadModal;
