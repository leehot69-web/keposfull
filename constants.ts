
import { MenuCategory, ModifierGroup, ModifierOption, StoreProfile } from './types';

export const TOGO_ORDER_START_NUMBER = 101;
export const DELIVERY_STANDARD_RATE_PER_KM = 1.00;

const PIZZA_SIZES = [
  { name: "Pequeña", price: 8.00 },
  { name: "Mediana", price: 12.00 },
  { name: "Grande", price: 14.00 },
  { name: "Extragrande", price: 16.00 }
];

// --- LISTAS DE PROTEÍNAS ---
const STANDARD_PROTEINS: ModifierOption[] = [
  { name: "Carne", price: 0 },
  { name: "Pollo", price: 0 },
  { name: "Lomito", price: 0 },
  { name: "Chuleta Ahumada", price: 0 },
  { name: "Lomo de Cerdo", price: 0 }
];

const PREMIUM_PROTEINS: ModifierOption[] = [
  ...STANDARD_PROTEINS,
  { name: "Pollo Crispy", price: 0 }
];

const PANES_PROTEINS: ModifierOption[] = [
  { name: "Carne", price: 0 },
  { name: "Pollo", price: 0 },
  { name: "Lomito", price: 0 }
];

const PERSONALIZA_OPTIONS: ModifierOption[] = [
  { name: "Sin Salsas", price: 0 },
  { name: "Sin Vegetales", price: 0 },
  { name: "Sin Cebolla", price: 0 },
  { name: "Sin Tomate", price: 0 },
  { name: "Sin Lechuga", price: 0 },
  { name: "Sin Repollo", price: 0 },
  { name: "Con Mayonesa", price: 0 },
  { name: "Sin Mostaza", price: 0 },
  { name: "Extra Salsa Roja", price: 0 },
  { name: "Sin Tocineta", price: 0 },
  { name: "Sin Jamón", price: 0 }
];

// --- INGREDIENTES PIZZA ---
const PIZZA_TOPPINGS: ModifierOption[] = [
  { name: "Cebolla", price: 1.00 },
  { name: "Pimentón", price: 1.00 },
  { name: "Tomate en rodajas", price: 1.00 },
  { name: "Jamón", price: 2.00 },
  { name: "Pepperoni", price: 2.00 },
  { name: "Maíz", price: 2.00 },
  { name: "Queso Amarillo", price: 2.00 },
  { name: "Champiñones", price: 2.00 },
  { name: "Aceitunas Negras", price: 2.00 },
  { name: "Tocineta", price: 3.00 },
  { name: "Pollo al Grill", price: 3.00 },
  { name: "Queso Parmesano", price: 3.00 },
  { name: "Queso Pecorino", price: 3.00 },
  { name: "Queso Azul", price: 3.00 }
];

// Helper para crear pares de grupos (Proteina + Personaliza) para combos
const createComboGroups = (count: number): ModifierGroup[] => {
  const groups: ModifierGroup[] = [];
  for (let i = 1; i <= count; i++) {
    groups.push({
      title: `Proteína Burger ${i}`,
      selectionType: 'multiple',
      minSelection: 1,
      maxSelection: 4,
      options: PREMIUM_PROTEINS,
      pricingStrategy: 'smart',
      smartPrice: 3.00
    });
    groups.push({
      title: `Personaliza B${i}`,
      selectionType: 'multiple',
      minSelection: 0,
      maxSelection: 15,
      options: PERSONALIZA_OPTIONS
    });
  }
  return groups;
};

export const MARGARITA_MODIFIERS: ModifierGroup[] = [
  {
    title: "Proteína (1 Incluida)",
    selectionType: 'multiple',
    minSelection: 1,
    maxSelection: 5,
    options: STANDARD_PROTEINS,
    pricingStrategy: 'smart',
    smartPrice: 3.00
  },
  {
    title: "Proteínas (2 Incluidas)",
    selectionType: 'multiple',
    minSelection: 2,
    maxSelection: 5,
    options: STANDARD_PROTEINS,
    pricingStrategy: 'smart',
    smartPrice: 3.00
  },
  {
    title: "Proteína Pan (1 Incl.)",
    selectionType: 'multiple',
    minSelection: 1,
    maxSelection: 3,
    options: PANES_PROTEINS,
    pricingStrategy: 'smart',
    smartPrice: 3.00
  },
  {
    title: "Personaliza (Opcional)",
    selectionType: 'multiple',
    minSelection: 0,
    maxSelection: 15,
    options: PERSONALIZA_OPTIONS
  },
  // Grupos para Combos (Individualizados)
  ...createComboGroups(4),
  // Grupos Pizza
  {
    title: "Masa",
    selectionType: 'single',
    minSelection: 1,
    maxSelection: 1,
    options: [{ name: "Masa Tradicional", price: 0 }, { name: "Borde de Queso", price: 3.00 }]
  },
  {
    title: "Toppings Pizza",
    selectionType: 'pizza_toppings',
    minSelection: 0,
    maxSelection: 12,
    options: PIZZA_TOPPINGS
  }
];

