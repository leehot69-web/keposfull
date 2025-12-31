
import React, { useState } from 'react';

interface InitialSetupModalProps {
  onSave: (name: string, logo: string | null, whatsappNumber: string) => void;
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
      if (!event.target?.result) {
        return reject(new Error("FileReader did not return a result."));
      }
      const img = new Image();
      img.src = event.target.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        if (width > height) {
          if (width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width *= maxSize / height;
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Could not get canvas context'));
        }
        ctx.drawImage(img, 0, 0, width, height);
        
        // Use JPEG for better compression, with a quality setting of 70%.
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7); 
        resolve(dataUrl);
      };
      img.onerror = error => reject(error);
    };
    reader.onerror = error => reject(error);
  });
};

const InitialSetupModal: React.FC<InitialSetupModalProps> = ({ onSave }) => {
  const [businessName, setBusinessName] = useState('');
  const [businessLogo, setBusinessLogo] = useState<string | null>(null);
  
  // Phone State
  const [countryCode, setCountryCode] = useState('58');
  const [localNumber, setLocalNumber] = useState('');

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressedLogo = await compressImage(file, 256); // Smaller size for logos
        setBusinessLogo(compressedLogo);
      } catch (error) {
        console.error("Error compressing logo:", error);
        alert("Hubo un error al procesar la imagen del logo. Por favor, intente con otra imagen.");
      }
    }
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      // Only allow numbers
      const val = e.target.value.replace(/[^0-9]/g, '');
      setLocalNumber(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Allow empty number
    const fullNumber = localNumber.trim() ? `${countryCode}${localNumber}` : '';
    if (businessName.trim()) {
      onSave(businessName.trim(), businessLogo, fullNumber);
    }
  };

  const isFormValid = businessName.trim() !== '';

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-4"
      aria-modal="true"
      role="dialog"
    >
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-2xl shadow-2xl border border-gray-200">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[var(--brand-color)]">Configuración Inicial</h1>
          <p className="mt-2 text-gray-500">Personaliza la aplicación para tu negocio.</p>
        </div>
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="business-name" className="block text-sm font-medium text-gray-700">
              Nombre del Negocio
            </label>
            <input
              id="business-name"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-4 py-3 mt-1 text-gray-900 bg-gray-50 border border-gray-300 rounded-lg focus:ring-[var(--brand-color)] focus:border-[var(--brand-color)]"
              placeholder="Ej: Restaurante Sabor Oriental"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Logo del Negocio (Opcional)
            </label>
            <div className="mt-2 flex items-center gap-4">
              <label
                htmlFor="logo-upload"
                className="cursor-pointer w-full text-center px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg hover:bg-gray-100"
              >
                {businessLogo ? 'Cambiar Imagen' : 'Seleccionar Imagen'}
              </label>
              <input
                id="logo-upload"
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="hidden"
              />
               {businessLogo && (
                <img
                  src={businessLogo}
                  alt="Vista previa del logo"
                  className="w-16 h-16 rounded-lg object-cover bg-white p-1 border"
                />
              )}
            </div>
          </div>

          <div>
            <label htmlFor="whatsapp-number" className="block text-sm font-medium text-gray-700">
              WhatsApp de Cocina (Opcional)
            </label>
            <div className="flex mt-1">
                <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="px-3 py-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg text-gray-700 font-bold focus:outline-none focus:ring-0 w-28"
                >
                    {COUNTRY_CODES.map(c => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                </select>
                <input
                    id="whatsapp-number"
                    type="tel"
                    inputMode="numeric"
                    value={localNumber}
                    onChange={handleNumberChange}
                    className="w-full px-4 py-3 text-gray-900 bg-white border border-gray-300 rounded-r-lg focus:ring-[var(--brand-color)] focus:border-[var(--brand-color)]"
                    placeholder="4121234567"
                />
            </div>
            <p className="mt-2 text-xs text-gray-500">
              Déjalo vacío si usarás comanda impresa o verbal.
            </p>
          </div>
          
          <div className="text-center p-3 bg-gray-50 border border-gray-200 rounded-lg">
            <p className="text-sm text-gray-600">
              Comenzarás con <strong>5 mesas</strong> por defecto. Puedes agregar más y personalizar las asignaciones en <strong>Ajustes</strong>.
            </p>
          </div>

          <button
            type="submit"
            disabled={!isFormValid}
            className="w-full py-3 font-bold text-white bg-[var(--brand-color)] rounded-lg hover:bg-[var(--brand-color-dark)] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-[var(--brand-color)] transition duration-300 transform hover:scale-105 shadow-lg shadow-[var(--brand-shadow-color)] hover:shadow-xl disabled:bg-gray-400 disabled:cursor-not-allowed disabled:shadow-none disabled:transform-none"
          >
            Guardar y Empezar
          </button>
        </form>
      </div>
    </div>
  );
};

export default InitialSetupModal;
