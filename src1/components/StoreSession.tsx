
import React, { useState, useMemo, useEffect } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { db } from '../db';
import {
    Table, MenuItem, ModifierOption, SaleRecord, AppSettings, StoreProfile,
    WaiterAssignments, DailyClosure,
    OrderItem, CashRegisterState, View,
    AuditAction,
    MenuCategory,
    Employee
} from '../types';

import MainView from './MainView';
import ReportsScreen from './ReportsScreen';
import SettingsScreen from './SettingsScreen';
import KanbanScreen from './KanbanScreen';
import AuditScreen from './AuditScreen';
import ProductModifierModal from './ProductModifierModal';
import ConfirmPayModal from './ConfirmPayModal';
import ConfirmSendModal from './ConfirmSendModal';
import AddTableModal from './AddTableModal';
import BarcodeScannerModal from './BarcodeScannerModal';
import VoidReasonModal from './VoidReasonModal';
import CashReconciliationModal from './CashReconciliationModal';
import AdminAuthModal from './AdminAuthModal';
import DeliveryConfigModal from './DeliveryConfigModal';
import ExpenseModal from './ExpenseModal';
import CashInjectionModal from './CashInjectionModal';
import DailySummaryModal from './DailySummaryModal';
import ClosureHistoryModal from './ClosureHistoryModal';
import LoyaltyModal from './LoyaltyModal';
import MenuItemFormModal from './MenuItemFormModal';
import { generateKitchenOrderCommands, generateDeliveryGuideCommands } from '../utils/escpos';
import { ToastContainer } from './Toast';

interface StoreSessionProps {
    storeId: string;
    waiterName: string; 
    storeProfile: StoreProfile;
    allProfiles: StoreProfile[]; 
    onLogout: () => void;
    onDeleteStore: (id: string) => void;
    onFactoryReset: () => void;
    onUpdateStoreProfiles: (updater: any) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
    id: 1,
    totalTables: 5,
    paymentQR: '',
    wifiQR: '',
    operationCount: 0,
    isTrialActive: true,
    printerPaperWidth: '58mm',
    activeExchangeRate: 'bcv',
    exchangeRateBCV: 0,
    exchangeRateParallel: 0,
    workflowMode: 'standard',
    communicationMode: 'whatsapp',
    deliveryRatePerKm: 1.0,
    adminPin: '0000',
    reportsPin: '0000',
    auditPin: '0000',
    requirePinForReports: true,
    requirePinForAudit: true,
    requirePinForSettings: true
};

