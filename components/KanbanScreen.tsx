
import React, { useState, useEffect } from 'react';
import { Table, OrderItem } from '../types';

interface KanbanScreenProps {
  orders: Table[];
  onGoToTables: () => void;
  onSelectOrder: (tableNumber: string) => void;
  getWaiterForTable: (tableNumber: string) => string;
}

const LiveTimer: React.FC<{ startTime: number }> = ({ startTime }) => {
  const [elapsed, setElapsed] = useState<string>('00:00');
  const [colorClass, setColorClass] = useState<string>('bg-emerald-500');

  useEffect(() => {
    const update = () => {
      const now = Date.now();
      const diff = now - startTime;
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);

      setElapsed(`${mins}:${secs.toString().padStart(2, '0')}`);

      // Color logic based on minutes
      if (mins < 8) setColorClass('bg-emerald-500');
      else if (mins < 15) setColorClass('bg-amber-500');
      else setColorClass('bg-rose-500');
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  return (
    <div className={`w-full ${colorClass} text-white py-2 px-4 flex justify-between items-center transition-colors duration-500`}>
      <div className="flex items-center gap-2">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span className="text-xl font-black tracking-tighter tabular-nums">{elapsed}</span>
      </div>
      <span className="text-[10px] font-black uppercase opacity-80 letter-spacing-widest">Tiempo de Espera</span>
    </div>
  );
};

const OrderCard: React.FC<{ order: Table; onSelect: () => void; waiterName: string }> = ({ order, onSelect, waiterName }) => {
  const total = order.order.reduce((acc, item) => {
    const modifiersTotal = item.selectedModifiers.reduce((modAcc, mod) => modAcc + (Number(mod.price) || 0), 0);
    return acc + (Number(item.price) + modifiersTotal) * item.quantity;
  }, 0);

  const displayName = order.orderType === 'para llevar'
    ? (order.customerName || `Llevar #${order.number}`)
    : `Mesa ${order.number}`;

  return (
    <div
      onClick={onSelect}
      className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden flex flex-col transition-all active:scale-95 cursor-pointer hover:shadow-2xl hover:border-blue-200 group"
    >
      {/* Header with Timer */}
      {order.sentToKitchenAt ? (
        <LiveTimer startTime={order.sentToKitchenAt} />
      ) : (
        <div className="bg-slate-400 text-white py-2 px-4 flex justify-between items-center">
          <span className="text-xl font-black tabular-nums">--:--</span>
          <span className="text-[10px] font-black uppercase">Pendiente</span>
        </div>
      )}

      {/* Order Info */}
      <div className="p-4 flex flex-col flex-grow bg-white/50 backdrop-blur-sm">
        <div className="flex justify-between items-start mb-3">
          <div>
            <h3 className="font-black text-lg text-slate-800 uppercase tracking-tight leading-none mb-1">
              {displayName}
            </h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{waiterName}</p>
          </div>
          {order.orderCode && (
            <span className="text-[10px] font-black bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200 uppercase">
              #{order.orderCode}
            </span>
          )}
        </div>

        {/* ITEMS LIST (THE MEAT) */}
        <div className="flex-grow space-y-2 mb-4 max-h-[180px] overflow-y-auto pr-1 scrollbar-hide">
          {order.order.map((item, idx) => (
            <div key={idx} className="border-b border-slate-50 pb-2 last:border-0">
              <div className="flex items-start gap-2">
                <span className="bg-slate-900 text-white text-[10px] font-black h-5 w-5 rounded flex items-center justify-center flex-shrink-0 mt-0.5">
                  {item.quantity}
                </span>
                <div className="flex-grow">
                  <p className="text-sm font-black text-slate-800 leading-tight uppercase">{item.name}</p>
                  {item.selectedModifiers.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {item.selectedModifiers.map((mod, mi) => (
                        <span key={mi} className="text-[9px] font-bold bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded uppercase border border-blue-100">
                          + {mod.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-auto pt-3 border-t border-slate-100 flex justify-between items-end">
          <div className="flex gap-1.5">
            {order.orderType === 'delivery' && <span className="w-6 h-6 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center text-xs">🛵</span>}
            {order.orderType === 'para llevar' && <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-lg flex items-center justify-center text-xs">🛍️</span>}
            {order.orderType === 'mesa' && <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center text-xs">🍽️</span>}
          </div>
          <p className="text-right font-black text-2xl text-slate-900 tracking-tighter">${total.toFixed(2)}</p>
        </div>
      </div>
    </div>
  );
};

const KanbanColumn: React.FC<{
  title: string;
  color: string;
  icon: string;
  orders: Table[];
  onSelectOrder: (tableNumber: string) => void;
  getWaiterForTable: (tableNumber: string) => string;
}> = ({ title, color, icon, orders, onSelectOrder, getWaiterForTable }) => (
  <div className="flex-shrink-0 w-80 flex flex-col h-full">
    {/* Column Header */}
    <div className="flex items-center gap-3 mb-4 px-2">
      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl shadow-lg shadow-black/5 ${color} text-white`}>
        {icon}
      </div>
      <div>
        <h2 className="font-black text-sm text-slate-800 uppercase tracking-widest leading-none">{title}</h2>
        <p className="text-xs font-bold text-slate-400 mt-1 uppercase">{orders.length} pedidos</p>
      </div>
    </div>

    {/* Column Content */}
    <div className="flex-grow overflow-y-auto space-y-6 pr-2 scrollbar-hide pb-10">
      {orders.length > 0 ? (
        orders.sort((a, b) => (a.sentToKitchenAt || 0) - (b.sentToKitchenAt || 0)).map(order => (
          <OrderCard
            key={order.number}
            order={order}
            onSelect={() => onSelectOrder(order.number)}
            waiterName={getWaiterForTable(order.number)}
          />
        ))
      ) : (
        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2rem] py-20 flex flex-col items-center justify-center text-center px-4 grayscale opacity-40">
          <div className="text-4xl mb-3">🕳️</div>
          <p className="font-black text-slate-400 uppercase text-[10px] tracking-[0.2em] leading-tight">Sin actividad<br />en esta etapa</p>
        </div>
      )}
    </div>
  </div>
);

const KanbanScreen: React.FC<KanbanScreenProps> = ({ orders, onGoToTables, onSelectOrder, getWaiterForTable }) => {
  const draftOrders = orders.filter(o => o.status === 'borrador');
  const kitchenOrders = orders.filter(o => o.status === 'no pagada');
  const debtOrders = orders.filter(o => o.status === 'deuda');
  const paidOrders = orders.filter(o => o.status === 'pagada');

  return (
    <div className="h-screen flex flex-col bg-[#F9FAFB]">
      <header className="flex-shrink-0 flex items-center justify-between p-6 bg-white border-b border-slate-100 z-10">
        <div className="flex items-center gap-6">
          <button onClick={onGoToTables} className="w-12 h-12 bg-slate-100 text-slate-600 rounded-2xl flex items-center justify-center hover:bg-slate-200 transition-all active:scale-90">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight uppercase leading-none mb-1">Gabinete de Control</h1>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Monitoreo de Cocina y Despacho en Tiempo Real</p>
          </div>
        </div>

        <div className="flex items-center gap-4 bg-slate-100 p-2 rounded-2xl">
          <div className="flex items-center gap-2 px-3">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-[10px] font-black text-slate-600 uppercase">Sistema Online</span>
          </div>
        </div>
      </header>

      <main className="flex-grow flex gap-8 overflow-x-auto p-8 pt-6 scrollbar-hide">
        <KanbanColumn title="Sala de Espera" icon="📝" color="bg-slate-500" orders={draftOrders} onSelectOrder={onSelectOrder} getWaiterForTable={getWaiterForTable} />
        <KanbanColumn title="Mando de Cocina" icon="🔥" color="bg-orange-500" orders={kitchenOrders} onSelectOrder={onSelectOrder} getWaiterForTable={getWaiterForTable} />
        <KanbanColumn title="Despacho / Cobro" icon="💰" color="bg-indigo-600" orders={debtOrders} onSelectOrder={onSelectOrder} getWaiterForTable={getWaiterForTable} />
        <KanbanColumn title="Archivo de Hoy" icon="✅" color="bg-emerald-600" orders={paidOrders} onSelectOrder={onSelectOrder} getWaiterForTable={getWaiterForTable} />
      </main>
    </div>
  );
};

export default KanbanScreen;
