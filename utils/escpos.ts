import { Table, AppSettings, OrderItem, ModifierOption } from '../types';

interface PrintSettings extends AppSettings {
  businessName: string;
}

const formatLine = (left: string, right: string, width: number): string => {
  const spaceCount = width - left.length - right.length;
  return `${left}${' '.repeat(Math.max(0, spaceCount))}${right}\n`;
};

const formatModifier = (mod: ModifierOption) => {
  if (!mod.zone || mod.zone === 'whole') return mod.name;
  let label = mod.zone === 'left' ? "(1/2) IZQ" : "(1/2) DER";
  return `${label}: ${mod.name}`;
};

const getGroupedModifiersString = (modifiers: ModifierOption[]): string => {
  if (modifiers.length === 0) return '';
  const groups: Record<string, ModifierOption[]> = {};
  modifiers.forEach(m => {
    const title = m.groupTitle || 'Extras';
    if (!groups[title]) groups[title] = [];
    groups[title].push(m);
  });
  let res = '';
  Object.entries(groups).forEach(([title, mods]) => {
    const showTitle = title.toLowerCase().includes('burger') || title.toLowerCase().includes('proteína') || title.toLowerCase().includes('masa');
    if (showTitle) {
      res += `  > [${title.toUpperCase()}]\n`;
    }
    mods.forEach(mod => {
      res += `    + ${formatModifier(mod)}\n`;
    });
  });
  return res;
};

export const generateEscPosCommands = (table: Table, settings: PrintSettings, waiterName: string, printType: 'ORIGINAL' | 'COPIA'): string => {
  const paperWidth = settings.printerPaperWidth === '80mm' ? 48 : 32;
  const divider = '-'.repeat(paperWidth) + '\n';
  let commands = '';
  commands += '\x1B\x40';
  commands += '\x1B\x61\x31';
  if (printType === 'COPIA') {
    commands += '\x1B\x21\x11';
    commands += `--- COPIA ---\n\n`;
  } else {
    commands += '\x1B\x21\x11';
    commands += `${settings.businessName}\n`;
  }
  commands += '\x1B\x21\x00';
  commands += `Comanda de Cocina - ${printType}\n\n`;
  commands += '\x1B\x61\x30';
  const now = new Date();
  const dateStr = now.toLocaleDateString('es-ES');
  const timeStr = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const orderIdentifier = table.orderType === 'para llevar' ? `Pedido #${table.number}` : `Mesa: ${table.number}`;
  commands += formatLine(orderIdentifier, `${dateStr} ${timeStr}`, paperWidth);
  if (table.orderCode) commands += `Codigo: ${table.orderCode}\n`;
  commands += `Mesonero: ${waiterName}\n`;
  if (table.customerName) commands += `Cliente: ${table.customerName}\n`;
  commands += divider;
  table.order.filter(item => item.status !== 'cancelled').forEach(item => {
    commands += `\x1B\x21\x08`;
    commands += `${item.quantity}x ${item.name}\n`;
    commands += '\x1B\x21\x00';
    commands += getGroupedModifiersString(item.selectedModifiers);
  });
  commands += divider;
  if (table.observations?.trim()) {
    commands += 'OBSERVACIONES:\n';
    commands += `${table.observations.trim()}\n`;
    commands += divider;
  }
  commands += '\n';
  commands += '\x1D\x56\x41\x03';
  return commands;
};