const StoreSession: React.FC<StoreSessionProps> = ({ 
    storeId, 
    waiterName, 
    storeProfile, 
    allProfiles,
    onLogout, 
    onDeleteStore, 
    onFactoryReset,
    onUpdateStoreProfiles
}) => {
    const salesRecords = useLiveQuery(() => db.sales.toArray(), []) ?? [];
    const auditLogs = useLiveQuery(() => db.auditLogs.orderBy('timestamp').reverse().toArray(), []) ?? [];
    const dailyClosures = useLiveQuery(() => db.dailyClosures.orderBy('timestamp').reverse().toArray(), []) ?? [];
    const expenses = useLiveQuery(() => db.expenses.toArray(), []) ?? [];
    const cashInjections = useLiveQuery(() => db.cashInjections.toArray(), []) ?? [];
    const dbSettings = useLiveQuery(() => db.settings.get(1));
    const currentEmployee = useLiveQuery(() => db.employees.where('name').equals(waiterName).first(), [waiterName]);
    
    const settings = dbSettings || DEFAULT_SETTINGS;

    const [view, setView] = useLocalStorage<View>(`kepos_view_${storeId}`, 'main');
    const [tables, setTables] = useLocalStorage<Table[]>(`kepos_tables_${storeId}`, []);
    const [waiterAssignments, setWaiterAssignments] = useLocalStorage<WaiterAssignments>(`kepos_waiter_assignments_${storeId}`, {});
    const [cashRegister, setCashRegister] = useLocalStorage<CashRegisterState>('kepos_global_cash_register', { isOpen: false, openingBalance: 0, openTime: null });

    const [selectedTableNumber, setSelectedTableNumber] = useState<string | null>(null);
    const [quoteTable, setQuoteTable] = useState<Table | null>(null);
    const [toasts, setToasts] = useState<any[]>([]);
    
    const [showReconciliationModal, setShowReconciliationModal] = useState(false);
    const [modifierModalItem, setModifierModalItem] = useState<MenuItem | null>(null);
    const [editingOrderItem, setEditingOrderItem] = useState<{ originalItem: MenuItem, orderItem: OrderItem } | null>(null);
    const [payModalTable, setPayModalTable] = useState<Table | null>(null);
    const [sendModalData, setSendModalData] = useState<any>(null);
    const [adminAuthTarget, setAdminAuthTarget] = useState<{ action: 'void_table' | 'cancel_item', data: any } | null>(null);
    const [navTarget, setNavTarget] = useState<View | null>(null);
    const [voidReasonTarget, setVoidReasonTarget] = useState<any>(null);
    const [deliveryModalTable, setDeliveryModalTable] = useState<Table | null>(null);
    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
    const [isCashInjectionModalOpen, setIsCashInjectionModalOpen] = useState(false);
    const [isDailySummaryModalOpen, setIsDailySummaryModalOpen] = useState(false);
    const [isClosureHistoryModalOpen, setIsClosureHistoryModalOpen] = useState(false);
    const [isLoyaltyModalOpen, setIsLoyaltyModalOpen] = useState(false);
    const [addTableModalOpen, setAddTableModalOpen] = useState(false);
    const [isConvertingQuote, setIsConvertingQuote] = useState(false);
    const [quickAddCategory, setQuickAddCategory] = useState<string | null>(null);
    const [isShiftClosing, setIsShiftClosing] = useState(false);

    const [isPrinterConnected, setIsPrinterConnected] = useState(false);
    const [printerCharacteristic, setPrinterCharacteristic] = useState<any>(null);
    const [printerName, setPrinterName] = useState<string | undefined>(undefined);

    const addToast = (message: string, type: 'success' | 'error' | 'info' | 'warning') => {
        const id = Date.now().toString() + Math.random();
        setToasts(prev => [...prev, { id, message, type }]);
    };

    const removeToast = (id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    };

    const getTable = (tableNumber: string): Table => {
        if (tableNumber === 'QUOTE' && quoteTable) return quoteTable;
        const found = tables.find(t => t.number === tableNumber);
        if (found) return found;
        return { number: tableNumber, status: 'disponible', order: [], paidAmount: 0 };
    };

    const updateTable = (updatedTable: Table) => {
        if (updatedTable.number === 'QUOTE') {
            setQuoteTable(updatedTable);
            return;
        }
        setTables(prev => {
            const index = prev.findIndex(t => t.number === updatedTable.number);
            if (index >= 0) {
                const newTables = [...prev];
                newTables[index] = updatedTable;
                return newTables;
            }
            return [...prev, updatedTable];
        });
    };

    const syncTableStatus = (table: Table): Table => {
        const activeOrder = table.order.filter(i => i.status !== 'cancelled');
        const sentItems = table.lastSentOrder || [];
        const hasDraftItems = activeOrder.some(item => {
            const sentItem = sentItems.find(s => s.id === item.id);
            return !sentItem || item.quantity > sentItem.quantity;
        });
        if (hasDraftItems) return { ...table, status: 'borrador' };
        const total = activeOrder.reduce((acc, i) => {
            const modTotal = i.selectedModifiers.reduce((mAcc, m) => mAcc + m.price, 0);
            return acc + (i.price + modTotal) * i.quantity;
        }, 0) + (table.deliveryFee || 0);
        const paid = table.paidAmount || 0;
        if (paid >= total - 0.1 && total > 0) return { ...table, status: 'pagada' };
        if (sentItems.length > 0) return { ...table, status: 'no pagada' };
        return { ...table, status: 'disponible' };
    };

    const handleOpenQuote = () => {
        setQuoteTable({ number: 'QUOTE', status: 'borrador', order: [], paidAmount: 0, customerName: 'Cotizador', orderType: 'para llevar' });
        setSelectedTableNumber('QUOTE');
    };

    const handleBackupAndClear = async () => {
        const handleClear = async () => {
            try {
                await db.transaction('rw', [db.sales, db.auditLogs, db.expenses, db.cashInjections, db.dailyClosures], async () => {
                    await db.sales.clear();
                    await db.auditLogs.clear();
                    await db.expenses.clear();
                    await db.cashInjections.clear();
                    await db.dailyClosures.clear();
                });
                addToast("¡Memoria operativa limpia!", "success");
            } catch (e) {
                console.error("Error clearing operational data", e);
                addToast("Error al limpiar la memoria.", "error");
            }
        };

        if (!salesRecords || salesRecords.length === 0) {
            addToast("No hay ventas para respaldar.", "info");
            if(confirm("No hay ventas, ¿aún deseas limpiar otros datos operativos?")) {
                await handleClear();
            }
            return;
        }

        addToast("Generando respaldo...", "info");
        const headers = ["ID", "Fecha", "Hora", "Ticket", "Cliente", "Mesonero", "Metodo Pago", "Total", "Productos"];
        const rows = salesRecords.map(sale => {
            const productSummary = sale.order.map(item => `${item.quantity}x ${item.name}`).join('; ');
            return [sale.id, sale.date, sale.time, sale.orderCode || 'N/A', sale.customerName || 'Particular', sale.waiter, sale.paymentMethod || 'Efectivo', sale.total.toFixed(2), `"${productSummary.replace(/"/g, '""')}"`].join(',');
        });

        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        const date = new Date().toISOString().slice(0, 10);
        link.setAttribute("download", `respaldo_ventas_${storeProfile.name.replace(/ /g, '_')}_${date}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        addToast("Respaldo descargado.", "success");
        setTimeout(async () => {
            addToast("Limpiando memoria...", "info");
            await handleClear();
        }, 1000);
    };

    const addAuditLog = async (action: AuditAction, details: string, orderCode?: string) => {
        await db.auditLogs.add({ id: Date.now().toString() + Math.random(), timestamp: Date.now(), date: new Date().toLocaleDateString('es-ES'), time: new Date().toLocaleTimeString('es-ES'), action, details, user: waiterName, orderCode });
    };

    const handleConnectPrinter = async () => {
        try {
            if (!(navigator as any).bluetooth) { addToast('Bluetooth no soportado', 'error'); return; }
            const device = await (navigator as any).bluetooth.requestDevice({ filters: [{ services: ['000018f0-0000-1000-8000-00805f9b34fb'] }], optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb'] });
            const server = await device.gatt.connect();
            const service = await server.getPrimaryService('000018f0-0000-1000-8000-00805f9b34fb');
            const characteristic = await service.getCharacteristic('00002af1-0000-1000-8000-00805f9b34fb');
            setPrinterCharacteristic(characteristic); setPrinterName(device.name || 'Impresora'); setIsPrinterConnected(true);
            addToast('Impresora Conectada', 'success');
        } catch (e: any) { addToast('Error conectando impresora', 'error'); }
    };

    const printKitchenTicket = async (table: Table, type: any, itemsToPrint: OrderItem[], oldItem?: OrderItem) => {
        if (!printerCharacteristic) return;
        const commands = generateKitchenOrderCommands(table, { ...settings, businessName: storeProfile.name }, waiterName, String(type), itemsToPrint, oldItem);
        try { await printerCharacteristic.writeValue(new TextEncoder().encode(commands)); } catch (e) { console.error(e); }
    };

    const handleNav = (target: View) => {
        if (waiterName === 'VISITANTE') { onLogout(); return; }
        setView(target);
        if (target === 'main') setSelectedTableNumber(null);
    };

    const handleAdminAuthSuccess = () => {
        if (navTarget) { setView(navTarget); setNavTarget(null); return; }
        if (adminAuthTarget) {
            if (adminAuthTarget.action === 'cancel_item') { setVoidReasonTarget({ table: adminAuthTarget.data.table, itemToCancel: adminAuthTarget.data.itemToCancel }); }
            else if (adminAuthTarget.action === 'void_table') { setVoidReasonTarget({ table: adminAuthTarget.data }); }
            setAdminAuthTarget(null);
        }
    };

    const handlePayConfirm = async (amount: number, method: string, reference?: string) => {
        if(!payModalTable) return;
        const table = payModalTable;
        let updatedTable: Table = { ...table, paidAmount: (table.paidAmount || 0) + amount, paymentMethod: method, paymentReference: reference };
        updatedTable.order = table.order.map(i => ({...i, isPaid: true}));
        updatedTable = syncTableStatus(updatedTable);
        updateTable(updatedTable);
        await db.sales.add({ id: Date.now().toString(), date: new Date().toISOString(), time: new Date().toLocaleTimeString(), tableNumber: table.number, waiter: waiterName, total: amount, order: table.order, type: 'sale', paymentMethod: method, orderCode: table.orderCode, customerName: table.customerName, customerPhone: table.customerPhone });
        await addAuditLog('PAYMENT', `Pago $${amount} (${method})`, table.orderCode);
        setPayModalTable(null); addToast('Pago Registrado', 'success');
    };

    const handleConfirmSend = async (itemsToCommit?: OrderItem[], isModification?: boolean, oldItemState?: OrderItem) => {
        if (!sendModalData) return;
        const { table, isCancellation, itemToCancel, voidReason } = sendModalData;
        if (isCancellation && itemToCancel) {
            const updatedOrder = table.order.filter(i => i.id !== itemToCancel.id);
            const updatedSent = (table.lastSentOrder || []).filter(i => i.id !== itemToCancel.id);
            updateTable(syncTableStatus({ ...table, order: updatedOrder, lastSentOrder: updatedSent }));
            if (isPrinterConnected) printKitchenTicket(table, 'CANCELACIÓN', [itemToCancel]);
            await addAuditLog('VOID', `Cancelado: ${itemToCancel.name} (${voidReason})`, table.orderCode);
            addToast('Producto cancelado', 'warning');
        } else {
            const orderCode = table.orderCode || Math.floor(1000 + Math.random() * 9000).toString();
            const targets = itemsToCommit || sendModalData.itemsToCommit || [];
            const sentTimestamp = Date.now();
            const itemsWithTime = targets.map(i => ({...i, sentAt: sentTimestamp}));
            let newSentOrder = [...(table.lastSentOrder || [])]; itemsWithTime.forEach(i => newSentOrder.push(i));
            const updatedTable = { ...table, status: 'no pagada', orderCode, lastSentOrder: newSentOrder, sentToKitchenAt: table.sentToKitchenAt || sentTimestamp };
            updatedTable.order = updatedTable.order.map(i => { const justSent = itemsWithTime.find(js => js.id === i.id); return justSent ? { ...i, sentAt: sentTimestamp } : i; });
            updateTable(syncTableStatus(updatedTable as Table));
            if (isPrinterConnected) printKitchenTicket(updatedTable as Table, isModification ? 'MODIFICACIÓN' : 'PEDIDO', itemsWithTime, oldItemState);
            await addAuditLog('SENT_KITCHEN', `Pedido enviado`, orderCode); addToast('Pedido enviado', 'success');
        }
        setSendModalData(null);
    };

    const handleAddTable = (name: string, type: 'mesa' | 'para llevar' | 'delivery', phone?: string, isNew?: boolean) => {
        const newTable: Table = { number: Date.now().toString(), status: 'borrador', order: [], paidAmount: 0, orderType: type, customerName: name, customerPhone: phone, isNewClient: isNew, orderCode: Math.floor(1000 + Math.random() * 9000).toString(), waiterName: waiterName };
        if (isConvertingQuote && quoteTable) { newTable.order = [...quoteTable.order]; setIsConvertingQuote(false); setQuoteTable(null); }
        setTables(prev => [...prev, newTable]); setSelectedTableNumber(newTable.number); setAddTableModalOpen(false); if (type === 'delivery') setDeliveryModalTable(newTable);
    };

    const handleShiftClosure = () => {
        setIsShiftClosing(true);
        setShowReconciliationModal(true);
    };

    // FUNCIÓN: Gestión de Guía de Despacho Detallada (WhatsApp + Impresión)
    const handlePrintDeliveryGuide = (table: Table) => {
        // 1. Cálculos de Cuenta
        const activeItems = table.order.filter(i => i.status !== 'cancelled');
        const subtotal = activeItems.reduce((acc, item) => {
            const mods = item.selectedModifiers.reduce((mAcc, m) => mAcc + m.price, 0);
            return acc + (item.price + mods) * item.quantity;
        }, 0);
        const deliveryFee = table.deliveryFee || 0;
        const total = subtotal + deliveryFee;
        const paid = table.paidAmount || 0;
        const pending = total - paid;
        
        // 2. Construir mensaje de WhatsApp detallado
        let msg = `*📍 GUÍA DE ENTREGA - ${storeProfile.name}*\n`;
        msg += `*Ticket:* #${table.orderCode || table.number}\n`;
        msg += `--------------------------\n`;
        msg += `*Cliente:* ${table.customerName || 'N/A'}\n`;
        msg += `*Teléfono:* ${table.customerPhone || 'N/A'}\n`;
        msg += `*Dirección:* ${table.deliveryAddress || 'N/A'}\n`;
        
        if (table.deliveryCoordinates) {
            msg += `*Google Maps:* https://www.google.com/maps?q=${table.deliveryCoordinates.lat},${table.deliveryCoordinates.lng}\n`;
        }
        
        msg += `--------------------------\n`;
        msg += `*DETALLE DE PRODUCTOS:*\n`;
        activeItems.forEach(item => {
            const itemTotal = (item.price + item.selectedModifiers.reduce((a,m)=>a+m.price, 0)) * item.quantity;
            msg += `• ${item.quantity}x ${item.name} ($${itemTotal.toFixed(2)})\n`;
            if (item.selectedModifiers.length > 0) {
                msg += `  _[${item.selectedModifiers.map(m=>m.name).join(', ')}]_\n`;
            }
        });
        
        msg += `--------------------------\n`;
        msg += `*Subtotal:* $${subtotal.toFixed(2)}\n`;
        msg += `*Delivery:* $${deliveryFee.toFixed(2)}\n`;
        msg += `*Total Pedido:* $${total.toFixed(2)}\n`;
        msg += `*Pago Realizado:* $${paid.toFixed(2)}\n`;
        msg += `--------------------------\n`;
        msg += `*Monto a Cobrar:* $${pending.toFixed(2)}\n`;
        
        if (settings.exchangeRateBCV) {
            msg += `*(Ref Bs: ${(pending * settings.exchangeRateBCV).toFixed(2)})*\n`;
        }
        msg += `--------------------------\n`;
        msg += `_¡Reparto en camino!_`;
        
        // Abrir WhatsApp
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');

        // 3. Imprimir Guía Física si hay impresora
        if (isPrinterConnected && printerCharacteristic) {
            const commands = generateDeliveryGuideCommands(table, { ...settings, businessName: storeProfile.name } as any);
            const encoder = new TextEncoder();
            printerCharacteristic.writeValue(encoder.encode(commands)).catch(console.error);
        }
        
        addToast('Guía enviada correctamente', 'success');
    };

    if (!currentEmployee) return null;

    const salesForRec = isShiftClosing ? salesRecords.filter(s => s.waiter === waiterName) : salesRecords;
    const expensesForRec = isShiftClosing ? expenses.filter(e => e.user === waiterName) : expenses;
    const injectionsForRec = isShiftClosing ? cashInjections.filter(i => i.user === waiterName) : cashInjections;
    const auditsForRec = isShiftClosing ? auditLogs.filter(l => l.user === waiterName) : auditLogs;
    
    const totalSalesForRec = salesForRec.filter(r => r.type === 'sale').reduce((acc, r) => acc + r.total, 0);
    const cashSalesForRec = salesForRec.filter(r => r.type === 'sale' && r.paymentMethod?.toLowerCase().includes('efectivo')).reduce((acc, r) => acc + r.total, 0);
    const cardSalesForRec = totalSalesForRec - cashSalesForRec;
    const expensesTotalForRec = expensesForRec.reduce((acc, e) => acc + e.amount, 0);
    const injectionsTotalForRec = injectionsForRec.reduce((acc, i) => i.amount, 0);

    return (
        <div className="h-full flex flex-col bg-gray-50">
            <ToastContainer toasts={toasts} removeToast={removeToast} />
            
            <header className="flex-shrink-0 bg-white border-b border-gray-200 h-16 flex justify-between items-center px-4 z-[60] shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center font-black text-white text-xl shadow-lg">K</div>
                    <div className="hidden lg:block">
                        <h1 className="text-sm font-black text-gray-800 leading-none uppercase tracking-tighter">{storeProfile.name}</h1>
                        <p className="text-[9px] font-bold text-gray-400 uppercase mt-1 tracking-widest">{waiterName}</p>
                    </div>
                </div>
                
                <div className="flex items-center gap-1 sm:gap-2">
                    <div className="flex items-center bg-gray-50 p-1 rounded-2xl border border-gray-100 mr-2">
                        <button onClick={() => setIsLoyaltyModalOpen(true)} className="p-2 text-indigo-500 hover:bg-indigo-100 rounded-xl transition-all" title="Fidelidad"><span className="text-xl">💎</span></button>
                        <button onClick={() => setIsExpenseModalOpen(true)} className="p-2 text-red-500 hover:bg-red-100 rounded-xl transition-all" title="Gastos"><span className="text-xl">💸</span></button>
                        <button onClick={() => setIsCashInjectionModalOpen(true)} className="p-2 text-emerald-500 hover:bg-emerald-100 rounded-xl transition-all" title="Ingresos"><span className="text-xl">💵</span></button>
                    </div>
                    <div className="h-8 w-px bg-gray-200 mx-1"></div>
                    {currentEmployee.permissions.viewReports && (
                        <button onClick={() => handleNav('reports')} className={`p-2.5 rounded-xl transition-all ${view === 'reports' ? 'bg-blue-100 text-blue-600' : 'text-gray-400 hover:bg-gray-50'}`} title="Ventas"><svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10" /></svg></button>
                    )}
                    {currentEmployee.permissions.viewAudit && (
                        <button onClick={() => handleNav('audit')} className={`p-2.5 rounded-xl transition-all ${view === 'audit' ? 'bg-red-100 text-red-600' : 'text-gray-400 hover:bg-gray-50'}`} title="Cierre de Caja Global"><svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></button>
                    )}
                    {currentEmployee.permissions.accessSettings && (
                        <button onClick={() => handleNav('settings')} className={`p-2.5 rounded-xl transition-all ${view === 'settings' ? 'bg-orange-100 text-orange-600' : 'text-gray-400 hover:bg-gray-50'}`} title="Ajustes"><svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /></svg></button>
                    )}
                    <button onClick={() => setIsDailySummaryModalOpen(true)} className="p-2.5 text-gray-400 hover:text-indigo-500 hover:bg-gray-50 rounded-xl transition-all" title="Mi Resumen"><svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg></button>
                    <div className="h-8 w-px bg-gray-200 mx-2"></div>
                    <button onClick={onLogout} className="text-[10px] font-black text-red-500 px-3 py-2 bg-red-50 rounded-xl hover:bg-red-100 transition-all uppercase tracking-widest">Salir</button>
                </div>
            </header>

            <div className="flex-grow overflow-hidden relative">
                {view === 'main' && (
                    <MainView 
                        waiter={waiterName} currentEmployee={currentEmployee} tables={tables} settings={settings} menu={storeProfile.menu} selectedTable={selectedTableNumber} waiterAssignments={waiterAssignments} 
                        onSelectTable={(num) => { if (!tables.find(t => t.number === num)) { setTables(prev => [...prev, { number: num, status: 'disponible', order: [], paidAmount: 0, waiterName: waiterName }]); } setSelectedTableNumber(num); }}
                        onDeselectTable={() => setSelectedTableNumber(null)} getTable={getTable} 
                        onAddItem={(item, mods) => { if (!selectedTableNumber) return; const t = getTable(selectedTableNumber); const newItem: OrderItem = { id: Date.now().toString() + Math.random(), name: item.name, price: item.price, quantity: 1, selectedModifiers: mods, isServed: false }; updateTable(syncTableStatus({ ...t, order: [...t.order, newItem] })); }}
                        onUpdateQuantity={(id, qty) => { if (!selectedTableNumber) return; const t = getTable(selectedTableNumber); if (qty < 1) return; const updated = t.order.map(i => i.id === id ? { ...i, quantity: qty } : i); updateTable({ ...t, order: updated }); }}
                        onRemoveItem={(id) => { if (!selectedTableNumber) return; const t = getTable(selectedTableNumber); const updated = t.order.filter(i => i.id !== id); updateTable(syncTableStatus({ ...t, order: updated })); }}
                        onOpenConfirmPayModal={setPayModalTable} onFreeTable={(t) => { if (t.number === 'QUOTE') { handleOpenQuote(); return; } setTables(prev => prev.filter(tab => tab.number !== t.number)); setSelectedTableNumber(null); }}
                        onOpenConfirmSendModal={(t, items, isCancel, itemCancel) => { if (isCancel) setAdminAuthTarget({ action: 'cancel_item', data: { table: t, itemToCancel: itemCancel } }); else setSendModalData({ table: t, itemsToCommit: items }); }}
                        onLogout={onLogout} onGoToReports={() => setView('reports')} onGoToSettings={() => setView('settings')} onGoToKanban={() => setView('kanban')} onGoToAudit={() => setView('audit')} onOpenAddTableModal={() => setAddTableModalOpen(true)}
                        onUpdateObservations={(obs) => { if(selectedTableNumber) updateTable({...getTable(selectedTableNumber), observations: obs}); }}
                        onUpdateCustomerName={(name) => { if(selectedTableNumber) updateTable({...getTable(selectedTableNumber), customerName: name}); }}
                        onUpdateTable={updateTable} onShowQrModal={() => {}} onShowMessageModal={() => {}} businessName={storeProfile.name} businessLogo={storeProfile.logo} onOpenModifierModal={setModifierModalItem} onOpenMoveTableModal={() => {}} onOpenPendingPaymentsModal={() => {}} onPrintComanda={(t) => isPrinterConnected && printKitchenTicket(t, 'ORIGINAL', t.order)} onPrintDeliveryGuide={handlePrintDeliveryGuide} isPrinterConnected={isPrinterConnected} whatsappNumber={storeProfile.kitchenWhatsappNumber} onRequestAdminCancel={() => {}} onOpenBarcodeScanner={() => {}} onUnlockOrder={() => {}} onForceConfirmOrder={(t) => setSendModalData({ table: t })}
                        onMarkItemAsServed={(t, id) => { const updated = t.order.map(i => i.id === id ? { ...i, isServed: true } : i); updateTable({ ...t, order: updated }); }}
                        onMarkTableAsServed={(t) => { const updated = t.order.map(i => ({ ...i, isServed: true })); updateTable({ ...t, order: updated }); }}
                        onVoidTable={(t) => setAdminAuthTarget({ action: 'void_table', data: t })} onAuditLog={addAuditLog} 
                        onUpdateDeliveryDetails={(num, det) => {
                            const table = getTable(num);
                            updateTable({ 
                                ...table, 
                                deliveryAddress: (det as any).address, 
                                deliveryDistance: (det as any).distance, 
                                deliveryFee: (det as any).fee, 
                                customerPhone: (det as any).phone, 
                                deliveryCoordinates: (det as any).coordinates 
                            } as Table);
                        }} 
                        onUpdateOrderType={(num, type) => updateTable({ ...getTable(num), orderType: type })}
                        storeCoordinates={storeProfile.coordinates} onAddExpense={async (exp) => { await db.expenses.add({...exp, id: Date.now().toString(), time: new Date().toLocaleTimeString(), user: waiterName}); addToast('Gasto registrado', 'success'); }}
                        onAddCashInjection={async (amt, desc) => { await db.cashInjections.add({id: Date.now().toString(), amount: amt, description: desc, time: new Date().toLocaleTimeString(), user: waiterName}); addToast('Ingreso registrado', 'success'); }}
                        onEditItem={(item, orderItem) => { setEditingOrderItem({ originalItem: item, orderItem }); setModifierModalItem(item); }}
                        onShowToast={addToast} onOpenQuote={handleOpenQuote} onConvertToOrder={() => { setIsConvertingQuote(true); setAddTableModalOpen(true); }} onQuickAddProduct={(cat) => setQuickAddCategory(cat)} onCreateToGoOrder={() => setAddTableModalOpen(true)}
                    />
                )}
                {view === 'reports' && (
                    <ReportsScreen reports={salesRecords} currentEmployee={currentEmployee} onGoToTables={() => setView('main')} onDeleteReports={async (ids) => { await db.sales.bulkDelete(ids); return true; }} onAnulateReport={async (id, reason) => { await db.sales.update(id, { type: 'void', notes: reason }); await addAuditLog('VOID', `Venta anulada: ${reason}`); }} storeProfile={storeProfile} />
                )}
                {view === 'settings' && (
                    <SettingsScreen 
                        settings={settings} 
                        onSaveSettings={(s) => db.settings.put({...s, id: 1})} 
                        onGoToTables={() => setView('main')} 
                        waiter={waiterName} 
                        waiterAssignments={waiterAssignments} 
                        onSaveAssignments={(w, t) => setWaiterAssignments(prev => ({...prev, [w]: t}))} 
                        storeProfiles={allProfiles} 
                        onUpdateStoreProfiles={onUpdateStoreProfiles} 
                        activeTableNumbers={[]} 
                        onBackupAllSalesData={handleBackupAndClear} 
                        onConnectPrinter={handleConnectPrinter} 
                        onDisconnectPrinter={() => {}} 
                        isPrinterConnected={isPrinterConnected} 
                        printerName={printerName} 
                        onShowToast={addToast} 
                        onDeleteStore={onDeleteStore} 
                        onFactoryReset={onFactoryReset} 
                        onLogout={onLogout} 
                    />
                )}
                {view === 'audit' && (
                    <AuditScreen auditLogs={auditLogs} closureHistory={dailyClosures} onCloseDay={() => { setIsShiftClosing(false); setShowReconciliationModal(true); }} onGoToTables={() => setView('main')} onOpenHistory={() => setIsClosureHistoryModalOpen(true)} />
                )}
            </div>

            {/* MODALES */}
            {showReconciliationModal && (
                <CashReconciliationModal 
                    onClose={() => {setShowReconciliationModal(false); setIsShiftClosing(false);}}
                    onConfirm={async (rec) => {
                        const isShift = isShiftClosing;
                        const closure: DailyClosure = {
                            id: Date.now().toString(),
                            timestamp: Date.now(),
                            dateLabel: new Date().toLocaleDateString(),
                            totalSales: rec.totalSystemSales,
                            salesCount: (isShift ? salesRecords.filter(s => s.waiter === waiterName) : salesRecords).filter(r => r.type === 'sale').length,
                            ticketStart: 'N/A', ticketEnd: 'N/A',
                            salesReports: isShift ? [...salesRecords.filter(s => s.waiter === waiterName)] : [...salesRecords],
                            auditLogs: isShift ? [...auditLogs.filter(l => l.user === waiterName)] : [...auditLogs],
                            reconciliation: rec,
                            type: isShift ? 'shift' : 'day',
                            closedBy: waiterName
                        };

                        await db.dailyClosures.add(closure);
                        
                        if (isShift) {
                            const saleIdsToDelete = salesRecords.filter(s => s.waiter === waiterName).map(s => s.id);
                            const auditIdsToDelete = auditLogs.filter(l => l.user === waiterName).map(l => l.id);
                            const expenseIdsToDelete = expenses.filter(e => e.user === waiterName).map(e => e.id);
                            const injectionIdsToDelete = cashInjections.filter(i => i.user === waiterName).map(i => i.id);

                            await db.sales.bulkDelete(saleIdsToDelete);
                            await db.auditLogs.bulkDelete(auditIdsToDelete);
                            await db.expenses.bulkDelete(expenseIdsToDelete);
                            await db.cashInjections.bulkDelete(injectionIdsToDelete);
                            
                            setCashRegister({ isOpen: false, openingBalance: 0, openTime: null });
                            setShowReconciliationModal(false);
                            setIsShiftClosing(false);
                            onLogout();

                        } else {
                            await db.transaction('rw', [db.sales, db.auditLogs, db.expenses, db.cashInjections], async () => {
                                await db.sales.clear();
                                await db.auditLogs.clear();
                                await db.expenses.clear();
                                await db.cashInjections.clear();
                            });
                            await db.settings.update(1, { ...settings, operationCount: 0 });
                            setCashRegister({ isOpen: false, openingBalance: 0, openTime: null });
                            setShowReconciliationModal(false); 
                            onLogout(); 
                        }
                    }}
                    isShiftClosing={isShiftClosing}
                    systemTotalSales={totalSalesForRec} 
                    systemCashSales={cashSalesForRec} 
                    systemCardSales={cardSalesForRec} 
                    systemExpensesTotal={expensesTotalForRec} 
                    systemAddedCash={injectionsTotalForRec} 
                    expensesList={expensesForRec} 
                    cashInjectionsList={injectionsForRec} 
                    initialOpeningBalance={cashRegister.openingBalance} 
                    fullSalesReports={salesForRec} 
                    fullAuditLogs={auditsForRec}
                />
            )}
            {modifierModalItem && (
                <ProductModifierModal 
                    item={modifierModalItem} allModifierGroups={storeProfile.modifierGroups} initialSelections={editingOrderItem?.orderItem.selectedModifiers} onClose={() => { setModifierModalItem(null); setEditingOrderItem(null); }}
                    onAddToCart={(item, mods, size) => {
                        if (editingOrderItem && selectedTableNumber) { const t = getTable(selectedTableNumber); updateTable({ ...t, order: t.order.map(i => i.id === editingOrderItem.orderItem.id ? { ...i, selectedModifiers: mods, selectedSize: size, price: item.price } : i) }); setEditingOrderItem(null); }
                        else if (selectedTableNumber) { const t = getTable(selectedTableNumber); const newItem: OrderItem = { id: Date.now().toString() + Math.random(), name: item.name, price: item.price, quantity: 1, selectedModifiers: mods, selectedSize: size, isServed: false }; updateTable(syncTableStatus({ ...t, order: [...t.order, newItem] })); }
                    }}
                />
            )}
            {addTableModalOpen && <AddTableModal onClose={() => setAddTableModalOpen(false)} onSave={handleAddTable} />}
            {payModalTable && <ConfirmPayModal table={payModalTable} settings={settings} onClose={() => setPayModalTable(null)} onConfirm={handlePayConfirm} />}
            {sendModalData && (
                <ConfirmSendModal table={sendModalData.table} waiter={waiterName} storeProfile={storeProfile} settings={settings} isCancellation={sendModalData.isCancellation} isModification={sendModalData.isModification} itemToCancel={sendModalData.itemToCancel} oldItemState={sendModalData.oldItemState} onClose={() => setSendModalData(null)} onLockOrder={() => {}} onFinalizeOrder={(items, isMod, oldItem) => handleConfirmSend(items, isMod, oldItem)} onAuditLog={addAuditLog} />
            )}
            {(adminAuthTarget || navTarget) && (
                <AdminAuthModal adminPin={navTarget ? (navTarget === 'reports' ? settings.reportsPin : settings.auditPin) || settings.adminPin : settings.adminPin} onClose={() => { setAdminAuthTarget(null); setNavTarget(null); }} onSuccess={handleAdminAuthSuccess} />
            )}
            {voidReasonTarget && (
                <VoidReasonModal onClose={() => setVoidReasonTarget(null)} onConfirm={async (reason) => {
                    const { table, itemToCancel } = voidReasonTarget;
                    if (itemToCancel) { setSendModalData({ table, itemToCancel, isCancellation: true, voidReason: reason }); }
                    else {
                        await db.sales.add({ id: Date.now().toString(), date: new Date().toISOString(), time: new Date().toLocaleTimeString(), tableNumber: table.number, waiter: waiterName, total: 0, order: table.order, type: 'void', notes: reason, customerName: table.customerName });
                        await addAuditLog('VOID', `Mesa anulada: ${reason}`, table.orderCode); setTables(prev => prev.filter(t => t.number !== table.number)); setSelectedTableNumber(null); addToast('Mesa anulada', 'warning');
                    }
                }} />
            )}
            {deliveryModalTable && (
                <DeliveryConfigModal 
                    onClose={() => setDeliveryModalTable(null)} 
                    onSave={(det) => {
                        const table = getTable(deliveryModalTable.number);
                        updateTable({ 
                            ...table, 
                            deliveryAddress: det.address, 
                            deliveryDistance: det.distance, 
                            deliveryFee: det.fee, 
                            customerPhone: det.phone, 
                            deliveryCoordinates: det.coordinates 
                        } as Table);
                    }} 
                    initialAddress={deliveryModalTable.deliveryAddress} 
                    initialPhone={deliveryModalTable.customerPhone} 
                    initialCustomerCoordinates={deliveryModalTable.deliveryCoordinates}
                    storeCoordinates={storeProfile.coordinates} 
                    deliveryRate={settings.deliveryRatePerKm} 
                />
            )}
            {isExpenseModalOpen && <ExpenseModal onClose={() => setIsExpenseModalOpen(false)} onSave={async (e) => { await db.expenses.add({...e, id: Date.now().toString(), time: new Date().toLocaleTimeString(), user: waiterName}); addToast('Gasto registrado', 'success'); }} />}
            {isCashInjectionModalOpen && <CashInjectionModal onClose={() => setIsCashInjectionModalOpen(false)} onSave={async (a, d) => { await db.cashInjections.add({id: Date.now().toString(), amount: a, description: d, time: new Date().toLocaleTimeString(), user: waiterName}); addToast('Ingreso registrado', 'success'); }} />}
            {isDailySummaryModalOpen && <DailySummaryModal onClose={() => setIsDailySummaryModalOpen(false)} onCloseShift={handleShiftClosure} sales={salesRecords} expenses={expenses} injections={cashInjections} openingBalance={cashRegister.openingBalance} currentEmployee={currentEmployee} />}
            {isClosureHistoryModalOpen && <ClosureHistoryModal closureHistory={dailyClosures} onClose={() => setIsClosureHistoryModalOpen(false)} />}
            {isLoyaltyModalOpen && <LoyaltyModal onClose={() => setIsLoyaltyModalOpen(false)} sales={salesRecords} businessName={storeProfile.name} />}
            {quickAddCategory && (
                <MenuItemFormModal onClose={() => setQuickAddCategory(null)} allModifierGroups={storeProfile.modifierGroups} onSubmit={async (newItem) => {
                    const updatedProfiles = JSON.parse(JSON.stringify(allProfiles));
                    const targetProfile = updatedProfiles.find((p: StoreProfile) => p.id === storeId);
                    if (targetProfile) {
                        const cat = targetProfile.menu.find((c: MenuCategory) => c.title === quickAddCategory);
                        if (cat) { cat.items.push({...newItem, available: true}); onUpdateStoreProfiles(updatedProfiles); addToast('Producto agregado', 'success'); }
                    }
                    setQuickAddCategory(null);
                }} />
            )}
        </div>
    );
};

export default StoreSession;
