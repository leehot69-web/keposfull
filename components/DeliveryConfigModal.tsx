import React, { useState, useEffect, useRef } from 'react';

// Declare Leaflet global type for OpenStreetMap integration
declare const L: any;

interface DeliveryConfigModalProps {
    onClose: () => void;
    onSave: (details: { address: string; distance: number; fee: number; phone: string; coordinates: { lat: number; lng: number } }) => void;
    initialAddress?: string;
    initialPhone?: string;
    initialDistance?: number;
    initialFee?: number;
    initialCustomerCoordinates?: { lat: number; lng: number };
    storeCoordinates?: { lat: number; lng: number };
    deliveryRate?: number;
}

const COUNTRY_CODES = [
    { code: '58', label: 'VENEZUELA +58' },
    { code: '1', label: 'USA +1' },
    { code: '57', label: 'COLOMBIA +57' },
    { code: '34', label: 'ESPAÑA +34' },
    { code: '56', label: 'CHILE +56' },
    { code: '54', label: 'ARGENTINA +54' },
    { code: '51', label: 'PERÚ +51' },
    { code: '593', label: 'ECUADOR +593' },
    { code: '507', label: 'PANAMÁ +507' },
    { code: '52', label: 'MÉXICO +52' },
];

/**
 * Componente para configurar los detalles de entrega de un pedido de delivery.
 * Permite buscar direcciones, ubicar al cliente en el mapa y calcular el costo de envío.
 */