const SENCILLO_GR = ["Proteína (1 Incluida)", "Personaliza (Opcional)"];
const MIXTO_GR = ["Proteínas (2 Incluidas)", "Personaliza (Opcional)"];
const PAN_GR = ["Proteína Pan (1 Incl.)", "Personaliza (Opcional)"];
const COMBO_X2_GR = ["Proteína Burger 1", "Personaliza B1", "Proteína Burger 2", "Personaliza B2"];
const COMBO_X4_GR = [
  "Proteína Burger 1", "Personaliza B1",
  "Proteína Burger 2", "Personaliza B2",
  "Proteína Burger 3", "Personaliza B3",
  "Proteína Burger 4", "Personaliza B4"
];


export const MARGARITA_MENU_DATA: MenuCategory[] = [
  {
    title: '🍔 HAMBURGUESAS',
    items: [
      { name: 'Whopper Sencilla', price: 5.00, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/KBklJiX.jpg' },
      { name: 'Whopper Especial', price: 7.00, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/vJKyU8F.jpg' },
      { name: 'Whopper Mixta', price: 8.50, available: true, modifierGroupTitles: MIXTO_GR, image: 'https://i.imgur.com/QWcHpXj.jpg' },
      { name: 'Extra Whopper', price: 9.00, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/4K89OPT.jpg' },
      { name: 'Whopper Americana', price: 9.50, available: true, modifierGroupTitles: MIXTO_GR, image: 'https://i.imgur.com/E2kD3j8.jpg' },
      { name: 'Tequeburguer', price: 10.00, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/FCPYKYr.jpg' }
    ]
  },
  {
    title: '🍕 PIZZAS',
    items: [
      { name: 'Pizza Margarita', price: 8.00, available: true, sizes: PIZZA_SIZES, modifierGroupTitles: ["Masa", "Toppings Pizza"], image: 'https://i.imgur.com/U0CgHI3.jpg' },
      { name: 'Pizza Pepperoni', price: 10.00, available: true, sizes: PIZZA_SIZES, modifierGroupTitles: ["Masa", "Toppings Pizza"], image: 'https://i.imgur.com/B1lE7ih.jpg' },
      { name: 'Pizza Bianca', price: 12.00, available: true, sizes: PIZZA_SIZES, modifierGroupTitles: ["Masa", "Toppings Pizza"], image: 'https://i.imgur.com/U0CgHI3.jpg' },
      { name: 'Pizza 4 Quesos', price: 14.00, available: true, sizes: PIZZA_SIZES, modifierGroupTitles: ["Masa", "Toppings Pizza"], image: 'https://i.imgur.com/U0CgHI3.jpg' }
    ]
  },
  {
    title: '🫓 AREPAS Y PATACONES',
    items: [
      { name: 'Arepa Especial', price: 4.50, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/h8rDx8G.jpg' },
      { name: 'Arepa Mixta', price: 6.00, available: true, modifierGroupTitles: MIXTO_GR, image: 'https://i.imgur.com/RtMrVjL.jpg' },
      { name: 'Mini Patacón', price: 3.50, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/z4fYoEk.jpg' },
      { name: 'Patacón Especial', price: 6.00, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/z4fYoEk.jpg' },
      { name: 'Patacón Mixto', price: 8.00, available: true, modifierGroupTitles: MIXTO_GR, image: 'https://i.imgur.com/z4fYoEk.jpg' }
    ]
  },
  {
    title: '🌭 PANES Y PERROS CALIENTES',
    items: [
      { name: 'Perros Calientes', price: 2.00, available: true, modifierGroupTitles: ["Personaliza (Opcional)"], image: 'https://i.imgur.com/en5QIeX.jpeg' },
      { name: 'Salchiqueso', price: 3.50, available: true, modifierGroupTitles: ["Personaliza (Opcional)"], image: 'https://i.imgur.com/en5QIeX.jpeg' },
      { name: 'Panes con Proteína', price: 6.00, available: true, modifierGroupTitles: PAN_GR, image: 'https://i.imgur.com/PnoA7y0.jpg' },
      { name: 'Pan Granjero', price: 7.00, available: true, modifierGroupTitles: PAN_GR, image: 'https://i.imgur.com/v7bepeU.jpg' }
    ]
  },
  {
    title: '🍟 PLATOS FUERTES ADICIONALES',
    items: [
      { name: 'Cabimera Especial', price: 8.50, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/YHwAn45.jpg' },
      { name: 'Cabimera Mixta', price: 10.50, available: true, modifierGroupTitles: MIXTO_GR, image: 'https://i.imgur.com/YHwAn45.jpg' },
      { name: 'Salchipapa Especial', price: 6.00, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/9FkLE3N.jpg' },
      { name: 'Salchipapa Mixta', price: 8.00, available: true, modifierGroupTitles: MIXTO_GR, image: 'https://i.imgur.com/YMkZKHK.jpg' },
      { name: 'Taco Especial', price: 5.50, available: true, modifierGroupTitles: SENCILLO_GR, image: 'https://i.imgur.com/TYdAitO.jpg' },
      { name: 'Tacos Mixtos', price: 7.50, available: true, modifierGroupTitles: MIXTO_GR, image: 'https://i.imgur.com/TYdAitO.jpg' }
    ]
  },
  {
    title: '🎁 COMBOS',
    items: [
      { name: 'Combo x2 Whopper + Papas', price: 12.00, available: true, modifierGroupTitles: COMBO_X2_GR, image: 'https://i.imgur.com/E2kD3j8.jpg' },
      { name: 'Combo x4 Whopper (Varios)', price: 22.00, available: true, modifierGroupTitles: COMBO_X4_GR, image: 'https://i.imgur.com/9mw9ivS.jpg' }
    ]
  },
  {
    title: '🥤 BEBIDAS Y EXTRAS',
    items: [
      { name: 'Servicio de Papas', price: 3.00, available: true, image: 'https://i.imgur.com/5RAyNve.jpg' },
      { name: 'Tequeños', price: 4.50, available: true, image: 'https://i.imgur.com/VhXOqRJ.jpg' },
      { name: 'Coca-Cola', price: 2.00, available: true, image: 'https://i.imgur.com/EgQZMYM.jpg' }
    ]
  }
];

export const RANCHITO_MENU_DATA: MenuCategory[] = [
  {
    title: '🍤 ENTRADAS Y APERITIVOS',
    items: [
      { name: 'Coctel de camarones', price: 9.00, available: true, description: 'Galletas, camarones en salsa rosada y especias', image: '/foto/coctel.png' },
      { name: 'Ceviche', price: 9.00, available: true, description: 'Galletas, dados de pescado, camarón o mixto marinados en limón', image: '/foto/ceviche.png' },
      { name: 'Aguacate rellenos de camarones', price: 9.00, available: true, description: 'Galletas, salsa rosada y queso', image: '/foto/aguacaterelleno.png' },
      { name: 'Tequeños (8 unidades)', price: 5.00, available: true, image: '/foto/tequeños.png' },
      { name: 'Croquetas de pescado (250g)', price: 9.00, available: true, description: 'Con papas fritas', image: '/foto/Croquetas de pescado.png' }
    ]
  },
  {
    title: '🥣 SOPAS Y ENSALADAS',
    items: [
      { name: 'Sopa de Costilla', price: 5.00, available: true, description: 'Incluye arepa y queso', image: '/foto/sopacostilla.png' },
      { name: 'Picadillo llanero', price: 8.00, available: true, description: 'Con carne y puerco en vara', image: '/foto/picadillollanero.png' },
      { name: 'Ensalada de Aguacate', price: 5.00, available: true, description: 'Lechuga, tomate, cebolla, aguacate', image: '/foto/ensaladaaguacate.png' }
    ]
  },
  {
    title: '🪵 ESPECIALIDADES LLANEÑAS',
    items: [
      { name: 'Cachapa con queso de mano', price: 10.00, available: true, description: '1 rueda de queso, crema y carne en vara, puerco o mixta', image: '/foto/cachapa.png' },
      { name: 'Carne en vara / Puerco / Mixto Personal', price: 10.00, available: true, description: 'Tostones, arepas, ensalada, queso, chimichurri, nata', image: '/foto/carneenvara.png' },
      { name: 'Carne en vara / Puerco / Mixto Familiar', price: 38.00, available: true, description: 'Tostones, arepas, ensalada, queso, chimichurri, nata', image: '/foto/carneenvarafamiliar.png' },
      { name: 'Mar y tierra Personal', price: 15.00, available: true, description: 'Puerco, carne, pollo, papas, queso, aguacate, huevas, croquetas y camarón', image: '/foto/marytierrapersonal.png' },
      { name: 'Mar y tierra (Para dos)', price: 25.00, available: true, description: 'Puerco, carne, pollo, papas, queso, aguacate, huevas, croquetas y camarón', image: '/foto/marytierraparados.png' }
    ]
  },
  {
    title: '🐟 PESCADOS Y MARISCOS',
    items: [
      { name: 'Bocachico frito', price: 10.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/Bocachicofrito.png' },
      { name: 'Curvina frita Mediana', price: 10.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/CurvinafritaMediana.png' },
      { name: 'Curvina frita Grande', price: 13.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/Curvinafritagrande.png' },
      { name: 'Lebranche Personal', price: 14.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/lebranchepersonal.png' },
      { name: 'Lebranche (Para dos)', price: 19.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/lebrancheparados.png' },
      { name: 'Pescado en rueda Personal', price: 10.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/pezcadorueda.png' },
      { name: 'Pescado en rueda (Para dos)', price: 18.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/pezcadoruedaparados.png' },
      { name: 'Filet de pescado frito', price: 10.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/filetpezcadofrito.png' },
      { name: 'Filet de pescado con camarón y queso', price: 12.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/filetpezcadocamaronqueso.png' },
      { name: 'Bocachico relleno con vegetales, camarón y queso', price: 12.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/bocachicorellenovegetal.png' },
      { name: 'Huevas fritas', price: 10.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/huevasfritas.png' },
      { name: 'Camarones rebozados', price: 10.00, available: true, description: 'Tostones, queso, ensalada y nata', image: '/foto/camaronesfritos.png' }
    ]
  },
  {
    title: '🍗 POLLOS Y OTROS',
    items: [
      { name: 'Tender de pollo (250g)', price: 8.00, available: true, description: 'Con papas fritas', image: '/foto/Tender de pollo.png' }
    ]
  },
  {
    title: '🍚 ADICIONALES Y EXTRAS',
    items: [
      { name: 'Queso (2 unidades)', price: 2.00, available: true, image: '/foto/queso.png' },
      { name: 'Queso frito', price: 3.00, available: true, image: '/foto/quesofrito.png' },
      { name: 'Nata', price: 3.00, available: true, image: '/foto/nata.png' },
      { name: 'Aguacate (adicional)', price: 3.00, available: true, image: '/foto/aguacateextra.png' },
      { name: 'Chorizo (1 unidad)', price: 2.00, available: true, image: '/foto/chorizo.png' },
      { name: 'Galletas (adicional)', price: 1.00, available: true, image: '/foto/galleta.png' },
      { name: 'Proteínas (adicional)', price: 7.00, available: true, image: '/foto/proteinas.png' },
      { name: 'Tostones (adicional)', price: 2.00, available: true, image: '/foto/tostones.png' },
      { name: 'Yuca frita', price: 2.00, available: true, image: '/foto/yucafrita.png' },
      { name: 'Arepas (6 unidades)', price: 2.00, available: true, image: '/foto/arepa.png' },
      { name: 'Papa francesa (200g)', price: 3.00, available: true, image: '/foto/papafrancesas.png' },
      { name: 'Arroz', price: 3.00, available: true, image: '/foto/arooz.png' },
      { name: 'Yuca cocida', price: 2.00, available: true, image: '/foto/yucacocida.png' }
    ]
  },
  {
    title: '🍰 POSTRES',
    items: [
      { name: 'Quesillo', price: 5.00, available: true, image: '/foto/quesillo.png' },
      { name: 'Torta de chocolate', price: 7.00, available: true, image: '/foto/tortachocolate.png' },
      { name: 'Tres leches', price: 7.00, available: true, image: '/foto/tresleche.png' }
    ]
  },
  {
    title: '🥤 BEBIDAS',
    items: [
      { name: 'Refresco 350ml', price: 1.00, available: true, image: '/foto/refresco350ml.png' },
      { name: 'Refresco 1.5 L', price: 3.00, available: true, image: '/foto/refrescolitroymedio.png' },
      { name: 'Papelón con limón 350ml', price: 1.00, available: true, image: '/foto/papelonlimon350ml.png' },
      { name: 'Papelón con limón 1.5 L', price: 3.00, available: true, image: '/foto/papelonlimonlitroymedio.png' },
      { name: 'Cerveza', price: 1.00, available: true, image: '/foto/cerveza.png' },
      { name: 'Balde de 10 cervezas', price: 8.00, available: true, image: '/foto/balde10cervezas.png' },
      { name: 'Agua 600ml', price: 1.00, available: true, image: '/foto/agua600.png' }
    ]
  }
];

export const RANCHITO_STORE_PROFILE: StoreProfile = {
  id: 'ranchito-mar-y-lena',
  name: 'Mi Ranchito: Mar y Leña',
  logo: 'https://i.imgur.com/5Fk4Fln.png', // Placeholder
  menu: RANCHITO_MENU_DATA,
  kitchenWhatsappNumber: '',
  modifierGroups: [], // No standard modifiers provided yet
  theme: 'white',
  coordinates: { lat: 10.4806, lng: -66.9036 }
};

