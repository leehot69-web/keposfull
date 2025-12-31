
import Dexie, { Table } from 'dexie';
import {
  SaleRecord,
  Table as OrderTable,
  AuditLogEntry,
  DailyClosure,
  ExpenseRecord,
  CashInjectionRecord,
  AppSettings,
  StoreProfile,
  MenuItem,
  Employee,
  Client,
  WorkShift
} from './types';

// Define the Database Class
export class KeposDatabase extends Dexie {
  // Define tables (collections)
  sales!: Table<SaleRecord, string>;
  activeOrders!: Table<OrderTable, string>;
  auditLogs!: Table<AuditLogEntry, string>;
  dailyClosures!: Table<DailyClosure, string>;
  expenses!: Table<ExpenseRecord, string>;
  cashInjections!: Table<CashInjectionRecord, string>;

  // Settings & Configuration Tables
  settings!: Table<AppSettings, number>; // Singleton (ID: 1)
  storeProfiles!: Table<StoreProfile, string>;

  // Future Inventory Tables (Prepared)
  products!: Table<MenuItem, string>;
  inventoryItems!: Table<any, string>; // Placeholder for raw materials (harina, queso)
  inventoryMovements!: Table<any, string>;

  // Personal Table
  employees!: Table<Employee, number>;

  // CRM Table
  clients!: Table<Client, string>;

  // HR Table
  workShifts!: Table<WorkShift, string>;

  constructor() {
    super('KeposDB_Tablet_v1');

    // Define Schema (keys and indexes)
    (this as any).version(1).stores({
      sales: 'id, date, orderCode, type, paymentMethod, waiter', // Searchable fields
      activeOrders: 'number, status, orderCode',
      auditLogs: 'id, date, action, user',
      dailyClosures: 'id, dateLabel',
      expenses: 'id, category, date',
      cashInjections: 'id, date',

      settings: '++id', // Auto-increment (we'll just use ID 1)
      storeProfiles: 'id',

      products: 'name, category', // For fast menu lookup
      inventoryItems: 'id, name',
      inventoryMovements: 'id, date, itemId'
    });

    // Version 2: Add timestamp index to auditLogs and dailyClosures to fix LiveQuery sorting errors
    (this as any).version(2).stores({
      auditLogs: 'id, timestamp, date, action, user',
      dailyClosures: 'id, timestamp, dateLabel'
    });

    // Version 3: Add employees table
    (this as any).version(3).stores({
      employees: '++id, name, role'
    });

    // Version 4: Client CRM
    (this as any).version(4).stores({
      clients: 'id, name, phone, lastVisit'
    });

    // Version 5: Employee Shifts
    (this as any).version(5).stores({
      workShifts: '++id, employeeId, startTime, status'
    });

    // Version 6: Indexed CRM fields for sorting
    (this as any).version(6).stores({
      clients: 'id, name, phone, totalSpent, visitCount, lastVisit'
    });
  }
}

// Initialize DB
export const db = new KeposDatabase();

// Función para inicializar admin y un mesonero de ejemplo
export async function initializeEmployees() {
  const count = await db.employees.count();
  if (count === 0) {
    await db.employees.bulkAdd([
      {
        name: 'Administrador',
        pin: '0000',
        role: 'admin',
        permissions: {
          viewReports: true,
          viewAudit: true,
          accessSettings: true,
          performClosure: true,
        }
      },
      {
        name: 'Mesonero',
        pin: '1111',
        role: 'waiter',
        permissions: {
          viewReports: false,
          viewAudit: false,
          accessSettings: false,
          performClosure: true, // Puede cerrar su propio turno
        }
      }
    ]);
  }
}

// Helper to check if we are in "APK/Robust Mode"
export const isRobustMode = async () => {
  try {
    return await Dexie.exists('KeposDB_Tablet_v1');
  } catch (e) {
    return false;
  }
};