const DeliveryConfigModal: React.FC<DeliveryConfigModalProps> = ({
    onClose, onSave, initialAddress = '', initialPhone = '', initialDistance = 0, initialFee = 0, initialCustomerCoordinates, storeCoordinates, deliveryRate = 1.0
}) => {
    const [address, setAddress] = useState(initialAddress);

    // Función para parsear el teléfono inicial separando código de área
    const parsePhone = (fullNumber: string) => {
        if (!fullNumber) return { code: '58', number: '' };
        for (const c of COUNTRY_CODES) {
            if (fullNumber.startsWith(c.code)) return { code: c.code, number: fullNumber.slice(c.code.length) };
        }
        return { code: '58', number: fullNumber };
    };

    const parsed = parsePhone(initialPhone);
    const [phoneCode, setPhoneCode] = useState(parsed.code);
    const [phoneNumber, setPhoneNumber] = useState(parsed.number);

    const [distance, setDistance] = useState(initialDistance);
    const [fee, setFee] = useState(initialFee);

    // Inicialización de coordenadas: Prioridad al cliente existente, luego a la tienda, luego fallback
    const [markerCoords, setMarkerCoords] = useState<{ lat: number, lng: number }>(
        initialCustomerCoordinates || storeCoordinates || { lat: 10.4806, lng: -66.9036 }
    );

    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [searchError, setSearchError] = useState('');

    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapInstanceRef = useRef<any>(null);
    const markerRef = useRef<any>(null);

    const storeLat = Number(storeCoordinates?.lat);
    const storeLng = Number(storeCoordinates?.lng);
    const hasStoreLocation = storeCoordinates && !isNaN(storeLat) && !isNaN(storeLng);

    // Validación de configuración de la tienda: NO BLOQUEAR, solo advertir
    // if (!hasStoreLocation && !initialCustomerCoordinates) { ... } -> REMOVED BLOCKING UI

    const toRad = (value: number) => (value * Math.PI) / 180;

    // Cálculo de distancia mediante la fórmula de Haversine
    const calculateDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
        const R = 6371;
        const dLat = toRad(lat2 - lat1);
        const dLon = toRad(lon2 - lon1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    };

    // Actualización automática de tarifa según distancia
    useEffect(() => {
        // Usamos una lógica más flexible: distancia * tasa, redondeado a 2 decimales.
        // Eliminamos Math.ceil para evitar que el precio se sienta "congelado" en tramos pequeños.
        const calculatedFee = distance * deliveryRate;
        setFee(parseFloat(calculatedFee.toFixed(2)));
    }, [distance, deliveryRate]);

    // Actualiza la distancia y coordenadas cuando se mueve el marcador
    const updateDistance = (latlng?: { lat: number, lng: number }) => {
        const pos = latlng || markerRef.current?.getLatLng();
        if (!pos) return;

        const newCoords = { lat: pos.lat, lng: pos.lng };
        setMarkerCoords(newCoords);

        if (hasStoreLocation) {
            const dist = calculateDistanceKm(storeLat, storeLng, pos.lat, pos.lng);
            setDistance(parseFloat(dist.toFixed(2)));
        }
    };

    // Inicialización del Mapa de OpenStreetMap
    useEffect(() => {
        if (mapContainerRef.current && typeof L !== 'undefined') {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
            }
            mapContainerRef.current.innerHTML = '';

            const map = L.map(mapContainerRef.current).setView([markerCoords.lat, markerCoords.lng], 15);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);

            // Icono de la tienda (Azul)
            if (hasStoreLocation) {
                const storeIcon = L.divIcon({
                    html: `<div style="background-color: #3b82f6; color: white; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3); font-size: 14px;">🏠</div>`,
                    className: '', iconSize: [26, 26], iconAnchor: [13, 13]
                });
                L.marker([storeLat, storeLng], { icon: storeIcon }).addTo(map).bindPopup("Tu Tienda");
            }

            // Marcador del Cliente (Rojo)
            const customerIcon = L.divIcon({
                html: `<div style="background-color: #ef4444; color: white; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3px solid white; box-shadow: 0 3px 8px rgba(0,0,0,0.4); font-size: 18px;">📍</div>`,
                className: '', iconSize: [34, 34], iconAnchor: [17, 34]
            });

            const marker = L.marker([markerCoords.lat, markerCoords.lng], { icon: customerIcon, draggable: true }).addTo(map);
            markerRef.current = marker;
            marker.on('dragend', () => updateDistance());
            map.on('click', (e: any) => { marker.setLatLng(e.latlng); updateDistance(e.latlng); });
            mapInstanceRef.current = map;

            // Forzar renderizado correcto de Leaflet
            setTimeout(() => map.invalidateSize(), 200);
        }
        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
    }, [storeLat, storeLng]);

    // Búsqueda de dirección vía Nominatim API
    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchQuery.trim() || !mapInstanceRef.current || !markerRef.current) return;
        setIsSearching(true);
        setSearchError('');
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
            const results = await response.json();
            if (results && results.length > 0) {
                const { lat, lon } = results[0];
                const newLatLng = L.latLng(Number(lat), Number(lon));
                mapInstanceRef.current.setView(newLatLng, 16);
                markerRef.current.setLatLng(newLatLng);
                updateDistance({ lat: Number(lat), lng: Number(lon) });
                setAddress(searchQuery);
            } else {
                setSearchError('Dirección no encontrada.');
            }
        } catch (error) {
            setSearchError('Error en la búsqueda.');
            console.error(error);
        } finally {
            setIsSearching(false);
        }
    };

    const handleApplyAction = () => {
        if (isValid) {
            onSave({
                address,
                phone: `${phoneCode}${phoneNumber}`,
                distance,
                fee,
                coordinates: markerCoords
            });
            onClose();
        }
    };

    const isValid = phoneNumber.trim().length >= 7 && address.trim().length >= 5;

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg p-6 flex flex-col max-h-[95vh] animate-slideUp" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-6 flex-shrink-0">
                    <div>
                        <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tighter"><span>🛵</span> CONFIGURAR DELIVERY</h2>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Ajuste la dirección y costo de envío</p>
                    </div>
                    <button onClick={onClose} className="p-2 bg-gray-100 rounded-full text-gray-400 hover:text-red-500 transition-colors">✕</button>
                </div>

                <div className="space-y-4 flex-grow overflow-y-auto pr-1 custom-scrollbar">

                    {!hasStoreLocation && (
                        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-xl flex items-center gap-3 text-xs font-bold">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-amber-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                            <p>Ubicación de tienda no configurada. El cálculo automático de distancia y precio puede no funcionar.</p>
                        </div>
                    )}
                    <div className="flex gap-2">
                        <div className="w-1/3">
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">CÓDIGO</label>
                            <select value={phoneCode} onChange={(e) => setPhoneCode(e.target.value)} className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-xl font-black text-sm outline-none focus:border-blue-300 text-gray-900">
                                {COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                            </select>
                        </div>
                        <div className="w-2/3">
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">TELÉFONO CLIENTE</label>
                            <input type="tel" inputMode="numeric" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value.replace(/[^0-9]/g, ''))} className="w-full p-4 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-blue-50 outline-none bg-gray-50 text-gray-900 font-black text-lg" placeholder="4121234567" />
                        </div>
                    </div>

                    <form onSubmit={handleSearch} className="flex gap-2">
                        <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="flex-grow p-3 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-blue-50 outline-none text-sm bg-gray-50 text-gray-900 font-bold" placeholder="Buscar dirección o referencia..." />
                        <button type="submit" disabled={isSearching} className="px-6 py-3 bg-gray-900 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-black disabled:bg-gray-300 transition-all">
                            {isSearching ? '...' : 'Buscar'}
                        </button>
                    </form>
                    {searchError && <p className="text-red-500 text-[10px] font-black text-center uppercase">{searchError}</p>}

                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">DIRECCIÓN / PUNTO DE REF.</label>
                        <textarea value={address} onChange={e => setAddress(e.target.value)} className="w-full p-4 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-blue-50 outline-none h-20 resize-none text-sm bg-gray-50 text-gray-900 font-bold" placeholder="Escriba la dirección exacta..." />
                    </div>

                    <div className="relative w-full h-64 bg-gray-100 rounded-3xl overflow-hidden border-2 border-gray-100 shadow-inner">
                        <div ref={mapContainerRef} className="w-full h-full z-0"></div>
                        <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-white/90 px-3 py-1 rounded-full text-[9px] font-black text-red-600 shadow-sm z-[400] pointer-events-none uppercase tracking-widest border border-red-100">Mueve el pin rojo 📍</div>
                    </div>

                    <div className="bg-blue-50 p-5 rounded-[2rem] border border-blue-100 shadow-sm">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] text-blue-800 font-black uppercase tracking-widest mb-1">Distancia Estimada</label>
                                {hasStoreLocation ? (
                                    <p className="font-black text-2xl text-gray-900">{distance.toFixed(2)} KM</p>
                                ) : (
                                    <input
                                        type="number"
                                        value={distance}
                                        onChange={(e) => setDistance(parseFloat(e.target.value) || 0)}
                                        className="w-full bg-transparent border-b-2 border-blue-200 font-black text-2xl text-gray-900 outline-none focus:border-blue-500"
                                        placeholder="0.00"
                                    />
                                )}
                            </div>
                            <div className="text-right">
                                <label className="block text-[10px] text-blue-800 font-black uppercase tracking-widest mb-1">Costo Envío ($)</label>
                                <div className="flex items-center justify-end gap-1">
                                    <span className="text-emerald-600 font-black text-2xl">$</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={fee}
                                        onChange={(e) => setFee(parseFloat(e.target.value) || 0)}
                                        className="w-24 bg-transparent border-b-2 border-emerald-200 font-black text-2xl text-emerald-600 text-right outline-none focus:border-emerald-500"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-6 pt-4 border-t border-gray-50 flex-shrink-0">
                    <button onClick={handleApplyAction} disabled={!isValid} className={`w-full py-5 font-black rounded-[2rem] shadow-xl transition-all flex items-center justify-center gap-2 uppercase tracking-tighter text-lg ${isValid ? 'bg-emerald-600 hover:bg-emerald-700 text-white transform active:scale-95 shadow-emerald-200' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}>
                        {isValid ? '✅ GUARDAR DETALLES' : 'COMPLETE LOS DATOS'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DeliveryConfigModal;
