import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AppSettings, WaiterAssignments, StoreProfile, ThemeName, ModifierGroup, MenuCategory, MenuItem } from '../types';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { db } from '../db';
import AssignTablesModal from './AssignTablesModal';
import MenuManagementModal from './MenuManagementModal';
import PriceIncreaseModal from './PriceIncreaseModal';
import EmployeeManagement from './EmployeeManagement';
import { downloadMenuTemplate, parseMenuCSV } from '../utils/csvHelper';

// Declare Leaflet global type
declare const L: any;

interface SettingsScreenProps {
    settings: AppSettings;
    onSaveSettings: (settings: AppSettings) => void;
    onGoToTables: () => void;
    waiter: string;
    waiterAssignments: WaiterAssignments;
    onSaveAssignments: (waiterName: string, assignedTables: string[]) => void;
    storeProfiles: StoreProfile[];
    onUpdateStoreProfiles: (profiles: StoreProfile[]) => void;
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
    onTestPrint: () => void;
}

const StoreProfileEditor: React.FC<{
    profile: StoreProfile;
    onUpdate: (updatedProfile: StoreProfile) => void;
    onDelete: (id: string) => void;
    onOpenPriceIncreaseModal: (profile: StoreProfile) => void;
    onSyncPrices: (profile: StoreProfile) => void;
    onRestoreBackup: (profileId: string) => void;
    onShowToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}> = ({ profile, onUpdate, onDelete, onOpenPriceIncreaseModal, onRestoreBackup, onShowToast }) => {
    const [isMenuModalOpen, setMenuModalOpen] = useState(false);
    const [detectingLocation, setDetectingLocation] = useState(false);
    const [hasBackup, setHasBackup] = useState(false);

    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapInstanceRef = useRef<any>(null);
    const markerRef = useRef<any>(null);

    const COUNTRY_CODES = [
        { code: '58', label: 'VENEZUELA +58' },
        { code: '1', label: 'USA +1' },
        { code: '57', label: 'COLOMBIA +57' },
        { code: '34', label: 'ESPAÑA +34' }
    ];

    const parsePhone = (fullNumber: string) => {
        if (!fullNumber) return { code: '58', number: '' };
        for (const c of COUNTRY_CODES) {
            if (fullNumber.startsWith(c.code)) return { code: c.code, number: fullNumber.slice(c.code.length) };
        }
        return { code: '58', number: fullNumber };
    };

    const initialPhone = useMemo(() => parsePhone(profile.kitchenWhatsappNumber), [profile.kitchenWhatsappNumber]);
    const [phoneCode, setPhoneCode] = useState(initialPhone.code);
    const [phoneNumber, setPhoneNumber] = useState(initialPhone.number);

    const [latStr, setLatStr] = useState(String(profile.coordinates?.lat || ''));
    const [lngStr, setLngStr] = useState(String(profile.coordinates?.lng || ''));

    useEffect(() => {
        setLatStr(String(profile.coordinates?.lat || ''));
        setLngStr(String(profile.coordinates?.lng || ''));
        if (markerRef.current && profile.coordinates) {
            markerRef.current.setLatLng([profile.coordinates.lat, profile.coordinates.lng]);
            if (mapInstanceRef.current) mapInstanceRef.current.setView([profile.coordinates.lat, profile.coordinates.lng]);
        }
    }, [profile.coordinates]);

    useEffect(() => {
        const key = `kepos_price_backup_${profile.id}`;
        setHasBackup(!!localStorage.getItem(key));
    }, [profile]);

    useEffect(() => {
        if (mapContainerRef.current && typeof L !== 'undefined') {
            // QUIRÚRGICO: Limpieza estricta para evitar "Map container being reused"
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }

            const initialLat = profile.coordinates?.lat || 10.4806;
            const initialLng = profile.coordinates?.lng || -66.9036;

            const map = L.map(mapContainerRef.current).setView([initialLat, initialLng], 15);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);

            const storeIcon = L.divIcon({
                html: `<div style="background-color: #FF6B00; color: white; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3px solid white; box-shadow: 0 3px 6px rgba(0,0,0,0.3); font-size: 16px;">🏪</div>`,
                className: '', iconSize: [32, 32], iconAnchor: [16, 16]
            });

            const marker = L.marker([initialLat, initialLng], { icon: storeIcon, draggable: true }).addTo(map);
            markerRef.current = marker;

            const updateCoordsFromMarker = () => {
                const pos = marker.getLatLng();
                const newCoords = { lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) };
                onUpdate({ ...profile, coordinates: newCoords });
            };

            marker.on('dragend', updateCoordsFromMarker);
            map.on('click', (e: any) => { marker.setLatLng(e.latlng); updateCoordsFromMarker(); });
            mapInstanceRef.current = map;
            setTimeout(() => map.invalidateSize(), 200);
        }
        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
    }, []);

    const handlePhoneChange = (code: string, number: string) => {
        const cleanedNumber = number.replace(/[^0-9]/g, '');
        setPhoneCode(code);
        setPhoneNumber(cleanedNumber);
        const full = cleanedNumber ? `${code}${cleanedNumber}` : '';
        onUpdate({ ...profile, kitchenWhatsappNumber: full });
    };

    const handleCoordChange = (coord: 'lat' | 'lng', value: string) => {
        if (/^-?\d*\.?\d*$/.test(value)) {
            if (coord === 'lat') setLatStr(value); else setLngStr(value);
            const numValue = parseFloat(value);
            if (!isNaN(numValue)) {
                const newCoords = {
                    lat: coord === 'lat' ? numValue : (profile.coordinates?.lat || 0),
                    lng: coord === 'lng' ? numValue : (profile.coordinates?.lng || 0)
                };
                onUpdate({ ...profile, coordinates: newCoords });
            }
        }
    };

    const handleDetectLocation = () => {
        setDetectingLocation(true);
        if (!('geolocation' in navigator)) { onShowToast('GPS no soportado', 'error'); setDetectingLocation(false); return; }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const newCoords = { lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) };
                onUpdate({ ...profile, coordinates: newCoords });
                setLatStr(String(newCoords.lat)); setLngStr(String(newCoords.lng));
                if (markerRef.current && mapInstanceRef.current) {
                    markerRef.current.setLatLng([newCoords.lat, newCoords.lng]);
                    mapInstanceRef.current.setView([newCoords.lat, newCoords.lng], 16);
                }
                setDetectingLocation(false); onShowToast('Ubicación detectada', 'success');
            },
            () => { onShowToast('Error al detectar ubicación', 'error'); setDetectingLocation(false); },
            { enableHighAccuracy: true }
        );
    };

    const THEMES: { id: ThemeName; label: string }[] = [
        { id: 'white', label: 'Claro (Default)' },
        { id: 'dark', label: 'Oscuro' },
        { id: 'red', label: 'Rojo Pasión' },
        { id: 'blue', label: 'Azul Corporativo' },
        { id: 'green', label: 'Verde Fresco' },
        { id: 'marine', label: 'Marino' },
        { id: 'margarita', label: 'Margarita' },
    ];

    return (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-6 shadow-sm">
            <div className="space-y-2">
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest">Nombre y Logo</label>
                <div className="flex items-center gap-3">
                    <div className="relative w-20 h-20 rounded-2xl border-2 border-gray-100 bg-white overflow-hidden flex-shrink-0 group shadow-sm">
                        <img src={profile.logo} alt="Logo" className="w-full h-full object-contain p-1" />
                        <label className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity backdrop-blur-sm">
                            <span className="text-white text-[9px] font-bold uppercase text-center leading-tight">Cambiar<br />Imagen</span>
                            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    const reader = new FileReader();
                                    reader.readAsDataURL(file);
                                    reader.onload = (ev) => onUpdate({ ...profile, logo: ev.target?.result as string });
                                }
                            }} />
                        </label>
                    </div>
                    <input type="text" value={profile.name} onChange={(e) => onUpdate({ ...profile, name: e.target.value })} className="w-full px-4 py-4 text-xl font-black text-gray-800 bg-gray-50 border-2 border-transparent focus:bg-white focus:border-orange-500 rounded-2xl outline-none" placeholder="Nombre Comercial" />
                </div>
            </div>

            <div className="bg-orange-50/50 p-4 rounded-2xl border border-orange-100">
                <label className="block text-[10px] font-black text-orange-600 mb-2 uppercase tracking-widest flex items-center gap-2">WhatsApp Cocina</label>
                <div className="flex w-full shadow-sm rounded-xl overflow-hidden bg-white border border-gray-200">
                    <select value={phoneCode} onChange={(e) => handlePhoneChange(e.target.value, phoneNumber)} className="px-3 py-4 bg-gray-50 border-r border-gray-200 text-sm font-bold text-gray-700 w-32 outline-none cursor-pointer">
                        {COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                    </select>
                    <input type="tel" value={phoneNumber} onChange={(e) => handlePhoneChange(phoneCode, e.target.value)} className="flex-1 px-5 py-4 bg-white font-black text-lg text-gray-900 outline-none w-full" placeholder="Sin número" />
                </div>
            </div>

            <div className="bg-blue-50 border border-blue-100 p-4 rounded-2xl space-y-4">
                <label className="block text-[10px] font-black text-blue-600 uppercase tracking-widest flex items-center justify-between">📍 Ubicación Tienda</label>
                <div className="relative w-full h-64 bg-gray-100 rounded-2xl overflow-hidden border-2 border-blue-200 shadow-inner z-10">
                    <div ref={mapContainerRef} className="w-full h-full"></div>
                </div>
                <div className="flex gap-2">
                    <div className="w-1/2">
                        <label className="block text-[8px] font-bold text-gray-400 uppercase mb-1">Latitud</label>
                        <input type="text" inputMode="decimal" value={latStr} onChange={(e) => handleCoordChange('lat', e.target.value)} className="w-full p-3 rounded-xl border border-blue-100 text-xs font-bold bg-white text-slate-900" placeholder="Latitud" />
                    </div>
                    <div className="w-1/2">
                        <label className="block text-[8px] font-bold text-gray-400 uppercase mb-1">Longitud</label>
                        <input type="text" inputMode="decimal" value={lngStr} onChange={(e) => handleCoordChange('lng', e.target.value)} className="w-full p-3 rounded-xl border border-blue-100 text-xs font-bold bg-white text-slate-900" placeholder="Longitud" />
                    </div>
                </div>
                <button onClick={handleDetectLocation} disabled={detectingLocation} className="w-full py-3 bg-white text-blue-600 font-bold text-xs rounded-xl border border-blue-200 hover:bg-blue-50 transition-colors">🛰️ GPS Actual</button>
            </div>

            <div>
                <label className="block text-[10px] font-black text-gray-400 mb-2 uppercase tracking-widest">Tema Visual</label>
                <select value={profile.theme || 'white'} onChange={(e) => onUpdate({ ...profile, theme: e.target.value as ThemeName })} className="w-full px-5 py-4 bg-gray-50 border-2 border-gray-100 rounded-2xl font-bold text-gray-700">
                    {THEMES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
                <button onClick={() => setMenuModalOpen(true)} className="py-4 px-2 text-[10px] font-black uppercase tracking-widest bg-gray-900 text-white rounded-xl flex items-center justify-center gap-2">
                    <span>🍔</span> Gestionar Menú
                </button>
                <button onClick={() => onOpenPriceIncreaseModal(profile)} className="py-4 px-2 text-[10px] font-black uppercase tracking-widest bg-white border-2 border-gray-100 text-gray-600 rounded-xl flex items-center justify-center gap-2">
                    <span>📈</span> Precios %
                </button>
            </div>

            {/* 🆕 SECCION DE IMPORTACION/EXPORTACION CSV */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <label className="block text-[10px] font-black text-slate-500 mb-3 uppercase tracking-widest text-center">Gestión Masiva (CSV)</label>
                <div className="grid grid-cols-2 gap-3">
                    <button
                        onClick={() => downloadMenuTemplate(profile)}
                        className="py-3 px-2 text-[9px] font-black uppercase tracking-widest bg-white border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-100 transition-all flex items-center justify-center gap-2"
                        title="Descarga tu menú actual para editar en Excel"
                    >
                        <span>⬇️</span> Descargar
                    </button>
                    <label className="py-3 px-2 text-[9px] font-black uppercase tracking-widest bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-xl hover:bg-emerald-100 transition-all flex items-center justify-center gap-2 cursor-pointer text-center">
                        <span>⬆️</span> Subir Lista
                        <input
                            type="file"
                            accept=".csv"
                            className="hidden"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    const reader = new FileReader();
                                    reader.onload = (ev) => {
                                        const text = ev.target?.result as string;
                                        if (confirm("⚠️ ¿Estás seguro? La subida de archivo actualizará o reemplazará los precios y productos según el archivo.")) {
                                            const updatedProfile = parseMenuCSV(text, profile);
                                            onUpdate(updatedProfile);
                                            onShowToast("Menú actualizado desde CSV", "success");
                                        }
                                    };
                                    reader.readAsText(file);
                                }
                            }}
                        />
                    </label>
                </div>
            </div>

            {hasBackup && (
                <button onClick={() => onRestoreBackup(profile.id)} className="w-full py-4 mt-2 text-[10px] font-black uppercase tracking-widest bg-amber-200 text-amber-900 rounded-xl">DESHACER ÚLTIMO AUMENTO</button>
            )}
            {isMenuModalOpen && (
                <MenuManagementModal menu={profile.menu} modifierGroups={profile.modifierGroups} onUpdateMenu={(newMenu) => onUpdate({ ...profile, menu: newMenu })} onUpdateModifierGroups={(newGroups) => onUpdate({ ...profile, modifierGroups: newGroups })} onClose={() => setMenuModalOpen(false)} />
            )}
        </div>
    );
};

