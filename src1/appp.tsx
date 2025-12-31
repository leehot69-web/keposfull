
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Dexie from 'dexie';
import { useLocalStorage } from './hooks/useLocalStorage';
import { generateRecordHash } from './utils/security';
import { migrateFromLocalStorage } from './services/migration';
import { useLiveQuery } from './hooks/useLiveQuery';
import { db, initializeEmployees } from './db';
import {
    Table, MenuItem, ModifierOption, SaleRecord, AppSettings, StoreProfile,
    WaiterAssignments, AuditLogEntry, DailyClosure,
    ExpenseRecord, CashInjectionRecord, OrderItem, CashRegisterState, View,
    MenuCategory, ModifierGroup, AuditAction, Employee
} from './types';
import {
    MARGARITA_MENU_DATA, MARGARITA_MODIFIERS
} from './constants';

import LoginScreen from './components/LoginScreen';
import MainView from './components/MainView';
import ReportsScreen from './components/ReportsScreen';
import SettingsScreen from './components/SettingsScreen';
import KanbanScreen from './components/KanbanScreen';
import AuditScreen from './components/AuditScreen';
import SplashScreen from './components/SplashScreen';
import FirstLaunchInfoModal from './components/FirstLaunchInfoModal';
import { ToastContainer, ToastMessage, ToastType } from './components/Toast';
import OpeningModal from './components/OpeningModal';
import MaintenanceModal from './components/MaintenanceModal';
import ProductModifierModal from './components/ProductModifierModal';
import MoveTableModal from './components/MoveTableModal';
import ConfirmPayModal from './components/ConfirmPayModal';
import ConfirmSendModal from './components/ConfirmSendModal';
import ConfirmCancelModal from './components/ConfirmCancelModal';
import AddTableModal from './components/AddTableModal';
import PendingPaymentsModal from './components/PendingPaymentsModal';
import QRModal from './components/QRModal';
import MessageModal from './components/MessageModal';
import BarcodeScannerModal from './components/BarcodeScannerModal';
import VoidReasonModal from './components/VoidReasonModal';
import CashReconciliationModal from './components/CashReconciliationModal';
import AdminAuthModal from './components/AdminAuthModal';
import DeliveryConfigModal from './components/DeliveryConfigModal';
import ExpenseModal from './components/ExpenseModal';
import CashInjectionModal from './components/CashInjectionModal';
import DailySummaryModal from './components/DailySummaryModal';
import ClosureHistoryModal from './components/ClosureHistoryModal';
import LoyaltyModal from './components/LoyaltyModal';
import MenuItemFormModal from './components/MenuItemFormModal';
import { generateKitchenOrderCommands, generateDeliveryGuideCommands } from './utils/escpos';

