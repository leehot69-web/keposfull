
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
  expensesList: ExpenseRecord[]; 
  cashInjectionsList: CashInjectionRecord[]; 
  initialOpeningBalance?: number; 
  fullSalesReports: SaleRecord[]; 
  fullAuditLogs: AuditLogEntry[]; 
}

const CashReconciliationModal: React.FC<CashReconciliationModalProps> = ({ 
    onClose, onConfirm, isShiftClosing, systemTotalSales, systemCashSales, systemCardSales, systemExpensesTotal, systemAddedCash,
    expensesList, cashInjectionsList, initialOpeningBalance = 0, fullSalesReports, fullAuditLogs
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
      expenses: true,
      injections: true, 
      voids: true
  });

  const expectedCash = openingBalance + systemCashSales + systemAddedCash - systemExpensesTotal;
  const discrepancy = cashCounted - expectedCash;
  const isBalanced = Math.abs(discrepancy) < 0.5; 

  const generatePDF = () => {
      const w = window as any;
      if (!w.jspdf || !w.jspdf.jsPDF) {
          alert("Error: Librería PDF no cargada correctamente.");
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
              [" - Efectivo (Ventas)", `$${systemCashSales.toFixed(2)}`],
              [" - Otros (Tarjeta/Zelle)", `$${systemCardSales.toFixed(2)}`],
              ["Ingresos Extra (Cambio)", `+$${systemAddedCash.toFixed(2)}`],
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

      // VENTAS POR PERSONAL
      if (reportOptions.byWaiter) {
          const waiterSales: Record<string, { total: number, count: number }> = {};
          fullSalesReports.filter(r => r.type === 'sale').forEach(sale => {
              const waiter = sale.waiter || 'Administrador';
              if (!waiterSales[waiter]) waiterSales[waiter] = { total: 0, count: 0 };
              waiterSales[waiter].total += sale.total;
              waiterSales[waiter].count += 1;
          });
          
          const waiterData = Object.entries(waiterSales).map(([name, data]) => [
              name.toUpperCase(), 
              data.count.toString(), 
              `$${data.total.toFixed(2)}`
          ]);
          
          if (yPos > 250) { doc.addPage(); yPos = 20; }
          addText("DESGLOSE DE VENTAS POR PERSONAL", 12, 'bold');
          doc.autoTable({
              startY: yPos,
              head: [['Nombre / Rol', 'Pedidos', 'Total Vendido']],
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
          const items: Record<string, {qty: number, total: number}> = {};
          fullSalesReports.filter(r => r.type === 'sale').forEach(sale => {
              sale.order.forEach(item => {
                  if (!items[item.name]) items[item.name] = { qty: 0, total: 0 };
                  items[item.name].qty += item.quantity;
                  const modTotal = item.selectedModifiers.reduce((acc, m) => acc + m.price, 0);
                  items[item.name].total += (item.price + modTotal) * item.quantity;
              });
          });

          const itemData = Object.entries(items)
              .sort(([,a], [,b]) => b.qty - a.qty) 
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
                <h2 className="text-2xl font-bold">Arqueo de Caja</h2>
                <p className="text-gray-400 text-sm">
                    {step === 'count' ? 'Paso 1: Conteo de Dinero' : 'Paso 2: Generar Reporte y Cerrar'}
                </p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl font-bold">✕</button>
        </div>

        <div className="flex-grow overflow-y-auto p-6 space-y-6">
            
            {step === 'count' && (
                <>
                    <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                        <h3 className="font-bold text-blue-800 mb-3 border-b border-blue-200 pb-2">📊 Resumen del Sistema</h3>
                        <div className="grid grid-cols-3 gap-4 text-center">
                            <div>
                                <p className="text-xs text-gray-500 uppercase">Ventas Totales</p>
                                <p className="text-xl font-black text-gray-900">${systemTotalSales.toFixed(2)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 uppercase">Efectivo (Ventas)</p>
                                <p className="text-lg font-bold text-green-700">${systemCashSales.toFixed(2)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 uppercase">Otros (Tarjeta/Zelle)</p>
                                <p className="text-lg font-bold text-indigo-700">${systemCardSales.toFixed(2)}</p>
                            </div>
                        </div>
                    </div>

                    {cashInjectionsList.length > 0 && (
                        <div className="bg-emerald-50 border border-emerald-100 rounded-xl overflow-hidden">
                            <button onClick={() => setShowInjections(!showInjections)} className="w-full flex justify-between items-center p-3 text-left font-bold text-emerald-800 hover:bg-emerald-100 transition-colors">
                                <span>💵 Ingresos Extra / Cambio ({cashInjectionsList.length})</span>
                                <span className="text-xs bg-white px-2 py-1 rounded border border-emerald-200">{showInjections ? 'Ocultar' : 'Ver'}</span>
                            </button>
                            {showInjections && (
                                <div className="p-3 border-t border-emerald-200 bg-white max-h-40 overflow-y-auto">
                                    <table className="w-full text-sm">
                                        <tbody>
                                            {cashInjectionsList.map(inj => (
                                                <tr key={inj.id} className="border-b border-gray-50 last:border-0">
                                                    <td className="py-2 text-gray-800">{inj.description}</td>
                                                    <td className="py-2 font-bold text-emerald-600 text-right">+${inj.amount.toFixed(2)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {expensesList.length > 0 && (
                        <div className="bg-red-50 border border-red-100 rounded-xl overflow-hidden">
                            <button onClick={() => setShowExpenses(!showExpenses)} className="w-full flex justify-between items-center p-3 text-left font-bold text-red-800 hover:bg-red-100 transition-colors">
                                <span>📉 Detalle de Gastos ({expensesList.length})</span>
                                <span className="text-xs bg-white px-2 py-1 rounded border border-red-200">{showExpenses ? 'Ocultar' : 'Ver'}</span>
                            </button>
                            {showExpenses && (
                                <div className="p-3 border-t border-red-200 bg-white max-h-40 overflow-y-auto">
                                    <table className="w-full text-sm">
                                        <tbody>
                                            {expensesList.map(exp => (
                                                <tr key={exp.id} className="border-b border-gray-50 last:border-0">
                                                    <td className="py-2 text-gray-800">{exp.description}</td>
                                                    <td className="py-2 font-bold text-red-600 text-right">-${exp.amount.toFixed(2)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="space-y-4">
                        <h3 className="font-bold text-gray-800">💵 Flujo de Efectivo Físico</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Monto de Apertura (Base)</label>
                                <input type="number" value={openingBalance} onChange={e => setOpeningBalance(parseFloat(e.target.value) || 0)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-right font-mono" placeholder="0.00" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Efectivo Esperado</label>
                                <div className="w-full p-3 border border-gray-100 bg-gray-50 rounded-lg text-right font-mono font-bold text-gray-900">
                                    ${expectedCash.toFixed(2)}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="border-t pt-4">
                        <label className="block text-lg font-black text-gray-800 mb-2">💰 Efectivo Contado (Real)</label>
                        <input type="number" value={cashCounted || ''} onChange={e => setCashCounted(parseFloat(e.target.value) || 0)} className="w-full p-4 border-2 border-gray-800 rounded-xl focus:ring-4 focus:ring-blue-200 outline-none text-right font-mono text-3xl font-bold bg-white text-gray-900" placeholder="0.00" autoFocus />
                    </div>

                    <div className={`p-4 rounded-xl border-l-8 ${isBalanced ? 'bg-green-50 border-green-500' : (discrepancy > 0 ? 'bg-blue-50 border-blue-500' : 'bg-red-50 border-red-500')}`}>
                        <div className="flex justify-between items-center">
                            <span className="font-bold text-gray-700">Diferencia:</span>
                            <span className={`font-black text-2xl ${isBalanced ? 'text-green-700' : (discrepancy > 0 ? 'text-blue-700' : 'text-red-700')}`}>
                                {discrepancy > 0 ? '+' : ''}{discrepancy.toFixed(2)}
                            </span>
                        </div>
                    </div>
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
                    <button onClick={handleFinalConfirm} className="flex-1 py-3 font-bold text-white bg-green-600 rounded-xl hover:bg-green-700 shadow-lg">Generar PDF y Cerrar Caja</button>
                </>
            )}
        </div>
      </div>
    </div>
  );
};

export default CashReconciliationModal;