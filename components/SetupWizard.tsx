
import React, { useState } from 'react';

interface SetupWizardProps {
  onSelectDemo: () => void;
  onSelectFreshStart: (name: string, logo: string | null, phone: string) => void;
}

const COUNTRY_CODES = [
  { code: '58', label: '🇻🇪 +58' },
  { code: '1', label: '🇺🇸 +1' },
  { code: '57', label: '🇨🇴 +57' },
  { code: '34', label: '🇪🇸 +34' },
  { code: '56', label: '🇨🇱 +56' },
  { code: '54', label: '🇦🇷 +54' },
  { code: '51', label: '🇵🇪 +51' },
  { code: '593', label: '🇪🇨 +593' },
  { code: '507', label: '🇵🇦 +507' },
  { code: '52', label: '🇲🇽 +52' },
];

const compressImage = (file: File, maxSize: number): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height) { if (width > maxSize) { height *= maxSize / width; width = maxSize; } }
        else { if (height > maxSize) { width *= maxSize / height; height = maxSize; } }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = (e) => reject(e);
    };
    reader.onerror = (e) => reject(e);
  });
};

const SetupWizard: React.FC<SetupWizardProps> = ({ onSelectDemo, onSelectFreshStart }) => {
  const [step, setStep] = useState<'choice' | 'form'>('choice');
  const [businessName, setBusinessName] = useState('');
  const [businessLogo, setBusinessLogo] = useState<string | null>(null);
  const [phoneCode, setPhoneCode] = useState('58');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressed = await compressImage(file, 256);
        setBusinessLogo(compressed);
      } catch (e) {
        alert('Error al procesar la imagen');
      }
    }
  };

  const handleFreshSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim() || isSubmitting) return;
    
    setIsSubmitting(true);
    try {
        const fullPhone = phoneNumber.trim() ? `${phoneCode}${phoneNumber.replace(/\D/g, '')}` : '';
        await onSelectFreshStart(businessName.trim(), businessLogo, fullPhone);
    } catch (error) {
        console.error("Error creating store:", error);
        alert("Hubo un problema al crear la tienda. Por favor intente de nuevo.");
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-50 flex flex-col items-center justify-center z-[300] p-4 overflow-y-auto">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 bg-white rounded-[2.5rem] shadow-2xl overflow-hidden min-h-[600px]">
        
        {/* Left Side: Branding */}
        <div className="bg-gray-900 p-8 flex flex-col justify-between text-white relative overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
            <div className="z-10">
                <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mb-6 backdrop-blur-md border border-white/20">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                </div>
                <h1 className="text-4xl font-black uppercase tracking-tighter mb-4">Bienvenido a KePos</h1>
                <p className="text-gray-400 font-medium text-lg leading-relaxed">
                    Tu nuevo sistema de punto de venta profesional. Gestiona pedidos, cocina y delivery en un solo lugar.
                </p>
            </div>
            <div className="z-10 text-xs text-gray-500 font-mono uppercase tracking-widest mt-12">
                Configuración Inicial v1.0
            </div>
        </div>

        {/* Right Side: Content */}
        <div className="p-8 flex flex-col justify-center">
            {step === 'choice' ? (
                <div className="space-y-6 animate-fadeIn">
                    <div className="text-center md:text-left">
                        <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tight">¿Cómo quieres empezar?</h2>
                        <p className="text-gray-500 text-sm mt-2">Elige una opción para configurar tu base de datos.</p>
                    </div>

                    <button 
                        onClick={onSelectDemo}
                        className="w-full group relative p-6 bg-orange-50 border-2 border-orange-100 rounded-2xl text-left hover:border-orange-400 transition-all hover:shadow-lg active:scale-95"
                    >
                        <div className="absolute top-4 right-4 bg-orange-200 text-orange-800 text-[9px] font-black px-2 py-1 rounded uppercase tracking-widest">Recomendado para probar</div>
                        <span className="text-3xl mb-2 block">🍔</span>
                        <h3 className="text-lg font-black text-gray-900 uppercase">Cargar Demo (Restaurante)</h3>
                        <p className="text-xs text-gray-500 mt-1 font-medium">Incluye menú de ejemplo (Hamburguesas, Pizzas) para que veas cómo funciona el sistema.</p>
                    </button>

                    <div className="relative flex py-2 items-center">
                        <div className="flex-grow border-t border-gray-200"></div>
                        <span className="flex-shrink-0 mx-4 text-gray-300 text-xs font-bold uppercase">O</span>
                        <div className="flex-grow border-t border-gray-200"></div>
                    </div>

                    <button 
                        onClick={() => setStep('form')}
                        className="w-full p-6 bg-white border-2 border-gray-200 rounded-2xl text-left hover:border-blue-500 hover:bg-blue-50 transition-all hover:shadow-lg active:scale-95"
                    >
                        <span className="text-3xl mb-2 block">🚀</span>
                        <h3 className="text-lg font-black text-gray-900 uppercase">Nueva Tienda</h3>
                        <p className="text-xs text-gray-500 mt-1 font-medium">Empieza desde cero. Sube tu logo y agrega tus propios productos uno por uno.</p>
                    </button>
                </div>
            ) : (
                <form onSubmit={handleFreshSubmit} className="space-y-5 animate-slideUp">
                    <div>
                        <button type="button" onClick={() => setStep('choice')} className="text-xs font-bold text-gray-400 hover:text-gray-600 mb-4 flex items-center gap-1">
                            ← Volver atrás
                        </button>
                        <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tight">Datos del Negocio</h2>
                    </div>

                    <div>
                        <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Nombre del Local</label>
                        <input 
                            type="text" 
                            className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold text-gray-800 outline-none focus:border-blue-500 focus:bg-white transition-all"
                            placeholder="Ej: Pizzería El Buen Sabor"
                            value={businessName}
                            onChange={e => setBusinessName(e.target.value)}
                            autoFocus
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Logo (Opcional)</label>
                        <div className="flex items-center gap-4">
                            <label className="flex-grow cursor-pointer p-3 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center gap-2 hover:bg-gray-50 text-gray-500 font-bold text-xs h-16">
                                {businessLogo ? '✅ Imagen Cargada' : '📂 Toca para subir imagen'}
                                <input type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                            </label>
                            {businessLogo && <img src={businessLogo} className="w-16 h-16 object-contain rounded-xl border border-gray-200 bg-white p-1" />}
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1">WhatsApp Cocina (Opcional)</label>
                        <div className="flex gap-2">
                            <select value={phoneCode} onChange={e => setPhoneCode(e.target.value)} className="w-24 p-3 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold text-sm">
                                {COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                            </select>
                            <input 
                                type="tel" 
                                className="flex-grow p-3 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold text-gray-800 outline-none focus:border-green-500 transition-all"
                                placeholder="4121234567"
                                value={phoneNumber}
                                onChange={e => setPhoneNumber(e.target.value)}
                            />
                        </div>
                    </div>

                    <button 
                        type="submit"
                        disabled={!businessName.trim() || isSubmitting}
                        className="w-full py-4 bg-gray-900 text-white font-black rounded-xl uppercase tracking-widest shadow-lg hover:bg-black transition-all active:scale-95 disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                        {isSubmitting ? 'Guardando...' : 'Comenzar Ahora'}
                    </button>
                </form>
            )}
        </div>
      </div>
    </div>
  );
};

export default SetupWizard;
