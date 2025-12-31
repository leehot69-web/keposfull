
import React, { useState } from 'react';
import { MenuCategory, MenuItem, ModifierGroup } from '../types';
import MenuItemFormModal from './MenuItemFormModal';
import CategoryFormModal from './CategoryFormModal';
import ModifierGroupFormModal from './ModifierGroupFormModal';

interface MenuManagementModalProps {
  menu: MenuCategory[];
  modifierGroups: ModifierGroup[];
  onUpdateMenu: (menu: MenuCategory[]) => void;
  onUpdateModifierGroups: (groups: ModifierGroup[]) => void;
  onClose: () => void;
}

const MenuManagementModal: React.FC<MenuManagementModalProps> = (props) => {
  const { menu, modifierGroups, onUpdateMenu, onUpdateModifierGroups, onClose } = props;

  const [isItemFormOpen, setItemFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<{ categoryTitle: string, item: MenuItem } | null>(null);
  const [addingToCategory, setAddingToCategory] = useState<string | null>(null);

  const [isCategoryFormOpen, setCategoryFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);

  const [isModifierGroupFormOpen, setModifierGroupFormOpen] = useState(false);
  const [editingModifierGroup, setEditingModifierGroup] = useState<ModifierGroup | null>(null);

  const handleToggleAvailability = (categoryTitle: string, itemName: string) => {
    const newMenu = menu.map(category => {
      if (category.title === categoryTitle) {
        return {
          ...category,
          items: category.items.map(item =>
            item.name === itemName ? { ...item, available: !(item.available ?? true) } : item
          ),
        };
      }
      return category;
    });
    onUpdateMenu(newMenu);
  };

  const handleToggleAllInCategory = (categoryTitle: string) => {
    const newMenu = menu.map(category => {
      if (category.title === categoryTitle) {
        // If ANY item is available, we toggle all to unavailable.
        // If ALL items are unavailable, we toggle all to available.
        // Default availability is true.
        const areAllUnavailable = category.items.every(item => (item.available ?? true) === false);
        const newState = areAllUnavailable ? true : false;

        return {
          ...category,
          items: category.items.map(item => ({ ...item, available: newState })),
        };
      }
      return category;
    });
    onUpdateMenu(newMenu);
  };

  const handleDeleteItem = (categoryTitle: string, itemName: string) => {
    if (confirm(`¿Estás seguro de que quieres eliminar "${itemName}"? Esta acción no se puede deshacer.`)) {
      const newMenu = menu.map(category => {
        if (category.title === categoryTitle) {
          return {
            ...category,
            items: category.items.filter(item => item.name !== itemName),
          };
        }
        return category;
      });
      onUpdateMenu(newMenu);
    }
  };

  const handleEditItem = (categoryTitle: string, item: MenuItem) => {
    setEditingItem({ categoryTitle, item });
    setItemFormOpen(true);
  };

  const handleAddItem = (categoryTitle: string) => {
    setAddingToCategory(categoryTitle);
    setItemFormOpen(true);
  };

  const handleItemFormSubmit = (newItem: MenuItem) => {
    let newMenu: MenuCategory[];
    if (editingItem) {
      newMenu = menu.map(category => {
        if (category.title === editingItem.categoryTitle) {
          return {
            ...category,
            items: category.items.map(item =>
              item.name === editingItem.item.name ? { ...newItem, available: item.available } : item
            ),
          };
        }
        return category;
      });
    } else if (addingToCategory) {
      newMenu = menu.map(category => {
        if (category.title === addingToCategory) {
          return {
            ...category,
            items: [...category.items, { ...newItem, available: true }],
          };
        }
        return category;
      });
    } else {
      return;
    }
    onUpdateMenu(newMenu);
    closeItemForm();
  };

  const closeItemForm = () => {
    setItemFormOpen(false);
    setEditingItem(null);
    setAddingToCategory(null);
  };

  const handleAddNewCategory = () => {
    setEditingCategory(null);
    setCategoryFormOpen(true);
  };

  const handleEditCategory = (category: MenuCategory) => {
    setEditingCategory(category);
    setCategoryFormOpen(true);
  };

  const handleDeleteCategory = (categoryTitle: string) => {
    const category = menu.find(c => c.title === categoryTitle);
    if (category && category.items.length > 0) {
      alert('No se puede eliminar una categoría que contiene productos. Por favor, elimine o mueva los productos primero.');
      return;
    }
    if (confirm(`¿Estás seguro de que quieres eliminar la categoría "${categoryTitle}"? Esta acción no se puede deshacer.`)) {
      onUpdateMenu(menu.filter(c => c.title !== categoryTitle));
    }
  };

  const handleCategoryFormSubmit = (newName: string) => {
    if (editingCategory) {
      onUpdateMenu(menu.map(c => c.title === editingCategory.title ? { ...c, title: newName } : c));
    } else {
      onUpdateMenu([...menu, { title: newName, items: [] }]);
    }
    closeCategoryForm();
  };

  const closeCategoryForm = () => {
    setCategoryFormOpen(false);
    setEditingCategory(null);
  };

  // --- Modifier Group Management ---
  const handleEditModifierGroup = (group: ModifierGroup) => {
    setEditingModifierGroup(group);
    setModifierGroupFormOpen(true);
  };

  const handleAddModifierGroup = () => {
    setEditingModifierGroup(null);
    setModifierGroupFormOpen(true);
  };

  const handleDeleteModifierGroup = (groupTitle: string) => {
    if (confirm(`¿Está seguro de eliminar el grupo "${groupTitle}"?`)) {
      onUpdateModifierGroups(modifierGroups.filter(g => g.title !== groupTitle));
      // Also remove assignments from menu items
      const updatedMenu = menu.map(cat => ({
        ...cat,
        items: cat.items.map(item => ({
          ...item,
          modifierGroupTitles: item.modifierGroupTitles?.filter(t => t !== groupTitle)
        }))
      }));
      onUpdateMenu(updatedMenu);
    }
  };

  const handleModifierGroupFormSubmit = (group: ModifierGroup) => {
    if (editingModifierGroup) {
      onUpdateModifierGroups(modifierGroups.map(g => g.title === editingModifierGroup.title ? group : g));
    } else {
      onUpdateModifierGroups([...modifierGroups, group]);
    }
    closeModifierGroupForm();
  };

  const closeModifierGroupForm = () => {
    setModifierGroupFormOpen(false);
    setEditingModifierGroup(null);
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-2xl shadow-xl border border-gray-200 p-4 sm:p-6 w-full max-w-4xl max-h-[90vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-center mb-4 flex-shrink-0">
            <h2 className="text-2xl font-bold text-gray-800">Gestionar Menú y Modificadores</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-700">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex-grow overflow-y-auto grid md:grid-cols-2 gap-6 pr-2">
            {/* Left Column: Menu Items */}
            <div className="space-y-6">
              <button
                onClick={handleAddNewCategory}
                className="w-full py-3 font-semibold text-white bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors"
              >
                + Agregar Nueva Categoría
              </button>
              {menu.map(category => (
                <div key={category.title}>
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-xl font-bold text-gray-700">{category.title}</h3>
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleToggleAllInCategory(category.title)} className="px-2 py-1 text-xs font-semibold text-gray-600 bg-gray-200 rounded-md hover:bg-gray-300" title="Marcar/Desmarcar todos">Todo</button>
                      <button onClick={() => handleEditCategory(category)} className="p-1 text-gray-500 hover:text-gray-800" title="Editar categoría"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg></button>
                      <button onClick={() => handleDeleteCategory(category.title)} className="p-1 text-gray-500 hover:text-red-500" title="Eliminar categoría"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                      <button onClick={() => handleAddItem(category.title)} className="px-3 py-1 text-sm font-semibold text-white bg-gray-800 rounded-md hover:bg-gray-700">+ Agregar</button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {category.items.map(item => (
                      <div key={item.name} className={`p-3 rounded-lg flex items-center gap-4 border ${item.available ? 'bg-white border-gray-200' : 'bg-gray-100 border-gray-200'}`}>
                        <div className="flex-grow">
                          <p className={`font-semibold ${item.available ? 'text-gray-800' : 'text-gray-400 line-through'}`}>{item.name}</p>
                          <p className={`text-sm ${item.available ? 'text-gray-500' : 'text-gray-400'}`}>${item.price.toFixed(2)}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" checked={item.available ?? true} onChange={() => handleToggleAvailability(category.title, item.name)} className="sr-only peer" />
                            <div className="w-11 h-6 bg-gray-300 rounded-full peer peer-focus:ring-2 peer-focus:ring-red-500 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--brand-color)]"></div>
                          </label>
                          <button onClick={() => handleEditItem(category.title, item)} className="text-gray-500 hover:text-gray-800"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg></button>
                          <button onClick={() => handleDeleteItem(category.title, item.name)} className="text-gray-500 hover:text-red-500"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                        </div>
                      </div>
                    ))}
                    {category.items.length === 0 && <p className="text-center text-sm text-gray-500 py-4">Esta categoría está vacía.</p>}
                  </div>
                </div>
              ))}
            </div>

            {/* Right Column: Modifier Groups */}
            <div className="space-y-6">
              <button
                onClick={handleAddModifierGroup}
                className="w-full py-3 font-semibold text-white bg-[var(--brand-color)] rounded-lg hover:bg-[var(--brand-color-dark)] transition-colors"
              >
                + Agregar Grupo de Modificadores
              </button>
              {modifierGroups.map(group => (
                <div key={group.title} className="bg-white border border-gray-200 rounded-lg">
                  <div className="p-3 flex justify-between items-center bg-gray-50/70 rounded-t-lg">
                    <h4 className="font-bold text-gray-700">{group.title}</h4>
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleEditModifierGroup(group)} className="p-1 text-gray-500 hover:text-gray-800" title="Editar grupo"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg></button>
                      <button onClick={() => handleDeleteModifierGroup(group.title)} className="p-1 text-gray-500 hover:text-red-500" title="Eliminar grupo"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                    </div>
                  </div>
                  <div className="p-3 text-sm text-gray-600 space-y-1">
                    {group.options.map(opt => (
                      <div key={opt.name} className="flex justify-between">
                        <span>{opt.name}</span>
                        <span className="font-semibold">${opt.price.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-200 flex-shrink-0">
            <button
              onClick={onClose}
              className="w-full max-w-xs mx-auto block py-3 font-bold text-white bg-[var(--brand-color)] rounded-lg hover:bg-[var(--brand-color-dark)] transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
      {isItemFormOpen && (
        <MenuItemFormModal
          initialData={editingItem?.item}
          allModifierGroups={modifierGroups}
          onClose={closeItemForm}
          onSubmit={handleItemFormSubmit}
        />
      )}
      {isCategoryFormOpen && (
        <CategoryFormModal
          initialName={editingCategory?.title}
          existingCategories={menu.map(c => c.title)}
          onSubmit={handleCategoryFormSubmit}
          onClose={closeCategoryForm}
        />
      )}
      {isModifierGroupFormOpen && (
        <ModifierGroupFormModal
          initialData={editingModifierGroup}
          existingGroups={modifierGroups}
          onSubmit={handleModifierGroupFormSubmit}
          onClose={closeModifierGroupForm}
        />
      )}
    </>
  );
};

export default MenuManagementModal;