export const generateKitchenOrderCommands = (
  table: Table,
  settings: PrintSettings,
  waiterName: string,
  actionType: string,
  itemsToPrint: OrderItem[],
  oldItem?: OrderItem
): string => {
  const paperWidth = settings.printerPaperWidth === '80mm' ? 48 : 32;
  const divider = '-'.repeat(paperWidth) + '\n';
  let commands = '';
  commands += '\x1B\x40';
  commands += '\x1B\x61\x31';
  if (actionType === 'Modificación') {
    commands += '\x1B\x21\x30';
    commands += `⚠️ CAMBIO ⚠️\n`;
    commands += `MODIFICACIÓN\n\n`;
  } else if (actionType === 'ADICIONAL') {
    commands += '\x1B\x21\x30';
    commands += `⚠️ ADICIONAL ⚠️\n`;
    commands += `AÑADIDO A ORDEN\n\n`;
  } else if (actionType === 'COPIA') {
    commands += '\x1B\x21\x30';
    commands += `*** COPIA ***\n`;
    commands += `NO PREPARAR - REIMPRESIÓN\n\n`;
  } else {
    commands += '\x1B\x21\x11';
    commands += `--- ${actionType.toUpperCase()} ---\n\n`;
  }
  commands += '\x1B\x21\x00';
  commands += `${settings.businessName}\n\n`;
  commands += '\x1B\x61\x30';
  const now = new Date();
  const dateStr = now.toLocaleDateString('es-ES');
  const timeStr = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const orderIdentifier = table.orderType === 'para llevar' ? `Pedido #${table.number}` : `Mesa: ${table.number}`;
  commands += formatLine(orderIdentifier, `${dateStr} ${timeStr}`, paperWidth);
  if (table.orderCode) commands += `Codigo: ${table.orderCode}\n`;
  commands += `Mesonero: ${waiterName}\n`;
  if (table.customerName) commands += `Cliente: ${table.customerName}\n`;
  commands += divider;
  if (actionType === 'Modificación' && oldItem && itemsToPrint.length > 0) {
    const newItem = itemsToPrint[0];
    commands += '\x1B\x61\x31';
    commands += `*** ANTERIOR (NO HACER) ***\n`;
    commands += '\x1B\x61\x30';
    commands += `\x1B\x21\x00`;
    commands += `(X) ${oldItem.quantity}x ${oldItem.name}\n`;
    commands += getGroupedModifiersString(oldItem.selectedModifiers);
    commands += '\n';
    commands += divider;
    commands += '\x1B\x61\x31';
    commands += `*** NUEVO (PREPARAR) ***\n`;
    commands += '\x1B\x61\x30';
    commands += `\x1B\x21\x08`;
    commands += `(OK) ${newItem.quantity}x ${newItem.name}\n`;
    commands += `\x1B\x21\x00`;
    commands += getGroupedModifiersString(newItem.selectedModifiers);
  } else {
    itemsToPrint.forEach(item => {
      commands += `\x1B\x21\x08`;
      commands += `${item.quantity}x ${item.name}\n`;
      commands += '\x1B\x21\x00';
      commands += getGroupedModifiersString(item.selectedModifiers);
    });
  }
  commands += divider;
  if (table.observations?.trim()) {
    commands += 'OBSERVACIONES:\n';
    commands += `${table.observations.trim()}\n`;
    commands += divider;
  }

  if (actionType === 'COPIA') {
    commands += '\x1B\x21\x11'; // Double Height
    commands += '\x1B\x61\x31'; // Center
    commands += '*** REIMPRESION ***\n';
    commands += 'NO VALIDO PARA COCINA\n';
  }
  commands += '\n';
  commands += '\x1D\x56\x41\x03';
  return commands;
};

