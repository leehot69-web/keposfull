
import React, { useState, useMemo } from 'react';
import { SaleRecord, OrderItem, StoreProfile, Employee, WorkShift } from '../types';

interface ReportsScreenProps {
    reports: SaleRecord[];
    workShifts: WorkShift[];
    currentEmployee: Employee;
    onGoToTables: () => void;
    onDeleteReports: (idsToDelete: string[]) => Promise<boolean> | boolean;
    onAnulateReport: (saleId: string, reason: string) => void;
    onReprintReceipt?: (sale: SaleRecord) => void;
    storeProfile?: StoreProfile;
}

type FilterPeriod = 'today' | 'week' | 'month' | 'year' | 'all';

const VOID_REASONS = [
    "Error en el monto cobrado",
    "Cliente devolvió el pedido",
    "Error de digitación/Mesonero",
    "Cambio de método de pago",
    "Cortesía de la casa (Post-pago)",
    "Ticket Duplicado",
    "Prueba de sistema",
    "Otro"
];

const ReportsScreen: React.FC<ReportsScreenProps> = ({ reports, workShifts, currentEmployee, onGoToTables, onDeleteReports, onAnulateReport, onReprintReceipt, storeProfile }) => {
    const [activeSale, setActiveSale] = useState<SaleRecord | null>(null);
    const [filterPeriod, setFilterPeriod] = useState<FilterPeriod>('today');
    const [reportType, setReportType] = useState<'tickets' | 'employees' | 'analytics' | 'attendance'>('tickets');
    const [searchTerm, setSearchTerm] = useState('');
    const [showReasonsModal, setShowReasonsModal] = useState(false);
    const [selectedHour, setSelectedHour] = useState<number | null>(null);

    const reportsForUser = useMemo(() => {
        if (currentEmployee.role === 'admin' || currentEmployee.role === 'supervisor') {
            return reports;
        }
        return reports.filter(r => r.waiter === currentEmployee.name);
    }, [reports, currentEmployee]);

    const filteredReports = useMemo(() => {
        let base = reportsForUser;
        if (filterPeriod !== 'all') {
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            base = base.filter(report => {
                const reportDate = new Date(report.date);
                switch (filterPeriod) {
                    case 'today': return reportDate >= today;
                    case 'week': {
                        const startOfWeek = new Date(today);
                        startOfWeek.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1));
                        return reportDate >= startOfWeek;
                    }
                    case 'month': return reportDate >= new Date(today.getFullYear(), today.getMonth(), 1);
                    case 'year': return reportDate >= new Date(today.getFullYear(), 0, 1);
                    default: return true;
                }
            });
        }

        if (searchTerm.trim()) {
            const q = searchTerm.toLowerCase();
            base = base.filter(r =>
                r.orderCode?.toLowerCase().includes(q) ||
                r.customerName?.toLowerCase().includes(q) ||
                r.tableNumber.toLowerCase().includes(q) ||
                r.waiter.toLowerCase().includes(q) ||
                r.total.toString().includes(q)
            );
        }

        return base;
    }, [reportsForUser, filterPeriod, searchTerm]);

    const sortedReports = useMemo(() => {
        return [...filteredReports].sort((a, b) => {
            const dateA = new Date(a.date + ' ' + a.time);
            const dateB = new Date(b.date + ' ' + b.time);
            return dateB.getTime() - dateA.getTime();
        });
    }, [filteredReports]);

    const filteredShifts = useMemo(() => {
        let base = workShifts;
        if (filterPeriod !== 'all') {
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            base = base.filter(s => {
                const shiftDate = new Date(s.startTime);
                switch (filterPeriod) {
                    case 'today': return shiftDate >= today;
                    case 'week': {
                        const startOfWeek = new Date(today);
                        startOfWeek.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1));
                        return shiftDate >= startOfWeek;
                    }
                    case 'month': return shiftDate >= new Date(today.getFullYear(), today.getMonth(), 1);
                    default: return true;
                }
            });
        }
        if (searchTerm.trim()) {
            const q = searchTerm.toLowerCase();
            base = base.filter(s => s.employeeName.toLowerCase().includes(q));
        }
        return base;
    }, [workShifts, filterPeriod, searchTerm]);

    const totalSales = useMemo(() => {
        return filteredReports.reduce((sum, report) => {
            const val = Number(report.total) || 0;
            if (report.type === 'void') return sum;
            if (report.type === 'refund') return sum - val;
            return sum + val;
        }, 0);
    }, [filteredReports]);

    const employeeSummary = useMemo(() => {
        const summary: Record<string, { orders: number, sales: number, tips: number }> = {};
        filteredReports.filter(r => r.type === 'sale').forEach(r => {
            const waiter = r.waiter || 'Sistema';
            if (!summary[waiter]) summary[waiter] = { orders: 0, sales: 0, tips: 0 };
            summary[waiter].orders += 1;
            summary[waiter].sales += r.total;
            summary[waiter].tips += (r.tipAmount || 0);
        });
        return Object.entries(summary).map(([name, data]) => ({ name, ...data }));
    }, [filteredReports]);

    const kpiStats = useMemo(() => {
        const now = new Date();
        const todayAtZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        const getStatsForRange = (reportsList: SaleRecord[], start: Date, end: Date) => {
            const filtered = reportsList.filter(r => {
                const d = new Date(r.date);
                return d >= start && d <= end;
            });
            const gross = filtered.reduce((s, r) => s + (r.type === 'sale' ? r.total : 0), 0);
            const net = filtered.reduce((s, r) => {
                if (r.type === 'void') return s;
                if (r.type === 'refund') return s - r.total;
                return s + r.total;
            }, 0);
            const voids = filtered.reduce((s, r) => s + (r.type === 'void' || r.type === 'refund' ? r.total : 0), 0);
            const discounts = filtered.reduce((s, r) => s + (r.type === 'sale' ? (r.discountAmount || 0) : 0), 0);
            const taxes = filtered.reduce((s, r) => s + (r.type === 'sale' ? (r.taxAmount || 0) : 0), 0);
            return { gross, net, voids, discounts, taxes };
        };

        let currentRange: [Date, Date] = [todayAtZero, now];
        let prevRange: [Date, Date] = [new Date(todayAtZero.getTime() - 86400000), todayAtZero];

        if (filterPeriod === 'week') {
            const startOfWeek = new Date(todayAtZero);
            startOfWeek.setDate(todayAtZero.getDate() - todayAtZero.getDay() + (todayAtZero.getDay() === 0 ? -6 : 1));
            currentRange = [startOfWeek, now];
            const startOfPrevWeek = new Date(startOfWeek);
            startOfPrevWeek.setDate(startOfWeek.getDate() - 7);
            prevRange = [startOfPrevWeek, startOfWeek];
        } else if (filterPeriod === 'month') {
            const startOfMonth = new Date(todayAtZero.getFullYear(), todayAtZero.getMonth(), 1);
            currentRange = [startOfMonth, now];
            const startOfPrevMonth = new Date(todayAtZero.getFullYear(), todayAtZero.getMonth() - 1, 1);
            prevRange = [startOfPrevMonth, startOfMonth];
        }

        const current = getStatsForRange(reportsForUser, currentRange[0], currentRange[1]);
        const previous = getStatsForRange(reportsForUser, prevRange[0], prevRange[1]);

        const calcChange = (curr: number, prev: number) => {
            if (prev === 0) return curr > 0 ? 100 : 0;
            return ((curr - prev) / prev) * 100;
        };

        return {
            gross: { val: current.gross, change: calcChange(current.gross, previous.gross) },
            net: { val: current.net, change: calcChange(current.net, previous.net) },
            voids: { val: current.voids, change: calcChange(current.voids, previous.voids) },
            discounts: { val: current.discounts, change: calcChange(current.discounts, previous.discounts) },
            taxes: { val: current.taxes, change: calcChange(current.taxes, previous.taxes) },
            showComparison: filterPeriod !== 'all'
        };
    }, [reportsForUser, filterPeriod]);

    const analyticsData = useMemo(() => {
        const productSales: Record<string, { qty: number, total: number }> = {};
        const categorySales: Record<string, { qty: number, total: number }> = {};
        const peakHours: number[] = new Array(24).fill(0);
        // Stacked data: Hour -> ProductName -> Amount
        const hourlyStacks: Record<number, Record<string, number>> = {};
        for (let i = 0; i < 24; i++) hourlyStacks[i] = {};

        const paymentMethods: Record<string, number> = {};
        const voidSummary: Record<string, number> = {};

        // Helper to find category
        const findCategory = (itemName: string) => {
            if (!storeProfile) return 'Otros';
            for (const cat of storeProfile.menu) {
                if (cat.items.some(i => i.name === itemName)) return cat.title;
            }
            return 'Otros';
        };

        filteredReports.forEach(report => {
            // Robust Hour Extraction using Regex
            let hour = -1;
            if (report.time) {
                const match = report.time.match(/(\d{1,2}):\d{2}/);
                if (match) {
                    hour = parseInt(match[1]);
                    const timeStr = report.time.toLowerCase();
                    // Detect PM/AM even with "p. m." or "a. m."
                    const isPM = timeStr.includes('p') || timeStr.includes('pm');
                    const isAM = timeStr.includes('a') || timeStr.includes('am');

                    if (isPM && hour < 12) hour += 12;
                    if (isAM && hour === 12) hour = 0;
                }
            }

            if (hour >= 0 && hour < 24) {
                peakHours[hour] += report.type === 'sale' ? Number(report.total) : 0;
            }

            if (report.type === 'void') {
                const reason = report.notes || 'Sin motivo';
                voidSummary[reason] = (voidSummary[reason] || 0) + 1;
                return;
            }

            // Payment Methods
            const method = report.paymentMethod || 'Efectivo';
            paymentMethods[method] = (paymentMethods[method] || 0) + (Number(report.total) || 0);

            // Products & Categories
            report.order.forEach(item => {
                if (item.status === 'cancelled') return;

                const itemName = item.name;
                const catName = findCategory(itemName);
                const itemTotal = item.price * item.quantity;

                if (!productSales[itemName]) productSales[itemName] = { qty: 0, total: 0 };
                productSales[itemName].qty += item.quantity;
                productSales[itemName].total += itemTotal;

                if (!categorySales[catName]) categorySales[catName] = { qty: 0, total: 0 };
                categorySales[catName].qty += item.quantity;
                categorySales[catName].total += itemTotal;

                // Robust Hour for stack
                let h = -1;
                if (report.time) {
                    const match = report.time.match(/(\d{1,2}):\d{2}/);
                    if (match) {
                        h = parseInt(match[1]);
                        const timeStr = report.time.toLowerCase();
                        if ((timeStr.includes('p') || timeStr.includes('pm')) && h < 12) h += 12;
                        if ((timeStr.includes('a') || timeStr.includes('am')) && h === 12) h = 0;
                    }
                }
                if (h >= 0 && h < 24 && report.type === 'sale') {
                    hourlyStacks[h][itemName] = (hourlyStacks[h][itemName] || 0) + itemTotal;
                }
            });
        });

        const topProducts = Object.entries(productSales)
            .sort((a, b) => b[1].qty - a[1].qty)
            .slice(0, 10)
            .map(([name, data]) => ({ name, ...data }));

        const top5Names = topProducts.slice(0, 5).map(p => p.name);

        const topCategories = Object.entries(categorySales)
            .sort((a, b) => b[1].total - a[1].total)
            .map(([name, data]) => ({ name, ...data }));

        const totalSalesVal = filteredReports.reduce((sum, r) => sum + (r.type === 'sale' ? (Number(r.total) || 0) : 0), 0);

        const hourlySales = peakHours.map((total, hour) => {
            const stack = hourlyStacks[hour];
            let otherTotal = 0;
            const stacks = top5Names.map(name => {
                const val = Number(stack[name]) || 0;
                return { name, val };
            });
            Object.entries(stack).forEach(([name, val]) => {
                if (!top5Names.includes(name)) otherTotal += Number(val) || 0;
            });

            return { hour, total, stacks, otherTotal };
        });

        const saleReports = filteredReports.filter(r => r.type === 'sale');
        const receiptCount = saleReports.length;
        const averageSale = receiptCount > 0 ? totalSalesVal / receiptCount : 0;

        return { topProducts, topCategories, hourlySales, paymentMethods, voidSummary, top5Names, receiptCount, averageSale, totalSales: totalSalesVal };
    }, [filteredReports, storeProfile]);

    const PRODUCT_COLORS = ['bg-slate-500', 'bg-emerald-500', 'bg-blue-500', 'bg-pink-500', 'bg-amber-500', 'bg-slate-300'];
    const TEXT_COLORS = ['text-slate-500', 'text-emerald-500', 'text-blue-500', 'text-pink-500', 'text-amber-500', 'text-slate-400'];

    const handleAnulateConfirm = (reason: string) => {
        if (!activeSale) return;
        onAnulateReport(activeSale.id, reason);
        setShowReasonsModal(false);
        setActiveSale(null);
    };

    // Auto-select peak hour on data change
    React.useEffect(() => {
        if (analyticsData.hourlySales.length > 0) {
            const peak = [...analyticsData.hourlySales].sort((a, b) => b.total - a.total)[0];
            if (peak && peak.total > 0) {
                setSelectedHour(peak.hour);
            }
        }
    }, [analyticsData.hourlySales]);

    const handleExportCSV = () => {
        if (filteredReports.length === 0) return;

        const headers = ["ID", "Fecha", "Hora", "Ticket", "Cliente", "Responsable", "Metodo", "Total ($)"];
        const rows = filteredReports.map(r => [
            r.id,
            r.date,
            r.time,
            r.orderCode || r.tableNumber,
            r.customerName || "Particular",
            r.waiter,
            r.paymentMethod || "Efectivo",
            r.total.toFixed(2)
        ]);

        const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `reporte_ventas_${filterPeriod}_${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <>
            <div className="max-w-7xl mx-auto h-full flex flex-col bg-gray-50 p-4">
                <div className="mb-4 flex flex-col md:flex-row gap-4 justify-between items-center">
                    <div className="flex bg-white p-1 rounded-lg border border-gray-200 shadow-sm overflow-x-auto max-w-full">
                        {(['today', 'week', 'month', 'all'] as FilterPeriod[]).map(period => (
                            <button key={period} onClick={() => setFilterPeriod(period)}
                                className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all whitespace-nowrap ${filterPeriod === period ? 'bg-red-600 text-white shadow-sm' : 'text-gray-400 hover:bg-gray-50'}`}>
                                {{ today: 'Hoy', week: 'Semana', month: 'Mes', all: 'Todo' }[period]}
                            </button>
                        ))}
                    </div>

                    <div className="flex gap-2 shrink-0">
                        <button
                            onClick={handleExportCSV}
                            className="bg-white border-2 border-slate-200 text-slate-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase hover:bg-slate-50 transition-all flex items-center gap-2 shadow-sm"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                            Exportar CSV
                        </button>
                        <button
                            onClick={() => setReportType('tickets')}
                            className={`btn-pill btn-pill-turquoise ${reportType === 'tickets' ? 'active' : 'opacity-50 hover:opacity-100'}`}
                        >
                            <div className="icon-circle text-[#11a89d]">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            </div>
                            Tickets
                        </button>
                        <button
                            onClick={() => setReportType('employees')}
                            className={`btn-pill btn-pill-magenta ${reportType === 'employees' ? 'active' : 'opacity-50 hover:opacity-100'}`}
                        >
                            <div className="icon-circle text-[#9d1a55]">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                            </div>
                            Personal
                        </button>
                        <button
                            onClick={() => setReportType('analytics')}
                            className={`btn-pill btn-pill-orange ${reportType === 'analytics' ? 'active' : 'opacity-50 hover:opacity-100'}`}
                        >
                            <div className="icon-circle text-[#e89641]">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10" /></svg>
                            </div>
                            Inteligencia
                        </button>
                        <button
                            onClick={() => setReportType('attendance')}
                            className={`btn-pill btn-pill-green ${reportType === 'attendance' ? 'active' : 'opacity-50 hover:opacity-100'}`}
                        >
                            <div className="icon-circle text-[#4b8d52]">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                            Asistencia
                        </button>
                    </div>
                </div>

                {/* ═══ KPI DASHBOARD - DISEÑO QUIRÚRGICO ═══ */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 shrink-0">
                    {[
                        { label: 'Ventas Brutas', val: kpiStats.gross.val, change: kpiStats.gross.change, color: 'text-blue-600' },
                        { label: 'Dsctos.', val: kpiStats.discounts.val, change: kpiStats.discounts.change, color: 'text-rose-500' },
                        { label: 'IVA', val: kpiStats.taxes.val, change: kpiStats.taxes.change, color: 'text-indigo-500' },
                        { label: 'Ventas Netas', val: kpiStats.net.val, change: kpiStats.net.change, color: 'text-emerald-600' }
                    ].map((card, i) => (
                        <div key={i} className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{card.label}</p>
                            <div className="flex items-baseline gap-2">
                                <span className={`text-xl font-black ${card.color}`}>${card.val.toFixed(2)}</span>
                            </div>
                            {kpiStats.showComparison && (
                                <div className="mt-2 flex items-center gap-1">
                                    <span className={`text-[10px] font-black ${card.change >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {card.change >= 0 ? '↑' : '↓'} {Math.abs(card.change).toFixed(1)}%
                                    </span>
                                    <span className="text-[9px] font-bold text-slate-300 uppercase">vs anterior</span>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <div className="relative mb-4 shrink-0">
                    <input
                        type="text"
                        placeholder="Buscar por ticket, cliente, responsable o monto..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full py-3 px-10 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-red-500 shadow-sm text-slate-900"
                    />
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>

                <div className="flex-grow overflow-hidden">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden h-full flex flex-col">
                        <div className="overflow-x-auto">
                            {reportType === 'tickets' ? (
                                <table className="w-full min-w-[800px] text-left border-collapse">
                                    <thead className="bg-gray-50 text-gray-400 text-[10px] uppercase font-black border-b border-gray-100">
                                        <tr>
                                            <th className="px-6 py-4">Estado</th>
                                            <th className="px-6 py-4">Ticket / Cliente</th>
                                            <th className="px-6 py-4">Fecha / Hora</th>
                                            <th className="px-6 py-4">Responsable</th>
                                            <th className="px-6 py-4">Pago</th>
                                            <th className="px-6 py-4 text-right">Total</th>
                                            <th className="px-6 py-4 text-center">Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-sm">
                                        {sortedReports.length === 0 ? (
                                            <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-400 font-bold uppercase text-xs">No se encontraron ventas</td></tr>
                                        ) : (
                                            sortedReports.map(report => {
                                                const isVoid = report.type === 'void';
                                                return (
                                                    <tr key={report.id} className={`hover:bg-gray-50 transition-colors ${isVoid ? 'bg-red-50/20' : ''}`}>
                                                        <td className="px-6 py-3">
                                                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${isVoid ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'}`}>
                                                                {isVoid ? 'ANULADA' : 'PAGADO'}
                                                            </span>
                                                        </td>
                                                        <td className={`px-6 py-3 ${isVoid ? 'line-through text-gray-400 opacity-50' : 'text-gray-900'}`}>
                                                            <div className="flex flex-col">
                                                                <span className="font-black">#{report.orderCode || report.id.slice(-4)}</span>
                                                                <span className="text-[10px] font-bold text-gray-500 uppercase">{report.customerName || 'Particular'}</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-3 text-xs font-bold uppercase text-gray-500">
                                                            {report.date.split('T')[0]} • {report.time}
                                                        </td>
                                                        <td className="px-6 py-3">
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-600">
                                                                    {report.waiter.charAt(0)}
                                                                </div>
                                                                <span className="text-xs font-black text-gray-700 uppercase">{report.waiter}</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-3">
                                                            <span className="text-[10px] font-black px-2 py-0.5 rounded uppercase bg-gray-100 text-gray-600">
                                                                {report.paymentMethod || 'Efectivo'}
                                                            </span>
                                                            {report.tipAmount ? <span className="ml-2 text-[9px] text-brand-color font-bold">Tip: ${report.tipAmount}</span> : null}
                                                        </td>
                                                        <td className={`px-6 py-3 text-right font-black ${isVoid ? 'text-red-300' : 'text-gray-900'}`}>
                                                            ${report.total.toFixed(2)}
                                                        </td>
                                                        <td className="px-6 py-3 text-center">
                                                            <button onClick={() => setActiveSale(report)} className="text-blue-600 hover:bg-blue-50 p-2 rounded-full transition-colors">
                                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></svg>
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            ) : reportType === 'employees' ? (
                                <div className="p-8">
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {employeeSummary.map(employee => (
                                            <div key={employee.name} className="bg-white p-6 rounded-[2rem] border-2 border-slate-100 shadow-sm hover:shadow-xl hover:shadow-brand-color/5 transition-all group">
                                                <div className="flex items-center gap-4 mb-6">
                                                    <div className="w-14 h-14 rounded-2xl bg-brand-color/10 flex items-center justify-center text-brand-color-dark text-xl font-black shadow-inner">
                                                        {employee.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <h3 className="font-black text-slate-800 uppercase tracking-tight">{employee.name}</h3>
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{employee.orders} PEDIDOS REALIZADOS</p>
                                                    </div>
                                                </div>

                                                <div className="space-y-4">
                                                    <div className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl">
                                                        <span className="text-[10px] font-black text-slate-400 uppercase">Ventas Netas</span>
                                                        <span className="font-black text-slate-900">${employee.sales.toFixed(2)}</span>
                                                    </div>
                                                    <div className="flex justify-between items-center p-4 bg-brand-color/10 rounded-2xl border-2 border-brand-color/20 shadow-sm shadow-brand-color/5">
                                                        <span className="text-[10px] font-black text-brand-color-dark uppercase tracking-wider">Propinas Acumuladas</span>
                                                        <span className="text-xl font-black text-brand-color-dark">${employee.tips.toFixed(2)}</span>
                                                    </div>
                                                </div>

                                                <div className="mt-6 pt-6 border-t border-slate-50">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-[9px] font-bold text-slate-300 uppercase italic">Para repartición diaria</span>
                                                        <div className="h-2 w-2 rounded-full bg-brand-color animate-pulse"></div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                        {employeeSummary.length === 0 && (
                                            <div className="col-span-full py-20 text-center">
                                                <div className="text-4xl mb-4">😶</div>
                                                <p className="font-black text-slate-400 uppercase text-xs tracking-widest">No hay datos de personal en este periodo</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : reportType === 'attendance' ? (
                                <div className="bg-white rounded-[2rem] border border-slate-100 overflow-hidden shadow-sm">
                                    <table className="w-full text-left">
                                        <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                                            <tr>
                                                <th className="px-6 py-4">Empleado</th>
                                                <th className="px-6 py-4">Entrada</th>
                                                <th className="px-6 py-4">Salida</th>
                                                <th className="px-6 py-4 text-right">Horas Totales</th>
                                                <th className="px-6 py-4 text-center">Estado</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50 text-xs">
                                            {filteredShifts.length === 0 ? (
                                                <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-300 font-bold uppercase italic">Sin registros de asistencia</td></tr>
                                            ) : (
                                                filteredShifts.map(shift => (
                                                    <tr key={shift.id} className="hover:bg-slate-50/50 transition-colors">
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center font-black text-slate-500 uppercase">
                                                                    {shift.employeeName.charAt(0)}
                                                                </div>
                                                                <span className="font-black text-slate-800 uppercase">{shift.employeeName}</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 font-bold text-slate-500">
                                                            {new Date(shift.startTime).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                                                        </td>
                                                        <td className="px-6 py-4 font-bold text-slate-500">
                                                            {shift.endTime ? new Date(shift.endTime).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '---'}
                                                        </td>
                                                        <td className="px-6 py-4 text-right font-black text-slate-900">
                                                            {shift.totalHours ? shift.totalHours.toFixed(2) : (shift.status === 'open' ? 'En curso' : '0.00')} h
                                                        </td>
                                                        <td className="px-6 py-4 text-center text-[10px] font-black">
                                                            <span className={`px-3 py-1 rounded-full uppercase ${shift.status === 'open' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
                                                                {shift.status === 'open' ? 'Activo' : 'Cerrado'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                        <tfoot className="bg-slate-900 text-white">
                                            <tr>
                                                <td colSpan={3} className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Total Acumulado del Periodo:</td>
                                                <td className="px-6 py-4 text-right font-black text-xl">
                                                    {filteredShifts.reduce((acc, s) => acc + (s.totalHours || 0), 0).toFixed(2)} hrs
                                                </td>
                                                <td></td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            ) : (
                                <div className="p-6 md:p-8 space-y-10 overflow-y-auto max-h-full scrollbar-hide">
                                    {/* 0. RESUMEN DE VENTAS (GAUGES ANIMADOS) */}
                                    <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
                                        <div className="flex flex-col items-center">
                                            <h3 className="text-sm font-black text-slate-400 uppercase tracking-[0.3em] mb-10">Resumen de Ventas de Inteligencia</h3>

                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-12 w-full max-w-4xl">
                                                {[
                                                    { label: 'Recibos', val: analyticsData.receiptCount, color: '#f59e0b', bg: 'bg-amber-50', sub: '+100%', unit: '' },
                                                    { label: 'Ventas Netas', val: analyticsData.totalSales.toFixed(2), color: '#10b981', bg: 'bg-emerald-50', sub: '+100%', unit: '$', size: 'large' },
                                                    { label: 'Venta Promedio', val: analyticsData.averageSale.toFixed(2), color: '#3b82f6', bg: 'bg-blue-50', sub: '+100%', unit: '$' }
                                                ].map((gauge, i) => (
                                                    <div key={i} className="flex flex-col items-center animate-fadeIn" style={{ animationDelay: `${i * 200}ms` }}>
                                                        <div className={`relative flex items-center justify-center ${gauge.size === 'large' ? 'w-48 h-48' : 'w-36 h-36'}`}>
                                                            {/* Background Tracking Circle */}
                                                            <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                                                                <circle
                                                                    cx="50%"
                                                                    cy="50%"
                                                                    r="45%"
                                                                    fill="none"
                                                                    stroke={gauge.color}
                                                                    strokeWidth={gauge.size === 'large' ? '4' : '3'}
                                                                    strokeOpacity="0.1"
                                                                />
                                                                {/* Animated Progress Circle */}
                                                                <circle
                                                                    cx="50%"
                                                                    cy="50%"
                                                                    r="45%"
                                                                    fill="none"
                                                                    stroke={gauge.color}
                                                                    strokeWidth={gauge.size === 'large' ? '4' : '3'}
                                                                    strokeDasharray="283%"
                                                                    strokeDashoffset="70%"
                                                                    strokeLinecap="round"
                                                                    className="transition-all duration-[2000ms] cubic-bezier(0.4, 0, 0.2, 1)"
                                                                />
                                                                {/* Glowing Pointer */}
                                                                <circle
                                                                    cx="93%"
                                                                    cy="50%"
                                                                    r={gauge.size === 'large' ? '6' : '4'}
                                                                    fill={gauge.color}
                                                                    className="shadow-lg shadow-black"
                                                                />
                                                            </svg>

                                                            <div className="z-10 text-center">
                                                                <span className={`font-black text-slate-800 ${gauge.size === 'large' ? 'text-3xl' : 'text-xl'}`}>
                                                                    {gauge.unit}{gauge.val}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="mt-6 text-center">
                                                            <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-1">{gauge.label}</p>
                                                            <p className="text-[10px] font-black bg-clip-text text-transparent bg-gradient-to-r from-slate-400 to-slate-500" style={{ color: gauge.color }}>+100.0%</p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* 1. SECCIÓN DE VENTAS (PRODUCT MIX) */}
                                    <div>
                                        <div className="flex items-center gap-3 mb-6">
                                            <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center font-black">1</div>
                                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Análisis de Productos (Product Mix)</h3>
                                        </div>
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                            {/* Top Productos */}
                                            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm overflow-hidden">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Top 10 Productos más vendidos</p>
                                                <div className="space-y-3">
                                                    {analyticsData.topProducts.map((p, i) => (
                                                        <div key={p.name} className="flex items-center gap-4 group">
                                                            <span className="w-5 text-xs font-black text-slate-300">#{i + 1}</span>
                                                            <div className="flex-grow">
                                                                <div className="flex justify-between text-xs font-bold uppercase mb-1">
                                                                    <span className="truncate max-w-[150px] text-slate-800">{p.name}</span>
                                                                    <span className="text-slate-500 font-black"><span className="text-emerald-600">{p.qty}</span> VENDIDOS - ${p.total.toFixed(2)}</span>
                                                                </div>
                                                                <div className="h-2 w-full bg-slate-50 rounded-full overflow-hidden">
                                                                    <div className="h-full bg-emerald-400 rounded-full transition-all duration-1000" style={{ width: `${(p.qty / (analyticsData.topProducts[0]?.qty || 1)) * 100}%` }}></div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Top Categorías */}
                                            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Rendimiento por Categoría</p>
                                                <div className="space-y-4">
                                                    {analyticsData.topCategories.map((c) => (
                                                        <div key={c.name} className="flex justify-between items-center p-3 bg-slate-50 rounded-2xl border border-slate-100/50">
                                                            <div>
                                                                <p className="text-xs font-black text-slate-800 uppercase leading-none mb-1">{c.name}</p>
                                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest"><span className="text-slate-700">{c.qty}</span> UNDS VENDIDAS</p>
                                                            </div>
                                                            <span className="font-black text-slate-900">${(c.total as number).toFixed(2)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* 2. SECCIÓN DE OPERACIÓN (HORAS PICO) */}
                                    <div>
                                        <div className="flex items-center gap-3 mb-6">
                                            <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center font-black">2</div>
                                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Horas Pico y Métodos de Pago</h3>
                                        </div>
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                            {/* Peak Hours Chart (Stacked Bar Graph) */}
                                            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm flex flex-col">
                                                <div className="flex justify-between items-start mb-6">
                                                    <div>
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Diagrama de ventas por artículos</p>
                                                        {selectedHour !== null && (
                                                            <p className="text-[10px] font-black text-blue-600 uppercase">Detalle: {selectedHour}:00 HRS</p>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-wrap gap-2 justify-end max-w-[70%]">
                                                        {analyticsData.top5Names.map((name, i) => {
                                                            const hourData = selectedHour !== null ? analyticsData.hourlySales.find(h => h.hour === selectedHour) : null;
                                                            const val = hourData?.stacks.find(s => s.name === name)?.val || 0;
                                                            return (
                                                                <div key={name} className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg transition-all ${val > 0 ? 'bg-slate-50 border border-slate-100' : ''}`}>
                                                                    <div className={`w-2 h-2 rounded-full ${PRODUCT_COLORS[i]}`}></div>
                                                                    <span className="text-[8px] font-black text-slate-500 uppercase truncate max-w-[60px]">{name}</span>
                                                                    {val > 0 && <span className="text-[8px] font-black text-slate-900 border-l border-slate-200 pl-1.5">${val.toFixed(2)}</span>}
                                                                </div>
                                                            );
                                                        })}
                                                        <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg transition-all ${selectedHour !== null && (analyticsData.hourlySales.find(h => h.hour === selectedHour)?.otherTotal || 0) > 0 ? 'bg-slate-50 border border-slate-100' : ''}`}>
                                                            <div className={`w-2 h-2 rounded-full ${PRODUCT_COLORS[5]}`}></div>
                                                            <span className="text-[8px] font-black text-slate-400 uppercase">Otros</span>
                                                            {selectedHour !== null && (analyticsData.hourlySales.find(h => h.hour === selectedHour)?.otherTotal || 0) > 0 && (
                                                                <span className="text-[8px] font-black text-slate-900 border-l border-slate-200 pl-1.5">
                                                                    ${analyticsData.hourlySales.find(h => h.hour === selectedHour)?.otherTotal.toFixed(2)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-end justify-between h-48 gap-1 px-2 border-b border-slate-100 pb-2">
                                                    {analyticsData.hourlySales.map((h, i) => {
                                                        const max = Math.max(...analyticsData.hourlySales.map(x => x.total), 1);
                                                        return (
                                                            <div key={i} onClick={() => setSelectedHour(h.hour)} className={`flex-1 group relative flex flex-col items-center justify-end h-full cursor-pointer transition-all ${selectedHour === h.hour ? 'scale-x-110' : 'hover:scale-x-105'}`}>
                                                                {/* The Stacked Bar */}
                                                                <div className={`w-full flex flex-col-reverse justify-start overflow-hidden rounded-t-lg transition-all duration-500 ${selectedHour === h.hour ? 'ring-2 ring-blue-400 ring-offset-1' : ''}`} style={{ height: `${Math.max((h.total / max) * 100, 4)}%` }}>
                                                                    {h.total > 0 ? (
                                                                        <>
                                                                            {h.stacks.map((s, si) => (
                                                                                <div key={si} className={`${PRODUCT_COLORS[si]} w-full`} style={{ height: `${(s.val / h.total) * 100}%` }}></div>
                                                                            ))}
                                                                            <div className={`${PRODUCT_COLORS[5]} w-full`} style={{ height: `${(h.otherTotal / h.total) * 100}%` }}></div>
                                                                        </>
                                                                    ) : (
                                                                        <div className="bg-slate-100 w-full h-full"></div>
                                                                    )}
                                                                </div>

                                                                {/* Tooltip con Desglose */}
                                                                {h.total > 0 && (
                                                                    <div className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-slate-900/95 backdrop-blur-md text-white p-3 rounded-2xl transition-all z-20 min-w-[140px] shadow-2xl border border-white/10 pointer-events-none ${selectedHour === h.hour ? 'opacity-100 scale-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                                                        <p className="text-blue-400 text-[9px] font-black mb-2 border-b border-white/10 pb-1">{h.hour}:00 HRS Total: ${h.total.toFixed(2)}</p>
                                                                        <div className="space-y-1.5">
                                                                            {h.stacks.filter(s => s.val > 0).map((s, si) => (
                                                                                <div key={si} className="flex justify-between items-center gap-4">
                                                                                    <div className="flex items-center gap-1.5">
                                                                                        <div className={`w-1.5 h-1.5 rounded-full ${PRODUCT_COLORS[si]}`}></div>
                                                                                        <span className="text-[8px] font-bold uppercase truncate max-w-[70px]">{s.name}</span>
                                                                                    </div>
                                                                                    <span className="text-[9px] font-black">${s.val.toFixed(2)}</span>
                                                                                </div>
                                                                            ))}
                                                                            {h.otherTotal > 0 && (
                                                                                <div className="flex justify-between items-center gap-4 border-t border-white/5 pt-1">
                                                                                    <div className="flex items-center gap-1.5">
                                                                                        <div className={`w-1.5 h-1.5 rounded-full ${PRODUCT_COLORS[5]}`}></div>
                                                                                        <span className="text-[8px] font-bold uppercase">Otros</span>
                                                                                    </div>
                                                                                    <span className="text-[9px] font-black">${h.otherTotal.toFixed(2)}</span>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}

                                                                <span className="text-[7px] font-black text-slate-400 mt-2">{h.hour}</span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Métodos de Pago */}
                                            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Desglose de Recaudación</p>
                                                <div className="space-y-2">
                                                    {Object.entries(analyticsData.paymentMethods).map(([m, val]) => (
                                                        <div key={m} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                                            <span className="text-xs font-black text-slate-600 uppercase">{m}</span>
                                                            <span className="font-black text-slate-900">${(val as number).toFixed(2)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* 3. SECCIÓN DE AUDITORÍA (CONTROL) */}
                                    <div>
                                        <div className="flex items-center gap-3 mb-6">
                                            <div className="w-10 h-10 bg-rose-100 text-rose-600 rounded-xl flex items-center justify-center font-black">3</div>
                                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Auditoría de Control y Anulaciones</h3>
                                        </div>
                                        <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm">
                                            <div className="flex flex-col md:flex-row justify-between gap-10">
                                                <div className="flex-1">
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6">Razones de Anulación (Fugas/Errores)</p>
                                                    <div className="space-y-4">
                                                        {Object.entries(analyticsData.voidSummary).length === 0 ? (
                                                            <p className="text-sm font-bold text-slate-300 italic">No hay anulaciones registradas en este periodo.</p>
                                                        ) : (
                                                            Object.entries(analyticsData.voidSummary).map(([reason, count]) => (
                                                                <div key={reason} className="flex justify-between items-center group">
                                                                    <span className="text-xs font-bold text-slate-500 uppercase">{reason}</span>
                                                                    <span className="px-3 py-1 bg-rose-50 text-rose-600 rounded-full font-black text-xs">{count} tickets</span>
                                                                </div>
                                                            ))
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="w-full md:w-64 p-6 bg-slate-900 rounded-3xl text-white flex flex-col justify-center items-center text-center">
                                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2">Total Tickets Anulados</span>
                                                    <span className="text-5xl font-black text-rose-500 tracking-tighter">
                                                        {Object.values(analyticsData.voidSummary).reduce((a: number, b: number) => a + b, 0)}
                                                    </span>
                                                    <p className="text-[10px] font-bold text-slate-400 mt-4 uppercase leading-tight">Analiza estos datos para prevenir fraude interno.</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div >

            {activeSale && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => { setActiveSale(null); setShowReasonsModal(false); }}>
                    <div className="bg-white rounded-[2rem] shadow-2xl p-6 sm:p-8 w-full max-w-md max-h-[90vh] overflow-y-auto animate-slideUp" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tighter">Detalles del Pedido</h2>
                                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Ticket #{activeSale.orderCode || activeSale.id.slice(-4)}</p>
                            </div>
                            <button onClick={() => setActiveSale(null)} className="p-2 text-gray-400 hover:text-gray-900">✕</button>
                        </div>

                        <div className="mb-6 bg-gray-50 p-5 rounded-2xl border border-gray-100 space-y-2 text-xs font-bold uppercase tracking-tight">
                            <div className="flex justify-between"><span className="text-gray-400">Cliente:</span><span className="text-gray-900 font-black">{activeSale.customerName || 'Particular'}</span></div>
                            <div className="flex justify-between"><span className="text-gray-400">Fecha:</span><span className="text-gray-800">{activeSale.date.split('T')[0]} {activeSale.time}</span></div>
                            <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
                                <span className="text-indigo-600 font-black">Vendedor:</span>
                                <span className="text-indigo-900 font-black">{activeSale.waiter}</span>
                            </div>
                            {activeSale.notes && <div className="mt-3 pt-3 border-t border-gray-200 text-red-600 italic">Motivo: {activeSale.notes}</div>}
                        </div>

                        <div className="space-y-4 mb-8">
                            <h3 className="font-black text-gray-400 text-[10px] uppercase tracking-[0.2em] border-b pb-1">Productos</h3>
                            {activeSale.order.map((item, idx) => (
                                <div key={idx} className="flex justify-between items-start">
                                    <div>
                                        <p className="text-sm font-black text-gray-800 uppercase leading-tight">{item.quantity}x {item.name}</p>
                                        {item.selectedModifiers.length > 0 && <p className="text-[10px] text-gray-400 font-bold mt-0.5">{item.selectedModifiers.map(m => m.name).join(', ')}</p>}
                                    </div>
                                    <span className="font-black text-gray-900">${(item.price * item.quantity).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>

                        <div className="pt-6 border-t border-gray-200 flex justify-between items-baseline mb-8">
                            <span className="text-gray-400 font-black text-xs uppercase tracking-widest">Total Cobrado</span>
                            <span className={`text-4xl font-black tracking-tighter ${activeSale.type === 'void' ? 'text-red-300 line-through' : 'text-gray-900'}`}>
                                ${activeSale.total.toFixed(2)}
                            </span>
                        </div>

                        <div className="space-y-3">
                            {activeSale.type !== 'void' && onReprintReceipt && (
                                <button
                                    onClick={() => onReprintReceipt(activeSale)}
                                    className="w-full py-4 bg-indigo-600 text-white font-black rounded-2xl hover:bg-indigo-700 shadow-lg uppercase text-xs tracking-widest flex items-center justify-center gap-2"
                                >
                                    <span>🖨️</span> REIMPRIMIR TICKET
                                </button>
                            )}

                            {activeSale.type !== 'void' && !showReasonsModal && (
                                <button
                                    onClick={() => setShowReasonsModal(true)}
                                    className="w-full py-4 bg-red-600 text-white font-black rounded-2xl hover:bg-red-700 shadow-lg uppercase text-xs tracking-widest"
                                >
                                    ⚠️ ANULAR VENTA
                                </button>
                            )}

                            {showReasonsModal && (
                                <div className="space-y-3 animate-slideUp">
                                    <p className="text-[10px] font-black text-gray-400 uppercase text-center mb-2 tracking-widest">Selecciona el Motivo:</p>
                                    <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                                        {VOID_REASONS.map(reason => (
                                            <button
                                                key={reason}
                                                onClick={() => handleAnulateConfirm(reason)}
                                                className="text-left px-4 py-3 bg-gray-50 hover:bg-red-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700"
                                            >
                                                {reason}
                                            </button>
                                        ))}
                                    </div>
                                    <button onClick={() => setShowReasonsModal(false)} className="w-full py-2 text-[10px] font-black text-gray-400 uppercase">Cancelar</button>
                                </div>
                            )}

                            {!showReasonsModal && (
                                <button onClick={() => setActiveSale(null)} className="w-full py-4 font-black text-gray-400 bg-gray-100 rounded-2xl uppercase text-xs">Cerrar</button>
                            )}
                        </div>
                    </div>
                </div>
            )
            }
        </>
    );
};

export default ReportsScreen;
