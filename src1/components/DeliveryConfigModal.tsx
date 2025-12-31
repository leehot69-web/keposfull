
import React, { useState, useEffect, useRef } from 'react';

// Declare Leaflet global type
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

const DeliveryConfigModal: React.FC<DeliveryConfigModalProps> = ({ 
  onClose, onSave, initialAddress = '', initialPhone = '', initialDistance = 0, initialFee = 0, initialCustomerCoordinates, storeCoordinates, deliveryRate = 1.0 
}) => {
  const [address, setAddress] = useState(initialAddress);
  
  const parsePhone = (fullNumber: string) => {
      if (!fullNumber) return { code: '58', number: '' };
      for (const c of COUNTRY_CODES) {
          if (fullNumber.startsWith(c.code)) {
              return { code: c.code, number: fullNumber.slice(c.code.length) };
          }
      }
      return { code: '58', number: fullNumber };
  };

  const parsed = parsePhone(initialPhone);
  const [phoneCode, setPhoneCode] = useState(parsed.code);
  const [phoneNumber, setPhoneNumber] = useState(parsed.number);

  const [distance, setDistance] = useState(initialDistance);
  const [fee, setFee] = useState(initialFee);
  const [markerCoords, setMarkerCoords] = useState<{lat: number, lng: number} | null>(initialCustomerCoordinates || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  
  const lat = Number(storeCoordinates?.lat);
  const lng = Number(storeCoordinates?.lng);

  if (!storeCoordinates || isNaN(lat) || isNaN(lng)) {
    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg p-8 flex flex-col animate-slideUp" onClick={e => e.stopPropagation()}>
                <div className="text-center">
                    <div className="w-16 h-16 bg-red-100 rounded-full mx-auto flex items-center justify-center mb-4">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-black text-red-700 uppercase tracking-tighter">Error de Configuración</h2>
                    <p className="text-gray-600 mt-4 font-medium">La ubicación de la tienda no ha sido configurada o es inválida.</p>
                </div>
                <button onClick={onClose} className="mt-8 w-full py-4 font-bold text-white bg-gray-800 rounded-2xl hover:bg-black transition-all">Entendido</button>
            </div>
        </div>
    );
  }

  const baseCoords = { lat, lng };

  const toRad = (value: number) => (value * Math.PI) / 180;
  
  const calculateDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; 
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  useEffect(() => {
      const calculatedFee = Math.ceil(distance) * deliveryRate;
      setFee(parseFloat(calculatedFee.toFixed(2)));
  }, [distance, deliveryRate]);
  
  const updateDistance = () => {
      if (!markerRef.current) return;
      const pos = markerRef.current.getLatLng();
      setMarkerCoords({ lat: pos.lat, lng: pos.lng });
      const dist = calculateDistanceKm(baseCoords.lat, baseCoords.lng, pos.lat, pos.lng);
      setDistance(parseFloat(dist.toFixed(2)));
  };

  useEffect(() => {
      if (mapContainerRef.current && typeof L !== 'undefined' && !isNaN(baseCoords.lat) && !isNaN(baseCoords.lng)) {
          if (mapInstanceRef.current) {
              mapInstanceRef.current.remove();
          }

          const mapCenterLat = initialCustomerCoordinates ? initialCustomerCoordinates.lat : baseCoords.lat;
          const mapCenterLng = initialCustomerCoordinates ? initialCustomerCoordinates.lng : baseCoords.lng;

          const map = L.map(mapContainerRef.current).setView([mapCenterLat, mapCenterLng], 14);
          
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
              attribution: '© OpenStreetMap'
          }).addTo(map);

          const storeIcon = L.divIcon({
              html: `<div style="background-color: blue; color: white; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);">🏠</div>`,
              className: '', iconSize: [24, 24], iconAnchor: [12, 12]
          });
          L.marker([baseCoords.lat, baseCoords.lng], { icon: storeIcon }).addTo(map).bindPopup("Tu Tienda");

          const customerIcon = L.divIcon({
              html: `<div style="background-color: red; color: white; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.5);">📍</div>`,
              className: '', iconSize: [30, 30], iconAnchor: [15, 30]
          });

          const startLat = initialCustomerCoordinates ? initialCustomerCoordinates.lat : (distance > 0 ? baseCoords.lat + 0.005 : baseCoords.lat + 0.002);
          const startLng = initialCustomerCoordinates ? initialCustomerCoordinates.lng : (distance > 0 ? baseCoords.lng + 0.005 : baseCoords.lng + 0.002);
          
          if (!initialCustomerCoordinates) {
            setMarkerCoords({ lat: startLat, lng: startLng });
          }

          const marker = L.marker([startLat, startLng], { icon: customerIcon, draggable: true }).addTo(map);
          markerRef.current = marker;

          marker.on('dragend', updateDistance);
          
          if (!initialCustomerCoordinates) {
             updateDistance();
          }

          map.on('click', (e: any) => { marker.setLatLng(e.latlng); updateDistance(); });

          mapInstanceRef.current = map;
      }
      
      return () => {
          if (mapInstanceRef.current) {
              mapInstanceRef.current.remove();
              mapInstanceRef.current = null;
          }
      };
  }, [baseCoords.lat, baseCoords.lng]);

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
            updateDistance();
            setAddress(searchQuery);
        } else {
            setSearchError('No se encontró la dirección.');
        }
    } catch (error) {
        setSearchError('Error al buscar.');
    } finally {
        setIsSearching(false);
    }
  };

  const isValid = phoneNumber.trim().length >= 7 && address.trim().length >= 5 && distance > 0;

  const handleApply = () => {
      if (!isValid || !markerCoords) return;
      onSave({ address, phone: `${phoneCode}${phoneNumber}`, distance, fee, coordinates: markerCoords });
      onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[300] p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg p-6 flex flex-col max-h-[95vh] animate-slideUp" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-6 flex-shrink-0">
            <div>
                <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tighter"><span>🛵</span> Configurar Delivery</h2>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Ubique la dirección del cliente</p>
            </div>
            <button onClick={onClose} className="p-2 bg-gray-100 rounded-full text-gray-400 hover:text-red-500">✕</button>
        </div>

        <div className="space-y-4 flex-grow overflow-y-auto pr-1">
            <div className="flex gap-2">
                <div className="w-1/3"><label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">CÓDIGO</label><select value={phoneCode} onChange={(e) => setPhoneCode(e.target.value)} className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-xl font-black text-sm">{COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}</select></div>
                <div className="w-2/3"><label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">TELÉFONO CLIENTE</label><input type="tel" inputMode="numeric" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value.replace(/[^0-9]/g, ''))} className="w-full p-4 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-blue-50 outline-none bg-gray-50 text-gray-900 font-black" placeholder="4121234567"/></div>
            </div>

            <form onSubmit={handleSearch} className="flex gap-2">
                <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="flex-grow p-3 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-blue-50 outline-none text-sm bg-gray-50 font-bold" placeholder="Buscar dirección..."/>
                <button type="submit" disabled={isSearching} className="px-5 py-3 bg-gray-800 text-white rounded-xl font-bold text-sm hover:bg-black disabled:bg-gray-300">
                    {isSearching ? '...' : 'Buscar'}
                </button>
            </form>
            {searchError && <p className="text-red-500 text-xs font-bold text-center">{searchError}</p>}

            <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">DIRECCIÓN / PUNTO DE REF.</label>
                <textarea value={address} onChange={e => setAddress(e.target.value)} className="w-full p-4 border-2 border-gray-100 rounded-xl focus:ring-4 focus:ring-blue-50 outline-none h-20 resize-none text-sm bg-gray-50 text-gray-900 font-bold" placeholder="Escriba la dirección exacta..."/>
            </div>

            <div className="relative w-full h-56 bg-gray-100 rounded-3xl overflow-hidden border-2 border-gray-100 shadow-inner">
                <div ref={mapContainerRef} className="w-full h-full z-0"></div>
                <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-white/90 px-3 py-1 rounded-full text-[9px] font-black text-red-600 shadow-sm z-[400] pointer-events-none uppercase tracking-widest border border-red-100">Mueve el Pin Rojo 📍</div>
            </div>

            <div className="bg-blue-50 p-5 rounded-[2rem] border border-blue-100">
                <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-[10px] text-blue-800 font-black uppercase tracking-widest mb-1">Distancia (Km)</label><p className="font-black text-2xl text-gray-900">{distance.toFixed(2)} KM</p></div>
                    <div className="text-right"><label className="block text-[10px] text-blue-800 font-black uppercase tracking-widest mb-1">Costo Envío ($)</label><p className="font-black text-2xl text-emerald-600">${fee.toFixed(2)}</p></div>
                </div>
            </div>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-50 flex-shrink-0">
            <button onClick={handleApply} disabled={!isValid} className={`w-full py-5 font-black rounded-[2rem] shadow-xl transition-all flex items-center justify-center gap-2 uppercase tracking-tighter text-lg ${isValid ? 'bg-emerald-600 hover:bg-emerald-700 text-white transform active:scale-95' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}>
                {isValid ? '✅ GUARDAR Y CONTINUAR' : 'DEBE COMPLETAR LOS DATOS'}
            </button>
        </div>
      </div>
    </div>
  );
};

export default DeliveryConfigModal;
