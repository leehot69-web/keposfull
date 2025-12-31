
import React, { useState } from 'react';
import { OrderItem, MenuItem } from '../types';

interface ItemOptionsModalProps {
    orderItem: OrderItem;
    menuItem: MenuItem;
    onClose: () => void;
    onSave: (updatedItem: OrderItem) => void;
    isSent: boolean;
    isAdmin: boolean;
}

const ItemOptionsModal: React.FC<ItemOptionsModalProps> = ({ orderItem, menuItem, onClose, onSave, isSent, isAdmin }) => {
    const [price, setPrice] = useState(orderItem.price);
    const [discount, setDiscount] = useState(orderItem.discount || 0);
    const [discountType, setDiscountType] = useState<'percentage' | 'flat'>(orderItem.discountType || 'percentage');
    const [voidReason, setVoidReason] = useState(orderItem.voidReason || '');

    const priceLists = [
        { label: 'Regular', price: menuItem.price },
        { label: 'Delivery', price: menuItem.priceDelivery || menuItem.price },
        { label: 'Mayoreo/B', price: menuItem.priceB || menuItem.price },
    ];

    const handleSave = () => {
        onSave({
            ...orderItem,
            price,
            discount,
            discountType,
            voidReason: isSent ? voidReason : undefined
        });
    };

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[300] p-4" onClick={onClose}>
            <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-slideUp" onClick={e => e.stopPropagation()}>
                <div className="bg-gradient-to-r from-slate-800 to-slate-900 p-6 text-white text-center">
                    <h2 className="text-xl font-black uppercase tracking-tight">{orderItem.name}</h2>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Opciones de Ítem</p>
                </div>

                <div className="p-6 space-y-6 overflow-y-auto">
                    {/* Price Lists - Admin Only */}
                    {isAdmin && (
                        <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-3">Lista de Precios (Admin)</label>
                            <div className="grid grid-cols-3 gap-2">
                                {priceLists.map((pl, i) => (
                                    <button
                                        key={i}
                                        onClick={() => setPrice(pl.price)}
                                        className={`py-3 px-2 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-1 ${price === pl.price ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
                                    >
                                        <span className="text-[9px] font-black uppercase">{pl.label}</span>
                                        <span className="text-xs font-bold">${pl.price.toFixed(2)}</span>
                                    </button>
                                ))}
                            </div>
                            <div className="mt-4">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Precio Manual</label>
                                <input
                                    type="number"
                                    value={price}
                                    onChange={(e) => setPrice(Number(e.target.value))}
                                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-black text-lg outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>
                    )}

                    {/* Discounts */}
                    <div className="pt-4 border-t border-slate-100">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-3">Descuento Individual</label>
                        <div className="flex gap-2 mb-3">
                            <button
                                onClick={() => setDiscountType('percentage')}
                                className={`flex-1 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${discountType === 'percentage' ? 'bg-rose-500 text-white shadow-md' : 'bg-slate-100 text-slate-400'}`}
                            >
                                Porcentaje (%)
                            </button>
                            <button
                                onClick={() => setDiscountType('flat')}
                                className={`flex-1 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${discountType === 'flat' ? 'bg-rose-500 text-white shadow-md' : 'bg-slate-100 text-slate-400'}`}
                            >
                                Monto Fijo ($)
                            </button>
                        </div>
                        <div className="relative">
                            <input
                                type="number"
                                value={discount}
                                onChange={(e) => setDiscount(Number(e.target.value))}
                                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-[1.5rem] font-black text-2xl outline-none focus:border-rose-500 pr-12"
                                placeholder="0.00"
                            />
                            <span className="absolute right-6 top-1/2 -translate-y-1/2 font-black text-slate-400 text-xl">
                                {discountType === 'percentage' ? '%' : '$'}
                            </span>
                        </div>
                    </div>

                    {/* Void Reason (if item sent) */}
                    {isSent && (
                        <div className="pt-4 border-t border-slate-100 animate-fadeIn">
                            <label className="text-[10px] font-black text-rose-500 uppercase tracking-widest block mb-3">Motivo de Modificación / Devolución</label>
                            <textarea
                                value={voidReason}
                                onChange={(e) => setVoidReason(e.target.value)}
                                placeholder="Ej: Error de cocina, cambio de opinión..."
                                className="w-full p-4 bg-rose-50/30 border border-rose-100 rounded-2xl font-bold text-sm text-slate-700 outline-none focus:border-rose-300 min-h-[80px]"
                            />
                        </div>
                    )}
                </div>

                <div className="p-6 bg-slate-50 flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-4 font-black text-slate-400 uppercase text-[10px] tracking-widest"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleSave}
                        className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-indigo-200 active:scale-95"
                    >
                        Aplicar
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ItemOptionsModal;
