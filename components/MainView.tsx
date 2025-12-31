
import React, { useState, useEffect } from 'react';
import { Table, AppSettings, WaiterAssignments, MenuCategory, MenuItem, ModifierOption, AuditAction, ExpenseRecord, OrderItem, Employee } from '../types';
import MenuScreen from './MenuScreen';
import CartScreen from './CartScreen';
import TableSelectionScreen from './TableSelectionScreen';

interface MainViewProps {
  waiter: string;
  currentEmployee: Employee;
  tables: Table[];
  settings: AppSettings;
  menu: MenuCategory[];
  selectedTable: string | null;
  waiterAssignments: WaiterAssignments;
  onSelectTable: (tableNumber: string) => void;
  onDeselectTable: () => void;
  onAddItem: (item: MenuItem, selectedModifiers: ModifierOption[], categoryTitle?: string) => void;
  onUpdateQuantity: (orderItemId: string, newQuantity: number) => void;
  onRemoveItem: (orderItemId: string) => void;
  onOpenConfirmPayModal: (table: Table) => void;
  onFreeTable: (table: Table) => void;
  onOpenConfirmSendModal: (table: Table, itemsToCommit?: OrderItem[], isCancellation?: boolean, itemToCancel?: OrderItem) => void;
  onLogout: () => void;
  onGoToReports: () => void;
  onGoToSettings: () => void;
  onGoToKanban: () => void;
  onGoToAudit: () => void;
  onCreateToGoOrder: () => void;
  onOpenAddTableModal: () => void;
  getTable: (tableNumber: string) => Table;
  onUpdateObservations: (observations: string) => void;
  onUpdateCustomerName: (customerName: string) => void;
  onUpdateTable: (table: Table) => void;
  onShowQrModal: (data: { title: string; data: string; isImage?: boolean } | null) => void;
  onShowMessageModal: () => void;
  businessName: string;
  businessLogo: string;
  onOpenModifierModal: (item: MenuItem, categoryTitle?: string) => void;
  onOpenMoveTableModal: (table: Table) => void;
  onOpenPendingPaymentsModal: () => void;
  onPrintComanda: (table: Table) => void;
  onPrintDeliveryGuide: (table: Table) => void;
  isPrinterConnected: boolean;
  whatsappNumber: string;
  onRequestAdminCancel: (table: Table, itemId: string) => void;
  onOpenBarcodeScanner: () => void;
  onUnlockOrder: (table: Table) => void;
  onForceConfirmOrder: (table: Table) => void;
  onMarkItemAsServed: (table: Table, itemId: string) => void;
  onMarkTableAsServed: (table: Table) => void;
  onVoidTable: (table: Table) => void;
  onAuditLog: (action: AuditAction, details: string, orderCode?: string) => void;
  onUpdateDeliveryDetails: (tableNumber: string, details: { address: string; distance: number; fee: number; phone: string; coordinates: { lat: number; lng: number } }) => void;
  onUpdateOrderType: (tableNumber: string, type: 'mesa' | 'para llevar' | 'delivery') => void;
  storeCoordinates?: { lat: number; lng: number };
  onAddExpense: (expense: { amount: number; description: string; category: ExpenseRecord['category'] }) => void;
  onAddCashInjection: (amount: number, description: string) => void;
  onEditItem: (item: MenuItem, existingItem: OrderItem) => void;
  onApplyGlobalDiscount: (table: Table) => void;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
  onOpenQuote: () => void;
  onConvertToOrder: () => void;
  onQuickAddProduct: (categoryTitle: string) => void;
  isCashRegisterOpen: boolean;
  onOpenRegisterRequest: () => void;
}

