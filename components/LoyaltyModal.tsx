import React, { useState, useMemo, useEffect } from 'react';
import { db } from '../db';
import { Client } from '../types';

interface LoyaltyModalProps {
    onClose: () => void;
    onSelectClient: (client: Client) => void;
    businessName: string;
}

const TEMPLATES = [
    { id: 'promo', label: '🔥 Promo Flash', text: "¡Hola [Nombre]! Hoy en [Local] tenemos una promoción especial que te va a encantar. 🍕🍔 ¡Pide ya!" },
    { id: 'miss_you', label: '🥺 Te extrañamos', text: "¡Hola [Nombre]! Hace tiempo no te vemos por [Local]. Tu mesa favorita te espera. 😉" },
    { id: 'weekend', label: '🎉 Fin de Semana', text: "¡Llegó el finde [Nombre]! Olvídate de cocinar y vente a [Local]. 🍻" },
    { id: 'custom', label: '✍️ Personalizado', text: "" }
];

const LoyaltyModal: React.FC<LoyaltyModalProps> = ({ onClose, onSelectClient, businessName }) => {
    const [selectedTemplate, setSelectedTemplate] = useState(TEMPLATES[0].text);
    const [searchTerm, setSearchTerm] = useState('');
    const [clients, setClients] = useState<Client[]>([]);

    // 🧠 CRM: Fetch from Persistent DB
    useEffect(() => {
        const fetchClients = async () => {
            try {
                // Try indexed sort first (requires Version 6 schema)
                const result = await db.clients.orderBy('totalSpent').reverse().toArray();
                setClients(result);
            } catch (err) {
                console.warn("Indexed sort failed, falling back to in-memory sort", err);
                try {
                    // Fallback: Fetch all and sort in memory
                    const allClients = await db.clients.toArray();
                    const sorted = allClients.sort((a, b) => (b.totalSpent || 0) - (a.totalSpent || 0));
                    setClients(sorted);
                } catch (err2) {
                    console.error("Critical error fetching clients:", err2);
                }
            }
        };
        fetchClients();
    }, []);

    const filteredClients = useMemo(() => {
        if (!clients) return [];
        if (!searchTerm) return clients;
        const lowerTerm = searchTerm.toLowerCase();
        return clients.filter(c =>
            c.name.toLowerCase().includes(lowerTerm) ||
            (c?.phone && c.phone.includes(lowerTerm))
        );
    }, [clients, searchTerm]);

    // Whatsapp Generator
    const handleSendWhatsapp = (client: Client) => {
        if (!client.phone) return;

        let msg = selectedTemplate;
        msg = msg.replace(/\[Nombre\]/g, client.name);
        msg = msg.replace(/\[Local\]/g, businessName);

        let phone = client.phone.replace(/\D/g, '');
        if (phone.startsWith('0')) phone = phone.substring(1);
        if (phone.length === 10 && phone.startsWith('4')) phone = '58' + phone;

        const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
    };

    const getTierIcon = (index: number) => {
        if (index === 0) return '👑';
        if (index < 3) return '🥇';
        if (index < 10) return '🥈';
        if (index < 25) return '🥉';
        return '👤';
    };

    const getLastVisitColor = (dateStr: string) => {
        const daysDiff = (new Date().getTime() - new Date(dateStr).getTime()) / (1000 * 3600 * 24);
        if (daysDiff < 7) return 'text-green-700 bg-green-100 border-green-200';
        if (daysDiff < 30) return 'text-orange-700 bg-orange-100 border-orange-200';
        return 'text-red-700 bg-red-100 border-red-200';
    };

    return (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[150] p-4 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden animate-slideUp border-4 border-indigo-50" onClick={e => e.stopPropagation()}>

                {/* Header */}
                <div className="bg-indigo-900 p-6 flex justify-between items-center text-white shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="bg-white/10 p-3 rounded-2xl">
                            <span className="text-3xl">💎</span>
                        </div>
                        <div>
                            <h2 className="text-2xl font-black uppercase tracking-tighter text-white">Club de Fidelidad (CRM)</h2>
                            <p className="text-indigo-200 text-sm font-bold mt-1">
                                {clients?.length || 0} Clientes en Base de Datos
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="bg-indigo-800 hover:bg-indigo-700 text-white p-3 rounded-2xl transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                <div className="flex flex-col md:flex-row h-full overflow-hidden bg-gray-50">

                    {/* Left Panel: Campaign Config */}
                    <div className="w-full md:w-1/3 bg-white p-6 border-r border-gray-200 overflow-y-auto flex flex-col gap-6">
                        <div>
                            <h3 className="text-indigo-900 font-black uppercase tracking-widest text-xs mb-4">1. Elige una Plantilla</h3>
                            <div className="space-y-3">
                                {TEMPLATES.map(t => (
                                    <button
                                        key={t.id}
                                        onClick={() => setSelectedTemplate(t.text)}
                                        className={`w-full text-left p-4 rounded-xl border-2 transition-all text-xs font-bold ${selectedTemplate === t.text ? 'bg-indigo-50 border-indigo-500 text-indigo-900 ring-1 ring-indigo-200' : 'bg-white border-gray-100 text-gray-500 hover:border-indigo-200 hover:text-gray-700'}`}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex-grow">
                            <h3 className="text-indigo-900 font-black uppercase tracking-widest text-xs mb-2">2. Personaliza el Mensaje</h3>
                            <div className="bg-gray-100 p-1 rounded-2xl border-2 border-gray-200 shadow-inner h-full max-h-64 flex flex-col">
                                <textarea
                                    value={selectedTemplate}
                                    onChange={(e) => setSelectedTemplate(e.target.value)}
                                    className="w-full flex-grow p-4 bg-white rounded-xl border-none outline-none resize-none text-gray-900 font-bold text-sm leading-relaxed"
                                    placeholder="Escribe tu mensaje aquí..."
                                />
                            </div>
                        </div>
                    </div>

                    {/* Right Panel: Client List */}
                    <div className="w-full md:w-2/3 flex flex-col bg-gray-50">
                        <div className="p-4 border-b border-gray-200 flex items-center gap-4 bg-white shadow-sm z-10">
                            <h3 className="text-indigo-900 font-black uppercase tracking-widest text-xs whitespace-nowrap hidden sm:block">3. Selecciona y Envía</h3>
                            <div className="relative w-full">
                                <input
                                    type="text"
                                    placeholder="Buscar cliente por nombre o teléfono..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-10 pr-4 py-3 bg-gray-100 border-2 border-transparent focus:bg-white focus:border-indigo-500 rounded-xl outline-none font-bold text-gray-800 text-sm transition-all"
                                />
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            </div>
                        </div>

                        <div className="flex-grow overflow-y-auto p-4 custom-scrollbar">
                            {!clients ? (
                                <div className="p-10 text-center text-gray-400 font-bold">Cargando base de datos...</div>
                            ) : clients.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-60">
                                    <div className="bg-gray-200 p-4 rounded-full mb-4">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                                    </div>
                                    <h3 className="text-xl font-black text-gray-800 mb-2">Base de Datos Vacía</h3>
                                    <p className="text-gray-500 text-sm max-w-xs">
                                        Ahora KEPOS guarda a tus clientes automáticamente al pagar. ¡Realiza tu primera venta para verla aquí!
                                    </p>
                                </div>
                            ) : filteredClients.length === 0 ? (
                                <div className="text-center py-20 opacity-50">
                                    <span className="text-4xl">🔍</span>
                                    <p className="font-bold text-gray-500 mt-4">No se encontraron resultados para "{searchTerm}"</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-3">
                                    {filteredClients.map((client, idx) => (
                                        <div key={client.id} className="flex items-center p-4 rounded-2xl border border-gray-200 bg-white hover:border-indigo-300 hover:shadow-lg transition-all group">

                                            {/* Ranking Badge */}
                                            <div className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-xl bg-gray-50 rounded-full mr-4 shadow-sm border border-gray-100 font-serif">
                                                {getTierIcon(idx)}
                                            </div>

                                            {/* Info Cliente */}
                                            <div className="flex-grow min-w-0 mr-4">
                                                <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                                                    <h4 className="font-black text-gray-800 text-base truncate">{client.name}</h4>
                                                    {client.phone ? (
                                                        <span className="text-xs font-bold text-gray-500 font-mono tracking-wide">{client.phone}</span>
                                                    ) : (
                                                        <span className="text-[10px] font-bold text-red-400 bg-red-50 px-2 py-0.5 rounded">Sin Teléfono</span>
                                                    )}
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                                    <span className="text-[10px] font-black bg-indigo-50 text-indigo-700 px-2 py-1 rounded border border-indigo-100 uppercase">
                                                        Total: ${client.totalSpent.toFixed(2)}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded">
                                                        {client.visitCount} Visitas
                                                    </span>
                                                    <span className={`text-[10px] font-bold px-2 py-1 rounded border uppercase ${getLastVisitColor(client.lastVisit)}`}>
                                                        Ult. Vez: {new Date(client.lastVisit).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Botones de Acción */}
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => onSelectClient(client)}
                                                    className="flex-shrink-0 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black shadow-md shadow-indigo-100 active:scale-95 transition-all flex items-center gap-2 text-[10px] uppercase tracking-wide"
                                                    title="Llevar este cliente a un nuevo pedido"
                                                >
                                                    <span className="text-sm">🛍️</span> NUEVO PEDIDO
                                                </button>

                                                <button
                                                    onClick={() => handleSendWhatsapp(client)}
                                                    disabled={!client.phone || client.phone.length < 7}
                                                    className={`flex-shrink-0 px-4 py-3 rounded-xl font-black shadow-md active:scale-95 transition-all flex items-center gap-2 text-[10px] uppercase tracking-wide
                                             ${(client.phone && client.phone.length >= 7)
                                                            ? 'bg-green-500 hover:bg-green-600 text-white shadow-green-200'
                                                            : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none grayscale'}`}
                                                    title={client.phone ? 'Enviar mensaje por WhatsApp' : 'Este cliente no tiene teléfono registrado'}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" /></svg>
                                                    {client.phone && client.phone.length >= 7 ? 'WhatsApp' : 'Sin Tlf'}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LoyaltyModal;
