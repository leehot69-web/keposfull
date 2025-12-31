
import React from 'react';
import { DailyClosure } from '../types';

interface ClosureHistoryModalProps {
  onClose: () => void;
  closureHistory: DailyClosure[];
}

const ClosureHistoryModal: React.FC<ClosureHistoryModalProps> = ({ onClose, closureHistory }) => {
  
  const generatePDF = (closure: DailyClosure) => {
      const w = window as any;
      if (!w.jspdf || !w.jspdf.jsPDF) {
          alert("Error: Librería PDF no cargada.");
          return;
      }

      const { jsPDF } = w.jspdf;
      const doc = new jsPDF();
      let yPos = 20;

      const addText = (text: string, size = 10, style = 'normal', align = 'left') => {
          doc.setFontSize(size);
          doc.setFont('helvetica', style);
          doc.text(text, align === 'center' ? 105 : 14, yPos, { align: align });
          yPos += size / 2 + 2;
      };

      // Header Histórico
      addText("HISTÓRICO DE CIERRE DE CAJA", 16, 'bold', 'center');
      addText(`Fecha del Cierre: ${closure.dateLabel}`, 12, 'normal', 'center');
      addText(`Reimpresión: ${new Date().toLocaleDateString()}`, 10, 'italic', 'center');
      yPos += 10;

      // Recuperar datos del objeto guardado
      const rec = closure.reconciliation || {
          openingBalance: 0,
          totalSystemSales: closure.totalSales,
          cashSales: 0,
          cardSales: 0,
          addedCash: 0,
          expenses: 0,
          cashCounted: 0,
          discrepancy: 0
      };

      // 1. RESUMEN
      addText("RESUMEN FINANCIERO REGISTRADO", 12, 'bold');
      const summaryData = [
          ["Concepto", "Monto"],
          ["Base Inicial", `$${rec.openingBalance.toFixed(2)}`],
          ["Ventas Totales", `$${rec.totalSystemSales.toFixed(2)}`],
          [" - Efectivo", `$${rec.cashSales.toFixed(2)}`],
          [" - Otros (Tarjeta/Zelle)", `$${rec.cardSales.toFixed(2)}`],
          ["Ingresos Extra", `+$${rec.addedCash.toFixed(2)}`],
          ["Gastos Operativos", `-$${rec.expenses.toFixed(2)}`],
          ["Efectivo Contado", `$${rec.cashCounted.toFixed(2)}`],
          ["Diferencia", `$${rec.discrepancy.toFixed(2)}`]
      ];
      
      doc.autoTable({
          startY: yPos,
          head: [summaryData[0]],
          body: summaryData.slice(1),
          theme: 'grid',
          headStyles: { fillColor: [60, 60, 60] }
      });
      yPos = (doc as any).lastAutoTable.finalY + 10;

      // 2. VENTAS
      addText(`DETALLE DE VENTAS (${closure.salesCount} Tickets)`, 12, 'bold');
      // Reconstruir resumen de items desde el historial guardado
      const items: Record<string, {qty: number, total: number}> = {};
      closure.salesReports.filter(r => r.type === 'sale').forEach(sale => {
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

      doc.autoTable({
          startY: yPos,
          head: [['Producto', 'Cant.', 'Total']],
          body: itemData,
          theme: 'striped'
      });
      
      // Guardar
      doc.save(`Historial_Cierre_${closure.dateLabel.replace(/\//g, '-')}.pdf`);
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[150] p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-slideUp" onClick={e => e.stopPropagation()}>
        
        <div className="bg-gray-900 p-6 flex justify-between items-center text-white shrink-0">
            <div>
                <h2 className="text-2xl font-black uppercase tracking-tighter">Historial de Cierres</h2>
                <p className="text-gray-400 text-sm font-bold mt-1">Registros de los últimos días</p>
            </div>
            <button onClick={onClose} className="bg-gray-800 hover:bg-gray-700 text-white p-2 rounded-full transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
        </div>

        <div className="flex-grow overflow-y-auto p-6 bg-gray-50">
            {closureHistory.length === 0 ? (
                <div className="text-center py-20 opacity-50">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-24 w-24 mx-auto mb-4 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    <p className="text-xl font-bold text-gray-400">No hay cierres registrados aún.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {closureHistory.map((closure) => {
                        const rec = closure.reconciliation;
                        const date = new Date(closure.timestamp).toLocaleDateString() + ' ' + new Date(closure.timestamp).toLocaleTimeString();
                        
                        return (
                            <div key={closure.id} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col sm:flex-row justify-between items-center gap-4 hover:shadow-md transition-shadow">
                                <div className="flex items-center gap-4 w-full sm:w-auto">
                                    <div className="bg-blue-50 p-3 rounded-xl">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                    </div>
                                    <div>
                                        <h3 className="font-black text-gray-900 text-lg">{closure.dateLabel}</h3>
                                        <p className="text-xs text-gray-500 font-bold">{date}</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-8 w-full sm:w-auto justify-between sm:justify-end">
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Venta Total</p>
                                        <p className="text-xl font-black text-gray-800">${closure.totalSales.toFixed(2)}</p>
                                    </div>
                                    
                                    {rec && (
                                        <div className="text-right hidden sm:block">
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Diferencia</p>
                                            <p className={`text-xl font-black ${rec.discrepancy === 0 ? 'text-green-500' : 'text-red-500'}`}>
                                                {rec.discrepancy > 0 ? '+' : ''}{rec.discrepancy.toFixed(2)}
                                            </p>
                                        </div>
                                    )}

                                    <button 
                                        onClick={() => generatePDF(closure)}
                                        className="bg-gray-900 hover:bg-black text-white px-5 py-3 rounded-xl font-bold text-xs uppercase tracking-wide shadow-lg active:scale-95 transition-all flex items-center gap-2"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                                        PDF
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default ClosureHistoryModal;
