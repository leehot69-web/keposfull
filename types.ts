
export type EmployeeRole = 'admin' | 'supervisor' | 'waiter';

export interface EmployeePermissions {
  viewReports: boolean;
  viewAudit: boolean;
  accessSettings: boolean;
  performClosure: boolean;
}

export interface Employee {
  id?: number;
  name: string;
  pin: string; // Siempre string de 4 dígitos
  role: EmployeeRole;
  permissions: EmployeePermissions;
}

export interface Client {
  id: string; // Phone (primary) or generic ID
  name: string;
  phone?: string;
  totalSpent: number;
  visitCount: number;
  lastVisit: string; // ISO date string
  firstVisit: string; // ISO date string
  notes?: string;
}

export interface WorkShift {
  id?: string; // Auto-increment ID as string or number (Dexie handles it) but we defined ++id in db.
  employeeId: string; // Name or ID
  employeeName: string;
  startTime: string; // ISO
  endTime?: string; // ISO
  totalHours?: number;
  status: 'open' | 'closed';
}

export interface ItemSize {
  name: string;
  price: number;
}

export interface ModifierOption {
  name: string;
  price: number;
  zone?: 'whole' | 'left' | 'right' | 'q1' | 'q2' | 'q3' | 'q4' | string;
  sizePrices?: Record<string, number>;
  category?: 'protein' | 'veggie';
  groupTitle?: string; // NUEVO: Para saber de qué grupo viene (ej: "Burger 1")
}

export interface ModifierGroup {
  title: string;
  selectionType: 'single' | 'multiple' | 'pizza_toppings';
  minSelection: number;
  maxSelection: number;
  options: ModifierOption[];
  pricingStrategy?: 'standard' | 'smart';
  smartPrice?: number;
}

export interface MenuItem {
  name: string;
  price: number;
  available: boolean;
  description?: string;
  modifierGroupTitles?: string[];
  barcode?: string;
  image?: string;
  sizes?: ItemSize[];
  priceDelivery?: number; // Precio alternativo para delivery
  priceB?: number; // Precio lista B (Promocional/Mayoreo)
}

export interface MenuCategory {
  title: string;
  items: MenuItem[];
}

export interface StoreProfile {
  id: string;
  name: string;
  logo: string;
  menu: MenuCategory[];
  kitchenWhatsappNumber: string;
  modifierGroups: ModifierGroup[];
  theme: ThemeName;
  googleSheetUrl?: string;
  coordinates?: { lat: number; lng: number };
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  selectedModifiers: ModifierOption[];
  status?: 'active' | 'cancelled';
  isServed: boolean;
  isPaid?: boolean;
  delayUntil?: number;
  selectedSize?: string;
  sentAt?: number;
  discount?: number;
  discountType?: 'percentage' | 'flat';
  originalPrice?: number; // Precio antes del descuento
  voidReason?: string; // Motivo en caso de ser cancelado
  categoryTitle?: string; // Título de la categoría para fines visuales
}

export type TableStatus = 'disponible' | 'borrador' | 'no pagada' | 'pagada' | 'deuda';

export interface Table {
  number: string;
  status: TableStatus;
  order: OrderItem[];
  paidAmount: number;
  lastSentOrder?: OrderItem[];
  observations?: string;
  orderType?: 'mesa' | 'para llevar' | 'delivery';
  orderCode?: string;
  customerName?: string;
  customerPhone?: string;
  isNewClient?: boolean; // NUEVO: Indica si se debe enviar mensaje de bienvenida
  deliveryAddress?: string;
  deliveryDistance?: number;
  deliveryFee?: number;
  deliveryCoordinates?: { lat: number; lng: number }; // NUEVO: Coordenadas para Google Maps
  sentToKitchenAt?: number;
  comandaPrintedAt?: number;
  paymentMethod?: string;
  paymentReference?: string;
  waiterName?: string;
  tipAmount?: number;
  globalDiscount?: number;
  globalDiscountType?: 'percentage' | 'flat';
  enableTaxes?: boolean;
}

