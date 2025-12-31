
import React, { useState, useEffect } from 'react';
import { AppSettings, WaiterAssignments, StoreProfile, ThemeName, MenuCategory, MenuItem } from '../types';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { db } from '../db';
import MenuManagementModal from './MenuManagementModal';
import PriceIncreaseModal from './PriceIncreaseModal';
import EmployeeManagement from './EmployeeManagement';

interface SettingsScreenProps {
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => void;
  onGoToTables: () => void;
  waiter: string;
  waiterAssignments: WaiterAssignments;
  onSaveAssignments: (waiterName: string, assignedTables: string[]) => void;
  storeProfiles: StoreProfile[];
  onUpdateStoreProfiles: (profiles: StoreProfile[] | ((current: StoreProfile[]) => StoreProfile[])) => void;
  activeTableNumbers: string[];
  onBackupAllSalesData: () => void;
  onConnectPrinter: () => void;
  onDisconnectPrinter: () => void;
  isPrinterConnected: boolean;
  printerName?: string;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
  onDeleteStore: (storeId: string) => void;
  onFactoryReset: () => void;
  onLogout: () => void;
}

const COUNTRY_CODES = [
  { code: '58', label: 'VENEZUELA +58' },
  { code: '1', label: 'USA +1' },
  { code: '57', label: 'COLOMBIA +57' },
  { code: '34', label: 'ESPAÑA +34' }
];

const THEMES: { id: ThemeName; label: string }[] = [
    { id: 'white', label: 'Claro' },
    { id: 'dark', label: 'Oscuro' },
    { id: 'red', label: 'Rojo' },
    { id: 'blue', label: 'Azul' },
    { id: 'green', label: 'Verde' },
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
    };
  });
};