export const generateDeliveryGuideCommands = (table: Table, settings: PrintSettings): string => {
  const paperWidth = settings.printerPaperWidth === '80mm' ? 48 : 32;
  const divider = '-'.repeat(paperWidth) + '\n';
  const bigDivider = '='.repeat(paperWidth) + '\n';

  const activeItems = table.order.filter(item => item.status !== 'cancelled');
  let subtotal = activeItems.reduce((acc, item) => {
    const mods = item.selectedModifiers.reduce((m, o) => m + o.price, 0);
    return acc + (item.price + mods) * item.quantity;
  }, 0);
  const deliveryFee = table.deliveryFee || 0;
  const total = subtotal + deliveryFee;
  const paid = table.paidAmount || 0;
  const pending = Math.max(0, total - paid);

  // Initialize: Reset, Align Center, Bold On
  let commands = '\x1B\x40\x1B\x61\x31\x1B\x21\x08';
  commands += `GUIA DE DESPACHO\n`;
  commands += `\x1B\x21\x00${settings.businessName}\n`;
  commands += `Ticket: #${table.orderCode || table.number}\n`;
  commands += `\x1B\x61\x30${bigDivider}`; // Align Left

  commands += `CLIENTE: ${table.customerName || 'N/A'}\n`;
  commands += `TEL: ${table.customerPhone || 'N/A'}\n`;
  commands += `DIR: ${table.deliveryAddress || 'N/A'}\n`;
  commands += divider;

  commands += `\x1B\x21\x08DETALLE DEL PEDIDO:\n\x1B\x21\x00`;

  activeItems.forEach(item => {
    const itemUnitPrice = (item.price + item.selectedModifiers.reduce((a, m) => a + m.price, 0));
    const itemTotal = itemUnitPrice * item.quantity;

    // Header for the item: "2x BURGER $40.00"
    const qtyName = `${item.quantity}x ${item.name}`;
    const priceStr = `$${itemTotal.toFixed(2)}`;

    // Calculate spaces for alignment
    const spaceLen = Math.max(1, paperWidth - qtyName.length - priceStr.length);
    commands += `${qtyName}${' '.repeat(spaceLen)}${priceStr}\n`;

    // Modifiers/Ingredients
    if (item.selectedModifiers.length > 0) {
      const modsStr = item.selectedModifiers.map(m => m.name).join(', ');
      // Simple wrap
      let remaining = modsStr;
      while (remaining.length > 0) {
        let chunkLen = paperWidth - 4;
        let chunk = remaining.substring(0, chunkLen);
        remaining = remaining.substring(chunkLen);
        commands += `  - ${chunk}\n`;
      }
    }
  });

  commands += divider;

  // Totals
  const subLabel = "SUBTOTAL:";
  const subVal = `$${subtotal.toFixed(2)}`;
  commands += `${subLabel}${' '.repeat(Math.max(1, paperWidth - subLabel.length - subVal.length))}${subVal}\n`;

  const delLabel = "DELIVERY:";
  const delVal = `$${deliveryFee.toFixed(2)}`;
  commands += `${delLabel}${' '.repeat(Math.max(1, paperWidth - delLabel.length - delVal.length))}${delVal}\n`;

  if (table.globalDiscount && table.globalDiscount > 0) {
    const discLabel = `DESCUENTO (${table.globalDiscount}${table.globalDiscountType === 'percentage' ? '%' : '$'}):`;
    let discVal = 0;
    if (table.globalDiscountType === 'percentage') {
      discVal = subtotal * (table.globalDiscount / 100);
    } else {
      discVal = table.globalDiscount;
    }
    const discStr = `-$${discVal.toFixed(2)}`;
    commands += `${discLabel}${' '.repeat(Math.max(1, paperWidth - discLabel.length - discStr.length))}${discStr}\n`;
    subtotal -= discVal;
  }

  const taxRate = settings.taxRate || 0;
  const enableTaxes = (table as any).enableTaxes ?? settings.enableTaxes;
  if (enableTaxes && taxRate > 0) {
    const taxAmount = subtotal * (taxRate / 100);
    const taxLabel = `IVA (${taxRate}%):`;
    const taxStr = `+$${taxAmount.toFixed(2)}`;
    commands += `${taxLabel}${' '.repeat(Math.max(1, paperWidth - taxLabel.length - taxStr.length))}${taxStr}\n`;
    // We don't modify subtotal here as it's used for total calculation below
  }

  if (paid > 0) {
    const pLabel = `ABONADO:`;
    const pVal = `-$${paid.toFixed(2)}`;
    commands += `${pLabel}${' '.repeat(Math.max(1, paperWidth - pLabel.length - pVal.length))}${pVal}\n`;
  }

  commands += bigDivider;

  if (pending > 0.05) {
    commands += `\x1B\x61\x31\x1B\x21\x30SALDO A COBRAR:\n`; // Center, Double H/W
    commands += `$${pending.toFixed(2)}\n`;
    if (settings.exchangeRateBCV) {
      commands += `\x1B\x21\x00(Ref. Bs: ${(pending * settings.exchangeRateBCV).toFixed(2)})\n`;
    }
  } else {
    commands += `\x1B\x61\x31\x1B\x21\x11*** TOTALMENTE PAGADO ***\n`;
  }

  commands += `\x1B\x61\x30\n__________________________\nFirma de Recibido\n\x1D\x56\x41\x03`; // Cut
  return commands;
};

