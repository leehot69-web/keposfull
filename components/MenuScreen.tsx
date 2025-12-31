import React, { useState, useMemo, useRef, useEffect } from 'react';
import { MenuItem, Table, MenuCategory, ModifierOption } from '../types';

interface MenuScreenProps {
  table: Table | null;
  waiter: string;
  menu: MenuCategory[];
  onAddItem: (item: MenuItem, selectedModifiers: ModifierOption[], categoryTitle?: string) => void;
  onOpenModifierModal: (item: MenuItem, categoryTitle?: string) => void;
  onGoToCart: () => void;
  onDeselectTable: () => void;
  onOpenBarcodeScanner: () => void;
  onQuickAddProduct: (categoryTitle: string) => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// MENU ITEM CARD - DISEÑO 2025 CON GLASSMORPHISM
// ═══════════════════════════════════════════════════════════════════════════
const MenuItemCard: React.FC<{
  item: MenuItem;
  onAdd: (item: MenuItem, event: React.MouseEvent<HTMLElement>, categoryTitle?: string) => void;
  onModify: (item: MenuItem, categoryTitle?: string) => void;
  quantityInCart: number;
  isDisabled?: boolean;
  categoryTitle?: string;
}> = ({ item, onAdd, onModify, quantityInCart, isDisabled, categoryTitle }) => {
  const hasModifiers = item.modifierGroupTitles && item.modifierGroupTitles.length > 0;

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    if (hasModifiers) {
      onModify(item, categoryTitle);
    } else {
      onAdd(item, null as any, categoryTitle);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className={`
        group relative flex flex-col 
        bg-white/80 backdrop-blur-sm
        rounded-[1.75rem] 
        shadow-sm hover:shadow-xl hover:shadow-slate-200/50
        border border-slate-100/80
        p-2.5 
        transition-all duration-500 ease-out
        hover:-translate-y-2 hover:scale-[1.02]
        ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
      `}
    >
      {/* Quantity Badge */}
      {quantityInCart > 0 && (
        <div className="absolute -top-2 -right-2 z-30">
          <div className="relative">
            <div className="absolute inset-0 bg-rose-500 rounded-full animate-ping opacity-50" />
            <div className="relative bg-gradient-to-br from-rose-500 to-red-600 text-white text-xs font-black w-7 h-7 rounded-full flex items-center justify-center border-2 border-white shadow-lg shadow-rose-300/50">
              {quantityInCart}
            </div>
          </div>
        </div>
      )}

      {/* Image Container */}
      <div className="h-36 w-full relative overflow-hidden rounded-[1.25rem] bg-gradient-to-br from-slate-50 to-slate-100 mb-3">
        {item.image ? (
          <img
            src={item.image}
            alt={item.name}
            className="w-full h-full object-cover transition-all duration-700 group-hover:scale-110 group-hover:brightness-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-300 text-4xl">
            🍕
          </div>
        )}

        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      </div>

      {/* Content */}
      <div className="px-2 pb-2 flex-grow flex flex-col">
        <h3 className="text-sm font-black text-slate-800 leading-tight uppercase tracking-tight line-clamp-2 mb-2">
          {item.name}
        </h3>

        <div className="mt-auto flex justify-between items-center pt-2">
          <span className="text-2xl font-black text-slate-900 tracking-tight">
            ${item.price.toFixed(2)}
          </span>

          {/* Action Button */}
          <div className={`
              w-10 h-10 rounded-2xl flex items-center justify-center 
              transition-all duration-300 transform
              ${hasModifiers
              ? 'bg-gradient-to-br from-amber-100 to-orange-100 text-orange-500 group-hover:scale-110 group-hover:shadow-lg group-hover:shadow-orange-200/50'
              : 'bg-slate-100 text-slate-400 group-hover:bg-gradient-to-br group-hover:from-emerald-100 group-hover:to-teal-100 group-hover:text-emerald-500 group-hover:scale-110'
            }
            `}>
            {hasModifiers ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Hover Glow Effect */}
      <div className="absolute inset-0 rounded-[1.75rem] opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-gradient-to-t from-white/30 to-transparent" />
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// MENU SCREEN - PANTALLA PRINCIPAL DE MENÚ
// ═══════════════════════════════════════════════════════════════════════════
const MenuScreen: React.FC<MenuScreenProps> = ({ table, waiter, menu, onAddItem, onOpenModifierModal, onDeselectTable, onOpenBarcodeScanner, onQuickAddProduct }) => {
  if (!table) return null;

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const categoryRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => { if (menu.length > 0 && !activeCategory) setActiveCategory(menu[0].title); }, [menu]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return menu.map(cat => ({
      ...cat,
      items: cat.items.filter(i => {
        const matchesSearch = !q || i.name.toLowerCase().includes(q) || i.description?.toLowerCase().includes(q);
        // Only show items that are marked as available
        return matchesSearch && i.available !== false;
      })
    })).filter(cat => cat.items.length > 0);
  }, [searchQuery, menu]);

  const handleCategoryClick = (title: string) => {
    categoryRefs.current[title]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveCategory(title);
  };

  const isGuestMode = waiter === 'VISITANTE';

  return (
    <div className="bg-gradient-to-br from-slate-50 via-white to-slate-100 w-full h-full flex flex-col overflow-hidden relative">
      {/* ═══ HEADER ═══ */}
      <div className="flex-shrink-0 bg-white/80 backdrop-blur-xl z-20 px-4 pt-4 sm:px-6 sm:pt-6 sticky top-0 border-b border-slate-200/50">
        <div className="flex items-center gap-4 mb-4">
          {/* Back Button */}
          <button
            onClick={onDeselectTable}
            className="w-12 h-12 flex items-center justify-center bg-white shadow-md hover:shadow-lg border border-slate-200/50 rounded-2xl text-slate-400 hover:text-slate-600 transition-all duration-300 active:scale-95 hover:scale-105"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          {/* Title */}
          <div className="flex-grow min-w-0">
            <h1 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-800 to-slate-600 uppercase tracking-tighter truncate leading-none mb-1">
              {table.customerName || `Ticket ${table.number}`}
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              {waiter}
            </p>
          </div>

          {/* Search Bar */}
          <div className="relative w-72 hidden md:block">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Buscar producto..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 text-sm font-bold bg-white/70 backdrop-blur-sm border-2 border-slate-200/50 rounded-2xl focus:ring-4 focus:ring-orange-200/50 focus:border-orange-400 outline-none transition-all duration-300 shadow-sm hover:shadow-md placeholder:text-slate-300"
            />
          </div>

          {/* Barcode Scanner */}
          <button
            onClick={onOpenBarcodeScanner}
            className="p-3.5 bg-white border border-slate-200/50 shadow-md hover:shadow-lg rounded-2xl text-slate-400 hover:text-slate-600 transition-all duration-300 hover:scale-105"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-16v16M4 8h4m-4 8h4m-4-4h16" />
            </svg>
          </button>
        </div>

        {/* ═══ CATEGORY PILLS ═══ */}
        <div className="flex items-center gap-3 overflow-x-auto pb-0 pt-2 scrollbar-hide px-4 -mx-4">
          {menu.map((category, idx) => {
            const parts = category.title.split(' ');
            const icon = parts[0];
            const label = parts.slice(1).join(' ');
            const isActive = activeCategory === category.title;

            // Cycle through pill colors based on index
            const variants = ['btn-pill-turquoise', 'btn-pill-magenta', 'btn-pill-orange', 'btn-pill-green'];
            const variant = variants[idx % variants.length];

            return (
              <button
                key={category.title}
                onClick={() => handleCategoryClick(category.title)}
                className={`
                  btn-pill transition-all duration-300 !px-6 mb-0
                  ${variant}
                  ${isActive
                    ? `z-30 scale-110 shadow-xl ring-4 ring-white`
                    : `opacity-40 hover:opacity-100 shadow-none scale-90`
                  }
                `}
              >
                <div className={`
                    icon-circle shadow-none w-9 h-9 
                    ${isActive ? 'bg-white/30' : 'bg-white'}
                `}>
                  <span className={`text-xl transition-transform duration-300 ${isActive ? 'text-white' : ''}`}>
                    {icon}
                  </span>
                </div>
                <span className={`text-[10px] font-black uppercase whitespace-nowrap text-white`}>
                  {label || icon}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ═══ MENU GRID DENTRO DE NUBE/GLOBO ═══ */}
      <div
        className="flex-grow flex flex-col p-4 sm:p-6 overflow-hidden relative"
        style={{
          '--bubble-color': (['#11a89d', '#9d1a55', '#e89641', '#4b8d52'][menu.findIndex(c => c.title === activeCategory) % 4] || '#9d1a55'),
          '--arrow-x': `${Math.min(90, Math.max(10, ((menu.findIndex(c => c.title === activeCategory) + 0.5) / menu.length) * 100))}%`
        } as any}
      >
        <div className="relative flex-grow flex flex-col">
          {/* Pico del Globo */}
          <div className="bubble-arrow" />

          {/* Cuerpo del Globo (Contenedor de Productos) */}
          <main className="menu-bubble-frame flex-grow overflow-y-auto px-4 sm:px-6 pb-20 scroll-smooth custom-scrollbar">
            {filteredMenu.map((category) => (
              <section
                key={category.title}
                ref={el => { categoryRefs.current[category.title] = el; }}
                className="mb-10"
              >
                {/* Category Header */}
                <div className="flex items-center gap-4 mb-5 mt-8">
                  <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight">
                    {category.title}
                  </h2>
                  <div className="h-[3px] flex-grow bg-gradient-to-r from-slate-200 via-slate-100 to-transparent rounded-full" />
                </div>

                {/* Items Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5 sm:gap-6">
                  {category.items.map((item) => (
                    <MenuItemCard
                      key={item.name}
                      item={item}
                      onAdd={(it, _, cat) => onAddItem(it, [], cat)}
                      onModify={(it, cat) => onOpenModifierModal(it, cat)}
                      categoryTitle={category.title}
                      quantityInCart={table.order.filter(i => i.name === item.name).reduce((s, c) => s + c.quantity, 0)}
                    />
                  ))}

                  {/* Quick Add Button */}
                  {!isGuestMode && !searchQuery && (
                    <button
                      onClick={() => onQuickAddProduct(category.title)}
                      className="
                                group bg-white/60 backdrop-blur-sm
                                rounded-[1.75rem] border-2 border-dashed border-slate-200 
                                hover:border-emerald-400 hover:bg-emerald-50/50
                                transition-all duration-300 
                                flex flex-col items-center justify-center min-h-[16rem]
                                hover:shadow-xl hover:shadow-emerald-100/50
                                hover:scale-[1.02] hover:-translate-y-1
                              "
                    >
                      <div className="w-14 h-14 rounded-full bg-white shadow-md flex items-center justify-center text-slate-300 group-hover:text-emerald-500 group-hover:shadow-lg group-hover:scale-110 transition-all duration-300 mb-3 border-2 border-slate-50">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                        </svg>
                      </div>
                      <span className="text-[10px] font-black uppercase text-slate-400 group-hover:text-emerald-600 tracking-widest">
                        Añadir Nuevo
                      </span>
                    </button>
                  )}
                </div>
              </section>
            ))}
          </main>
        </div>
      </div>
    </div>
  );
};

export default MenuScreen;