import { MenuCategory, MenuItem, ModifierGroup, StoreProfile } from '../types';

export const downloadMenuTemplate = (profile: StoreProfile) => {
    // 🛡️ FIX ENCODING: Add UTF-8 BOM (\uFEFF) so Excel recognizes accents and emojis correctly
    let csvRows = [];

    // Headers
    csvRows.push("TIPO (PRODUCTO/MODIFICADOR);CATEGORIA_O_GRUPO;NOMBRE;PRECIO;DESCRIPCION_O_NOTAS");

    // 1. Add Products
    profile.menu.forEach(cat => {
        cat.items.forEach(item => {
            const modifiers = item.modifierGroupTitles?.join(", ") || "";
            const row = [
                "PRODUCTO",
                cat.title,
                item.name,
                item.price.toString(),
                item.description || modifiers
            ].join(";");
            csvRows.push(row);
        });
    });

    // 2. Add Modifiers
    profile.modifierGroups.forEach(group => {
        group.options.forEach(opt => {
            const row = [
                "MODIFICADOR",
                group.title,
                opt.name,
                opt.price.toString(),
                ""
            ].join(";");
            csvRows.push(row);
        });
    });

    const csvContent = csvRows.join("\n");
    // Use Blob with BOM for perfect Excel compatibility
    const blob = new Blob(["\uFEFF", csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `plantilla_menu_${profile.name.replace(/\s+/g, '_').toLowerCase()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

export const parseMenuCSV = (csvText: string, currentProfile: StoreProfile): StoreProfile => {
    const lines = csvText.split(/\r?\n/);
    if (lines.length < 2) return currentProfile;

    const newMenu: MenuCategory[] = [];
    const newModifierGroups: ModifierGroup[] = [...currentProfile.modifierGroups];

    // Skip header
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const [tipo, catOrGroup, nombre, precioStr, extra] = line.split(";");
        const precio = parseFloat(precioStr) || 0;

        if (tipo === "PRODUCTO") {
            let category = newMenu.find(c => c.title === catOrGroup);
            if (!category) {
                category = { title: catOrGroup, items: [] };
                newMenu.push(category);
            }

            const item: MenuItem = {
                name: nombre,
                price: precio,
                description: extra.includes(",") ? "" : extra, // If it looks like a list of modifiers, don't use as description
                modifierGroupTitles: extra.includes(",") ? extra.split(",").map(s => s.trim()) : [],
                available: true
            };
            category.items.push(item);
        } else if (tipo === "MODIFICADOR") {
            let group = newModifierGroups.find(g => g.title === catOrGroup);
            if (!group) {
                group = { title: catOrGroup, options: [], selectionType: 'multiple', minSelection: 0, maxSelection: 99 };
                newModifierGroups.push(group);
            }

            const existingOpt = group.options.find(o => o.name === nombre);
            if (existingOpt) {
                existingOpt.price = precio;
            } else {
                group.options.push({ name: nombre, price: precio });
            }
        }
    }

    return {
        ...currentProfile,
        menu: newMenu.length > 0 ? newMenu : currentProfile.menu,
        modifierGroups: newModifierGroups
    };
};
