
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
    MenuCategory, ModifierGroup, AuditAction, Employee, Client
} from './types';
import {
    MARGARITA_MENU_DATA, MARGARITA_MODIFIERS, RANCHITO_STORE_PROFILE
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
import WaiterHubScreen from './components/WaiterHubScreen';
import { generateKitchenOrderCommands, generateDeliveryGuideCommands, generateReceiptCommands, generateClosureCommands } from './utils/escpos';
import { HomeIcon, ReportsIcon, AuditIcon, SettingsIcon, LogoutIcon, PlusIcon, UserIcon, ListIcon, GiftIcon, MinusIcon, WalletIcon } from './components/Icons';

import GlobalDiscountModal from './components/GlobalDiscountModal';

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
    requirePinForSettings: true,
    taxRate: 0,
    enableTaxes: false,
    primaryCurrencySymbol: '$',
    secondaryCurrencySymbol: 'Bs',
    rateALabel: 'BCV',
    rateBLabel: 'Tasa B'
};

const DEMO_STORE_PROFILE: StoreProfile = RANCHITO_STORE_PROFILE;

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

    // ═══════════════════════════════════════════════════════════════════════════
    // CODIFICACIÓN EFICIENTE DE TICKETS (ME-PL-00001)
    // ═══════════════════════════════════════════════════════════════════════════
    const getWaiterInitials = useCallback((name: string) => {
        const parts = name.trim().split(/\s+/);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
        }
        return name.slice(0, 2).toUpperCase().padEnd(2, 'X');
    }, []);

    const getTypePrefix = (type?: string) => {
        switch (type) {
            case 'mesa': return 'ME';
            case 'para llevar': return 'PL';
            case 'delivery': return 'DL';
            case 'cotizacion': return 'QT';
            default: return 'GE';
        }
    };

    const generateKePosCode = async (type: string, waiterName: string) => {
        const currentCount = settings.operationCount || 0;
        const newCount = currentCount + 1;
        const prefix = getTypePrefix(type);
        const initials = getWaiterInitials(waiterName);
        const num = String(newCount).padStart(5, '0');

        // Actualizar contador en DB
        const updatedSettings = { ...settings, operationCount: newCount, id: 1 };
        await db.settings.put(updatedSettings);

        return `${prefix}-${initials}-${num}`;
    };

    const [isDatabaseChecked, setIsDatabaseChecked] = useState(false);

    useEffect(() => {
        const checkDB = async () => {
            try {
                // 🚀 AGGRESSIVE MIGRATION TO MI RANCHITO
                const oldProfile = await db.storeProfiles.get('default-store');
                if (oldProfile) {
                    await db.storeProfiles.delete('default-store');
                    await db.storeProfiles.put(DEMO_STORE_PROFILE);
                }

                const count = await db.storeProfiles.count();
                if (count === 0) {
                    await db.storeProfiles.put(DEMO_STORE_PROFILE);
                    await db.settings.put({ ...DEFAULT_SETTINGS, id: 1 });
                } else {
                    // 🔄 FORCE MENU REFRESH: Update ALL profiles with the new menu
                    const allProfiles = await db.storeProfiles.toArray();
                    for (const profile of allProfiles) {
                        await db.storeProfiles.update(profile.id, {
                            menu: DEMO_STORE_PROFILE.menu,
                            name: DEMO_STORE_PROFILE.name
                        });
                    }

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
    const workShiftsList = useLiveQuery(() => db.workShifts.orderBy('startTime').reverse().toArray(), []) ?? [];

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
    const [modifierModalItem, setModifierModalItem] = useState<{ item: MenuItem, categoryTitle?: string } | null>(null);
    const [payModalTable, setPayModalTable] = useState<Table | null>(null);
    const [sendModalData, setSendModalData] = useState<any>(null);
    const [voidReasonTarget, setVoidReasonTarget] = useState<any>(null);
    const [adminAuthTarget, setAdminAuthTarget] = useState<any>(null);
    const [deliveryModalTable, setDeliveryModalTable] = useState<Table | null>(null);
    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
    const [isCashInjectionModalOpen, setIsCashInjectionModalOpen] = useState(false);
    const [isDailySummaryModalOpen, setIsDailySummaryModalOpen] = useState(false);
    const [isClosureHistoryModalOpen, setIsClosureHistoryModalOpen] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isLoyaltyModalOpen, setIsLoyaltyModalOpen] = useState(false);
    const [quickAddCategory, setQuickAddCategory] = useState<string | null>(null);
    const [addTableModalOpen, setAddTableModalOpen] = useState(false);
    const [editingOrderItem, setEditingOrderItem] = useState<any>(null);
    const [navTarget, setNavTarget] = useState<View | null>(null);
    const [prefillClient, setPrefillClient] = useState<Client | null>(null);
    const [globalDiscountTarget, setGlobalDiscountTarget] = useState<Table | null>(null);
    const [isPeakHourMode, setIsPeakHourMode] = useLocalStorage<boolean>('kepos_peak_hour_mode', false);
    const employees = useLiveQuery(() => db.employees.toArray(), []) ?? [];


    const currentStore = useMemo(() => {
        if (!storeProfiles || storeProfiles.length === 0) return DEMO_STORE_PROFILE;
        return storeProfiles.find(s => s.id === storeId) || storeProfiles[0];
    }, [storeProfiles, storeId]);

    // 🤖 AUTONOMOUS TOP PRODUCTS LOGIC
    const topProducts = useMemo(() => {
        const counts: Record<string, { count: number, name: string }> = {};
        salesRecords.slice(-100).forEach(sale => { // Analyze last 100 sales for relevance
            sale.order.forEach(item => {
                counts[item.name] = {
                    count: (counts[item.name]?.count || 0) + item.quantity,
                    name: item.name
                };
            });
        });
        return Object.values(counts)
            .sort((a, b) => b.count - a.count)
            .slice(0, 3);
    }, [salesRecords]);

    const findMenuItemInStore = useCallback((name: string) => {
        for (const cat of currentStore.menu) {
            const item = cat.items.find(i => i.name === name);
            if (item) return item;
        }
        return null;
    }, [currentStore.menu]);

    useEffect(() => {
        const timer = setTimeout(() => { setShowSplash(false); }, 2500);
        return () => clearTimeout(timer);
    }, []);

    // ⏳ AUTO-LOGOUT IN PEAK HOUR MODE
    useEffect(() => {
        if (!isPeakHourMode || view !== 'main') return;

        let timeoutId: NodeJS.Timeout;

        const resetTimer = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                handleFullLogout();
                addToast('Sesión cerrada por inactividad (Modo Hora Pico)', 'info');
            }, 30000); // 30 segundos de inactividad
        };

        const events = ['mousedown', 'mousemove', 'keydown', 'touchstart', 'scroll', 'click'];
        events.forEach(event => document.addEventListener(event, resetTimer));

        resetTimer(); // Iniciar timer

        return () => {
            clearTimeout(timeoutId);
            events.forEach(event => document.removeEventListener(event, resetTimer));
        };
    }, [isPeakHourMode, view]);

    // Clean up prefillClient when AddTableModal closes
    useEffect(() => {
        if (!addTableModalOpen) {
            setPrefillClient(null);
        }
    }, [addTableModalOpen]);

    const addToast = (message: string, type: ToastType) => {
        const id = Date.now().toString() + Math.random();
        setToasts(prev => [...prev, { id, message, type }]);
    };

    const removeToast = (id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    };

    const handleFullLogout = () => {
        if (isPeakHourMode) {
            setView('waiter_hub');
        } else {
            setView('login');
        }
        setWaiter('');
        // Limpiar estado efímero para que el siguiente usuario no vea la pantalla del anterior
        setSelectedTableNumber(null);
        setQuoteTable(null);
        setIsConvertingQuote(false);
        setPayModalTable(null);
        setSendModalData(null);
        setDeliveryModalTable(null);
        setIsLoyaltyModalOpen(false);
        setIsDailySummaryModalOpen(false);
        setIsCashInjectionModalOpen(false);
        setIsExpenseModalOpen(false);
        setIsClosureHistoryModalOpen(false);
        setGlobalDiscountTarget(null);
    };

    // 🖨️ FUNCIÓN DE IMPRESIÓN ROBUSTA (CHUNKING)
    const sendToPrinter = async (commands: string) => {
        if (!printerCharacteristic) {
            addToast('Impresora no conectada', 'error');
            return;
        }

        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(commands);
            const CHUNK_SIZE = 100; // Tamaño seguro para evitar límite de 512 bytes

            for (let i = 0; i < data.length; i += CHUNK_SIZE) {
                const chunk = data.slice(i, i + CHUNK_SIZE);
                await printerCharacteristic.writeValue(chunk);
                // Pequeña pausa opcional si la impresora es muy lenta, aunque await suele bastar
            }
        } catch (error: any) {
            console.error("Error imprimiendo:", error);
            throw new Error(error.message || "Error de comunicación Bluetooth");
        }
    };

    const handleConnectPrinter = async () => {
        try {
            if (!(navigator as any).bluetooth) { addToast('Bluetooth no soportado.', 'error'); return; }

            // INTENTO 1: Buscar cualquier dispositivo (MÁS COMPATIBLE)
            // Muchas impresoras genéricas no anuncian sus servicios correctamente.
            const device = await (navigator as any).bluetooth.requestDevice({
                acceptAllDevices: true,
                optionalServices: [
                    '000018f0-0000-1000-8000-00805f9b34fb', // Standard ESC/POS
                    '000018e0-0000-1000-8000-00805f9b34fb', // Legacy
                    '0000ae30-0000-1000-8000-00805f9b34fb'  // Common Chinese
                ]
            });

            const server = await device.gatt.connect();

            // Estrategia de búsqueda de características de escritura
            // Intentamos encontrar el servicio correcto iterando
            let characteristic = null;
            const services = await server.getPrimaryServices();

            for (const service of services) {
                const characteristics = await service.getCharacteristics();
                for (const char of characteristics) {
                    if (char.properties.write || char.properties.writeWithoutResponse) {
                        characteristic = char;
                        break;
                    }
                }
                if (characteristic) break;
            }

            if (characteristic) {
                setPrinterCharacteristic(characteristic);
                setPrinterName(device.name || 'Impresora');
                setIsPrinterConnected(true);
                addToast('Impresora CONECTADA', 'success');

                // Print test using chunked sender
                try {
                    await sendToPrinter('\x1B\x40Impresora Lista!\n\n\n');
                } catch (e) {
                    // Ignore test print error
                }
            } else {
                addToast('No se encontró canal de escritura.', 'error');
            }

        } catch (error: any) {
            console.error(error);
            addToast('Error: ' + (error.message || 'Conexión fallida'), 'error');
        }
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
        const perms = activeUser?.permissions;
        const role = activeUser?.role || 'waiter';
        if (target === 'settings' && !perms?.accessSettings && role !== 'admin') { addToast('Acceso solo para Administrador', 'error'); return; }
        if (target === 'reports' && !perms?.viewReports && role === 'waiter') { addToast('Acceso denegado a Ventas', 'error'); return; }
        if (target === 'audit' && !perms?.viewAudit && role === 'waiter') { addToast('Acceso denegado a Auditoría', 'error'); return; }
        setView(target); if (target === 'main') setSelectedTableNumber(null);
    };

    const calculateTableTotals = useCallback((table: Table) => {
        const activeOrder = table.order.filter(i => i.status !== 'cancelled');

        // 1. Subtotal de base (Suma de items + modificadores)
        let subtotalBase = activeOrder.reduce((acc, item) => {
            const modsPrice = item.selectedModifiers.reduce((a, m) => a + m.price, 0);
            let itemPriceTotal = (item.price + modsPrice) * item.quantity;
            return acc + Math.max(0, itemPriceTotal);
        }, 0);

        // 2. Descuento Global
        let globalDiscountAmount = 0;
        if (table.globalDiscount && table.globalDiscount > 0) {
            if (table.globalDiscountType === 'percentage') {
                globalDiscountAmount = subtotalBase * (table.globalDiscount / 100);
            } else {
                globalDiscountAmount = table.globalDiscount;
            }
        }

        const subtotalWithDiscount = Math.max(0, subtotalBase - globalDiscountAmount);

        // 3. Impuestos (Configurable en ajustes)
        let taxAmount = 0;
        const enableTaxes = table.enableTaxes ?? settings.enableTaxes;
        if (enableTaxes && settings.taxRate) {
            taxAmount = subtotalWithDiscount * (settings.taxRate / 100);
        }

        const deliveryFee = table.deliveryFee || 0;
        const finalTotal = subtotalWithDiscount + taxAmount + deliveryFee;

        return {
            subtotal: subtotalBase,
            discount: globalDiscountAmount,
            tax: taxAmount,
            delivery: deliveryFee,
            total: finalTotal
        };
    }, [settings]);

    const handleApplyGlobalDiscount = (table: Table, amount: number, type: 'percentage' | 'flat') => {
        if (activeUser?.role !== 'admin') {
            addToast('Solo el administrador puede aplicar descuentos globales.', 'error');
            return;
        }
        updateTable(syncTableStatus({ ...table, globalDiscount: amount, globalDiscountType: type }));
        setGlobalDiscountTarget(null);
        addToast('Descuento global aplicado', 'success');
        addAuditLog('DISCOUNT', `Descuento global de ${amount}${type === 'percentage' ? '%' : '$'} aplicado a mesa ${table.number}`);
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
        const totals = calculateTableTotals(table);
        const activeOrder = table.order.filter(i => i.status !== 'cancelled');
        const sentItems = table.lastSentOrder || [];

        const hasDraftItems = activeOrder.some(item => {
            const sentItem = sentItems.find(s => s.id === item.id);
            return !sentItem || item.quantity > sentItem.quantity;
        });

        if (hasDraftItems) return { ...table, status: 'borrador' };

        const paid = table.paidAmount || 0;
        if (paid >= totals.total - 0.1 && totals.total > 0) return { ...table, status: 'pagada' };
        if (sentItems.length > 0) return { ...table, status: 'no pagada' };
        return { ...table, status: 'disponible' };
    };
    const getTable = (tableNumber: string): Table => { if (tableNumber === 'QUOTE' && quoteTable) return quoteTable; const found = tables.find(t => t.number === tableNumber); if (found) return found; return { number: tableNumber, status: 'disponible', order: [], paidAmount: 0 }; };

    const handleLogin = (name: string, sid: string) => { setWaiter(name); setStoreId(sid); addAuditLog('OPEN_DAY', `Sesión iniciada por ${name}`); setView('main'); };
    const handleOpenQuote = async () => {
        const orderCode = await generateKePosCode('cotizacion', waiter);

        setQuoteTable({
            number: 'QUOTE',
            status: 'borrador',
            order: [],
            paidAmount: 0,
            customerName: 'Cotizador',
            orderType: 'para llevar',
            orderCode: orderCode
        });
        setSelectedTableNumber('QUOTE');
    };
    const handleOpenRegister = async (amount: number) => {
        setCashRegister({ isOpen: true, openingBalance: amount, openTime: Date.now() });
        setShowOpeningModal(false);
        addToast('Caja abierta correctamente', 'success');
        await addAuditLog('OPEN_DAY', `Apertura de Caja: Base $${amount.toFixed(2)}`);

        // 🕒 AUTOMATIC CLOCK-IN: If the user opening the drawer isn't clocked in, do it now.
        if (activeUser && activeUser.role !== 'admin') {
            const hasOpenShift = await db.workShifts
                .where('employeeId').equals(activeUser.id || activeUser.name)
                .and(s => s.status === 'open')
                .first();

            if (!hasOpenShift) {
                await db.workShifts.add({
                    employeeId: String(activeUser.id || activeUser.name),
                    employeeName: activeUser.name,
                    startTime: new Date().toISOString(),
                    status: 'open'
                });
                addToast(`Entrada registrada para ${activeUser.name}`, 'info');
            }
        }
    };
    const handleAddTable = async (name: string, type: 'mesa' | 'para llevar' | 'delivery', phone?: string, isNew?: boolean) => {
        const orderCode = await generateKePosCode(type, waiter);

        const newTable: Table = {
            number: orderCode, // Usamos el código legible como ID único para tablas móviles
            status: 'borrador',
            order: [],
            paidAmount: 0,
            orderType: type,
            customerName: name,
            customerPhone: phone,
            isNewClient: isNew,
            orderCode: orderCode,
            waiterName: waiter
        };

        if (isConvertingQuote && quoteTable) {
            newTable.order = [...quoteTable.order];
            setIsConvertingQuote(false);
            setQuoteTable(null);
        }

        setTables(prev => [...prev, newTable]);
        setSelectedTableNumber(newTable.number);
        setAddTableModalOpen(false);
        if (type === 'delivery') setDeliveryModalTable(newTable);
    };
    const handlePayConfirm = async (amount: number, method: string, reference?: string, includeDrafts?: boolean, tipAmount: number = 0, exchangeRate?: number, exchangeRateType?: 'bcv' | 'parallel') => {
        if (!payModalTable) return;
        const table = payModalTable;
        const totals = calculateTableTotals(table);
        const remainingDebt = Math.max(0, totals.total - (table.paidAmount || 0));
        const finalAmountToRecord = Math.min(amount, remainingDebt);
        const newPaidAmount = (table.paidAmount || 0) + finalAmountToRecord;

        let updatedTable: Table = { ...table, paidAmount: newPaidAmount, paymentMethod: method, paymentReference: reference, tipAmount: (table.tipAmount || 0) + tipAmount };

        if (newPaidAmount >= totals.total - 0.05) {
            updatedTable.order = table.order.map(i => ({ ...i, isPaid: true }));
        }

        updatedTable = syncTableStatus(updatedTable);
        updateTable(updatedTable);

        const sale: SaleRecord = {
            id: `${table.orderCode || table.number}-${Date.now().toString().slice(-4)}`,
            date: new Date().toISOString(),
            time: new Date().toLocaleTimeString(),
            tableNumber: table.number,
            waiter: waiter,
            total: amount,
            tipAmount: tipAmount,
            deliveryFee: totals.delivery,
            subtotal: totals.subtotal,
            taxAmount: totals.tax,
            discountAmount: totals.discount,
            order: table.order,
            type: 'sale',
            paymentMethod: method,
            orderCode: table.orderCode,
            customerName: table.customerName,
            customerPhone: table.customerPhone,
            exchangeRate,
            exchangeRateType
        };
        await db.sales.add(sale);
        await addAuditLog('PAYMENT', `Pago $${amount}${tipAmount > 0 ? ` + Propina $${tipAmount}` : ''} (${method})`, table.orderCode);

        // 🖨️ AUTO-PRINT RECEIPT
        if (isPrinterConnected && printerCharacteristic) {
            try {
                // Filter logic: Only show unpaid items for this transaction receipt
                // If we have items that were ALREADY paid before this transaction, it means this is an add-on or subsequent payment.
                // In that case, we should validly assume the Delivery Fee (which is table-level) was covered by the first primary payment.
                // So we set deliveryFee to 0 for this specific receipt to avoid "charging it twice" in the eyes of the customer.
                const hasPriorPayments = table.order.some(i => i.isPaid);
                const deliveryFeeForReceipt = hasPriorPayments ? 0 : (updatedTable.deliveryFee || 0);

                const allItems = table.order.filter(i => i.status !== 'cancelled');
                const itemsToPay = allItems.filter(i => !i.isPaid); // Items that WERE unpaid before this action
                const itemsForReceipt = itemsToPay.length > 0 ? itemsToPay : allItems;

                // Create a temporary table object for the receipt generator
                const receiptTable = { ...updatedTable, order: itemsForReceipt, deliveryFee: deliveryFeeForReceipt };

                const commands = generateReceiptCommands(receiptTable, { ...settings, businessName: currentStore.name }, waiter, { amount, method, reference, tipAmount });
                await sendToPrinter(commands);
                addToast('Recibo enviado a impresora', 'success');
            } catch (e: any) {
                console.error("Auto-print failed", e);
                addToast('Error imprimiendo recibo: ' + e.message, 'error');
            }
        }

        // 🧠 CRM: Update Persistent Client Database
        const rawPhone = table.customerPhone ? table.customerPhone.replace(/\D/g, '') : '';
        const cleanName = table.customerName?.trim() || 'Cliente Particular';

        // Relaxed logic: If there is a phone number, ALWAYS try to save/update, even if name is generic.
        if (rawPhone && rawPhone.length >= 7) {
            try {
                const clientId = `phone_${rawPhone}`;
                const existingClient = await db.clients.get(clientId);
                const now = new Date().toISOString();

                if (existingClient) {
                    await db.clients.update(clientId, {
                        totalSpent: (Number(existingClient.totalSpent) || 0) + amount,
                        visitCount: (Number(existingClient.visitCount) || 0) + 1,
                        lastVisit: now,
                        name: (existingClient.name.length < cleanName.length && cleanName !== 'Cliente Particular') ? cleanName : existingClient.name,
                        phone: rawPhone
                    });
                    addToast(`Puntos actualizados: ${cleanName}`, 'success');
                } else {
                    await db.clients.add({
                        id: clientId,
                        name: cleanName,
                        phone: rawPhone,
                        totalSpent: amount,
                        visitCount: 1,
                        lastVisit: now,
                        firstVisit: now,
                        notes: ''
                    });
                    addToast(`¡Nuevo Cliente Registrado!`, 'success');
                }
                console.log("Client CRM updated:", clientId);
            } catch (err) {
                console.error("Error saving client to CRM:", err);
            }
        }



        setPayModalTable(null);
        addToast('Pago Registrado', 'success');
    };
    const handleConfirmSend = async (itemsToCommit?: OrderItem[]) => {
        if (!sendModalData) return;
        const { table, isCancellation, itemToCancel, voidReason } = sendModalData;

        if (isCancellation && itemToCancel) {
            const updatedOrder = table.order.filter((i: any) => i.id !== itemToCancel.id);
            const updatedSent = (table.lastSentOrder || []).filter((i: any) => i.id !== itemToCancel.id);
            updateTable(syncTableStatus({ ...table, order: updatedOrder, lastSentOrder: updatedSent }));
            await addAuditLog('VOID', `Cancelado: ${itemToCancel.name} (${voidReason})`, table.orderCode);
            addToast('Producto cancelado', 'warning');
        } else {
            // Asegurar código consistente si falta (ej: para mesas fijas 1, 2, 3)
            let orderCode = table.orderCode;
            if (!orderCode) {
                orderCode = await generateKePosCode(table.orderType || 'mesa', waiter);
            }

            const targets = itemsToCommit || sendModalData.itemsToCommit || [];
            const sentTimestamp = Date.now();
            const itemsWithTime = targets.map((i: any) => ({ ...i, sentAt: sentTimestamp }));
            let newSentOrder = [...(table.lastSentOrder || [])];
            itemsWithTime.forEach((i: any) => newSentOrder.push(i));

            // LOGIC: Check if this is an additional order
            const isAdditional = (table.lastSentOrder || []).length > 0;
            const actionType = isAdditional ? 'ADICIONAL' : 'ORIGINAL';

            const updatedTable = { ...table, status: 'no pagada' as any, orderCode, lastSentOrder: newSentOrder, sentToKitchenAt: table.sentToKitchenAt || sentTimestamp };
            updatedTable.order = updatedTable.order.map((i: any) => { const justSent = itemsWithTime.find((js: any) => js.id === i.id); return justSent ? { ...i, sentAt: sentTimestamp } : i; });
            updateTable(syncTableStatus(updatedTable as Table));
            await addAuditLog('SENT_KITCHEN', `Enviado a cocina`, orderCode);

            // 🖨️ AUTO-PRINT KITCHEN ORDER
            if (isPrinterConnected && printerCharacteristic) {
                try {
                    // Only print the items being sent right now
                    const commands = generateKitchenOrderCommands(updatedTable as Table, { ...settings, businessName: currentStore.name }, waiter, actionType, itemsWithTime);
                    await sendToPrinter(commands);
                    addToast('Comanda impresa', 'success');
                } catch (e: any) {
                    console.error("Auto-print kitchen failed", e);
                    addToast('Error imprimiendo comanda: ' + e.message, 'error');
                }
            }

            addToast('Pedido enviado', 'success');
        }
        setSendModalData(null);
    };
    const handleAdminAuthSuccess = () => {
        if (navTarget) { setView(navTarget); setNavTarget(null); return; }
        if (adminAuthTarget) {
            if (adminAuthTarget.action === 'cancel_item') {
                setVoidReasonTarget({ table: adminAuthTarget.data.table, itemToCancel: adminAuthTarget.data.itemToCancel });
            } else if (adminAuthTarget.action === 'void_table') {
                setVoidReasonTarget({ table: adminAuthTarget.data });
            } else if (adminAuthTarget.action === 'reprint_kitchen') {
                const t = adminAuthTarget.data;
                if (isPrinterConnected && printerCharacteristic) {
                    addToast('Reimprimiendo copia...', 'info');
                    try {
                        const activeItems = t.order.filter((i: any) => i.status !== 'cancelled');
                        const commands = generateKitchenOrderCommands(t, { ...settings, businessName: currentStore.name }, waiter, 'COPIA', activeItems);
                        sendToPrinter(commands).catch(console.error);
                    } catch (e) { console.error(e); }
                } else {
                    addToast('Impresora no conectada', 'error');
                }
            } else if (adminAuthTarget.action === 'reprint_receipt') {
                const sale = adminAuthTarget.data;
                if (isPrinterConnected && printerCharacteristic) {
                    addToast('Reimprimiendo ticket...', 'info');
                    try {
                        const proxyTable = {
                            ...sale,
                            number: sale.tableNumber,
                            paidAmount: sale.total,
                            deliveryFee: sale.deliveryFee || 0
                        };
                        const commands = generateReceiptCommands(proxyTable as any, { ...settings, businessName: currentStore.name }, waiter, {
                            amount: sale.total,
                            method: sale.paymentMethod || 'Efectivo',
                            reference: sale.paymentReference,
                            tipAmount: sale.tipAmount || 0
                        });
                        sendToPrinter(commands).catch(console.error);
                    } catch (e) { console.error(e); }
                } else {
                    addToast('Impresora no conectada', 'error');
                }
            }
            setAdminAuthTarget(null);
        }
    };
    const handleBackupAndClear = async () => {
        // 🔒 SAFETY CHECK: Prevent clearing if there are active tables
        const hasActiveTables = tables.some(t => t.status !== 'disponible' && t.status !== 'pagada');
        if (hasActiveTables) {
            addToast("⚠️ IMPOSIBLE LIMPIAR: Hay mesas activas o con deuda.", "error");
            alert("SEGURIDAD ACTIVADA\n\nNo se puede limpiar la memoria mientras existan pedidos abiertos, en cocina o cuentas por cobrar.\n\nPor favor, cierre o pague todas las mesas antes de realizar el mantenimiento.");
            return;
        }

        const handleClear = async () => { try { await (db as any).transaction('rw', [db.sales, db.auditLogs, db.expenses, db.cashInjections, db.dailyClosures], async () => { await db.sales.clear(); await db.auditLogs.clear(); await db.expenses.clear(); await db.cashInjections.clear(); await db.dailyClosures.clear(); }); addToast("¡Memoria operativa limpia!", "success"); } catch (e) { addToast("Error al limpiar la memoria.", "error"); } }; if (!salesRecords || salesRecords.length === 0) { addToast("No hay ventas para respaldar.", "info"); if (confirm("No hay ventas, ¿aún deseas limpiar otros datos operativos?")) { await handleClear(); } return; } addToast("Generando respaldo...", "info"); const headers = ["ID", "Fecha", "Hora", "Ticket", "Cliente", "Mesonero", "Metodo Pago", "Total", "Productos"]; const rows = salesRecords.map(sale => { const productSummary = sale.order.map(item => `${item.quantity}x ${item.name}`).join('; '); return [sale.id, sale.date, sale.time, sale.orderCode || 'N/A', sale.customerName || 'Particular', sale.waiter, sale.paymentMethod || 'Efectivo', sale.total.toFixed(2), `"${productSummary.replace(/"/g, '""')}"`].join(','); }); const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n'); const encodedUri = encodeURI(csvContent); const link = document.createElement("a"); link.setAttribute("href", encodedUri); const date = new Date().toISOString().slice(0, 10); link.setAttribute("download", `respaldo_ventas_${currentStore.name.replace(/ /g, '_')}_${date}.csv`); document.body.appendChild(link); link.click(); document.body.removeChild(link); addToast("Respaldo descargado.", "success"); setTimeout(async () => { addToast("Limpiando memoria...", "info"); await handleClear(); }, 1000);
    };
    const handleFactoryReset = async () => { if (!confirm('¿ESTÁS SEGURO? Se borrará TODO (Tiendas, Ventas, Ajustes).')) return; try { await (db as any).delete(); localStorage.clear(); window.location.reload(); } catch (e) { alert('Error al reiniciar.'); } };
    const finalizeVoidTable = async (table: Table, reason: string, itemToCancel?: OrderItem) => { if (itemToCancel) { setSendModalData({ table, isCancellation: true, itemToCancel, voidReason: reason }); } else { const sale: SaleRecord = { id: `VOID-${table.orderCode || table.number}-${Date.now().toString().slice(-4)}`, date: new Date().toISOString(), time: new Date().toLocaleTimeString(), tableNumber: table.number, waiter: waiter, total: 0, order: table.order, type: 'void', notes: reason, orderCode: table.orderCode, customerName: table.customerName, customerPhone: table.customerPhone }; await db.sales.add(sale); await addAuditLog('VOID', `Mesa anulada: ${reason}`, table.orderCode); setTables(prev => prev.filter(t => t.number !== table.number)); setSelectedTableNumber(null); addToast('Mesa anulada correctamente', 'warning'); } };
    const handleUpdateDeliveryDetails = (tableNumber: string, details: { address: string; distance: number; fee: number; phone: string; coordinates: { lat: number; lng: number } }) => {
        const table = getTable(tableNumber);
        const updatedTable = syncTableStatus({
            ...table,
            deliveryAddress: details.address,
            deliveryDistance: details.distance,
            deliveryFee: details.fee,
            customerPhone: details.phone,
            deliveryCoordinates: details.coordinates
        } as Table);
        updateTable(updatedTable);
    };
    const handleShiftClosure = (isShift: boolean) => { setIsShiftClosing(isShift); setShowReconciliationModal(true); };
    const handleReconciliationConfirm = async (rec: any) => {
        const isShift = isShiftClosing;
        const closure: DailyClosure = {
            id: Date.now().toString(),
            timestamp: Date.now(),
            dateLabel: new Date().toLocaleDateString(),
            totalSales: rec.totalSystemSales,
            salesCount: (isShift ? salesRecords.filter(s => s.waiter === waiter) : salesRecords).filter(r => r.type === 'sale').length,
            ticketStart: 'N/A',
            ticketEnd: 'N/A',
            salesReports: isShift ? [...salesRecords.filter(s => s.waiter === waiter)] : [...salesRecords],
            auditLogs: isShift ? [...auditLogs.filter(l => l.user === waiter)] : [...auditLogs],
            reconciliation: rec,
            type: isShift ? 'shift' : 'day',
            closedBy: waiter
        };

        await db.dailyClosures.add(closure);

        // 🛡️ NON-DESTRUCTIVE CLOSURE: We NO LONGER delete historical data.
        // We only reset the current session state.
        setCashRegister({ isOpen: false, openingBalance: 0, openTime: null });
        setShowReconciliationModal(false);
        setIsShiftClosing(false);

        // 🛡️ PERSISTENCE: Tables and pending orders MUST remain on the board even after closure
        // so they can be collected in the next shift or day.

        if (isShift) {
            handleFullLogout();
        } else {
            setView('login');
            addToast('Cierre de caja completado. Datos preservados en el historial.', 'success');
        }
    };
    const handleUpdateOrderType = (tableNumber: string, type: 'mesa' | 'para llevar' | 'delivery') => { const table = getTable(tableNumber); const updatedTable: Partial<Table> = { ...table, orderType: type }; if (table.orderType === 'delivery' && type !== 'delivery') { updatedTable.deliveryFee = 0; updatedTable.deliveryAddress = undefined; updatedTable.deliveryDistance = undefined; updatedTable.deliveryCoordinates = undefined; addToast('Costo de envío eliminado.', 'info'); } updateTable(updatedTable as Table); };
    const handlePrintDeliveryGuide = (table: Table) => {
        const activeItems = table.order.filter(i => i.status !== 'cancelled');
        const subtotal = activeItems.reduce((acc, item) => {
            const mods = item.selectedModifiers.reduce((mAcc, m) => mAcc + m.price, 0);
            return acc + (item.price + mods) * item.quantity;
        }, 0);
        const total = subtotal + (table.deliveryFee || 0);
        const paid = table.paidAmount || 0;
        const pending = Math.max(0, total - paid);

        let msg = `*📍 GUÍA DE ENTREGA - ${currentStore.name.toUpperCase()}*\n`;
        msg += `*Ticket:* #${table.orderCode || table.number}\n`;
        msg += `--------------------------------\n`;
        msg += `*Cliente:* ${table.customerName || 'N/A'}\n`;
        msg += `*Dirección:* ${table.deliveryAddress || 'N/A'}\n`;
        if (table.deliveryCoordinates) msg += `*Maps:* https://www.google.com/maps?q=${table.deliveryCoordinates.lat},${table.deliveryCoordinates.lng}\n`;
        msg += `--------------------------------\n`;
        msg += `*DETALLE DEL PEDIDO:*\n\n`;

        activeItems.forEach(it => {
            const itemPrice = (it.price + it.selectedModifiers.reduce((a, m) => a + m.price, 0)) * it.quantity;
            msg += `• ${it.quantity}x ${it.name.toUpperCase()} ($${itemPrice.toFixed(2)})\n`;
            if (it.selectedModifiers.length > 0) {
                msg += `  _${it.selectedModifiers.map(m => m.name).join(', ')}_\n`;
            }
        });

        msg += `\n--------------------------------\n`;
        msg += `*SUBTOTAL:* $${subtotal.toFixed(2)}\n`;
        msg += `*DELIVERY:* $${(table.deliveryFee || 0).toFixed(2)}\n`;
        msg += `*TOTAL:* $${total.toFixed(2)}\n`;

        if (paid > 0) {
            msg += `*ABONADO (${table.paymentMethod || 'Pago previo'}):* -$${paid.toFixed(2)}\n`;
        }

        msg += `--------------------------------\n`;
        if (pending > 0.05) {
            msg += `*PENDIENTE A COBRAR: $${pending.toFixed(2)}*\n`;
            if (settings.exchangeRateBCV) {
                msg += `*(Ref. Bs: ${(pending * settings.exchangeRateBCV).toFixed(2)})*\n`;
            }
        } else {
            msg += `*✅ ¡ESTE PEDIDO YA ESTÁ PAGADO! ✅*\n`;
            msg += `*No cobrar nada al cliente.*\n`;
        }

        msg += `--------------------------------\n`;
        msg += `_¡Reparto en camino!_`;

        window.open(`https://wa.me/${table.customerPhone?.replace(/\D/g, '') || ''}?text=${encodeURIComponent(msg)}`, '_blank');

        if (isPrinterConnected && printerCharacteristic) {
            const commands = generateDeliveryGuideCommands(table, { ...settings, businessName: currentStore.name } as any);
            sendToPrinter(commands).catch(console.error);
        }
        addToast('Guía de despacho generada', 'success');
    };

    const handlePrintClosure = (reconciliation: { openingBalance: number, cashCounted: number, discrepancy: number }) => {
        if (!isPrinterConnected || !printerCharacteristic) {
            addToast('Impresora no conectada', 'error');
            return;
        }

        const data = {
            isShiftClosing,
            openingBalance: reconciliation.openingBalance,
            systemTotalSales: totalSalesForRec,
            systemCashSales: cashSalesForRec,
            systemTipsTotal: tipsTotalForRec,
            systemExpensesTotal: expensesTotalForRec,
            systemAddedCash: injectionsTotalForRec,
            systemDiscountsTotal: discountsTotalForRec,
            systemTaxTotal: taxTotalForRec,
            cashCounted: reconciliation.cashCounted,
            discrepancy: reconciliation.discrepancy,
            waiterName: waiter
        };

        const commands = generateClosureCommands(data, { ...settings, businessName: currentStore.name });
        sendToPrinter(commands)
            .then(() => addToast('Imprimiendo reporte de cierre...', 'info'))
            .catch(err => {
                console.error(err);
                addToast('Error al imprimir', 'error');
            });
    };

    const salesForRec = isShiftClosing ? salesRecords.filter(s => s.waiter === waiter) : salesRecords;
    const expensesForRec = isShiftClosing ? expenses.filter(e => e.user === waiter) : expenses;
    const injectionsForRec = isShiftClosing ? cashInjections.filter(i => i.user === waiter) : cashInjections;
    const auditsForRec = isShiftClosing ? auditLogs.filter(l => l.user === waiter) : auditLogs;

    const totalSalesForRec = salesForRec.filter(r => r.type === 'sale').reduce((acc, r) => acc + r.total, 0);
    const tipsTotalForRec = salesForRec.filter(r => r.type === 'sale').reduce((acc, r) => acc + (r.tipAmount || 0), 0);
    const cashSalesForRec = salesForRec.filter(r => r.type === 'sale' && (r.paymentMethod?.toLowerCase().includes('efectivo') || r.paymentMethod?.toLowerCase().includes('cash'))).reduce((acc, r) => acc + r.total, 0);
    const cardSalesForRec = totalSalesForRec - cashSalesForRec;
    const expensesTotalForRec = expensesForRec.reduce((acc, e) => acc + e.amount, 0);
    const injectionsTotalForRec = injectionsForRec.reduce((acc, i) => acc + i.amount, 0);
    const discountsTotalForRec = salesForRec.filter(r => r.type === 'sale').reduce((acc, r) => acc + (r.discountAmount || 0), 0);
    const taxTotalForRec = salesForRec.filter(r => r.type === 'sale').reduce((acc, r) => acc + (r.taxAmount || 0), 0);

    if (showSplash || !isDatabaseChecked) return <SplashScreen />;

    // 🚀 FULL-SCREEN WAITER HUB MODE
    if (view === 'waiter_hub') {
        const appName = currentStore?.name || "MI RESTAURANTE";
        return (
            <WaiterHubScreen
                employees={employees}
                businessName={appName}
                onSelectWaiter={(emp) => {
                    setWaiter(emp.name);
                    if (currentStore) setStoreId(currentStore.id);
                    setView('main');
                }}
                onAdminExit={() => {
                    setIsPeakHourMode(false);
                    handleFullLogout();
                }}
            />
        );
    }

    // Si estamos en la vista de login, mostramos la pantalla de login
    if (view === 'login' || !waiter) return <LoginScreen onLogin={handleLogin} storeProfiles={storeProfiles} onUpdateStoreProfiles={() => { }} onFactoryReset={handleFactoryReset} />;

    // QUIRÚRGICO: Se corrige el bloqueo del SplashScreen tras el login. 
    // Si ya hay un 'waiter' definido, el Splash solo debe mostrarse si los datos del empleado (activeUser) están cargándose (undefined).
    // Si activeUser es 'null' (no encontrado), significa que no hay match, pero no debe bloquearse.
    if (!currentStore || (waiter !== 'VISITANTE' && activeUser === undefined)) return <SplashScreen />;

    return (
        <div className="h-screen w-screen overflow-hidden flex flex-row fixed inset-0 bg-[#0F172A]">
            <ToastContainer toasts={toasts} removeToast={removeToast} />

            {/* ═══ SIDE NAVIGATION (CONTROL PANEL) ═══ TEMA MENULUX */}
            <aside
                className={`
                    fixed top-5 bottom-5 left-5 z-[100] 
                    ${isSidebarOpen || 'lg:hover:w-72'} 
                    ${isSidebarOpen ? 'w-72 translate-x-0' : 'w-20 lg:translate-x-0 -translate-x-full'}
                    bg-gradient-to-b from-[#9D1A55] to-[#7A1443]
                    border border-white/20
                    rounded-[2rem] 
                    transition-all duration-500 cubic-bezier(0.34, 1.56, 0.64, 1)
                    flex flex-col shadow-[0_30px_60px_rgba(157,26,85,0.4)]
                    group/sidebar overflow-hidden
                `}
                onMouseEnter={() => !isSidebarOpen && window.innerWidth > 1024}
            >
                <div className="p-4 border-b border-white/10 flex items-center gap-4 overflow-hidden h-24 shrink-0 px-6">
                    <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center font-black text-lg shadow-xl shadow-black/20 text-[#9D1A55] shrink-0">
                        {currentStore.name.charAt(0)}
                    </div>
                    <div className="opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-300 whitespace-nowrap">
                        <h2 className="font-black text-sm uppercase tracking-tighter leading-none text-white">KEPOS 2.0</h2>
                        <p className="text-[8px] text-pink-200 font-bold uppercase tracking-widest mt-1.5">SISTEMA DE PUNTO DE VENTAS</p>
                    </div>
                </div>

                <nav className="flex-grow p-3 space-y-6 mt-6 overflow-y-auto scrollbar-hide flex flex-col items-center relative">
                    {[
                        { id: 'main', label: 'Control Ventas', Icon: HomeIcon },
                        { id: 'reports', label: 'Reportes', Icon: ReportsIcon, perms: 'viewReports' },
                        { id: 'audit', label: 'Auditoría', Icon: AuditIcon, perms: 'viewAudit' },
                        { id: 'settings', label: 'Configuración', Icon: SettingsIcon, perms: 'accessSettings' }
                    ].map(item => {
                        const hasPerm = !item.perms || activeUser?.role === 'admin' || (activeUser?.permissions as any)?.[item.perms];
                        if (!hasPerm && waiter !== 'VISITANTE') return null;
                        const isActive = view === item.id;
                        return (
                            <button
                                key={item.id}
                                onClick={() => { handleGlobalNav(item.id as any); setIsSidebarOpen(false); }}
                                className={`
                                    w-12 group-hover/sidebar:w-full flex items-center justify-start h-12 transition-all duration-300 group relative overflow-hidden
                                    ${isActive
                                        ? 'sidebar-active-connector z-50 pl-4'
                                        : 'rounded-2xl bg-gradient-to-br from-[#DE3C87] to-[#9D1A55] shadow-lg shadow-[#9D1A55]/20 hover:scale-105 border border-white/10 pl-4'
                                    }
                                `}
                            >
                                <div className={`w-12 h-12 flex items-center justify-center shrink-0 transition-all duration-300 -ml-4 ${isActive ? 'text-[#9D1A55]' : 'text-white'}`}>
                                    <item.Icon size={24} isActive={isActive} />
                                </div>
                                <span className={`
                                    text-[11px] font-bold uppercase tracking-wider whitespace-nowrap transition-all duration-500 ml-2
                                    ${isActive ? 'text-[#9D1A55] font-black' : 'text-white'}
                                    opacity-0 group-hover/sidebar:opacity-100 group-hover/sidebar:translate-x-0 -translate-x-4
                                `}>
                                    {item.label}
                                </span>
                            </button>
                        );
                    })}

                    <div className="my-2 h-px bg-white/20 w-8 group-hover/sidebar:w-full mx-auto transition-all"></div>

                    <div className="w-full flex flex-col items-center space-y-5">
                        {[
                            { onClick: () => setIsDailySummaryModalOpen(true), label: 'Resumen', Icon: ListIcon },
                            { onClick: () => setIsLoyaltyModalOpen(true), label: 'Puntos', Icon: GiftIcon },
                            { onClick: () => setIsExpenseModalOpen(true), label: 'Gastos', Icon: MinusIcon },
                            { onClick: () => setIsCashInjectionModalOpen(true), label: 'Ingresos', Icon: PlusIcon }
                        ].map((action, i) => (
                            <button
                                key={i}
                                onClick={() => { action.onClick(); setIsSidebarOpen(false); }}
                                className="w-12 group-hover/sidebar:w-full flex items-center justify-start h-12 rounded-2xl transition-all active:scale-95 group/btn bg-gradient-to-br from-[#DE3C87]/80 to-[#9D1A55]/80 hover:from-[#DE3C87] hover:to-[#9D1A55] border border-white/10 shadow-md relative pl-4 overflow-hidden"
                            >
                                <div className="w-12 h-12 flex items-center justify-center text-white shrink-0 group-hover/btn:scale-110 transition-transform -ml-4">
                                    <action.Icon size={20} />
                                </div>
                                <span className="ml-2 text-[9px] font-bold uppercase tracking-widest opacity-0 group-hover/sidebar:opacity-100 transition-all duration-300 whitespace-nowrap text-white group-hover/sidebar:translate-x-0 -translate-x-4">
                                    {action.label}
                                </span>
                            </button>
                        ))}

                        {/* ⚡ MODO HORA PICO (Solo Admin) */}
                        {activeUser?.role === 'admin' && (
                            <button
                                onClick={() => { setIsPeakHourMode(true); setView('waiter_hub'); setIsSidebarOpen(false); }}
                                className="w-12 group-hover/sidebar:w-full flex items-center justify-start h-12 rounded-2xl transition-all active:scale-95 group/btn bg-gradient-to-br from-amber-400 to-orange-600 border border-white/10 shadow-lg shadow-orange-500/20 relative pl-4 overflow-hidden animate-pulse"
                            >
                                <div className="w-12 h-12 flex items-center justify-center text-white shrink-0 group-hover/btn:scale-110 transition-transform -ml-4">
                                    <span className="text-xl">⚡</span>
                                </div>
                                <span className="ml-2 text-[9px] font-bold uppercase tracking-widest opacity-0 group-hover/sidebar:opacity-100 transition-all duration-300 whitespace-nowrap text-white group-hover/sidebar:translate-x-0 -translate-x-4">
                                    HORA PICO
                                </span>
                            </button>
                        )}
                    </div>
                </nav>

                <div className="p-4 mb-4 shrink-0 flex items-center justify-center">
                    <button
                        onClick={handleFullLogout}
                        className="w-12 group-hover/sidebar:w-full h-12 bg-white/10 backdrop-blur-md text-white rounded-2xl transition-all duration-500 flex items-center justify-start pl-4 border border-white/5 hover:bg-white hover:text-[#9D1A55] overflow-hidden group/logout relative"
                    >
                        <div className="w-12 h-12 flex items-center justify-center shrink-0 -ml-4">
                            <LogoutIcon size={20} />
                        </div>
                        <span className="ml-2 text-[9px] font-bold uppercase tracking-widest opacity-0 group-hover/sidebar:opacity-100 whitespace-nowrap transition-all duration-500 group-hover/sidebar:translate-x-0 -translate-x-4">Cerrar Sesión</span>
                    </button>
                </div>
            </aside>

            {/* ═══ MAIN APP CONTAINER (FLOATING SHEET) ═══ SEPARACIÓN AJUSTADA */}
            <div className={`
                flex-grow flex flex-col min-w-0 relative 
                ${selectedTableNumber ? 'm-0 rounded-none' : 'm-6 ml-4 rounded-[2.5rem]'}
                transition-all duration-500
                ${isSidebarOpen || 'lg:ml-32'}
                bg-white shadow-[0_20px_70px_rgba(0,0,0,0.3)]
                overflow-hidden border border-slate-200/50
            `}>
                <header className={`flex-shrink-0 bg-white border-b border-slate-100 ${selectedTableNumber ? 'h-14 px-6' : 'h-16 px-8'} flex flex-row items-center justify-between z-50 transition-all`}>
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setIsSidebarOpen(true)}
                            className="lg:hidden p-2 bg-[#9D1A55]/10 text-[#9D1A55] rounded-xl hover:bg-[#9D1A55]/20 transition-all active:scale-90"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16m-7 6h7" /></svg>
                        </button>

                        <div className="flex items-center gap-6">
                            {/* 🏢 PERMANENT BRANDING */}
                            <div className={`flex flex-col ${selectedTableNumber ? 'scale-90' : 'scale-100'} origin-left transition-all`}>
                                <h1 className={`font-black text-slate-800 ${selectedTableNumber ? 'text-lg' : 'text-xl'} uppercase tracking-tight leading-none`}>
                                    {currentStore.name.includes("'") ? currentStore.name : currentStore.name.replace('Pizza', "´Pizza")}
                                </h1>
                                {!selectedTableNumber && (
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-[9px] text-[#9D1A55] font-bold uppercase tracking-widest">KEPOS 2.0</span>
                                        <div className="h-1 w-1 rounded-full bg-slate-300" />
                                        <div className="flex items-center gap-1.5">
                                            <span className="relative flex h-2 w-2">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                            </span>
                                            <p className="text-[9px] text-emerald-600 font-bold uppercase tracking-widest">Activo</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {view === 'main' && selectedTableNumber && (
                                <div className="flex items-center gap-3 border-l border-slate-100 pl-6 animate-fade-in-right">
                                    <button
                                        onClick={() => setSelectedTableNumber(null)}
                                        className="p-3 bg-slate-100 text-slate-600 rounded-2xl hover:bg-red-50 hover:text-red-600 transition-all flex items-center gap-2 shadow-sm"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                                        <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Mesas</span>
                                    </button>

                                    <div className="h-8 w-px bg-slate-100 mx-1 hidden md:block" />

                                    <div className="hidden xl:flex items-center gap-2">
                                        <button
                                            onClick={() => { setAddTableModalOpen(true); }}
                                            className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all border border-indigo-100 shadow-sm flex items-center gap-2"
                                        >
                                            <PlusIcon size={14} /> NUEVO
                                        </button>
                                        <button
                                            onClick={() => setIsLoyaltyModalOpen(true)}
                                            className="px-4 py-2 bg-pink-50 text-pink-600 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-pink-600 hover:text-white transition-all border border-pink-100 shadow-sm flex items-center gap-2"
                                        >
                                            <UserIcon size={16} />
                                            CLIENTE
                                        </button>
                                    </div>

                                    {topProducts.length > 0 && (
                                        <div className="hidden lg:flex items-center gap-2 border-l border-slate-100 pl-4 ml-2">
                                            {topProducts.map((tp, idx) => {
                                                const menuItem = findMenuItemInStore(tp.name);
                                                if (!menuItem) return null;
                                                return (
                                                    <button
                                                        key={idx}
                                                        onClick={() => setModifierModalItem(menuItem)}
                                                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-[9px] font-black text-slate-700 uppercase hover:border-emerald-500 hover:bg-emerald-50 transition-all shadow-sm flex items-center gap-2"
                                                    >
                                                        🔥 {tp.name}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button onClick={handleConnectPrinter} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all font-black text-[8px] uppercase tracking-widest border ${isPrinterConnected ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-gray-50 border-gray-100 text-gray-400'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isPrinterConnected ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300'}`}></span>
                            {isPrinterConnected ? (
                                <span className="flex items-center gap-1">
                                    <span className="opacity-50">🖨️</span> {printerName}
                                </span>
                            ) : 'SIN IMPRESORA'}
                        </button>
                    </div>
                </header>

                <main className="flex-grow overflow-hidden relative bg-[#F8F9FC] flex flex-col">
                    {view === 'main' && (
                        <MainView
                            waiter={waiter}
                            currentEmployee={activeUser}
                            tables={tables}
                            settings={settings}
                            menu={currentStore.menu}
                            selectedTable={selectedTableNumber}
                            waiterAssignments={waiterAssignments}
                            onSelectTable={(n) => { if (!tables.find(t => t.number === n)) setTables(p => [...p, { number: n, status: 'disponible', order: [], paidAmount: 0, waiterName: waiter }]); setSelectedTableNumber(n); }}
                            onDeselectTable={() => setSelectedTableNumber(null)}
                            onAddItem={(it, mods, cat) => { const t = getTable(selectedTableNumber!); updateTable(syncTableStatus({ ...t, order: [...t.order, { id: Date.now().toString() + Math.random(), name: it.name, price: it.price, quantity: 1, selectedModifiers: mods, isServed: false, categoryTitle: cat }] })); }}
                            onUpdateQuantity={(id, qty) => { const t = getTable(selectedTableNumber!); updateTable({ ...t, order: t.order.map(i => i.id === id ? { ...i, quantity: qty } : i) }); }}
                            onRemoveItem={(id) => { const t = getTable(selectedTableNumber!); updateTable(syncTableStatus({ ...t, order: t.order.filter(i => i.id !== id) })); }}
                            onOpenConfirmPayModal={setPayModalTable}
                            onFreeTable={(t) => { setTables(p => p.filter(tab => tab.number !== t.number)); setSelectedTableNumber(null); }}
                            onOpenConfirmSendModal={(t, items) => setSendModalData({ table: t, itemsToCommit: items })}
                            onLogout={() => { }}
                            onGoToReports={() => handleGlobalNav('reports')}
                            onGoToSettings={() => handleGlobalNav('settings')}
                            onGoToKanban={() => setView('kanban')}
                            onGoToAudit={() => handleGlobalNav('audit')}
                            onCreateToGoOrder={() => setAddTableModalOpen(true)}
                            onOpenAddTableModal={() => setAddTableModalOpen(true)}
                            getTable={getTable}
                            onUpdateObservations={(obs) => updateTable({ ...getTable(selectedTableNumber!), observations: obs })}
                            onUpdateCustomerName={(n) => updateTable({ ...getTable(selectedTableNumber!), customerName: n })}
                            onUpdateTable={updateTable}
                            onShowQrModal={() => { }}
                            onShowMessageModal={() => { }}
                            businessName={currentStore.name}
                            businessLogo={currentStore.logo}
                            onOpenModifierModal={(it, cat) => setModifierModalItem({ item: it, categoryTitle: cat })}
                            onOpenMoveTableModal={() => { }}
                            onOpenPendingPaymentsModal={() => { }}
                            onPrintComanda={(t) => { if (t.status === 'pagada') { const lastSale = [...salesRecords].reverse().find(s => s.orderCode === t.orderCode || s.tableNumber === t.number); const dataForReceipt = lastSale || { ...t, total: t.paidAmount, waiter: waiter, time: new Date().toLocaleTimeString(), date: new Date().toISOString(), paymentMethod: t.paymentMethod || 'Efectivo' }; setAdminAuthTarget({ action: 'reprint_receipt', data: dataForReceipt }); } else { setAdminAuthTarget({ action: 'reprint_kitchen', data: t }); } }}
                            onPrintDeliveryGuide={handlePrintDeliveryGuide}
                            isPrinterConnected={isPrinterConnected}
                            whatsappNumber={currentStore.kitchenWhatsappNumber}
                            onRequestAdminCancel={() => { }}
                            onOpenBarcodeScanner={() => { }}
                            onUnlockOrder={() => { }}
                            onForceConfirmOrder={(t) => setSendModalData({ table: t })}
                            onMarkItemAsServed={(t, id) => updateTable({ ...t, order: t.order.map(i => i.id === id ? { ...i, isServed: true } : i) })}
                            onMarkTableAsServed={(t) => updateTable({ ...t, order: t.order.map(i => ({ ...i, isServed: true })) })}
                            onVoidTable={(t) => setAdminAuthTarget({ action: 'void_table', data: t })}
                            onAuditLog={addAuditLog}
                            onUpdateDeliveryDetails={handleUpdateDeliveryDetails}
                            onUpdateOrderType={handleUpdateOrderType}
                            onAddExpense={async (exp) => { await db.expenses.add({ ...exp, id: Date.now().toString(), time: new Date().toLocaleTimeString(), date: new Date().toISOString(), user: waiter }); addToast('Gasto guardado', 'success'); }}
                            onAddCashInjection={async (amt, desc) => { await db.cashInjections.add({ id: Date.now().toString(), amount: amt, description: desc, time: new Date().toLocaleTimeString(), date: new Date().toISOString(), user: waiter }); addToast('Ingreso guardado', 'success'); }}
                            onEditItem={(it, ex) => { setEditingOrderItem({ originalItem: it, orderItem: ex }); setModifierModalItem({ item: it, categoryTitle: ex.categoryTitle }); }}
                            onApplyGlobalDiscount={(t) => setGlobalDiscountTarget(t)}
                            onShowToast={addToast}
                            onOpenQuote={handleOpenQuote}
                            onConvertToOrder={() => { if (waiter === 'VISITANTE') { handleFullLogout(); return; } if (!cashRegister.isOpen) { addToast('Debe abrir la caja para procesar pedidos.', 'warning'); setShowOpeningModal(true); return; } setIsConvertingQuote(true); setAddTableModalOpen(true); }}
                            onQuickAddProduct={(cat) => setQuickAddCategory(cat)}
                            isCashRegisterOpen={cashRegister.isOpen}
                            onOpenRegisterRequest={() => setShowOpeningModal(true)}
                        />
                    )}
                    {view === 'reports' && <ReportsScreen reports={salesRecords} workShifts={workShiftsList} currentEmployee={activeUser!} onGoToTables={() => setView('main')} onDeleteReports={() => true} onAnulateReport={async (id, reason) => { await db.sales.update(id, { type: 'void', notes: reason }); addAuditLog('VOID', `Venta anulada: ${reason}`); }} onReprintReceipt={(s) => setAdminAuthTarget({ action: 'reprint_receipt', data: s })} storeProfile={currentStore} />}
                    {view === 'settings' && <SettingsScreen settings={settings} onSaveSettings={(s) => db.settings.put({ ...s, id: 1 })} onGoToTables={() => setView('main')} waiter={waiter} waiterAssignments={waiterAssignments} onSaveAssignments={(w, t) => setWaiterAssignments(p => ({ ...p, [w]: t }))} storeProfiles={storeProfiles} onUpdateStoreProfiles={(p) => db.storeProfiles.bulkPut(p as any)} activeTableNumbers={[]} onBackupAllSalesData={handleBackupAndClear} onConnectPrinter={handleConnectPrinter} onDisconnectPrinter={() => { setIsPrinterConnected(false); setPrinterCharacteristic(null); setPrinterName(undefined); }} isPrinterConnected={isPrinterConnected} printerName={printerName} onShowToast={addToast} onDeleteStore={(id) => db.storeProfiles.delete(id)} onFactoryReset={handleFactoryReset} onLogout={handleFullLogout} onTestPrint={() => { const testCmd = `\x1B\x40\x1B\x61\x31*** TEST DE IMPRESION ***\nAncho: ${settings.printerPaperWidth}\n\x1B\x61\x30` + "-".repeat(settings.printerPaperWidth === '80mm' ? 48 : 32) + "\n123456789012345678901234567890123456789012345678\n\n\n\n\x1D\x56\x41\x03"; sendToPrinter(testCmd).catch(err => addToast('Error test: ' + err.message, 'error')); }} />}
                    {view === 'audit' && <AuditScreen auditLogs={auditLogs} closureHistory={dailyClosures} onCloseDay={() => { setIsShiftClosing(false); setShowReconciliationModal(true); }} onGoToTables={() => setView('main')} onOpenHistory={() => setIsClosureHistoryModalOpen(true)} />}
                </main>

                {modifierModalItem && (
                    <ProductModifierModal
                        item={modifierModalItem.item}
                        allModifierGroups={currentStore.modifierGroups}
                        initialSelections={editingOrderItem?.orderItem.selectedModifiers}
                        onClose={() => { setModifierModalItem(null); setEditingOrderItem(null); }}
                        onAddToCart={(it, mods, sz) => {
                            if (editingOrderItem && selectedTableNumber) {
                                const t = getTable(selectedTableNumber);
                                updateTable({ ...t, order: t.order.map(i => i.id === editingOrderItem.orderItem.id ? { ...i, selectedModifiers: mods, selectedSize: sz, price: it.price } : i) });
                                setEditingOrderItem(null);
                            } else if (selectedTableNumber) {
                                const t = getTable(selectedTableNumber);
                                updateTable(syncTableStatus({
                                    ...t,
                                    order: [...t.order, {
                                        id: Date.now().toString() + Math.random(),
                                        name: it.name,
                                        price: it.price,
                                        quantity: 1,
                                        selectedModifiers: mods,
                                        selectedSize: sz,
                                        isServed: false,
                                        categoryTitle: modifierModalItem.categoryTitle
                                    }]
                                }));
                            }
                            setModifierModalItem(null);
                        }}
                    />
                )}
                {addTableModalOpen && <AddTableModal onClose={() => setAddTableModalOpen(false)} onSave={handleAddTable} prefillClient={prefillClient || undefined} />}
                {payModalTable && (
                    <ConfirmPayModal
                        table={payModalTable}
                        settings={settings}
                        onClose={() => setPayModalTable(null)}
                        onConfirm={handlePayConfirm}
                        onPrintReceipt={(amount, method, ref, tip) => {
                            if (isPrinterConnected && printerCharacteristic) {
                                const allItems = payModalTable.order.filter(i => i.status !== 'cancelled');
                                const unpaidItems = allItems.filter(i => !i.isPaid);
                                const itemsToPrint = unpaidItems.length > 0 ? unpaidItems : allItems;
                                const proxyTable = { ...payModalTable, order: itemsToPrint };
                                const commands = generateReceiptCommands(proxyTable, { ...settings, businessName: currentStore.name } as any, waiter, { amount, method, reference: ref, tipAmount: tip });
                                sendToPrinter(commands).catch(console.error);
                            }
                        }}
                    />
                )}
                {sendModalData && <ConfirmSendModal table={sendModalData.table} waiter={waiter} storeProfile={currentStore} settings={settings} isCancellation={sendModalData.isCancellation} isModification={sendModalData.isModification} itemToCancel={sendModalData.itemToCancel} oldItemState={sendModalData.oldItemState} voidReason={sendModalData.voidReason} onClose={() => setSendModalData(null)} onLockOrder={() => { }} onFinalizeOrder={handleConfirmSend} onAuditLog={addAuditLog} />}
                {adminAuthTarget && <AdminAuthModal adminPin={settings.adminPin} onClose={() => setAdminAuthTarget(null)} onSuccess={handleAdminAuthSuccess} />}
                {globalDiscountTarget && (
                    <GlobalDiscountModal
                        table={globalDiscountTarget}
                        onClose={() => setGlobalDiscountTarget(null)}
                        onApply={(amount, type) => handleApplyGlobalDiscount(globalDiscountTarget, amount, type)}
                    />
                )}
                {voidReasonTarget && <VoidReasonModal onClose={() => setVoidReasonTarget(null)} onConfirm={(reason) => { finalizeVoidTable(voidReasonTarget.table, reason, voidReasonTarget.itemToCancel); setVoidReasonTarget(null); }} />}
                {deliveryModalTable && <DeliveryConfigModal onClose={() => setDeliveryModalTable(null)} onSave={(d) => handleUpdateDeliveryDetails(deliveryModalTable.number, d)} initialAddress={deliveryModalTable.deliveryAddress} initialPhone={deliveryModalTable.customerPhone} initialDistance={deliveryModalTable.deliveryDistance} initialFee={deliveryModalTable.deliveryFee} initialCustomerCoordinates={deliveryModalTable.deliveryCoordinates} storeCoordinates={currentStore.coordinates} deliveryRate={settings.deliveryRatePerKm} />}
                {isExpenseModalOpen && <ExpenseModal onClose={() => setIsExpenseModalOpen(false)} onSave={async (e) => { await db.expenses.add({ ...e, id: Date.now().toString(), time: new Date().toLocaleTimeString(), date: new Date().toISOString(), user: waiter }); addToast('Gasto guardado', 'success'); }} />}
                {isCashInjectionModalOpen && <CashInjectionModal onClose={() => setIsCashInjectionModalOpen(false)} onSave={async (a, d) => { await db.cashInjections.add({ id: Date.now().toString(), amount: a, description: d, time: new Date().toLocaleTimeString(), date: new Date().toISOString(), user: waiter }); addToast('Ingreso guardado', 'success'); }} />}
                {showOpeningModal && <OpeningModal onOpenRegister={handleOpenRegister} onClose={() => setShowOpeningModal(false)} waiterName={waiter} />}
                {isDailySummaryModalOpen && <DailySummaryModal onClose={() => setIsDailySummaryModalOpen(false)} sales={salesRecords} expenses={expenses} injections={cashInjections} openingBalance={cashRegister.openingBalance} currentEmployee={activeUser} onCloseShift={handleShiftClosure} />}
                {showReconciliationModal && (
                    <CashReconciliationModal
                        onClose={() => setShowReconciliationModal(false)}
                        onConfirm={handleReconciliationConfirm}
                        isShiftClosing={isShiftClosing}
                        systemTotalSales={totalSalesForRec}
                        systemCashSales={cashSalesForRec}
                        systemCardSales={cardSalesForRec}
                        systemExpensesTotal={expensesTotalForRec}
                        systemAddedCash={injectionsTotalForRec}
                        systemTipsTotal={tipsTotalForRec}
                        systemDiscountsTotal={discountsTotalForRec}
                        systemTaxTotal={taxTotalForRec}
                        expensesList={expensesForRec}
                        cashInjectionsList={injectionsForRec}
                        initialOpeningBalance={cashRegister.openingBalance}
                        fullSalesReports={salesForRec}
                        fullAuditLogs={auditsForRec}
                        onPrint={handlePrintClosure}
                    />
                )}
                {isClosureHistoryModalOpen && <ClosureHistoryModal closureHistory={dailyClosures} onClose={() => setIsClosureHistoryModalOpen(false)} />}
                {isLoyaltyModalOpen && (
                    <LoyaltyModal
                        onClose={() => setIsLoyaltyModalOpen(false)}
                        businessName={currentStore.name}
                        onSelectClient={(client) => {
                            setPrefillClient(client);
                            setIsLoyaltyModalOpen(false);
                            setAddTableModalOpen(true);
                        }}
                    />
                )}
                {quickAddCategory && (<MenuItemFormModal onClose={() => setQuickAddCategory(null)} allModifierGroups={currentStore.modifierGroups} onSubmit={async (newItem) => { const updatedProfiles = JSON.parse(JSON.stringify(storeProfiles)); const targetProfile = updatedProfiles.find((p: StoreProfile) => p.id === storeId); if (targetProfile) { const cat = targetProfile.menu.find((c: MenuCategory) => c.title === quickAddCategory); if (cat) { cat.items.push({ ...newItem, available: true }); db.storeProfiles.bulkPut(updatedProfiles); addToast('Producto agregado', 'success'); } } setQuickAddCategory(null); }} />)}
            </div>
        </div>
    );
};

export default App;