const MainView: React.FC<MainViewProps> = (props) => {
  const { isCashRegisterOpen, onOpenRegisterRequest, onShowToast, waiter } = props;
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);

  const selectedTableObject = props.selectedTable !== null ? props.getTable(props.selectedTable) : null;

  const calculateTotals = () => {
    if (!selectedTableObject) return { count: 0, total: 0 };
    const count = selectedTableObject.order.filter(i => i.status !== 'cancelled').reduce((acc, item) => acc + item.quantity, 0);
    const total = selectedTableObject.order.filter(i => i.status !== 'cancelled').reduce((acc, item) => {
      const modTotal = item.selectedModifiers.reduce((mAcc, m) => mAcc + m.price, 0);
      return acc + (item.price + modTotal) * item.quantity;
    }, 0);
    return { count, total };
  };
  const { count: itemCount, total: cartTotal } = calculateTotals();

  useEffect(() => {
    if (!selectedTableObject) {
      setIsMobileCartOpen(false);
    }
  }, [selectedTableObject]);

  const findMenuItem = (orderItemName: string): MenuItem | undefined => {
    for (const category of props.menu) {
      const found = category.items.find(i => i.name === orderItemName);
      if (found) return found;
    }
    return undefined;
  };

  const handleEditRequest = (orderItem: OrderItem) => {
    const originalMenuItem = findMenuItem(orderItem.name);
    if (originalMenuItem) {
      props.onEditItem(originalMenuItem, orderItem);
    }
  };

  const handleActionWithCheck = (action: () => void, message: string) => {
    if (!isCashRegisterOpen) {
      onShowToast(message, 'warning');
      onOpenRegisterRequest();
      return;
    }
    action();
  };

  const handleAddItemWithCheck = (item: MenuItem, mods: ModifierOption[], cat?: string) => {
    handleActionWithCheck(() => props.onAddItem(item, mods, cat), 'Debe abrir la caja para agregar productos.');
  };


  const handleOpenModifierModalWithCheck = (item: MenuItem, cat?: string) => {
    handleActionWithCheck(() => props.onOpenModifierModal(item, cat), 'Debe abrir la caja para agregar productos.');
  };

  const handleOpenAddTableModalWithCheck = () => {
    handleActionWithCheck(props.onOpenAddTableModal, 'Debe abrir la caja para iniciar un nuevo pedido.');
  };

  return (
    <div className="h-[100dvh] flex flex-col bg-gradient-to-br from-slate-50 via-white to-slate-100 overflow-hidden relative">
      {/* ═══ CASH REGISTER CLOSED BANNER ═══ */}
      {!isCashRegisterOpen && waiter !== 'VISITANTE' && (
        <div className="flex-shrink-0 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white flex flex-col sm:flex-row items-center justify-center sm:justify-between px-6 py-3 shadow-2xl shadow-red-500/30 z-50 backdrop-blur-sm">
          <p className="text-sm font-black uppercase tracking-wider flex items-center gap-3">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
            </span>
            CAJA CERRADA - Opera en modo vista
          </p>
          <button
            onClick={onOpenRegisterRequest}
            className="mt-2 sm:mt-0 px-8 py-2.5 bg-white text-red-600 font-black rounded-2xl uppercase text-xs tracking-widest shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-300 border-2 border-white/20"
          >
            ⚡ ABRIR TURNO
          </button>
        </div>
      )}

      <div className="flex-grow overflow-hidden relative">
        {selectedTableObject ? (
          <div className="flex h-full relative overflow-hidden">
            {/* Panel Izquierdo (Menú) */}
            <div className={`w-full md:w-[60%] lg:w-[65%] xl:w-[70%] h-full overflow-hidden bg-gradient-to-br from-slate-50 to-white ${isMobileCartOpen ? 'hidden md:block' : 'block'}`}>
              <MenuScreen
                table={selectedTableObject}
                waiter={props.waiter}
                menu={props.menu}
                onAddItem={handleAddItemWithCheck}
                onOpenModifierModal={handleOpenModifierModalWithCheck}
                onGoToCart={() => setIsMobileCartOpen(true)}
                onDeselectTable={props.onDeselectTable}
                onOpenBarcodeScanner={props.onOpenBarcodeScanner}
                onQuickAddProduct={props.onQuickAddProduct}
              />
            </div>

            {/* Panel Derecho (Carrito) - Glass Effect */}
            <div className="hidden md:flex md:w-[40%] lg:w-[35%] xl:w-[30%] h-full bg-white/80 backdrop-blur-xl flex-col border-l border-slate-200/50 shadow-2xl shadow-slate-300/30 z-30 relative overflow-hidden">
              <button
                onClick={props.onDeselectTable}
                className="absolute top-4 right-4 z-50 p-2.5 bg-slate-100/80 backdrop-blur-sm hover:bg-red-100 text-slate-500 hover:text-red-600 rounded-2xl transition-all duration-300 hover:scale-110 hover:shadow-lg"
                title="Cerrar Ticket"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>

              <div className="h-full overflow-hidden flex flex-col">
                <CartScreen
                  table={selectedTableObject}
                  waiter={props.waiter}
                  settings={props.settings}
                  onUpdateQuantity={props.onUpdateQuantity}
                  onRemoveItem={props.onRemoveItem}
                  onBackToMenu={() => { }}
                  onOpenConfirmPayModal={props.onOpenConfirmPayModal}
                  onFreeTable={props.onFreeTable}
                  onOpenConfirmSendModal={props.onOpenConfirmSendModal}
                  onUpdateObservations={props.onUpdateObservations}
                  onUpdateCustomerName={props.onUpdateCustomerName}
                  onUpdateTable={props.onUpdateTable}
                  onOpenMoveTableModal={props.onOpenMoveTableModal}
                  onPrintComanda={props.onPrintComanda}
                  onPrintDeliveryGuide={props.onPrintDeliveryGuide}
                  isPrinterConnected={props.isPrinterConnected}
                  onForceConfirmOrder={props.onForceConfirmOrder}
                  onMarkItemAsServed={props.onMarkItemAsServed}
                  onMarkTableAsServed={props.onMarkTableAsServed}
                  onVoidTable={props.onVoidTable}
                  onUpdateDeliveryDetails={props.onUpdateDeliveryDetails}
                  onUpdateOrderType={props.onUpdateOrderType}
                  storeCoordinates={props.storeCoordinates}
                  onEditItem={handleEditRequest}
                  onShowToast={props.onShowToast}
                  onConvertToOrder={props.onConvertToOrder}
                  isCashRegisterOpen={props.isCashRegisterOpen}
                  onApplyGlobalDiscount={props.onApplyGlobalDiscount}
                  isAdmin={props.currentEmployee?.role === 'admin'}
                  menu={props.menu}
                />
              </div>
            </div>

            {/* Carrito Móvil (Full Screen) - Modern Glass */}
            {isMobileCartOpen && (
              <div className="md:hidden fixed inset-0 z-[100] bg-white flex flex-col animate-slideUp overflow-hidden">
                {/* Manual Header for Mobile Cart to ensure visibility */}
                <div className="flex-shrink-0 flex items-center justify-between p-4 bg-white border-b border-slate-100 z-50">
                  <button
                    onClick={() => setIsMobileCartOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-xs rounded-2xl shadow-xl shadow-emerald-200/50 active:scale-95 transition-all"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    AGREGAR MÁS
                  </button>
                  <div className="text-right">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">PEDIDO DE</p>
                    <p className="text-sm font-black text-slate-800 truncate max-w-[150px] uppercase">
                      {selectedTableObject.customerName || 'Cliente'}
                    </p>
                  </div>
                </div>

                {/* Cart Content */}
                <div className="flex-grow overflow-hidden">
                  <CartScreen
                    table={selectedTableObject}
                    waiter={props.waiter}
                    settings={props.settings}
                    onUpdateQuantity={props.onUpdateQuantity}
                    onRemoveItem={props.onRemoveItem}
                    onBackToMenu={() => setIsMobileCartOpen(false)}
                    onOpenConfirmPayModal={props.onOpenConfirmPayModal}
                    onFreeTable={props.onFreeTable}
                    onOpenConfirmSendModal={props.onOpenConfirmSendModal}
                    onUpdateObservations={props.onUpdateObservations}
                    onUpdateCustomerName={props.onUpdateCustomerName}
                    onUpdateTable={props.onUpdateTable}
                    onOpenMoveTableModal={props.onOpenMoveTableModal}
                    onPrintComanda={props.onPrintComanda}
                    onPrintDeliveryGuide={props.onPrintDeliveryGuide}
                    isPrinterConnected={props.isPrinterConnected}
                    onForceConfirmOrder={props.onForceConfirmOrder}
                    onMarkItemAsServed={props.onMarkItemAsServed}
                    onMarkTableAsServed={props.onMarkTableAsServed}
                    onVoidTable={props.onVoidTable}
                    onUpdateDeliveryDetails={props.onUpdateDeliveryDetails}
                    onUpdateOrderType={props.onUpdateOrderType}
                    storeCoordinates={props.storeCoordinates}
                    onEditItem={handleEditRequest}
                    onShowToast={props.onShowToast}
                    onConvertToOrder={props.onConvertToOrder}
                    isCashRegisterOpen={props.isCashRegisterOpen}
                    onApplyGlobalDiscount={props.onApplyGlobalDiscount}
                    isAdmin={props.currentEmployee?.role === 'admin'}
                    menu={props.menu}
                    hideHeader={true}
                  />
                </div>
              </div>
            )}

            {/* Mobile Cart FAB - Modern Glass Design */}
            {!isMobileCartOpen && (
              <div className="md:hidden fixed bottom-6 left-4 right-4 z-40">
                <button
                  onClick={() => setIsMobileCartOpen(true)}
                  className="w-full bg-gradient-to-r from-rose-500 via-red-500 to-rose-600 text-white p-5 rounded-3xl shadow-2xl shadow-red-300/50 flex justify-between items-center transform active:scale-[0.98] transition-all duration-300 border-2 border-white/20 backdrop-blur-sm hover:shadow-red-400/60"
                >
                  <div className="flex items-center gap-4">
                    <div className="bg-white/20 w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xl backdrop-blur-sm border border-white/20">
                      {itemCount}
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-semibold opacity-90 uppercase tracking-wider">Ver Pedido</p>
                      <p className="font-black text-lg leading-tight tracking-tight">
                        {selectedTableObject.customerName || `#${selectedTableObject.orderCode || selectedTableObject.number.slice(-4)}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-black tracking-tighter">${cartTotal.toFixed(2)}</p>
                  </div>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="h-full overflow-y-auto animate-fadeIn scrollbar-hide">
            <TableSelectionScreen
              waiter={props.waiter}
              currentEmployee={props.currentEmployee}
              tables={props.tables}
              waiterAssignments={props.waiterAssignments}
              onSelectTable={props.onSelectTable}
              onOpenAddTableModal={handleOpenAddTableModalWithCheck}
              getTable={props.getTable}
              businessLogo={props.businessLogo}
              onFreeTable={props.onFreeTable}
              onOpenConfirmPayModal={props.onOpenConfirmPayModal}
              onVoidTable={props.onVoidTable}
              onOpenQuote={props.onOpenQuote}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default MainView;