const DEFAULT_SETTINGS: AppSettings = {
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

const DEMO_STORE_PROFILE: StoreProfile = {
    id: 'default-store',
    name: 'Burger Demo',
    logo: 'https://i.imgur.com/5Fk4Fln.png',
    menu: MARGARITA_MENU_DATA,
    kitchenWhatsappNumber: '',
    modifierGroups: MARGARITA_MODIFIERS,
    theme: 'white'
};

const MOCK_VISITOR_EMPLOYEE: Employee = {
  id: -1,
  name: 'VISITANTE',
  pin: '',
  role: 'waiter',
  permissions: {
    viewReports: false,
    viewAudit: false,
    accessSettings: false,
    performClosure: false,
  }
};

const App: React.FC = () => {
    useEffect(() => {
        migrateFromLocalStorage().catch(err => console.error("Migration failed", err));
        initializeEmployees();
    }, []);

    const [isDatabaseChecked, setIsDatabaseChecked] = useState(false);

    useEffect(() => {
        const checkDB = async () => {
            try {
                const count = await db.storeProfiles.count();
                if (count === 0) {
                    await db.storeProfiles.put(DEMO_STORE_PROFILE);
                    await db.settings.put({ ...DEFAULT_SETTINGS, id: 1 });
                } else {
                    const settingsCount = await db.settings.count();
                    if (settingsCount === 0) {
                        await db.settings.add({ ...DEFAULT_SETTINGS, id: 1 });
                    }
                }
            } catch (e) {
                console.error("Error checking DB", e);
            } finally {
                setIsDatabaseChecked(true);
            }
        };
        checkDB();
    }, []);

    const [view, setView] = useLocalStorage<View>('kepos_view', 'login');
    const [waiter, setWaiter] = useLocalStorage<string>('kepos_waiter', '');
    const [storeId, setStoreId] = useLocalStorage<string>('kepos_store_id', '');
    const [tables, setTables] = useLocalStorage<Table[]>('kepos_tables', []);
    const [waiterAssignments, setWaiterAssignments] = useLocalStorage<WaiterAssignments>('kepos_waiter_assignments', {});
    const [cashRegister, setCashRegister] = useLocalStorage<CashRegisterState>('kepos_cash_register', { isOpen: false, openingBalance: 0, openTime: null });

    const salesRecords = useLiveQuery(() => db.sales.toArray(), []) ?? [];
    const auditLogs = useLiveQuery(() => db.auditLogs.orderBy('timestamp').reverse().toArray(), []) ?? [];
    const dailyClosures = useLiveQuery(() => db.dailyClosures.orderBy('timestamp').reverse().toArray(), []) ?? [];
    const expenses = useLiveQuery(() => db.expenses.toArray(), []) ?? [];
    const cashInjections = useLiveQuery(() => db.cashInjections.toArray(), []) ?? [];
    const dbStoreProfiles = useLiveQuery(() => db.storeProfiles.toArray(), []);
    const currentEmployee = useLiveQuery(() => db.employees.where('name').equals(waiter).first(), [waiter]);

    const activeUser = useMemo(() => {
        if (waiter === 'VISITANTE') return MOCK_VISITOR_EMPLOYEE;
        return currentEmployee;
    }, [waiter, currentEmployee]);

    const storeProfiles = useMemo(() => dbStoreProfiles || [], [dbStoreProfiles]);
    const dbSettings = useLiveQuery(() => db.settings.get(1));
    const settings = dbSettings || DEFAULT_SETTINGS;

    const [selectedTableNumber, setSelectedTableNumber] = useState<string | null>(null);
    const [quoteTable, setQuoteTable] = useState<Table | null>(null);
    const [isConvertingQuote, setIsConvertingQuote] = useState(false);
    const [toasts, setToasts] = useState<ToastMessage[]>([]);
    const [isPrinterConnected, setIsPrinterConnected] = useState(false);
    const [printerCharacteristic, setPrinterCharacteristic] = useState<any>(null);
    const [printerName, setPrinterName] = useState<string | undefined>(undefined);
    const [showSplash, setShowSplash] = useState(true);
    const [showOpeningModal, setShowOpeningModal] = useState(false);
    const [showReconciliationModal, setShowReconciliationModal] = useState(false);
    const [isShiftClosing, setIsShiftClosing] = useState(false);
    const [modifierModalItem, setModifierModalItem] = useState<MenuItem | null>(null);
    const [payModalTable, setPayModalTable] = useState<Table | null>(null);
    const [sendModalData, setSendModalData] = useState<any>(null);
    const [voidReasonTarget, setVoidReasonTarget] = useState<any>(null);
    const [adminAuthTarget, setAdminAuthTarget] = useState<any>(null);
    const [deliveryModalTable, setDeliveryModalTable] = useState<Table | null>(null);
    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
    const [isCashInjectionModalOpen, setIsCashInjectionModalOpen] = useState(false);
    const [isDailySummaryModalOpen, setIsDailySummaryModalOpen] = useState(false);
    const [isClosureHistoryModalOpen, setIsClosureHistoryModalOpen] = useState(false);
    const [isLoyaltyModalOpen, setIsLoyaltyModalOpen] = useState(false);
    const [quickAddCategory, setQuickAddCategory] = useState<string | null>(null);
    const [addTableModalOpen, setAddTableModalOpen] = useState(false);
    const [editingOrderItem, setEditingOrderItem] = useState<any>(null);
    const [navTarget, setNavTarget] = useState<View | null>(null);

    const currentStore = useMemo(() => {
        if (!storeProfiles || storeProfiles.length === 0) return DEMO_STORE_PROFILE;
        return storeProfiles.find(s => s.id === storeId) || storeProfiles[0];
    }, [storeProfiles, storeId]);

    const adminStats = useMemo(() => {
        const activeSales = salesRecords.filter(r => r.type === 'sale');
        const totalSales = activeSales.reduce((acc, r) => acc + r.total, 0);
        const cashSales = activeSales.filter(r => r.paymentMethod?.toLowerCase().includes('efectivo')).reduce((acc, r) => acc + r.total, 0);
        const cardSales = totalSales - cashSales;
        const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
        const totalInjections = cashInjections.reduce((acc, i) => acc + i.amount, 0);
        return { totalSales, cashSales, cardSales, totalExpenses, totalInjections };
    }, [salesRecords, expenses, cashInjections]);

    useEffect(() => {
        const timer = setTimeout(() => { setShowSplash(false); }, 2500);
        return () => clearTimeout(timer);
    }, []);

    const addToast = (message: string, type: ToastType) => {
        const id = Date.now().toString() + Math.random();
        setToasts(prev => [...prev, { id, message, type }]);
    };

    const removeToast = (id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    };

    const handleFullLogout = () => {
        setView('login');
    };

    const handleConnectPrinter = async () => {
        try {
            if (!(navigator as any).bluetooth) { addToast('Bluetooth no soportado.', 'error'); return; }
            const device = await (navigator as any).bluetooth.requestDevice({
                filters: [{ services: ['000018f0-0000-1000-8000-00805f9b34fb'] }],
                optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb']
            });
            const server = await device.gatt.connect();
            const service = await server.getPrimaryService('000018f0-0000-1000-8000-00805f9b34fb');
            const characteristic = await service.getCharacteristic('00002af1-0000-1000-8000-00805f9b34fb');
            setPrinterCharacteristic(characteristic); setPrinterName(device.name || 'Impresora'); setIsPrinterConnected(true);
            addToast('Impresora Conectada', 'success');
        } catch (error: any) { addToast('Error conectando impresora', 'error'); }
    };

    const addAuditLog = async (action: AuditAction, details: string, orderCode?: string) => {
        const now = new Date();
        await db.auditLogs.add({
            id: Date.now().toString() + Math.random(),
            timestamp: now.getTime(), date: now.toLocaleDateString('es-ES'), time: now.toLocaleTimeString('es-ES'),
            action, details, user: waiter, orderCode
        });
    };

    const handleGlobalNav = (target: View) => {
        if (waiter === 'VISITANTE') { if (confirm('🔒 Acceso restringido. ¿Salir al inicio?')) setView('login'); return; }
        const role = activeUser?.role || 'waiter';
        if (target === 'settings' && role !== 'admin') { addToast('Acceso solo para Administrador', 'error'); return; }
        if ((target === 'reports' || target === 'audit') && role === 'waiter') { addToast('Acceso denegado', 'error'); return; }
        setView(target); if (target === 'main') setSelectedTableNumber(null);
    };

    const updateTable = (updatedTable: Table) => { if (updatedTable.number === 'QUOTE') { setQuoteTable(updatedTable); return; } setTables(prev => { const index = prev.findIndex(t => t.number === updatedTable.number); if (index >= 0) { const newTables = [...prev]; newTables[index] = updatedTable; return newTables; } return [...prev, updatedTable]; }); };
    const syncTableStatus = (table: Table): Table => { const activeOrder = table.order.filter(i => i.status !== 'cancelled'); const sentItems = table.lastSentOrder || []; const hasDraftItems = activeOrder.some(item => { const sentItem = sentItems.find(s => s.id === item.id); return !sentItem || item.quantity > sentItem.quantity; }); if (hasDraftItems) return { ...table, status: 'borrador' }; const total = activeOrder.reduce((acc, i) => acc + (i.price + i.selectedModifiers.reduce((a, m) => a + m.price, 0)) * i.quantity, 0) + (table.deliveryFee || 0); const paid = table.paidAmount || 0; if (paid >= total - 0.1 && total > 0) return { ...table, status: 'pagada' }; if (sentItems.length > 0) return { ...table, status: 'no pagada' }; return { ...table, status: 'disponible' }; };
    const getTable = (tableNumber: string): Table => { if (tableNumber === 'QUOTE' && quoteTable) return quoteTable; const found = tables.find(t => t.number === tableNumber); if (found) return found; return { number: tableNumber, status: 'disponible', order: [], paidAmount: 0 }; };

    const handleLogin = (name: string, sid: string) => {
        setWaiter(name);
        setStoreId(sid);
        addAuditLog('OPEN_DAY', `Sesión iniciada por ${name}`);
        setView('main');
    };
    
    const handleOpenQuote = () => { setQuoteTable({ number: 'QUOTE', status: 'borrador', order: [], paidAmount: 0, customerName: 'Cotizador', orderType: 'para llevar' }); setSelectedTableNumber('QUOTE'); };
    
    const handleOpenRegister = async (amount: number) => { 
        setCashRegister({ isOpen: true, openingBalance: amount, openTime: Date.now() }); 
        setShowOpeningModal(false); 
        addToast('Caja abierta correctamente', 'success'); 
        await addAuditLog('OPEN_DAY', `Apertura de Caja: Base $${amount.toFixed(2)}`); 
    };
    
    const handleAddTable = (name: string, type: 'mesa' | 'para llevar' | 'delivery', phone?: string, isNew?: boolean) => {
        const newTable: Table = { number: Date.now().toString(), status: 'borrador', order: [], paidAmount: 0, orderType: type, customerName: name, customerPhone: phone, isNewClient: isNew, orderCode: Math.floor(1000 + Math.random() * 9000).toString(), waiterName: waiter };
        if (isConvertingQuote && quoteTable) { newTable.order = [...quoteTable.order]; setIsConvertingQuote(false); setQuoteTable(null); }
        setTables(prev => [...prev, newTable]); setSelectedTableNumber(newTable.number); setAddTableModalOpen(false); if (type === 'delivery') setDeliveryModalTable(newTable);
    };

    const handlePayConfirm = async (amount: number, method: string, reference?: string) => {
        if (!payModalTable) return; const table = payModalTable; const newPaidAmount = (table.paidAmount || 0) + amount;
        let updatedTable: Table = { ...table, paidAmount: newPaidAmount, paymentMethod: method, paymentReference: reference };
        updatedTable.order = table.order.map(i => ({...i, isPaid: true})); updatedTable = syncTableStatus(updatedTable); updateTable(updatedTable);
        const sale: SaleRecord = { id: Date.now().toString(), date: new Date().toISOString(), time: new Date().toLocaleTimeString(), tableNumber: table.number, waiter: waiter, total: amount, order: table.order, type: 'sale', paymentMethod: method, orderCode: table.orderCode, customerName: table.customerName, customerPhone: table.customerPhone };
        await db.sales.add(sale); await addAuditLog('PAYMENT', `Pago $${amount} (${method})`, table.orderCode);
        setPayModalTable(null); addToast('Pago Registrado', 'success');
    };

    const handleConfirmSend = async (itemsToCommit?: OrderItem[]) => {
        if (!sendModalData) return; const { table, isCancellation, itemToCancel, voidReason } = sendModalData;
        if (isCancellation && itemToCancel) {
            const updatedOrder = table.order.filter((i: any) => i.id !== itemToCancel.id);
            const updatedSent = (table.lastSentOrder || []).filter((i: any) => i.id !== itemToCancel.id);
            updateTable(syncTableStatus({ ...table, order: updatedOrder, lastSentOrder: updatedSent }));
            await addAuditLog('VOID', `Cancelado: ${itemToCancel.name} (${voidReason})`, table.orderCode); addToast('Producto cancelado', 'warning');
        } else {
            const orderCode = table.orderCode || Math.floor(1000 + Math.random() * 9000).toString();
            const targets = itemsToCommit || sendModalData.itemsToCommit || [];
            const sentTimestamp = Date.now(); const itemsWithTime = targets.map((i: any) => ({...i, sentAt: sentTimestamp}));
            let newSentOrder = [...(table.lastSentOrder || [])]; itemsWithTime.forEach((i: any) => newSentOrder.push(i));
            const updatedTable = { ...table, status: 'no pagada' as any, orderCode, lastSentOrder: newSentOrder, sentToKitchenAt: table.sentToKitchenAt || sentTimestamp };
            updatedTable.order = updatedTable.order.map((i: any) => { const justSent = itemsWithTime.find((js: any) => js.id === i.id); return justSent ? { ...i, sentAt: sentTimestamp } : i; });
            updateTable(syncTableStatus(updatedTable as Table)); await addAuditLog('SENT_KITCHEN', `Enviado a cocina`, orderCode); addToast('Pedido enviado', 'success');
        }
        setSendModalData(null);
    };

    const handleAdminAuthSuccess = () => {
        if (navTarget) { setView(navTarget); setNavTarget(null); return; }
        if (adminAuthTarget) {
            if (adminAuthTarget.action === 'cancel_item') { setVoidReasonTarget({ table: adminAuthTarget.data.table, itemToCancel: adminAuthTarget.data.itemToCancel }); }
            else if (adminAuthTarget.action === 'void_table') { setVoidReasonTarget({ table: adminAuthTarget.data }); }
            setAdminAuthTarget(null);
        }
    };

    const handleBackupAndClear = async () => {
        const handleClear = async () => {
            try {
                await (db as any).transaction('rw', [db.sales, db.auditLogs, db.expenses, db.cashInjections, db.dailyClosures], async () => {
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
        link.setAttribute("download", `respaldo_ventas_${currentStore.name.replace(/ /g, '_')}_${date}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        addToast("Respaldo descargado.", "success");
        setTimeout(async () => {
            addToast("Limpiando memoria...", "info");
            await handleClear();
        }, 1000);
    };

    const handleFactoryReset = async () => {
        if (!confirm('¿ESTÁS SEGURO? Se borrará TODO (Tiendas, Ventas, Ajustes). Esta acción no tiene vuelta atrás.')) return;
        try {
            await (db as any).delete();
            localStorage.clear();
            window.location.reload();
        } catch (e) {
            console.error("Error doing factory reset", e);
            alert('Error al reiniciar. Intente borrar el caché del navegador.');
        }
    };

    const finalizeVoidTable = async (table: Table, reason: string, itemToCancel?: OrderItem) => {
        if (itemToCancel) {
            setSendModalData({ table, isCancellation: true, itemToCancel, voidReason: reason });
        } else {
            const sale: SaleRecord = { 
                id: Date.now().toString(), 
                date: new Date().toISOString(), 
                time: new Date().toLocaleTimeString(), 
                tableNumber: table.number, 
                waiter: waiter, 
                total: 0, 
                order: table.order, 
                type: 'void', 
                notes: reason,
                orderCode: table.orderCode,
                customerName: table.customerName,
                customerPhone: table.customerPhone
            };
            await db.sales.add(sale);
            await addAuditLog('VOID', `Mesa anulada: ${reason}`, table.orderCode);
            setTables(prev => prev.filter(t => t.number !== table.number));
            setSelectedTableNumber(null);
            addToast('Mesa anulada correctamente', 'warning');
        }
    };

    // QUIRÚRGICO: Se corrige el mapeo de campos de delivery en el archivo duplicado para evitar inconsistencias
    const handleUpdateDeliveryDetails = (tableNumber: string, details: { address: string; distance: number; fee: number; phone: string; coordinates: { lat: number; lng: number } }) => {
        const table = getTable(tableNumber);
        updateTable({ 
            ...table, 
            deliveryAddress: details.address, 
            deliveryDistance: details.distance, 
            deliveryFee: details.fee, 
            customerPhone: details.phone, 
            deliveryCoordinates: details.coordinates 
        } as Table);
    };

    const handleShiftClosure = () => {
        setIsShiftClosing(true);
        setShowReconciliationModal(true);
    };

    const handleReconciliationConfirm = async (rec: any) => {
        const isShift = isShiftClosing;
        const closure: DailyClosure = {
            id: Date.now().toString(),
            timestamp: Date.now(),
            dateLabel: new Date().toLocaleDateString(),
            totalSales: rec.totalSystemSales,
            salesCount: (isShift ? salesRecords.filter(s => s.waiter === waiter) : salesRecords).filter(r => r.type === 'sale').length,
            ticketStart: 'N/A', ticketEnd: 'N/A',
            salesReports: isShift ? [...salesRecords.filter(s => s.waiter === waiter)] : [...salesRecords],
            auditLogs: isShift ? [...auditLogs.filter(l => l.user === waiter)] : [...auditLogs],
            reconciliation: rec,
            type: isShift ? 'shift' : 'day',
            closedBy: waiter
        };

        await db.dailyClosures.add(closure);
        
        if (isShift) {
            const saleIdsToDelete = salesRecords.filter(s => s.waiter === waiter).map(s => s.id);
            const auditIdsToDelete = auditLogs.filter(l => l.user === waiter).map(l => l.id);
            const expenseIdsToDelete = expenses.filter(e => e.user === waiter).map(e => e.id);
            const injectionIdsToDelete = cashInjections.filter(i => i.user === waiter).map(i => i.id);

            await db.sales.bulkDelete(saleIdsToDelete);
            await db.auditLogs.bulkDelete(auditIdsToDelete);
            await db.expenses.bulkDelete(expenseIdsToDelete);
            await db.cashInjections.bulkDelete(injectionIdsToDelete);
            
            setCashRegister({ isOpen: false, openingBalance: 0, openTime: null });
            setShowReconciliationModal(false);
            setIsShiftClosing(false);
            handleFullLogout();

        } else {
            await (db as any).transaction('rw', [db.sales, db.auditLogs, db.expenses, db.cashInjections], async () => { await db.sales.clear(); await db.auditLogs.clear(); await db.expenses.clear(); await db.cashInjections.clear(); });
            setCashRegister({ isOpen: false, openingBalance: 0, openTime: null });
            setShowReconciliationModal(false);
            setView('login');
        }
    };

    const handleUpdateOrderType = (tableNumber: string, type: 'mesa' | 'para llevar' | 'delivery') => {
        const table = getTable(tableNumber);
        const updatedTable: Partial<Table> = { ...table, orderType: type };
        
        if (table.orderType === 'delivery' && type !== 'delivery') {
            updatedTable.deliveryFee = 0;
            updatedTable.deliveryAddress = undefined;
            updatedTable.deliveryDistance = undefined;
            updatedTable.deliveryCoordinates = undefined;
            addToast('Costo de envío eliminado.', 'info');
        }
        
        updateTable(updatedTable as Table);
    };

    // NUEVA FUNCIÓN: Gestión de Guía de Despacho (Motorizado)
    const handlePrintDeliveryGuide = (table: Table) => {
        // 1. Calcular montos para el mensaje
        const subtotal = table.order.filter(i => i.status !== 'cancelled').reduce((acc, item) => {
            const mods = item.selectedModifiers.reduce((mAcc, m) => mAcc + m.price, 0);
            return acc + (item.price + mods) * item.quantity;
        }, 0);
        const total = subtotal + (table.deliveryFee || 0);
        const pending = total - (table.paidAmount || 0);
        
        // 2. Construir mensaje de WhatsApp para el despacho
        let msg = `*📍 GUÍA DE ENTREGA - ${currentStore.name}*\n`;
        msg += `*Ticket:* #${table.orderCode || table.number}\n`;
        msg += `*Cliente:* ${table.customerName || 'N/A'}\n`;
        msg += `*Teléfono:* ${table.customerPhone || 'N/A'}\n`;
        msg += `*Dirección:* ${table.deliveryAddress || 'N/A'}\n`;
        
        if (table.deliveryCoordinates) {
            msg += `*Ubicación (Maps):* https://www.google.com/maps?q=${table.deliveryCoordinates.lat},${table.deliveryCoordinates.lng}\n`;
        }
        
        msg += `--------------------------\n`;
        msg += `*MONTO A COBRAR:* $${pending.toFixed(2)}\n`;
        if (settings.exchangeRateBCV) {
            msg += `*(Ref Bs: ${(pending * settings.exchangeRateBCV).toFixed(2)})*\n`;
        }
        msg += `--------------------------\n`;
        msg += `_¡Entrega inmediata!_`;
        
        // Abrir WhatsApp (compartir general para elegir motorizado)
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');

        // 3. Imprimir Guía Física si hay impresora
        if (isPrinterConnected && printerCharacteristic) {
            const commands = generateDeliveryGuideCommands(table, { ...settings, businessName: currentStore.name } as any);
            const encoder = new TextEncoder();
            printerCharacteristic.writeValue(encoder.encode(commands)).catch(console.error);
        }
        
        addToast('Guía enviada al motorizado', 'success');
    };

    if (showSplash || !isDatabaseChecked) return <SplashScreen />;

    if (view === 'login' || !waiter) {
        return <LoginScreen onLogin={handleLogin} storeProfiles={storeProfiles} onUpdateStoreProfiles={() => {}} onFactoryReset={handleFactoryReset} />;
    }
    
    if (!currentStore || !activeUser) return <SplashScreen />;

    const salesForRec = isShiftClosing ? salesRecords.filter(s => s.waiter === waiter) : salesRecords;
    const expensesForRec = isShiftClosing ? expenses.filter(e => e.user === waiter) : expenses;
    const injectionsForRec = isShiftClosing ? cashInjections.filter(i => i.user === waiter) : cashInjections;
    const auditsForRec = isShiftClosing ? auditLogs.filter(l => l.user === waiter) : auditLogs;
    
    const totalSalesForRec = salesForRec.filter(r => r.type === 'sale').reduce((acc, r) => acc + r.total, 0);
    const cashSalesForRec = salesForRec.filter(r => r.type === 'sale' && r.paymentMethod?.toLowerCase().includes('efectivo')).reduce((acc, r) => acc + r.total, 0);
    const cardSalesForRec = totalSalesForRec - cashSalesForRec;
    const expensesTotalForRec = expensesForRec.reduce((acc, e) => acc + e.amount, 0);
    const injectionsTotalForRec = injectionsForRec.reduce((acc, i) => acc + i.amount, 0);

    return (
        <>
            <ToastContainer toasts={toasts} removeToast={removeToast} />

            <header className="flex-shrink-0 bg-white/80 backdrop-blur-md border-b border-gray-100 h-auto md:h-16 flex flex-col md:flex-row justify-between items-center px-4 py-2 md:py-0 z-[60] shadow-sm sticky top-0">
                <div className="flex items-center justify-between w-full md:w-auto">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => { if (waiter === 'VISITANTE') setView('login'); else if (selectedTableNumber) setSelectedTableNumber(null); else handleGlobalNav('main'); }}
                            className="flex items-center justify-center w-12 h-12 bg-white hover:bg-gray-100 text-gray-700 rounded-2xl transition-all border border-gray-200 shadow-sm"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                        </button>
                        <div className="block">
                            <h1 className="font-black text-gray-800 text-lg leading-tight truncate max-w-[150px]">{currentStore.name}</h1>
                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{waiter}</p>
                        </div>
                    </div>
                    <button onClick={handleFullLogout} className="md:hidden text-red-500 font-bold text-xs hover:text-red-700 px-3 py-2 bg-red-50 rounded-lg uppercase tracking-widest">SALIR</button>
                </div>

                <div className="flex items-center gap-1 sm:gap-2 w-full md:w-auto mt-2 md:mt-0 overflow-x-auto scrollbar-hide pb-2 md:pb-0">
                    <button onClick={() => setIsLoyaltyModalOpen(true)} className="p-2 text-gray-400 hover:text-indigo-600 flex flex-col items-center gap-0.5 min-w-[60px]">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                        <span className="text-[7px] font-black uppercase">Fidelidad</span>
                    </button>
                    {waiter !== 'VISITANTE' && (
                        <>
                            <button onClick={() => setIsDailySummaryModalOpen(true)} className="p-2 text-gray-400 hover:text-indigo-600 flex flex-col items-center gap-0.5 min-w-[60px]">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                                <span className="text-[7px] font-black uppercase">Resumen</span>
                            </button>
                            <button onClick={() => setIsCashInjectionModalOpen(true)} className="p-2 text-gray-400 hover:text-emerald-600 flex flex-col items-center gap-0.5 min-w-[60px]">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                <span className="text-[7px] font-black uppercase">Ingreso</span>
                            </button>
                            <button onClick={() => setIsExpenseModalOpen(true)} className="p-2 text-gray-400 hover:text-red-600 flex flex-col items-center gap-0.5 min-w-[60px]">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                <span className="text-[7px] font-black uppercase">Gastos</span>
                            </button>
                            {(activeUser?.role === 'admin' || activeUser?.role === 'supervisor') && (
                                <button onClick={() => handleGlobalNav('audit')} className={`p-2 flex flex-col items-center gap-0.5 min-w-[60px] ${view === 'audit' ? 'text-orange-600' : 'text-gray-400'}`}>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                    <span className="text-[7px] font-black uppercase">Cierre</span>
                                </button>
                            )}
                            {(activeUser?.role === 'admin' || activeUser?.role === 'supervisor') && (
                                <button onClick={() => handleGlobalNav('reports')} className={`p-2 flex flex-col items-center gap-0.5 min-w-[60px] ${view === 'reports' ? 'text-blue-600' : 'text-gray-400'}`}>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10" /></svg>
                                    <span className="text-[7px] font-black uppercase">Ventas</span>
                                </button>
                            )}
                            {activeUser?.role === 'admin' && (
                                <button onClick={() => handleGlobalNav('settings')} className={`p-2 flex flex-col items-center gap-0.5 min-w-[60px] ${view === 'settings' ? 'text-gray-900' : 'text-gray-400'}`}>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /></svg>
                                    <span className="text-[7px] font-black uppercase">Ajustes</span>
                                </button>
                            )}
                        </>
                    )}
                    <div className="h-8 w-px bg-gray-200 mx-1 sm:mx-2 hidden md:block"></div>
                    <button onClick={handleFullLogout} className="text-red-500 font-bold text-xs hover:text-red-700 px-1 uppercase tracking-widest hidden md:block">SALIR</button>
                </div>
            </header>

            <main className="flex-grow overflow-hidden relative bg-gray-50">
                {view === 'main' && <MainView waiter={waiter} currentEmployee={activeUser} tables={tables} settings={settings} menu={currentStore.menu} selectedTable={selectedTableNumber} waiterAssignments={waiterAssignments} onSelectTable={(n) => { if (!tables.find(t => t.number === n)) setTables(p => [...p, { number: n, status: 'disponible', order: [], paidAmount: 0, waiterName: waiter }]); setSelectedTableNumber(n); }} onDeselectTable={() => setSelectedTableNumber(null)} onAddItem={(it, mods) => { const t = getTable(selectedTableNumber!); updateTable(syncTableStatus({ ...t, order: [...t.order, { id: Date.now().toString() + Math.random(), name: it.name, price: it.price, quantity: 1, selectedModifiers: mods, isServed: false }] })); }} onUpdateQuantity={(id, qty) => { const t = getTable(selectedTableNumber!); updateTable({ ...t, order: t.order.map(i => i.id === id ? { ...i, quantity: qty } : i) }); }} onRemoveItem={(id) => { const t = getTable(selectedTableNumber!); updateTable(syncTableStatus({ ...t, order: t.order.filter(i => i.id !== id) })); }} onOpenConfirmPayModal={setPayModalTable} onFreeTable={(t) => { setTables(p => p.filter(tab => tab.number !== t.number)); setSelectedTableNumber(null); }} onOpenConfirmSendModal={(t, items) => setSendModalData({ table: t, itemsToCommit: items })} onLogout={() => {}} onGoToReports={() => handleGlobalNav('reports')} onGoToSettings={() => handleGlobalNav('settings')} onGoToKanban={() => setView('kanban')} onGoToAudit={() => handleGlobalNav('audit')} onCreateToGoOrder={() => setAddTableModalOpen(true)} onOpenAddTableModal={() => setAddTableModalOpen(true)} getTable={getTable} onUpdateObservations={(obs) => updateTable({ ...getTable(selectedTableNumber!), observations: obs })} onUpdateCustomerName={(n) => updateTable({ ...getTable(selectedTableNumber!), customerName: n })} onUpdateTable={updateTable} onShowQrModal={() => {}} onShowMessageModal={() => {}} businessName={currentStore.name} businessLogo={currentStore.logo} onOpenModifierModal={setModifierModalItem} onOpenMoveTableModal={() => {}} onOpenPendingPaymentsModal={() => {}} onPrintComanda={(t) => { if (isPrinterConnected) { const commands = generateKitchenOrderCommands(t, { ...settings, businessName: currentStore.name }, waiter, 'ORIGINAL', t.order); const encoder = new TextEncoder(); printerCharacteristic.writeValue(encoder.encode(commands)); } }} onPrintDeliveryGuide={handlePrintDeliveryGuide} isPrinterConnected={isPrinterConnected} whatsappNumber={currentStore.kitchenWhatsappNumber} onRequestAdminCancel={() => {}} onOpenBarcodeScanner={() => {}} onUnlockOrder={() => {}} onForceConfirmOrder={(t) => setSendModalData({ table: t })} onMarkItemAsServed={(t, id) => updateTable({ ...t, order: t.order.map(i => i.id === id ? { ...i, isServed: true } : i) })} onMarkTableAsServed={(t) => updateTable({ ...t, order: t.order.map(i => ({ ...i, isServed: true })) })} onVoidTable={(t) => setAdminAuthTarget({ action: 'void_table', data: t })} onAuditLog={addAuditLog} onUpdateDeliveryDetails={handleUpdateDeliveryDetails} onUpdateOrderType={handleUpdateOrderType} onAddExpense={async (exp) => { await db.expenses.add({ ...exp, id: Date.now().toString(), time: new Date().toLocaleTimeString(), user: waiter }); addToast('Gasto guardado', 'success'); }} onAddCashInjection={async (amt, desc) => { await db.cashInjections.add({ id: Date.now().toString(), amount: amt, description: desc, time: new Date().toLocaleTimeString(), user: waiter }); addToast('Ingreso guardado', 'success'); }} onEditItem={(it, ex) => { setEditingOrderItem({ originalItem: it, orderItem: ex }); setModifierModalItem(it); }} onShowToast={addToast} onOpenQuote={handleOpenQuote} onConvertToOrder={() => { 
                    if (waiter === 'VISITANTE') { handleFullLogout(); return; }
                    if (!cashRegister.isOpen) { addToast('Debe abrir la caja para procesar pedidos.', 'warning'); setShowOpeningModal(true); return; }
                    setIsConvertingQuote(true); setAddTableModalOpen(true); 
                }} onQuickAddProduct={(cat) => setQuickAddCategory(cat)} isCashRegisterOpen={cashRegister.isOpen} onOpenRegisterRequest={() => setShowOpeningModal(true)} />}
                {view === 'reports' && <ReportsScreen reports={salesRecords} currentEmployee={activeUser} onGoToTables={() => setView('main')} onDeleteReports={() => true} onAnulateReport={async (id, reason) => { await db.sales.update(id, { type: 'void', notes: reason }); addAuditLog('VOID', `Venta anulada: ${reason}`); }} storeProfile={currentStore} />}
                {view === 'settings' && <SettingsScreen settings={settings} onSaveSettings={(s) => db.settings.put({ ...s, id: 1 })} onGoToTables={() => setView('main')} waiter={waiter} waiterAssignments={waiterAssignments} onSaveAssignments={(w, t) => setWaiterAssignments(p => ({ ...p, [w]: t }))} storeProfiles={storeProfiles} onUpdateStoreProfiles={(p) => db.storeProfiles.bulkPut(p as any)} activeTableNumbers={[]} onBackupAllSalesData={handleBackupAndClear} onConnectPrinter={handleConnectPrinter} onDisconnectPrinter={() => {}} isPrinterConnected={isPrinterConnected} printerName={printerName} onShowToast={addToast} onDeleteStore={(id) => db.storeProfiles.delete(id)} onFactoryReset={handleFactoryReset} onLogout={handleFullLogout} />}
                {view === 'audit' && <AuditScreen auditLogs={auditLogs} closureHistory={dailyClosures} onCloseDay={() => { setIsShiftClosing(false); setShowReconciliationModal(true); }} onGoToTables={() => setView('main')} onOpenHistory={() => setIsClosureHistoryModalOpen(true)} />}
            </main>

            {showOpeningModal && <OpeningModal waiterName={waiter} onOpenRegister={handleOpenRegister} onClose={() => setShowOpeningModal(false)} />}
            {showReconciliationModal && (
                <CashReconciliationModal 
                    onClose={() => {setShowReconciliationModal(false); setIsShiftClosing(false);}}
                    onConfirm={handleReconciliationConfirm}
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

            {modifierModalItem && <ProductModifierModal item={modifierModalItem} allModifierGroups={currentStore.modifierGroups} initialSelections={editingOrderItem?.orderItem.selectedModifiers} onClose={() => { setModifierModalItem(null); setEditingOrderItem(null); }} onAddToCart={(it, mods, sz) => { if (editingOrderItem && selectedTableNumber) { const t = getTable(selectedTableNumber); updateTable({ ...t, order: t.order.map(i => i.id === editingOrderItem.orderItem.id ? { ...i, selectedModifiers: mods, selectedSize: sz, price: it.price } : i) }); setEditingOrderItem(null); } else if (selectedTableNumber) { const t = getTable(selectedTableNumber); updateTable(syncTableStatus({ ...t, order: [...t.order, { id: Date.now().toString() + Math.random(), name: it.name, price: it.price, quantity: 1, selectedModifiers: mods, selectedSize: sz, isServed: false }] })); } setModifierModalItem(null); }} />}
            {addTableModalOpen && <AddTableModal onClose={() => setAddTableModalOpen(false)} onSave={handleAddTable} />}
            {payModalTable && <ConfirmPayModal table={payModalTable} settings={settings} onClose={() => setPayModalTable(null)} onConfirm={handlePayConfirm} />}
            {sendModalData && <ConfirmSendModal table={sendModalData.table} waiter={waiter} storeProfile={currentStore} settings={settings} isCancellation={sendModalData.isCancellation} isModification={sendModalData.isModification} itemToCancel={sendModalData.itemToCancel} oldItemState={sendModalData.oldItemState} voidReason={sendModalData.voidReason} onClose={() => setSendModalData(null)} onLockOrder={() => {}} onFinalizeOrder={handleConfirmSend} onAuditLog={addAuditLog} />}
            {adminAuthTarget && <AdminAuthModal adminPin={settings.adminPin} onClose={() => setAdminAuthTarget(null)} onSuccess={handleAdminAuthSuccess} />}
            {voidReasonTarget && <VoidReasonModal onClose={() => setVoidReasonTarget(null)} onConfirm={(reason) => { finalizeVoidTable(voidReasonTarget.table, reason, voidReasonTarget.itemToCancel); setVoidReasonTarget(null); }} />}
            {deliveryModalTable && <DeliveryConfigModal onClose={() => setDeliveryModalTable(null)} onSave={(d) => handleUpdateDeliveryDetails(deliveryModalTable.number, d)} initialAddress={deliveryModalTable.deliveryAddress} initialPhone={deliveryModalTable.customerPhone} storeCoordinates={currentStore.coordinates} deliveryRate={settings.deliveryRatePerKm} />}
            {isExpenseModalOpen && <ExpenseModal onClose={() => setIsExpenseModalOpen(false)} onSave={async (e) => { await db.expenses.add({ ...e, id: Date.now().toString(), time: new Date().toLocaleTimeString(), user: waiter }); addToast('Gasto guardado', 'success'); }} />}
            {isCashInjectionModalOpen && <CashInjectionModal onClose={() => setIsCashInjectionModalOpen(false)} onSave={async (a, d) => { await db.cashInjections.add({ id: Date.now().toString(), amount: a, description: d, time: new Date().toLocaleTimeString(), user: waiter }); addToast('Ingreso guardado', 'success'); }} />}
            {isDailySummaryModalOpen && <DailySummaryModal onClose={() => setIsDailySummaryModalOpen(false)} sales={salesRecords} expenses={expenses} injections={cashInjections} openingBalance={cashRegister.openingBalance} currentEmployee={activeUser} onCloseShift={handleShiftClosure} />}
            {isClosureHistoryModalOpen && <ClosureHistoryModal closureHistory={dailyClosures} onClose={() => setIsClosureHistoryModalOpen(false)} />}
            {isLoyaltyModalOpen && <LoyaltyModal onClose={() => setIsLoyaltyModalOpen(false)} sales={salesRecords} businessName={currentStore.name} />}
            {quickAddCategory && (
                <MenuItemFormModal onClose={() => setQuickAddCategory(null)} allModifierGroups={currentStore.modifierGroups} onSubmit={async (newItem) => {
                    const updatedProfiles = JSON.parse(JSON.stringify(storeProfiles));
                    const targetProfile = updatedProfiles.find((p: StoreProfile) => p.id === storeId);
                    if (targetProfile) {
                        const cat = targetProfile.menu.find((c: MenuCategory) => c.title === quickAddCategory);
                        if (cat) { cat.items.push({...newItem, available: true}); db.storeProfiles.bulkPut(updatedProfiles); addToast('Producto agregado', 'success'); }
                    }
                    setQuickAddCategory(null);
                }} />
            )}
        </>
    );
};

export default App;
