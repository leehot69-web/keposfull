
import { db } from '../db';
import { secureDecrypt } from '../utils/security';
import { SaleRecord, DailyClosure, ExpenseRecord, CashInjectionRecord } from '../types';

export const migrateFromLocalStorage = async () => {
    // Check if migration already happened
    const isMigrated = localStorage.getItem('kepos_migrated_v1');
    if (isMigrated) {
        return;
    }

    console.log("Iniciando migración de datos a base de datos robusta...");

    try {
        // 1. Migrate Sales Records
        const rawSales = localStorage.getItem('kepos_sales_records');
        if (rawSales) {
            const sales = secureDecrypt(rawSales);
            if (Array.isArray(sales) && sales.length > 0) {
                // Ensure unique IDs and valid format
                const validSales = sales.map((s: SaleRecord) => ({
                    ...s,
                    id: s.id || Date.now().toString() + Math.random()
                }));
                await db.sales.bulkPut(validSales);
                console.log(`Migradas ${validSales.length} ventas.`);
            }
        }

        // 2. Migrate Daily Closures
        const rawClosures = localStorage.getItem('kepos_daily_closures');
        if (rawClosures) {
            const closures = secureDecrypt(rawClosures);
            if (Array.isArray(closures) && closures.length > 0) {
                await db.dailyClosures.bulkPut(closures);
                console.log(`Migrados ${closures.length} cierres.`);
            }
        }

        // 3. Migrate Expenses
        const rawExpenses = localStorage.getItem('kepos_expenses');
        if (rawExpenses) {
            const expenses = secureDecrypt(rawExpenses);
            if (Array.isArray(expenses) && expenses.length > 0) {
                await db.expenses.bulkPut(expenses);
            }
        }

        // 4. Migrate Cash Injections
        const rawInjections = localStorage.getItem('kepos_cash_injections');
        if (rawInjections) {
            const injections = secureDecrypt(rawInjections);
            if (Array.isArray(injections) && injections.length > 0) {
                await db.cashInjections.bulkPut(injections);
            }
        }

        // 5. Migrate Store Profiles & Settings
        const rawProfiles = localStorage.getItem('kepos_store_profiles');
        if (rawProfiles) {
            const profiles = secureDecrypt(rawProfiles);
            if (Array.isArray(profiles) && profiles.length > 0) {
                await db.storeProfiles.bulkPut(profiles);
            }
        }

        const rawSettings = localStorage.getItem('kepos_settings');
        if (rawSettings) {
            const settings = secureDecrypt(rawSettings);
            if (settings) {
                // We use ID 1 for global settings singleton
                await db.settings.put({ ...settings, id: 1 });
            }
        }

        // Mark as migrated
        localStorage.setItem('kepos_migrated_v1', 'true');
        console.log("Migración completada exitosamente.");

    } catch (error) {
        console.error("Error durante la migración:", error);
        // Do not set flag so it retries next time if it failed
    }
};