export const generateReceiptCommands = (table: Table, settings: PrintSettings, waiterName: string, paymentDetails?: { amount: number, method: string, reference?: string, tipAmount?: number }): string => {
  const paperWidth = settings.printerPaperWidth === '80mm' ? 48 : 32;
  const divider = '-'.repeat(paperWidth) + '\n';
  const bigDivider = '='.repeat(paperWidth) + '\n';

  let commands = '\x1B\x40\x1B\x61\x31\x1B\x21\x11'; // Reset, Center, Double Height
  commands += `${settings.businessName}\n`;
  commands += `\x1B\x21\x00RECIBO DE PAGO\n`;
  commands += `Ticket: #${table.orderCode || table.number}\n`;
  commands += `\x1B\x61\x30${divider}`; // Align Left

  const now = new Date();
  const dateStr = `Fecha: ${now.toLocaleDateString()}`;
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  commands += `${dateStr}${' '.repeat(Math.max(1, paperWidth - dateStr.length - timeStr.length))}${timeStr}\n`;

  commands += `Atendido por: ${waiterName}\n`;
  if (table.customerName) commands += `Cliente: ${table.customerName}\n`;
  commands += bigDivider;

  const activeItems = table.order.filter(item => item.status !== 'cancelled');
  let subtotal = 0;

  activeItems.forEach(item => {
    const itemUnitPrice = (item.price + item.selectedModifiers.reduce((a, m) => a + m.price, 0));
    const itemTotal = itemUnitPrice * item.quantity;
    subtotal += itemTotal;

    const qtyName = `${item.quantity}x ${item.name.substring(0, paperWidth - 12)}`;
    const priceStr = `$${itemTotal.toFixed(2)}`;
    const spaces = Math.max(1, paperWidth - qtyName.length - priceStr.length);

    commands += `${qtyName}${' '.repeat(spaces)}${priceStr}\n`;

    if (item.selectedModifiers.length > 0) {
      const modsStr = item.selectedModifiers.map(m => m.name).join(', ');
      let remaining = modsStr;
      while (remaining.length > 0) {
        let chunkLen = paperWidth - 4;
        let chunk = remaining.substring(0, chunkLen);
        remaining = remaining.substring(chunkLen);
        commands += `  - ${chunk}\n`;
      }
    }
  });

  const deliveryFee = table.deliveryFee || 0;
  const total = subtotal + deliveryFee;

  commands += divider;

  const subLabel = "SUBTOTAL:";
  const subVal = `$${subtotal.toFixed(2)}`;
  commands += `${subLabel}${' '.repeat(Math.max(1, paperWidth - subLabel.length - subVal.length))}${subVal}\n`;

  if (deliveryFee > 0) {
    const delLabel = "DELIVERY:";
    const delVal = `$${deliveryFee.toFixed(2)}`;
    commands += `${delLabel}${' '.repeat(Math.max(1, paperWidth - delLabel.length - delVal.length))}${delVal}\n`;
  }

  let taxAmountStored = 0;
  if (table.globalDiscount && table.globalDiscount > 0) {
    const discLabel = `DESCUENTO (${table.globalDiscount}${table.globalDiscountType === 'percentage' ? '%' : '$'}):`;
    let discVal = 0;
    if (table.globalDiscountType === 'percentage') {
      discVal = subtotal * (table.globalDiscount / 100);
    } else {
      discVal = table.globalDiscount;
    }
    const discStr = `-$${discVal.toFixed(2)}`;
    commands += `${discLabel}${' '.repeat(Math.max(1, paperWidth - discLabel.length - discStr.length))}${discStr}\n`;
    subtotal -= discVal;
  }

  const taxRate = settings.taxRate || 0;
  const enableTaxes = (table as any).enableTaxes ?? settings.enableTaxes;
  if (enableTaxes && taxRate > 0) {
    const taxAmount = subtotal * (taxRate / 100);
    taxAmountStored = taxAmount;
    const taxLabel = `IVA (${taxRate}%):`;
    const taxStr = `+$${taxAmount.toFixed(2)}`;
    commands += `${taxLabel}${' '.repeat(Math.max(1, paperWidth - taxLabel.length - taxStr.length))}${taxStr}\n`;
  }

  const currentTip = paymentDetails?.tipAmount || 0;
  if (currentTip > 0) {
    const tipLabel = "PROPINA:";
    const tipVal = `$${currentTip.toFixed(2)}`;
    commands += `${tipLabel}${' '.repeat(Math.max(1, paperWidth - tipLabel.length - tipVal.length))}${tipVal}\n`;
  }

  const grandTotal = subtotal + deliveryFee + taxAmountStored + currentTip;

  commands += bigDivider;
  commands += `\x1B\x21\x30`; // Double W/H for Total
  commands += `TOTAL: $${grandTotal.toFixed(2)}\n`;
  commands += `\x1B\x21\x00`; // Reset text

  if (settings.exchangeRateBCV) {
    const label = `${settings.rateALabel || 'BCV'}:`;
    const val = `${(grandTotal * settings.exchangeRateBCV).toFixed(2)} Bs`;
    commands += `${label}${' '.repeat(Math.max(1, paperWidth - label.length - val.length))}${val}\n`;
  }

  if (settings.exchangeRateParallel) {
    const label = `${settings.rateBLabel || 'Tasa B'}:`;
    const val = `${(grandTotal * settings.exchangeRateParallel).toFixed(2)} Bs`;
    commands += `${label}${' '.repeat(Math.max(1, paperWidth - label.length - val.length))}${val}\n`;
  }

  commands += divider;
  commands += `DETALLE DE PAGO:\n`;

  if (paymentDetails?.method) {
    commands += `METODO: ${paymentDetails.method.toUpperCase()}\n`;
  }
  if (paymentDetails?.reference) {
    commands += `REF: ${paymentDetails.reference}\n`;
  }

  const paidLabel = `PAGADO:`;
  const totalPaid = (table.paidAmount || 0) + (paymentDetails?.amount || 0) + (paymentDetails?.tipAmount || 0);
  const paidVal = `$${totalPaid.toFixed(2)}`;
  commands += `${paidLabel}${' '.repeat(Math.max(1, paperWidth - paidLabel.length - paidVal.length))}${paidVal}\n`;

  const pending = Math.max(0, grandTotal - totalPaid);
  if (pending > 0.05) {
    const pendLabel = "PENDIENTE:";
    const pendVal = `$${pending.toFixed(2)}`;
    commands += `${pendLabel}${' '.repeat(Math.max(1, paperWidth - pendLabel.length - pendVal.length))}${pendVal}\n`;
  } else {
    commands += `\n\x1B\x61\x31*** PAGADO ***\x1B\x61\x30\n`;
  }

  commands += `\n\n\x1B\x61\x31Gracias por su compra!\n\x1D\x56\x41\x03`;
  return commands;
};