const StoreProfileEditor: React.FC<{
  profile: StoreProfile;
  onUpdate: (updatedProfile: StoreProfile) => void;
  onOpenPriceIncreaseModal: (profile: StoreProfile) => void;
  onRestoreBackup: (profileId: string) => void;
}> = ({ profile, onUpdate, onOpenPriceIncreaseModal, onRestoreBackup }) => {
    const [isMenuModalOpen, setMenuModalOpen] = useState(false);
    const [hasBackup, setHasBackup] = useState(false);

    useEffect(() => {
        const key = `kepos_price_backup_${profile.id}`;
        setHasBackup(!!localStorage.getItem(key));
    }, [profile]);

    const updateKitchenPhone = (number: string) => {
        onUpdate({ ...profile, kitchenWhatsappNumber: number.replace(/\D/g, '') });
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const compressedDataUrl = await compressImage(file, 512);
            onUpdate({ ...profile, logo: compressedDataUrl });
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-6 shadow-sm">
            <div className="space-y-2">
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest">Información Negocio</label>
                <div className="flex items-center gap-3">
                    <div className="relative w-16 h-16 rounded-xl border border-gray-100 bg-gray-50 overflow-hidden group shadow-sm">
                        <img src={profile.logo} alt="Logo" className="w-full h-full object-contain p-1" />
                        <label className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                            <span className="text-white text-[8px] font-bold uppercase">Cambiar</span>
                            <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                        </label>
                    </div>
                    <input 
                        type="text" 
                        value={profile.name} 
                        onChange={(e) => onUpdate({ ...profile, name: e.target.value })} 
                        className="w-full px-4 py-3 font-black text-gray-800 bg-gray-50 border-2 border-transparent focus:bg-white focus:border-orange-500 rounded-xl outline-none transition-all" 
                    />
                </div>
            </div>
            
            <div className="bg-orange-50/50 p-4 rounded-xl border border-orange-100">
                <label className="block text-[10px] font-black text-orange-600 mb-2 uppercase tracking-widest">WhatsApp Cocina</label>
                <input 
                    type="tel" 
                    value={profile.kitchenWhatsappNumber} 
                    onChange={(e) => updateKitchenPhone(e.target.value)} 
                    className="w-full px-4 py-3 bg-white font-black text-lg outline-none border border-gray-200 rounded-lg" 
                    placeholder="Ej: 584120000000" 
                />
            </div>

            <div>
                <label className="block text-[10px] font-black text-gray-400 mb-2 uppercase tracking-widest">Tema Visual</label>
                <select 
                    value={profile.theme || 'white'} 
                    onChange={(e) => onUpdate({ ...profile, theme: e.target.value as ThemeName })} 
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-100 rounded-xl font-bold text-gray-700"
                >
                    {THEMES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
                <button onClick={() => setMenuModalOpen(true)} className="py-4 px-2 text-[10px] font-black uppercase tracking-widest bg-gray-900 text-white rounded-xl shadow-md hover:bg-black transition-all">Gestionar Menú</button>
                <button onClick={() => onOpenPriceIncreaseModal(profile)} className="py-4 px-2 text-[10px] font-black uppercase tracking-widest bg-white border-2 border-gray-100 text-gray-600 rounded-xl hover:bg-gray-50 transition-all">Subir Precios %</button>
            </div>
            
            {hasBackup && (
                <button 
                    onClick={() => onRestoreBackup(profile.id)} 
                    className="w-full py-4 mt-2 text-[10px] font-black uppercase tracking-widest bg-amber-200 text-amber-900 rounded-xl border border-amber-300"
                >
                    DESHACER ÚLTIMO AUMENTO
                </button>
            )}

            {isMenuModalOpen && (
                <MenuManagementModal menu={profile.menu} modifierGroups={profile.modifierGroups} onUpdateMenu={(newMenu) => onUpdate({ ...profile, menu: newMenu })} onUpdateModifierGroups={(newGroups) => onUpdate({ ...profile, modifierGroups: newGroups })} onClose={() => setMenuModalOpen(false)} />
            )}
        </div>
    );
};

const SettingsScreen: React.FC<SettingsScreenProps> = (props) => {
  const { settings: initialSettings, onSaveSettings, storeProfiles, onUpdateStoreProfiles, onBackupAllSalesData, onConnectPrinter, onDisconnectPrinter, isPrinterConnected, printerName, onShowToast, onLogout, waiter } = props;

  const [settings, setSettings] = useState(initialSettings);
  const [priceIncreaseModalStore, setPriceIncreaseModalStore] = useState<StoreProfile | null>(null);
  const [showAdminPin, setShowAdminPin] = useState(false);
  
  const currentEmployee = useLiveQuery(() => db.employees.where('name').equals(waiter).first(), [waiter]);

  const handleSave = () => {
    onSaveSettings(settings);
    onShowToast('Ajustes guardados', 'success');
  };

  const handleUpdateStoreProfile = (updatedProfile: StoreProfile) => {
      onUpdateStoreProfiles(current => current.map(p => p.id === updatedProfile.id ? updatedProfile : p));
  };

  return (
    <div className="max-w-4xl mx-auto h-full overflow-y-auto p-4 sm:p-6 space-y-8 pb-10">
        {currentEmployee?.role === 'admin' && <EmployeeManagement />}

        <section className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-black text-gray-800 mb-6 uppercase tracking-tighter border-b pb-4">Impresora</h2>
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex items-center justify-between">
                <div>
                    <p className={`text-xs font-bold ${isPrinterConnected ? 'text-green-600' : 'text-red-500'}`}>
                        {isPrinterConnected ? `CONECTADO: ${printerName}` : 'DESCONECTADO'}
                    </p>
                </div>
                <button onClick={isPrinterConnected ? onDisconnectPrinter : onConnectPrinter} className={`px-6 py-3 rounded-xl font-black text-xs uppercase shadow-md transition-all active:scale-95 ${isPrinterConnected ? 'bg-red-100 text-red-600' : 'bg-blue-600 text-white'}`}>
                    {isPrinterConnected ? 'Desconectar' : 'Conectar'}
                </button>
            </div>
        </section>

        <section className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-black text-gray-800 mb-6 uppercase tracking-tighter border-b pb-4">Perfil del Negocio</h2>
            {storeProfiles.length > 0 && (
                <StoreProfileEditor 
                    profile={storeProfiles[0]} 
                    onUpdate={handleUpdateStoreProfile} 
                    onOpenPriceIncreaseModal={setPriceIncreaseModalStore} 
                    onRestoreBackup={(id) => {
                        const backup = localStorage.getItem(`kepos_price_backup_${id}`);
                        if (backup) {
                            handleUpdateStoreProfile(JSON.parse(backup));
                            onShowToast('Precios restaurados.', 'success');
                        }
                    }}
                />
            )}
        </section>

        <section className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-black text-gray-800 mb-6 uppercase tracking-tighter border-b pb-4">Seguridad y Datos</h2>
            <div className="space-y-6">
                <div className="p-4 bg-red-50 rounded-2xl border border-red-100 text-center">
                    <label className="block text-[10px] font-black text-red-600 uppercase tracking-widest mb-2">PIN Maestro (Ajustes)</label>
                    <input type={showAdminPin ? 'text' : 'password'} value={settings.adminPin} onChange={e => setSettings({...settings, adminPin: e.target.value.replace(/\D/g, '')})} className="w-full text-center text-3xl font-black tracking-[0.5em] bg-white border-2 border-red-200 rounded-xl py-3" maxLength={4} />
                    <button onClick={() => setShowAdminPin(!showAdminPin)} className="w-full mt-2 text-[9px] font-black text-red-400 uppercase">{showAdminPin ? 'Ocultar' : 'Ver PIN'}</button>
                </div>
                
                <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100 text-center">
                    <h3 className="text-sm font-black text-blue-800 uppercase tracking-widest mb-2">Mantenimiento del Sistema</h3>
                    <p className="text-xs text-blue-700 font-medium mb-4">
                        Esta acción descargará un respaldo de todas las ventas y luego limpiará la memoria operativa para mantener la aplicación rápida.
                    </p>
                    <button onClick={onBackupAllSalesData} className="py-4 px-8 bg-blue-600 text-white font-bold uppercase text-xs tracking-widest rounded-xl shadow-lg">
                        ⚙️ Realizar Mantenimiento
                    </button>
                </div>
                
                <button onClick={() => confirm('¿Cerrar sesión?') && onLogout()} className="w-full py-4 border-2 border-gray-100 text-gray-400 font-black uppercase text-xs tracking-widest rounded-xl hover:bg-gray-50 transition-all">Cerrar Sesión de Usuario</button>
            </div>
        </section>

        <div className="pt-6 border-t border-gray-200">
            <button onClick={handleSave} className="w-full py-5 bg-red-600 text-white font-black rounded-2xl shadow-xl hover:bg-red-700 uppercase tracking-widest active:scale-95 transition-all">Guardar Ajustes</button>
        </div>

        {priceIncreaseModalStore && (
            <PriceIncreaseModal 
                storeProfile={priceIncreaseModalStore} 
                onClose={() => setPriceIncreaseModalStore(null)} 
                onConfirm={(perc, cat) => {
                    const updatedProfile = JSON.parse(JSON.stringify(priceIncreaseModalStore));
                    updatedProfile.menu.forEach((category: MenuCategory) => {
                        if (cat === 'all' || category.title === cat) {
                            category.items.forEach((item: MenuItem) => {
                                item.price = parseFloat((item.price * (1 + perc / 100)).toFixed(2));
                                if (item.sizes) item.sizes.forEach((s: any) => s.price = parseFloat((s.price * (1 + perc / 100)).toFixed(2)));
                            });
                        }
                    });
                    handleUpdateStoreProfile(updatedProfile);
                    onShowToast('Precios actualizados.', 'success');
                    setPriceIncreaseModalStore(null);
                }} 
            />
        )}
    </div>
  );
};

export default SettingsScreen;