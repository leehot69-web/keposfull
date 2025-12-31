
import React, { useState, useMemo } from 'react';
import { MenuItem, ModifierOption, ModifierGroup, ItemSize } from '../types';

interface ProductModifierModalProps {
    item: MenuItem;
    allModifierGroups: ModifierGroup[];
    initialSelections?: ModifierOption[];
    onClose: () => void;
    onAddToCart: (item: MenuItem, selectedModifiers: ModifierOption[], selectedSize?: string) => void;
}

const ProductModifierModal: React.FC<ProductModifierModalProps> = ({ item, allModifierGroups, initialSelections = [], onClose, onAddToCart }) => {
    const [showReview, setShowReview] = useState(false);

    const groupsToDisplay = useMemo(() => {
        if (!item.modifierGroupTitles) return [];
        return allModifierGroups.filter(group => item.modifierGroupTitles?.includes(group.title));
    }, [item.modifierGroupTitles, allModifierGroups]);

    const isPizzaProduct = useMemo(() => {
        return groupsToDisplay.some(g => g.selectionType === 'pizza_toppings');
    }, [groupsToDisplay]);

    const [selectedSize, setSelectedSize] = useState<ItemSize | null>(() => {
        if (!item.sizes || item.sizes.length === 0) return null;
        // Solo auto-seleccionar si hay tamaños, pero obligaremos a validar
        return item.sizes.length === 1 ? item.sizes[0] : null;
    });

    const [selectionsByGroup, setSelectionsByGroup] = useState<Record<string, ModifierOption[]>>(() => {
        const initialState: Record<string, ModifierOption[]> = {};
        groupsToDisplay.forEach(group => {
            const preSelected = initialSelections.filter(sel =>
                sel.groupTitle === group.title || group.options.some(opt => opt.name === sel.name)
            );
            initialState[group.title] = preSelected;
        });
        return initialState;
    });

    // LOGICA DE VALIDACION PARA ACTIVAR BOTON
    const isSelectionValid = useMemo(() => {
        // 1. Validar Tamaño si el producto los tiene
        if (item.sizes && item.sizes.length > 0 && !selectedSize) return false;

        // 2. Validar Selecciones Mínimas en cada grupo
        for (const group of groupsToDisplay) {
            const selections = selectionsByGroup[group.title] || [];
            if (selections.length < group.minSelection) {
                return false;
            }
        }
        return true;
    }, [item.sizes, selectedSize, groupsToDisplay, selectionsByGroup]);

    const handleSelectionChange = (group: ModifierGroup, option: ModifierOption, zone: 'whole' | 'left' | 'right' | 'none') => {
        setSelectionsByGroup(prev => {
            const newSelections = { ...prev };
            let currentGroupSelections = [...(newSelections[group.title] || [])];

            if (group.selectionType === 'pizza_toppings') {
                const existingIndex = currentGroupSelections.findIndex(mod => mod.name === option.name);
                const isSameZone = existingIndex >= 0 && currentGroupSelections[existingIndex].zone === zone;
                if (existingIndex >= 0) currentGroupSelections.splice(existingIndex, 1);
                if (!isSameZone && zone !== 'none') {
                    const basePrice = (selectedSize && option.sizePrices) ? (option.sizePrices[selectedSize.name] || option.price) : option.price;
                    const priceMultiplier = zone === 'whole' ? 1.0 : 0.5;
                    currentGroupSelections.push({ ...option, zone: zone, price: basePrice * priceMultiplier, groupTitle: group.title });
                }
            }
            else if (group.selectionType === 'single') {
                currentGroupSelections = [{ ...option, zone: 'whole', groupTitle: group.title }];
            } else {
                const existingCount = currentGroupSelections.filter(mod => mod.name === option.name).length;
                const totalSelected = currentGroupSelections.length;

                if (existingCount === 0) {
                    if (totalSelected < group.maxSelection) {
                        currentGroupSelections.push({ ...option, zone: 'whole', groupTitle: group.title });
                    }
                } else {
                    if (totalSelected < group.maxSelection) {
                        currentGroupSelections.push({ ...option, zone: 'whole', groupTitle: group.title });
                    } else {
                        const newItems = currentGroupSelections.filter(mod => mod.name !== option.name);
                        currentGroupSelections = newItems;
                    }
                }
            }
            newSelections[group.title] = currentGroupSelections;
            return newSelections;
        });
    };

    const calculateTotal = () => {
        let totalModifiersPrice = 0;
        groupsToDisplay.forEach(group => {
            const selections = selectionsByGroup[group.title] || [];

            if (group.pricingStrategy === 'smart' && group.smartPrice) {
                const extrasCount = Math.max(0, selections.length - group.minSelection);
                totalModifiersPrice += extrasCount * group.smartPrice;
            } else {
                selections.forEach(sel => {
                    totalModifiersPrice += sel.price;
                });
            }
        });
        return (selectedSize ? selectedSize.price : item.price) + totalModifiersPrice;
    };

    const handleFinalSubmit = () => {
        if (!isSelectionValid) return;
        let finalModifiers: ModifierOption[] = [];
        groupsToDisplay.forEach(group => {
            const selections = [...(selectionsByGroup[group.title] || [])];
            if (group.pricingStrategy === 'smart' && group.smartPrice) {
                selections.forEach((sel, index) => {
                    sel.price = (index >= group.minSelection) ? group.smartPrice! : 0;
                    sel.groupTitle = group.title;
                });
            } else {
                selections.forEach(sel => sel.groupTitle = group.title);
            }
            finalModifiers.push(...selections);
        });
        onAddToCart(item, finalModifiers, selectedSize?.name);
        onClose();
    };

    const handleAddClick = () => {
        if (!isSelectionValid) return;
        if (isPizzaProduct) setShowReview(true);
        else handleFinalSubmit();
    };

    const ZoneIconSelector = ({ currentZone, onSet }: { currentZone: string, onSet: (z: 'whole' | 'left' | 'right' | 'none') => void }) => {
        // Reduced size for compactness
        const iconClass = "w-9 h-9 border-2 rounded-full flex items-center justify-center transition-all duration-200 relative overflow-hidden shadow-sm";
        const activeClass = "border-red-600 bg-red-600 text-white font-black scale-105";
        const inactiveClass = "border-gray-300 bg-white text-gray-400 hover:border-gray-500 hover:text-gray-600";
        return (
            <div className="flex gap-1.5 items-center bg-gray-100 p-1.5 rounded-xl border border-gray-200">
                <button onClick={() => onSet('left')} className={`${iconClass} ${currentZone === 'left' ? activeClass : inactiveClass}`}>
                    <div className={`absolute inset-y-0 left-0 w-1/2 ${currentZone === 'left' ? 'bg-white/30' : 'bg-gray-300'}`}></div>
                    <div className="z-10 text-[9px] uppercase font-black">IZQ</div>
                </button>
                <button onClick={() => onSet('whole')} className={`${iconClass} ${currentZone === 'whole' ? activeClass : inactiveClass}`}>
                    <div className="z-10 text-[9px] uppercase font-black">TODO</div>
                </button>
                <button onClick={() => onSet('right')} className={`${iconClass} ${currentZone === 'right' ? activeClass : inactiveClass}`}>
                    <div className={`absolute inset-y-0 right-0 w-1/2 ${currentZone === 'right' ? 'bg-white/30' : 'bg-gray-300'}`}></div>
                    <div className="z-10 text-[9px] uppercase font-black">DER</div>
                </button>
            </div>
        );
    };

    const SummaryView = () => {
        const allSelected = groupsToDisplay.flatMap(g => {
            const selections = [...(selectionsByGroup[g.title] || [])];
            if (g.pricingStrategy === 'smart' && g.smartPrice) {
                return selections.map((s, i) => ({ ...s, price: i >= g.minSelection ? g.smartPrice! : 0 }));
            }
            return selections;
        });

        return (
            <div className="fixed inset-0 bg-gray-900/95 z-[210] flex items-center justify-center p-4 animate-fadeIn">
                <div className="bg-white rounded-[2rem] w-full max-w-md p-6 shadow-2xl flex flex-col max-h-[85vh]">
                    <h3 className="text-xl font-black text-gray-900 uppercase tracking-tighter mb-2 leading-tight">Verifica tu pedido</h3>
                    <p className="text-gray-400 text-xs font-bold uppercase tracking-widest border-b pb-4">Resumen para {item.name}</p>
                    <div className="flex-grow overflow-y-auto my-4 space-y-3 pr-2">
                        {selectedSize && (
                            <div className="flex justify-between items-center bg-gray-50 p-3 rounded-xl border border-gray-100">
                                <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Tamaño</span>
                                <span className="text-sm font-black text-gray-800 uppercase">{selectedSize.name}</span>
                            </div>
                        )}
                        <div className="space-y-2">
                            <span className="text-xs font-black text-red-400 uppercase tracking-widest">Detalles ({allSelected.length})</span>
                            {allSelected.length === 0 ? (
                                <p className="text-sm text-gray-400 italic">Receta estándar</p>
                            ) : (
                                allSelected.map((mod, i) => (
                                    <div key={i} className="flex justify-between items-center border-b border-gray-50 pb-2">
                                        <div className="flex flex-col">
                                            <span className="font-bold text-xs text-gray-800 uppercase leading-tight">{mod.name}</span>
                                            {mod.zone && mod.zone !== 'whole' && <span className="text-[9px] font-bold text-blue-500 uppercase">{mod.zone === 'left' ? 'Mitad Izquierda' : 'Mitad Derecha'}</span>}
                                            {mod.price === 0 && <span className="text-[9px] font-bold text-emerald-600 uppercase">Incluido</span>}
                                        </div>
                                        <span className={`font-black text-sm ${mod.price > 0 ? 'text-gray-900' : 'text-emerald-600'}`}>
                                            {mod.price > 0 ? `$${mod.price.toFixed(2)}` : '$0.00'}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                    <div className="mt-auto border-t pt-4">
                        <div className="flex justify-between mb-4 items-baseline">
                            <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Monto Total</span>
                            <span className="text-3xl font-black text-gray-900 tracking-tighter font-mono">${calculateTotal().toFixed(2)}</span>
                        </div>
                        <div className="flex gap-3">
                            <button onClick={() => setShowReview(false)} className="flex-1 py-4 font-black text-gray-400 bg-gray-50 rounded-xl uppercase text-xs tracking-widest hover:bg-gray-100">Corregir</button>
                            <button onClick={handleFinalSubmit} className="flex-[2] py-4 font-black text-white bg-green-600 rounded-xl shadow-lg uppercase text-xs tracking-wide hover:bg-green-700">CONFIRMAR</button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[200] p-4 backdrop-blur-sm" onClick={onClose}>
            {showReview && <SummaryView />}
            <div className="bg-white rounded-[2rem] shadow-2xl p-6 w-full max-w-2xl max-h-[94vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <header className="flex-shrink-0 border-b border-gray-100 pb-3 mb-2 flex justify-between items-start">
                    <div className="min-w-0 pr-4">
                        <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tighter uppercase truncate leading-tight">{item.name}</h2>
                        <p className="text-gray-400 text-[10px] font-bold uppercase tracking-[0.2em]">Personalización</p>
                    </div>
                    <button onClick={onClose} className="p-2 bg-gray-100 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-200 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </header>

                <div className="flex-grow overflow-y-auto pr-2 space-y-6 custom-scrollbar pt-2">
                    {item.sizes && item.sizes.length > 0 && (
                        <section>
                            <h3 className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] mb-2">1. ELIGE TAMAÑO</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {item.sizes.map(sz => (
                                    <button key={sz.name} onClick={() => setSelectedSize(sz)}
                                        className={`flex flex-col items-center justify-center p-2 min-h-[3.5rem] rounded-xl border-2 transition-all ${selectedSize?.name === sz.name ? 'border-red-600 bg-red-50 ring-1 ring-red-100' : 'border-gray-100 bg-gray-50 text-gray-400 hover:bg-gray-100'}`}
                                    >
                                        <div className={`font-black text-xs sm:text-sm uppercase text-center leading-tight ${selectedSize?.name === sz.name ? 'text-red-600' : 'text-gray-700'}`}>{sz.name}</div>
                                    </button>
                                ))}
                            </div>
                        </section>
                    )}

                    {groupsToDisplay.map((group, idx) => {
                        const currentGroupSelections = selectionsByGroup[group.title] || [];
                        const isPizzaTopping = group.selectionType === 'pizza_toppings';
                        const isSmart = group.pricingStrategy === 'smart';
                        const hasMetMin = currentGroupSelections.length >= group.minSelection;

                        return (
                            <section key={group.title}>
                                <div className="flex justify-between items-center mb-2 sticky top-0 bg-white z-10 py-1">
                                    <h3 className={`text-[10px] font-black uppercase tracking-[0.2em] ${isPizzaTopping ? 'text-red-600' : 'text-gray-800'}`}>
                                        {group.title.toUpperCase()} {!hasMetMin && <span className="text-red-500 font-black ml-1">*</span>}
                                    </h3>
                                    {isSmart && (
                                        <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 uppercase">
                                            {group.minSelection} incl. • Extra: ${group.smartPrice?.toFixed(2)}
                                        </span>
                                    )}
                                </div>
                                <div className={isPizzaTopping ? "space-y-2" : "grid grid-cols-1 sm:grid-cols-2 gap-2"}>
                                    {group.options.map(option => {
                                        const isSelected = currentGroupSelections.some(mod => mod.name === option.name);
                                        const selectionCount = currentGroupSelections.filter(mod => mod.name === option.name).length;
                                        const selectionIndex = currentGroupSelections.findIndex(mod => mod.name === option.name);
                                        const selection = currentGroupSelections[selectionIndex];
                                        const currentZone = selection?.zone || 'none';

                                        let displayPrice = 0;
                                        if (isPizzaTopping) {
                                            const base = (selectedSize && option.sizePrices) ? (option.sizePrices[selectedSize.name] || option.price) : option.price;
                                            displayPrice = base;
                                        } else if (!isSmart) {
                                            displayPrice = option.price;
                                        }

                                        if (isPizzaTopping) {
                                            return (
                                                <div key={option.name} className={`flex items-center justify-between py-2 px-3 rounded-xl border-2 transition-all ${currentZone !== 'none' ? 'bg-white border-red-200 shadow-sm ring-1 ring-red-50' : 'bg-gray-50 border-transparent hover:bg-gray-100'}`}>
                                                    <div className="flex flex-col pl-1">
                                                        <span className={`font-black text-xs uppercase tracking-tight leading-tight ${currentZone !== 'none' ? 'text-red-600' : 'text-gray-700'}`}>{option.name}</span>
                                                        {displayPrice > 0 && <span className="text-[9px] font-bold text-gray-400">+ ${displayPrice.toFixed(2)}</span>}
                                                    </div>
                                                    <ZoneIconSelector currentZone={currentZone} onSet={(z) => handleSelectionChange(group, option, z)} />
                                                </div>
                                            );
                                        } else {
                                            const isActuallyIncluded = isSmart && isSelected && selectionIndex < group.minSelection;
                                            const isActuallyExtra = isSmart && isSelected && selectionIndex >= group.minSelection;

                                            return (
                                                <button key={option.name} onClick={() => handleSelectionChange(group, option, 'whole')}
                                                    className={`w-full text-left py-3 px-4 rounded-xl border-2 transition-all flex items-center justify-between group ${isSelected ? (isActuallyExtra ? 'border-amber-400 bg-amber-50' : 'border-red-500 bg-red-50') : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50'}`}
                                                >
                                                    <div className="flex-grow">
                                                        <div className="flex items-baseline gap-2">
                                                            <span className={`font-black text-xs uppercase tracking-tight leading-none ${isSelected ? (isActuallyExtra ? 'text-amber-800' : 'text-red-700') : 'text-gray-700'}`}>{option.name}</span>
                                                            {selectionCount > 1 && (
                                                                <span className="bg-red-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full shadow-sm ml-2">{selectionCount}x</span>
                                                            )}
                                                            {!isSmart && option.price > 0 && <span className="text-[10px] font-bold text-gray-400 ml-1">+${option.price.toFixed(2)}</span>}
                                                        </div>
                                                        {isSelected && isSmart && (
                                                            <div className={`text-[9px] font-bold mt-0.5 uppercase leading-none ${isActuallyIncluded ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                                {isActuallyIncluded ? '✓ Incluida' : `+ $${group.smartPrice?.toFixed(2)}`}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {isSelected && (
                                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-white ml-2 shadow-sm ${isActuallyExtra ? 'bg-amber-500' : 'bg-red-500'}`}>
                                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                                                        </div>
                                                    )}
                                                </button>
                                            );
                                        }
                                    })}
                                </div>
                            </section>
                        );
                    })}
                </div>

                <footer className="flex-shrink-0 mt-4 pt-4 border-t border-gray-100 bg-white">
                    <div className="flex justify-between items-baseline mb-4">
                        <span className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em]">Total Final</span>
                        <span className="text-3xl font-black text-gray-900 tracking-tighter font-mono">${calculateTotal().toFixed(2)}</span>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="flex-1 py-4 font-black text-gray-500 bg-gray-100 rounded-xl uppercase text-xs tracking-widest hover:bg-gray-200 transition-colors">Cancelar</button>
                        <button
                            onClick={handleAddClick}
                            disabled={!isSelectionValid}
                            className={`flex-[2.5] py-4 font-black text-white rounded-xl shadow-lg uppercase tracking-wide text-sm transition-all active:scale-95 ${isSelectionValid ? 'bg-red-600 hover:bg-red-700 shadow-red-100' : 'bg-gray-300 shadow-none cursor-not-allowed'}`}
                        >
                            {isSelectionValid ? 'AGREGAR' : 'COMPLETAR'}
                        </button>
                    </div>
                </footer>
            </div>
        </div>
    );
};

export default ProductModifierModal;
