
import React, { useState, useEffect } from 'react';
import { CashReconciliation, ExpenseRecord, SaleRecord, AuditLogEntry, CashInjectionRecord } from '../types';

interface CashReconciliationModalProps {
    onClose: () => void;
    onConfirm: (reconciliation: CashReconciliation) => void;
    isShiftClosing: boolean;
    systemTotalSales: number;
    systemCashSales: number;
    systemCardSales: number;
    systemExpensesTotal: number;
    systemAddedCash: number;
    systemTipsTotal: number;
    systemDiscountsTotal: number;
    systemTaxTotal: number;
    expensesList: ExpenseRecord[];
    cashInjectionsList: CashInjectionRecord[];
    initialOpeningBalance?: number;
    fullSalesReports: SaleRecord[];
    fullAuditLogs: AuditLogEntry[];
    onPrint?: (data: {
        openingBalance: number,
        cashCounted: number,
        discrepancy: number
    }) => void;
}

const CashReconciliationModal: React.FC<CashReconciliationModalProps> = ({
    onClose, onConfirm, isShiftClosing, systemTotalSales, systemCashSales, systemCardSales, systemExpensesTotal, systemAddedCash, systemTipsTotal, systemDiscountsTotal, systemTaxTotal,
    expensesList, cashInjectionsList, initialOpeningBalance = 0, fullSalesReports, fullAuditLogs, onPrint
}) => {
    const [step, setStep] = useState<'count' | 'report'>('count');
    const [openingBalance, setOpeningBalance] = useState<number>(initialOpeningBalance);
    const [cashCounted, setCashCounted] = useState<number>(0);
    const [notes, setNotes] = useState('');
    const [showExpenses, setShowExpenses] = useState(false);
    const [showInjections, setShowInjections] = useState(false);

    const [reportOptions, setReportOptions] = useState({
        summary: true,
        byItem: true,
        byMethod: true,
        byWaiter: true,
        byHour: false,
        injections: true,
        voids: true,
        analytics: true
    });

    const [showSystemTotals, setShowSystemTotals] = useState(false);

    const expectedCash = openingBalance + systemCashSales + systemAddedCash - systemExpensesTotal;
    const totalTips = systemTipsTotal;
    const discrepancy = cashCounted - expectedCash;
    const isBalanced = Math.abs(discrepancy) < 0.5;

    const generatePDF = () => {
        const w = window as any;
        if (!w.jspdf || !w.jspdf.jsPDF) {
            alert("Error: Librería PDF no cargada correctamente. Recargue la página.");
            return;
        }

        const { jsPDF } = w.jspdf;
        const doc = new jsPDF();

        const now = new Date();
        const dateStr = now.toLocaleDateString('es-ES');
        let yPos = 20;

        const addText = (text: string, size = 10, style = 'normal', align = 'left') => {
            doc.setFontSize(size);
            doc.setFont('helvetica', style);
            doc.text(text, align === 'center' ? 105 : 14, yPos, { align: align });
            yPos += size / 2 + 2;
        };

        addText(`REPORTE DE CIERRE DE ${isShiftClosing ? 'TURNO' : 'CAJA'}`, 16, 'bold', 'center');
        addText(`Fecha: ${dateStr} - Hora: ${now.toLocaleTimeString()}`, 12, 'normal', 'center');
        yPos += 10;

        if (reportOptions.summary) {
            addText("RESUMEN FINANCIERO", 12, 'bold');
            const summaryData = [
                ["Concepto", "Monto"],
                ["Base Inicial", `$${openingBalance.toFixed(2)}`],
                ["Ventas Totales (Sistema)", `$${systemTotalSales.toFixed(2)}`],
                ["Propinas Totales", `$${systemTipsTotal.toFixed(2)}`],
                [" - Efectivo (Ventas)", `$${systemCashSales.toFixed(2)}`],
                [" - Otros (Tarjeta/Zelle)", `$${systemCardSales.toFixed(2)}`],
                ["Ingresos Extra (Cambio)", `+$${systemAddedCash.toFixed(2)}`],
                ["Descuentos Aplicados", `-$${systemDiscountsTotal.toFixed(2)}`],
                ["IVA Recaudado", `+$${systemTaxTotal.toFixed(2)}`],
                ["Gastos Operativos", `-$${systemExpensesTotal.toFixed(2)}`],
                ["Efectivo Esperado", `$${expectedCash.toFixed(2)}`],
                ["Efectivo Real (Contado)", `$${cashCounted.toFixed(2)}`],
                ["Diferencia", `$${discrepancy.toFixed(2)}`]
            ];

            doc.autoTable({
                startY: yPos,
                head: [summaryData[0]],
                body: summaryData.slice(1),
                theme: 'grid',
                headStyles: { fillColor: [40, 40, 40] }
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
        }

        if (reportOptions.byWaiter) {
            const waiterSales: Record<string, { total: number, count: number, tips: number }> = {};
            fullSalesReports.filter(r => r.type === 'sale').forEach(sale => {
                const waiter = sale.waiter || 'Administrador';
                if (!waiterSales[waiter]) waiterSales[waiter] = { total: 0, count: 0, tips: 0 };
                waiterSales[waiter].total += sale.total;
                waiterSales[waiter].count += 1;
                waiterSales[waiter].tips += (sale.tipAmount || 0);
            });

            const waiterData = Object.entries(waiterSales).map(([name, data]) => [
                name.toUpperCase(),
                data.count.toString(),
                `$${data.total.toFixed(2)}`,
                `$${data.tips.toFixed(2)}`
            ]);

            if (yPos > 250) { doc.addPage(); yPos = 20; }
            addText("DESGLOSE DE VENTAS POR PERSONAL", 12, 'bold');
            doc.autoTable({
                startY: yPos,
                head: [['Nombre / Rol', 'Pedidos', 'Ventas', 'Propinas']],
                body: waiterData,
                theme: 'grid',
                headStyles: { fillColor: [63, 81, 181] }
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
        }

        if (reportOptions.byMethod) {
            const methods: Record<string, number> = {};
            fullSalesReports.filter(r => r.type === 'sale').forEach(sale => {
                const method = sale.paymentMethod || 'Desconocido';
                methods[method] = (methods[method] || 0) + sale.total;
            });

            const methodData = Object.entries(methods).map(([m, amount]) => [m, `$${amount.toFixed(2)}`]);

            if (yPos > 250) { doc.addPage(); yPos = 20; }
            addText("DESGLOSE POR MÉTODO DE PAGO", 12, 'bold');
            doc.autoTable({
                startY: yPos,
                head: [['Método', 'Total']],
                body: methodData,
                theme: 'striped'
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
        }

        if (reportOptions.injections && cashInjectionsList.length > 0) {
            const injectionData = cashInjectionsList.map(i => [i.description, i.time, `+$${i.amount.toFixed(2)}`]);

            if (yPos > 250) { doc.addPage(); yPos = 20; }
            addText("INGRESOS DE CAJA (CAMBIO/EXTRA)", 12, 'bold');
            doc.autoTable({
                startY: yPos,
                head: [['Descripción', 'Hora', 'Monto']],
                body: injectionData,
                theme: 'striped',
                headStyles: { fillColor: [16, 185, 129] }
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
        }

        if (reportOptions.expenses && expensesList.length > 0) {
            const expenseData = expensesList.map(e => [e.description, e.category, `-$${e.amount.toFixed(2)}`]);

            if (yPos > 250) { doc.addPage(); yPos = 20; }
            addText("GASTOS REGISTRADOS", 12, 'bold');
            doc.autoTable({
                startY: yPos,
                head: [['Descripción', 'Categoría', 'Monto']],
                body: expenseData,
                theme: 'striped',
                headStyles: { fillColor: [220, 53, 69] }
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
        }

        if (reportOptions.byItem) {
            const items: Record<string, { qty: number, total: number }> = {};
            fullSalesReports.filter(r => r.type === 'sale').forEach(sale => {
                sale.order.forEach(item => {
                    if (!items[item.name]) items[item.name] = { qty: 0, total: 0 };
                    items[item.name].qty += item.quantity;
                    const modTotal = item.selectedModifiers.reduce((acc, m) => acc + m.price, 0);
                    items[item.name].total += (item.price + modTotal) * item.quantity;
                });
            });

            const itemData = Object.entries(items)
                .sort(([, a], [, b]) => b.qty - a.qty)
                .map(([name, data]) => [name, data.qty.toString(), `$${data.total.toFixed(2)}`]);

            if (yPos > 250) { doc.addPage(); yPos = 20; }
            addText("VENTAS POR PRODUCTO (RANKING)", 12, 'bold');
            doc.autoTable({
                startY: yPos,
                head: [['Producto', 'Cant.', 'Total']],
                body: itemData,
                theme: 'grid'
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
        }

        if (reportOptions.voids) {
            const voidSales = fullSalesReports.filter(r => r.type === 'void');
            if (voidSales.length > 0) {
                const voidData = voidSales.map(r => {
                    const orderDesc = r.order.map(i => `${i.quantity}x ${i.name}`).join(', ');
                    return [
                        `#${r.orderCode || 'S/N'}\n${r.customerName || 'Particular'}\n(${r.waiter})`,
                        orderDesc,
                        r.notes || 'Sin motivo',
                        `$${r.total.toFixed(2)}`
                    ];
                });

                if (yPos > 200) { doc.addPage(); yPos = 20; }
                addText("DETALLE DE TICKETS ANULADOS", 12, 'bold');
                doc.autoTable({
                    startY: yPos,
                    head: [['Ticket / Responsable', 'Descripción Pedido', 'Motivo', 'Monto']],
                    body: voidData,
                    theme: 'grid',
                    styles: { fontSize: 8 },
                    headStyles: { fillColor: [150, 0, 0] },
                    columnStyles: {
                        1: { cellWidth: 70 },
                        3: { halign: 'right', fontStyle: 'bold' }
                    }
                });
                yPos = (doc as any).lastAutoTable.finalY + 10;
            }
        }

        if (reportOptions.analytics) {
            if (yPos > 200) { doc.addPage(); yPos = 20; }
            addText("ANALÍTICA E INTELIGENCIA DE NEGOCIO", 14, 'bold', 'center'); yPos += 5;

            // Simple Hour Analysis for PDF
            const hourlySales: number[] = new Array(24).fill(0);
            fullSalesReports.filter(r => r.type === 'sale').forEach(s => {
                const h = parseInt(s.time.split(':')[0]);
                if (!isNaN(h)) hourlySales[h] += s.total;
            });
            const topHours = hourlySales.map((total, hour) => ({ hour, total }))
                .filter(x => x.total > 0)
                .sort((a, b) => b.total - a.total)
                .slice(0, 5);

            addText("Horas de Mayor Venta (Peak Hours):", 10, 'bold');
            const hourData = topHours.map(h => [`${h.hour}:00 hrs`, `$${h.total.toFixed(2)}`]);
            doc.autoTable({
                startY: yPos,
                head: [['Bloque Horario', 'Venta Total']],
                body: hourData,
                theme: 'striped',
                headStyles: { fillColor: [0, 102, 204] }
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;

            // Category Analysis
            const catSales: Record<string, number> = {};
            fullSalesReports.filter(r => r.type === 'sale').forEach(s => {
                s.order.forEach(item => {
                    // Note: In PDF we don't easily have storeProfile for category mapping 
                    // unless we assume it's passed or items have categories.
                    // For now, let's group by a generic 'Cat' or just show more item detail.
                });
            });

            addText("MÉTRICAS DE EFICIENCIA OPERATIVA", 10, 'bold');
            const metricsData = [
                ["Ticket Promedio", `$${(systemTotalSales / (fullSalesReports.filter(r => r.type === 'sale').length || 1)).toFixed(2)}`],
                ["Total Tickets Anulados", fullSalesReports.filter(r => r.type === 'void').length.toString()],
                ["Total Propinas Recaudadas", `$${systemTipsTotal.toFixed(2)}`]
            ];
            doc.autoTable({
                startY: yPos,
                body: metricsData,
                theme: 'plain',
                styles: { fontStyle: 'bold' }
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
        }

        doc.save(`cierre_caja_${dateStr.replace(/\//g, '-')}.pdf`);
    };

    const handleFinalConfirm = () => {
        generatePDF();
        const reconciliation: CashReconciliation = {
            openingBalance: openingBalance || 0,
            cashSales: systemCashSales || 0,
            cardSales: systemCardSales || 0,
            addedCash: systemAddedCash || 0,
            totalSystemSales: systemTotalSales || 0,
            totalTips: systemTipsTotal || 0,
            expenses: systemExpensesTotal || 0,
            expensesList: expensesList,
            cashInjectionsList: cashInjectionsList,
            cashCounted: cashCounted || 0,
            discrepancy: isNaN(discrepancy) ? 0 : discrepancy,
            notes: notes || ''
        };
        setTimeout(() => {
            onConfirm(reconciliation);
        }, 1500);
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-[100] p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[95vh] flex flex-col overflow-hidden">

                <div className="bg-gray-900 p-6 flex justify-between items-center text-white">
                    <div>
                        <h2 className="text-2xl font-bold">{isShiftClosing ? 'Cierre de Turno' : 'Arqueo de Caja'}</h2>
                        <p className="text-gray-400 text-sm">
                            {step === 'count' ? 'Paso 1: Conteo de Dinero (Ciego)' : 'Paso 2: Generar Reporte y Cerrar'}
                        </p>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl font-bold">✕</button>
                </div>

                <div className="flex-grow overflow-y-auto p-6 space-y-6">

                    {step === 'count' && (
                        <>
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-5 mb-4 text-center">
                                <span className="text-3xl mb-2 block">🔒</span>
                                <h3 className="font-black text-indigo-900 uppercase">Procedimiento de Auditoría</h3>
                                <p className="text-indigo-700 text-xs">Ingrese el efectivo físico total de la caja. El sistema comparará con el saldo esperado una vez confirmado el conteo.</p>
                            </div>

                            <div className="space-y-4">
                                <h3 className="font-bold text-gray-800 uppercase text-xs tracking-widest">💰 Efectivo Físico en Caja</h3>

                                <div className="border-2 border-gray-800 rounded-2xl p-6 bg-white shadow-inner">
                                    <label className="block text-[10px] font-black text-gray-400 uppercase mb-2">Monto Total Contado ($)</label>
                                    <input
                                        type="number"
                                        value={cashCounted || ''}
                                        onChange={e => setCashCounted(parseFloat(e.target.value) || 0)}
                                        className="w-full p-2 outline-none text-right font-mono text-5xl font-black text-gray-900"
                                        placeholder="0.00"
                                        autoFocus
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">Fondo de Apertura (Base)</label>
                                        <input
                                            type="number"
                                            value={openingBalance}
                                            onChange={e => setOpeningBalance(parseFloat(e.target.value) || 0)}
                                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-right font-mono text-gray-700 bg-gray-50"
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div className="flex flex-col justify-end">
                                        <button
                                            onClick={() => setShowSystemTotals(!showSystemTotals)}
                                            className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-500 rounded-xl text-[10px] font-black uppercase transition-all"
                                        >
                                            {showSystemTotals ? '🙈 Ocultar Totales Sistema' : '👁️ Revelar Totales Sistema (Solo Admin)'}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {showSystemTotals && (
                                <div className="animate-fadeIn space-y-4">
                                    <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                                        <h3 className="font-bold text-blue-800 mb-3 border-b border-blue-200 pb-2 text-[10px] uppercase">📊 Datos del Sistema</h3>
                                        <div className="grid grid-cols-2 gap-4 text-center">
                                            <div>
                                                <p className="text-[14px] text-gray-500 uppercase">Ventas Efectivo</p>
                                                <p className="text-lg font-black text-gray-900">${systemCashSales.toFixed(2)}</p>
                                            </div>
                                            <div>
                                                <p className="text-[14px] text-emerald-600 uppercase">Ingresos Extra</p>
                                                <p className="text-lg font-bold text-emerald-700">+${systemAddedCash.toFixed(2)}</p>
                                            </div>
                                            <div>
                                                <p className="text-[14px] text-red-600 uppercase">Gastos</p>
                                                <p className="text-lg font-bold text-red-700">-${systemExpensesTotal.toFixed(2)}</p>
                                            </div>
                                            <div className="bg-indigo-900 p-2 rounded-lg text-white">
                                                <p className="text-[10px] uppercase opacity-70">Esperado</p>
                                                <p className="text-lg font-black">${expectedCash.toFixed(2)}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className={`p-4 rounded-xl border-l-8 ${isBalanced ? 'bg-green-50 border-green-500' : (discrepancy > 0 ? 'bg-blue-50 border-blue-500' : 'bg-red-50 border-red-500')}`}>
                                        <div className="flex justify-between items-center">
                                            <span className="font-bold text-gray-700 text-xs uppercase">Diferencia Detectada:</span>
                                            <span className={`font-black text-xl ${isBalanced ? 'text-green-700' : (discrepancy > 0 ? 'text-blue-700' : 'text-red-700')}`}>
                                                {discrepancy > 0 ? '+' : ''}{discrepancy.toFixed(2)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {step === 'report' && (
                        <div className="space-y-6 animate-fadeIn">
                            <div className="bg-gray-50 p-4 rounded-xl text-center">
                                <h3 className="font-bold text-gray-800">Configuración del Reporte PDF</h3>
                                <p className="text-sm text-gray-500">Selecciona los módulos a incluir para auditoría.</p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {[
                                    { id: 'summary', label: 'Resumen Financiero', desc: 'Totales, Apertura, Diferencias' },
                                    { id: 'byWaiter', label: 'Ventas por Personal', desc: 'Desglose por Vendedor/Mesonero' },
                                    { id: 'byItem', label: 'Ranking de Productos', desc: 'Cantidades y montos vendidos' },
                                    { id: 'byMethod', label: 'Métodos de Pago', desc: 'Efectivo, Zelle, Tarjeta' },
                                    { id: 'expenses', label: 'Lista de Gastos', desc: 'Detalle de salidas registradas' },
                                    { id: 'voids', label: 'Anulaciones', desc: 'Registro de tickets cancelados' },
                                    { id: 'analytics', label: 'Inteligencia de Negocio', desc: 'Horas pico, Ticket promedio, Estadísticas' },
                                ].map(opt => (
                                    <label key={opt.id} className={`flex items-start p-3 rounded-lg border-2 cursor-pointer transition-all ${reportOptions[opt.id as keyof typeof reportOptions] ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white hover:bg-gray-50'}`}>
                                        <input
                                            type="checkbox"
                                            className="mt-1 mr-3 h-5 w-5 text-blue-600 rounded"
                                            checked={reportOptions[opt.id as keyof typeof reportOptions]}
                                            onChange={() => setReportOptions(prev => ({ ...prev, [opt.id]: !prev[opt.id as keyof typeof reportOptions] }))}
                                        />
                                        <div>
                                            <p className="font-bold text-gray-800">{opt.label}</p>
                                            <p className="text-[10px] text-gray-500">{opt.desc}</p>
                                        </div>
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className="bg-gray-50 p-6 border-t border-gray-200 flex flex-col sm:flex-row gap-4">
                    {step === 'count' ? (
                        <>
                            <button onClick={onClose} className="flex-1 py-3 font-bold text-gray-600 bg-white border border-gray-300 rounded-xl hover:bg-gray-100">Cancelar</button>
                            <button onClick={() => setStep('report')} className="flex-1 py-3 font-bold text-white bg-gray-900 rounded-xl hover:bg-black shadow-lg">Continuar al Reporte</button>
                        </>
                    ) : (
                        <>
                            <button onClick={() => setStep('count')} className="flex-1 py-3 font-bold text-gray-600 bg-white border border-gray-300 rounded-xl hover:bg-gray-100">Atrás</button>
                            {onPrint && (
                                <button
                                    onClick={() => onPrint({ openingBalance, cashCounted, discrepancy })}
                                    className="flex-1 py-3 font-black text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-lg flex items-center justify-center gap-2"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                                    IMPRIMIR CIERRE (PAPEL)
                                </button>
                            )}
                            <button onClick={handleFinalConfirm} className="flex-1 py-3 font-bold text-white bg-green-600 rounded-xl hover:bg-green-700 shadow-lg">
                                {isShiftClosing ? 'Finalizar Turno' : 'Generar PDF y Cerrar Día'}
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CashReconciliationModal;