// ═══════════════════════════════════════════════════════════════════════════
// SETTINGS SCREEN - DISEÑO 2025
// ═══════════════════════════════════════════════════════════════════════════
const SettingsScreen: React.FC<SettingsScreenProps> = (props) => {
    const { settings: initialSettings, onSaveSettings, storeProfiles, onUpdateStoreProfiles, onBackupAllSalesData, onConnectPrinter, onDisconnectPrinter, isPrinterConnected, printerName, onShowToast, onDeleteStore, onFactoryReset, onLogout, waiter, onTestPrint } = props;
    const [settings, setSettings] = useState(initialSettings);
    const [priceIncreaseModalStore, setPriceIncreaseModalStore] = useState<StoreProfile | null>(null);
    const currentEmployee = useLiveQuery(() => db.employees.where('name').equals(waiter).first(), [waiter]);

    return (
        <div className="h-full overflow-y-auto bg-gradient-to-br from-slate-100 via-white to-slate-50 custom-scrollbar">
            <div className="max-w-4xl mx-auto p-4 sm:p-8 space-y-8 pb-16">

                {/* ═══ HEADER ═══ */}
                <header className="mb-10">
                    <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-800 to-slate-600 uppercase tracking-tight mb-2">
                        ⚙️ Ajustes
                    </h1>
                    <p className="text-sm text-slate-500 font-medium">Configura tu sistema POS</p>
                </header>

                {/* Employee Management */}
                {currentEmployee?.role === 'admin' && <EmployeeManagement />}

                {/* ═══ PRINTER SECTION ═══ */}
                <section className="bg-white/80 backdrop-blur-sm rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-100 p-6 sm:p-8">
                    <h2 className="text-xl font-black text-slate-800 mb-6 uppercase tracking-tight flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-lg shadow-lg shadow-blue-200/50">
                            🖨️
                        </div>
                        Impresora
                    </h2>
                    <div className={`p-5 rounded-2xl border-2 flex items-center justify-between transition-all ${isPrinterConnected
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-red-50 border-red-200'
                        }`}>
                        <div className="flex items-center gap-4">
                            <div className={`w-4 h-4 rounded-full ${isPrinterConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                            <div>
                                <p className={`text-sm font-black uppercase ${isPrinterConnected ? 'text-emerald-700' : 'text-red-600'}`}>
                                    {isPrinterConnected ? 'CONECTADO' : 'DESCONECTADO'}
                                </p>
                                {isPrinterConnected && <p className="text-xs text-emerald-600 font-medium">{printerName}</p>}
                            </div>
                        </div>
                        <button
                            onClick={isPrinterConnected ? onDisconnectPrinter : onConnectPrinter}
                            className={`px-8 py-4 rounded-2xl font-black text-sm uppercase shadow-lg transition-all active:scale-95 hover:scale-105 ${isPrinterConnected
                                ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-200/50'
                                : 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-blue-200/50'
                                }`}
                        >
                            {isPrinterConnected ? '✕ Desconectar' : '🔗 Conectar'}
                        </button>
                    </div>

                    {/* Paper Size Selector */}
                    <div className="mt-4 flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-100">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tamaño de Papel</span>
                        </div>
                        <div className="flex bg-white rounded-xl p-1 shadow-sm border border-slate-200">
                            {[
                                { id: '58mm', label: '58mm' },
                                { id: '80mm', label: '80mm' }
                            ].map(size => (
                                <button
                                    key={size.id}
                                    onClick={() => onSaveSettings({ ...settings, printerPaperWidth: size.id as '58mm' | '80mm' })}
                                    className={`px-6 py-2 text-[10px] font-black rounded-lg transition-all ${settings.printerPaperWidth === size.id ? 'bg-gray-900 text-white shadow-sm scale-105' : 'text-slate-400 hover:text-slate-600'}`}
                                >
                                    {size.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <button
                        onClick={onTestPrint}
                        disabled={!isPrinterConnected}
                        className={`mt-4 w-full py-4 rounded-2xl font-black text-xs uppercase border-2 transition-all ${isPrinterConnected
                            ? 'bg-white border-blue-500 text-blue-600 hover:bg-blue-50 shadow-sm'
                            : 'bg-gray-50 border-gray-100 text-gray-300'}`}
                    >
                        📄 Realizar Prueba de Impresión
                    </button>
                </section>

                {/* ═══ STORE PROFILE SECTION ═══ */}
                <section className="bg-white/80 backdrop-blur-sm rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-100 p-6 sm:p-8">
                    <h2 className="text-xl font-black text-slate-800 mb-6 uppercase tracking-tight flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center text-white text-lg shadow-lg shadow-orange-200/50">
                            🏪
                        </div>
                        Perfil Negocio
                    </h2>
                    {storeProfiles.length > 0 && (
                        <StoreProfileEditor
                            profile={storeProfiles[0]}
                            onUpdate={(upd) => onUpdateStoreProfiles(storeProfiles.map(p => p.id === upd.id ? upd : p))}
                            onDelete={onDeleteStore}
                            onOpenPriceIncreaseModal={setPriceIncreaseModalStore}
                            onSyncPrices={() => { }}
                            onRestoreBackup={(id) => {
                                const bkp = localStorage.getItem(`kepos_price_backup_${id}`);
                                if (bkp) onUpdateStoreProfiles(storeProfiles.map(p => p.id === id ? JSON.parse(bkp) : p));
                            }}
                            onShowToast={onShowToast}
                        />
                    )}
                </section>

                {/* ═══ SECURITY & DELIVERY SECTION ═══ */}
                <section className="bg-white/80 backdrop-blur-sm rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-100 p-6 sm:p-8">
                    <h2 className="text-xl font-black text-slate-800 mb-8 uppercase tracking-tight flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 flex items-center justify-center text-white text-lg shadow-lg shadow-rose-200/50">
                            🔐
                        </div>
                        Seguridad y Delivery
                    </h2>

                    {/* Admin PIN */}
                    <div className="bg-gradient-to-r from-red-50 to-rose-50 p-6 rounded-2xl border-2 border-red-100 mb-6">
                        <label className="block text-xs font-black text-red-600 uppercase mb-4 text-center tracking-widest">
                            🔑 Clave Administrador
                        </label>
                        <input
                            type="password"
                            value={settings.adminPin}
                            onChange={e => setSettings({ ...settings, adminPin: e.target.value.replace(/\D/g, '') })}
                            className="w-full text-center text-4xl font-black tracking-[0.5em] bg-white text-slate-900 border-2 border-red-200 rounded-2xl py-4 outline-none focus:border-red-400 focus:ring-4 focus:ring-red-100 transition-all shadow-sm"
                            maxLength={4}
                            placeholder="••••"
                        />
                    </div>

                    {/* Delivery Rate */}
                    <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-6 rounded-2xl border-2 border-emerald-100 mb-6">
                        <label className="block text-xs font-black text-emerald-600 uppercase mb-4 flex items-center justify-center gap-2 tracking-widest">
                            🛵 Precio por Kilómetro (Delivery)
                        </label>
                        <div className="flex items-center gap-4 justify-center">
                            <span className="text-3xl font-black text-emerald-700">$</span>
                            <input
                                type="number"
                                inputMode="decimal"
                                step="0.1"
                                min="0"
                                value={settings.deliveryRatePerKm || ''}
                                onChange={e => setSettings({ ...settings, deliveryRatePerKm: parseFloat(e.target.value) || 0 })}
                                className="w-32 text-center text-3xl font-black bg-white text-emerald-900 border-2 border-emerald-200 rounded-2xl py-4 outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100 transition-all shadow-sm"
                                placeholder="0.00"
                            />
                            <span className="text-lg font-bold text-emerald-600 uppercase">/ Km</span>
                        </div>
                        <div className="mt-4 p-3 bg-white/80 rounded-xl text-center">
                            {settings.deliveryRatePerKm && settings.deliveryRatePerKm > 0
                                ? <p className="text-sm font-bold text-emerald-700">📍 Ejemplo: 5 Km = <span className="font-black">${(5 * settings.deliveryRatePerKm).toFixed(2)}</span></p>
                                : <p className="text-sm font-bold text-amber-600">⚠️ Configure este valor para delivery automático</p>
                            }
                        </div>
                    </div>

                    {/* Store Location Status */}
                    {storeProfiles.length > 0 && (
                        <div className={`p-4 rounded-2xl border-2 mb-6 flex items-center gap-4 transition-all ${storeProfiles[0].coordinates?.lat && storeProfiles[0].coordinates?.lng
                            ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-200'
                            : 'bg-gradient-to-r from-yellow-50 to-amber-50 border-yellow-200'
                            }`}>
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${storeProfiles[0].coordinates?.lat && storeProfiles[0].coordinates?.lng
                                ? 'bg-green-100'
                                : 'bg-yellow-100'
                                }`}>
                                {storeProfiles[0].coordinates?.lat && storeProfiles[0].coordinates?.lng ? '✅' : '⚠️'}
                            </div>
                            <div>
                                <p className={`text-sm font-black uppercase ${storeProfiles[0].coordinates?.lat ? 'text-green-700' : 'text-yellow-700'
                                    }`}>
                                    {storeProfiles[0].coordinates?.lat && storeProfiles[0].coordinates?.lng
                                        ? 'Ubicación de tienda configurada'
                                        : 'Ubicación de tienda NO configurada'
                                    }
                                </p>
                                <p className="text-xs text-slate-500 font-medium mt-0.5">
                                    {storeProfiles[0].coordinates?.lat && storeProfiles[0].coordinates?.lng
                                        ? `📍 Lat: ${storeProfiles[0].coordinates.lat.toFixed(4)}, Lng: ${storeProfiles[0].coordinates.lng.toFixed(4)}`
                                        : 'Configura en "Perfil Negocio" para usar delivery'
                                    }
                                </p>
                            </div>
                        </div>
                    )}

                    {/* ═══ CONTROL CAMBIARIO & DIVISAS ═══ */}
                    <div className="bg-gradient-to-r from-indigo-50 to-blue-50 p-6 rounded-2xl border-2 border-indigo-100 mb-6">
                        <h3 className="text-xs font-black text-indigo-600 uppercase mb-4 tracking-widest flex items-center gap-2">
                            🌎 Configuración de Divisas e Internacionalización
                        </h3>

                        {/* Configuración de Símbolos */}
                        <div className="grid grid-cols-2 gap-4 mb-6">
                            <div className="bg-white p-3 rounded-xl border border-indigo-100 shadow-sm">
                                <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Moneda Base (Ej: $)</label>
                                <input
                                    type="text"
                                    value={settings.primaryCurrencySymbol || '$'}
                                    onChange={e => setSettings({ ...settings, primaryCurrencySymbol: e.target.value })}
                                    className="w-full font-black text-xl text-indigo-900 outline-none"
                                />
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-indigo-100 shadow-sm">
                                <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Moneda Local (Ej: Bs, COP, ARS)</label>
                                <input
                                    type="text"
                                    value={settings.secondaryCurrencySymbol || 'Bs'}
                                    onChange={e => setSettings({ ...settings, secondaryCurrencySymbol: e.target.value })}
                                    className="w-full font-black text-xl text-indigo-900 outline-none"
                                />
                            </div>
                        </div>

                        {/* Configuración de Tasas */}
                        <div className="grid grid-cols-2 gap-4 mb-4">
                            <div className="bg-white p-3 rounded-xl border border-indigo-100 shadow-sm">
                                <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Etiqueta Tasa A (Ej: BCV)</label>
                                <input
                                    type="text"
                                    value={settings.rateALabel || 'BCV'}
                                    onChange={e => setSettings({ ...settings, rateALabel: e.target.value })}
                                    className="w-full font-bold text-xs text-indigo-600 outline-none mb-2 border-b border-indigo-50"
                                />
                                <div className="flex items-center gap-2">
                                    <span className="text-lg">🏦</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={settings.exchangeRateBCV || ''}
                                        onChange={e => setSettings({ ...settings, exchangeRateBCV: parseFloat(e.target.value) || 0 })}
                                        className="w-full font-black text-xl text-indigo-900 outline-none"
                                        placeholder="0.00"
                                    />
                                    <span className="text-xs font-bold text-slate-400">{settings.secondaryCurrencySymbol}</span>
                                </div>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-indigo-100 shadow-sm">
                                <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Etiqueta Tasa B (Ej: Tasa B)</label>
                                <input
                                    type="text"
                                    value={settings.rateBLabel || 'Tasa B'}
                                    onChange={e => setSettings({ ...settings, rateBLabel: e.target.value })}
                                    className="w-full font-bold text-xs text-indigo-600 outline-none mb-2 border-b border-indigo-50"
                                />
                                <div className="flex items-center gap-2">
                                    <span className="text-lg">🦅</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={settings.exchangeRateParallel || ''}
                                        onChange={e => setSettings({ ...settings, exchangeRateParallel: parseFloat(e.target.value) || 0 })}
                                        className="w-full font-black text-xl text-indigo-900 outline-none"
                                        placeholder="0.00"
                                    />
                                    <span className="text-xs font-bold text-slate-400">{settings.secondaryCurrencySymbol}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex bg-white rounded-xl p-1 border border-indigo-100">
                            <button
                                onClick={() => setSettings({ ...settings, activeExchangeRate: 'bcv' })}
                                className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${settings.activeExchangeRate === 'bcv' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-50'}`}
                            >
                                Usar {settings.rateALabel || 'Tasa A'}
                            </button>
                            <button
                                onClick={() => setSettings({ ...settings, activeExchangeRate: 'parallel' })}
                                className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${settings.activeExchangeRate === 'parallel' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-50'}`}
                            >
                                Usar {settings.rateBLabel || 'Tasa B'}
                            </button>
                        </div>
                    </div>

                    {/* ═══ IMPUESTOS & IVA ═══ */}
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-2xl border-2 border-indigo-100 mb-6">
                        <h3 className="text-xs font-black text-indigo-600 uppercase mb-4 tracking-widest flex items-center gap-3">
                            🏛️ Impuestos e IVA
                        </h3>

                        <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-indigo-100 mb-4 shadow-sm">
                            <div>
                                <p className="text-sm font-black text-slate-800 uppercase leading-none mb-1">Habilitar IVA / Impuestos</p>
                                <p className="text-[10px] text-slate-400 font-bold uppercase">Aplican al total de la factura</p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={settings.enableTaxes || false}
                                    onChange={(e) => setSettings({ ...settings, enableTaxes: e.target.checked })}
                                />
                                <div className="w-14 h-8 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-indigo-600"></div>
                            </label>
                        </div>

                        {settings.enableTaxes && (
                            <div className="bg-white p-6 rounded-2xl border border-indigo-100 shadow-sm animate-slideDown">
                                <label className="block text-xs font-black text-indigo-600 uppercase mb-4 text-center tracking-widest">
                                    Porcentaje de Impuesto (%)
                                </label>
                                <div className="flex items-center gap-4 justify-center">
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        step="1"
                                        min="0"
                                        value={settings.taxRate || ''}
                                        onChange={e => setSettings({ ...settings, taxRate: parseFloat(e.target.value) || 0 })}
                                        className="w-32 text-center text-3xl font-black bg-white text-indigo-900 border-2 border-indigo-100 rounded-2xl py-4 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 transition-all"
                                        placeholder="0"
                                    />
                                    <span className="text-3xl font-black text-indigo-700">%</span>
                                </div>
                                <p className="text-center text-[10px] text-slate-400 mt-4 font-bold italic uppercase">Comúnmente 16% o según ley local</p>
                            </div>
                        )}
                    </div>

                    {/* Maintenance Button */}
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-2xl border-2 border-blue-100 text-center">
                        <button
                            onClick={onBackupAllSalesData}
                            className="py-4 px-10 bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-black uppercase text-sm rounded-2xl shadow-xl shadow-blue-200/50 transition-all hover:scale-105 active:scale-95"
                        >
                            ⚙️ Mantenimiento de Memoria
                        </button>
                    </div>
                </section>

                {/* ═══ SAVE BUTTON ═══ */}
                <div className="pt-8">
                    <button
                        onClick={() => { onSaveSettings(settings); onShowToast('Cambios guardados correctamente', 'success'); }}
                        className="w-full py-6 bg-gradient-to-r from-rose-500 via-red-500 to-rose-600 text-white font-black rounded-[2rem] shadow-2xl shadow-red-300/50 uppercase text-xl tracking-tight transition-all hover:scale-[1.02] hover:shadow-3xl active:scale-[0.98]"
                    >
                        💾 Guardar Cambios
                    </button>
                </div>

                {priceIncreaseModalStore && (
                    <PriceIncreaseModal
                        storeProfile={priceIncreaseModalStore}
                        onClose={() => setPriceIncreaseModalStore(null)}
                        onConfirm={(perc, cat) => {
                            const upd = JSON.parse(JSON.stringify(priceIncreaseModalStore));
                            upd.menu.forEach((c: any) => {
                                if (cat === 'all' || c.title === cat)
                                    c.items.forEach((i: any) => i.price = parseFloat((i.price * (1 + perc / 100)).toFixed(2)));
                            });
                            onUpdateStoreProfiles(storeProfiles.map(p => p.id === upd.id ? upd : p));
                            setPriceIncreaseModalStore(null);
                        }}
                    />
                )}
            </div>
        </div>
    );
};

export default SettingsScreen;