export interface SaleRecord {
  id: string;
  date: string;
  time: string;
  tableNumber: string;
  waiter: string;
  total: number;
  tipAmount?: number;
  deliveryFee?: number;
  order: OrderItem[];
  type?: 'sale' | 'refund' | 'void';
  notes?: string;
  orderCode?: string;
  customerName?: string;
  customerPhone?: string;
  paymentMethod?: string;
  paymentReference?: string;
  exchangeRate?: number;
  exchangeRateType?: 'bcv' | 'parallel';
  hash?: string;
  previousHash?: string;
  subtotal?: number;
  taxAmount?: number;
  discountAmount?: number;
}

export type AuditAction = 'TICKET_CREATED' | 'SENT_KITCHEN' | 'SENT_ADMIN' | 'PAYMENT' | 'VOID' | 'PRINT' | 'CLOSE_DAY' | 'EXPENSE' | 'OPEN_DAY' | 'CASH_INJECTION' | 'DISCOUNT';

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  date: string;
  time: string;
  action: AuditAction;
  details: string;
  user: string;
  orderCode?: string;
}

export interface ExpenseRecord {
  id: string;
  amount: number;
  description: string;
  category: 'Proveedores' | 'Servicios' | 'Personal' | 'Insumos' | 'Otros';
  time: string;
  date?: string; // ISO String for proper filtering
  user: string;
}

export interface CashInjectionRecord {
  id: string;
  amount: number;
  description: string;
  time: string;
  date?: string; // ISO String for proper filtering
  user: string;
}

export interface CashReconciliation {
  openingBalance: number;
  cashSales: number;
  cardSales: number;
  addedCash: number;
  totalSystemSales: number;
  totalTips?: number;
  expenses: number;
  expensesList?: ExpenseRecord[];
  cashInjectionsList?: CashInjectionRecord[];
  cashCounted: number;
  discrepancy: number;
  notes: string;
}

export interface DailyClosure {
  id: string;
  timestamp: number;
  dateLabel: string;
  totalSales: number;
  salesCount: number;
  ticketStart: string;
  ticketEnd: string;
  salesReports: SaleRecord[];
  auditLogs: AuditLogEntry[];
  reconciliation?: CashReconciliation;
  type?: 'day' | 'shift';
  closedBy?: string;
}

export type ThemeName = 'red' | 'blue' | 'green' | 'dark' | 'white' | 'marine' | 'margarita';

export interface AppSettings {
  id?: number;
  totalTables: number;
  paymentQR: string;
  wifiQR: string;
  exchangeRateBCV?: number;
  exchangeRateParallel?: number;
  activeExchangeRate?: 'bcv' | 'parallel';
  operationCount: number;
  isTrialActive: boolean;
  bluetoothPrinterId?: string;
  bluetoothPrinterName?: string;
  printerPaperWidth?: '58mm' | '80mm';
  adminPin: string;
  reportsPin?: string;
  auditPin?: string;
  requirePinForReports?: boolean;
  requirePinForAudit?: boolean;
  requirePinForSettings?: boolean;
  lastMaintenanceDate?: number;
  transactionsSinceMaintenance?: number;
  workflowMode?: 'standard' | 'fast_food';
  communicationMode?: 'whatsapp' | 'print_only';
  deliveryRatePerKm?: number;
  taxRate?: number; // Ej: 16 para 16%
  enableTaxes?: boolean;
  primaryCurrencySymbol?: string; // Por defecto '$'
  secondaryCurrencySymbol?: string; // Por defecto 'Bs'
  rateALabel?: string; // Por defecto 'BCV'
  rateBLabel?: string; // Por defecto 'Tasa B'
}

export interface CashRegisterState {
  isOpen: boolean;
  openingBalance: number;
  openTime: number | null;
}

export type WaiterAssignments = {
  [waiterId: string]: string[];
};

export type View = 'login' | 'main' | 'reports' | 'settings' | 'kanban' | 'audit' | 'waiter_hub';

export type MenuType = 'pizzeria';

export interface BluetoothDevice {
  id: string;
  name?: string | null;
  gatt?: BluetoothRemoteGATTServer;
}

export interface BluetoothRemoteGATTServer {
  readonly connected: boolean;
  connect(): Promise<BluetoothRemoteGATTServer>;
  disconnect(): void;
  getPrimaryService(service: string): Promise<BluetoothRemoteGATTService>;
}

export interface BluetoothRemoteGATTService {
  getCharacteristic(characteristic: string): Promise<BluetoothRemoteGATTCharacteristic>;
}

export interface BluetoothRemoteGATTCharacteristic {
  writeValue(value: BufferSource): Promise<void>;
}