export const generateClosureCommands = (
  data: {
    isShiftClosing: boolean,
    openingBalance: number,
    systemTotalSales: number,
    systemCashSales: number,
    systemTipsTotal: number,
    systemExpensesTotal: number,
    systemAddedCash: number,
    systemDiscountsTotal?: number,
    systemTaxTotal?: number,
    cashCounted: number,
    discrepancy: number,
    waiterName: string
  },
  settings: AppSettings & { businessName: string }
): string => {
  const paperWidth = settings.printerPaperWidth === '80mm' ? 48 : 32;
  const divider = '-'.repeat(paperWidth) + '\n';
  const bigDivider = '='.repeat(paperWidth) + '\n';

  let commands = '\x1B\x40\x1B\x61\x31\x1B\x21\x08'; // Reset, Center, Bold
  commands += `REPORTE DE CIERRE\n`;
  commands += `\x1B\x21\x11${data.isShiftClosing ? 'DE TURNO' : 'DE CAJA'}\n`;
  commands += `\x1B\x21\x00${settings.businessName}\n`;
  commands += divider;

  const now = new Date();
  commands += `Fecha: ${now.toLocaleDateString()}\n`;
  commands += `Hora: ${now.toLocaleTimeString()}\n`;
  commands += `Usuario: ${data.waiterName}\n`;
  commands += bigDivider;

  commands += '\x1B\x61\x30'; // Align Left
  commands += formatLine('BASE INICIAL:', `$${data.openingBalance.toFixed(2)}`, paperWidth);
  commands += formatLine('VENTAS TOTALES:', `$${data.systemTotalSales.toFixed(2)}`, paperWidth);
  commands += formatLine('  - EFECTIVO:', `$${data.systemCashSales.toFixed(2)}`, paperWidth);
  commands += formatLine('PROPINAS:', `$${data.systemTipsTotal.toFixed(2)}`, paperWidth);
  commands += formatLine('INGRESOS EXTRA:', `+$${data.systemAddedCash.toFixed(2)}`, paperWidth);
  if (data.systemDiscountsTotal && data.systemDiscountsTotal > 0) {
    commands += formatLine('DESCUENTOS:', `-$${data.systemDiscountsTotal.toFixed(2)}`, paperWidth);
  }
  if (data.systemTaxTotal && data.systemTaxTotal > 0) {
    commands += formatLine('IVA RECAUDADO:', `+$${data.systemTaxTotal.toFixed(2)}`, paperWidth);
  }
  commands += formatLine('GASTOS:', `-$${data.systemExpensesTotal.toFixed(2)}`, paperWidth);
  commands += divider;

  const expected = data.openingBalance + data.systemCashSales + data.systemAddedCash - data.systemExpensesTotal;
  commands += formatLine('ESP. EN CAJA:', `$${expected.toFixed(2)}`, paperWidth);
  commands += formatLine('REAL CONTADO:', `$${data.cashCounted.toFixed(2)}`, paperWidth);
  commands += bigDivider;

  commands += '\x1B\x61\x31\x1B\x21\x11'; // Center, Double height
  commands += `DIFERENCIA: $${data.discrepancy.toFixed(2)}\n`;
  commands += '\x1B\x21\x00'; // Reset

  if (Math.abs(data.discrepancy) < 0.1) {
    commands += `*** CUADRADO ***\n`;
  } else {
    commands += `*** DESCUADRE ***\n`;
  }

  commands += `\n\n__________________________\nFirma Responsable\n`;
  commands += `\x1D\x56\x41\x03`; // Cut
  return commands;
};