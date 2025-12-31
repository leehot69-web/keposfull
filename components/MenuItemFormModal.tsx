
import React, { useState } from 'react';
import { MenuItem, ModifierGroup } from '../types';

interface MenuItemFormModalProps {
  initialData?: MenuItem;
  allModifierGroups: ModifierGroup[];
  onSubmit: (item: MenuItem) => void;
  onClose: () => void;
}

const compressImage = (file: File, maxSize: number): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      if (!event.target?.result) {
        return reject(new Error("FileReader did not return a result."));
      }
      const img = new Image();
      img.src = event.target.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        if (width > height) {
          if (width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width *= maxSize / height;
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Could not get canvas context'));
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        resolve(dataUrl);
      };
      img.onerror = error => reject(error);
    };
    reader.onerror = error => reject(error);
  });
};

const MenuItemFormModal: React.FC<MenuItemFormModalProps> = ({ initialData, allModifierGroups, onSubmit, onClose }) => {
  const [name, setName] = useState(initialData?.name || '');
  const [price, setPrice] = useState(initialData?.price || 0);
  const [priceDelivery, setPriceDelivery] = useState(initialData?.priceDelivery || '');
  const [priceB, setPriceB] = useState(initialData?.priceB || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [image, setImage] = useState(initialData?.image || '');
  const [selectedGroupTitles, setSelectedGroupTitles] = useState<string[]>(initialData?.modifierGroupTitles || []);

  const handleToggleGroup = (title: string) => {
    setSelectedGroupTitles(prev =>
      prev.includes(title)
        ? prev.filter(t => t !== title)
        : [...prev, title]
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressedDataUrl = await compressImage(file, 512); // Resize to reasonable width
        setImage(compressedDataUrl);
      } catch (error) {
        console.error("Error processing image", error);
        alert("Error al procesar la imagen.");
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() && price >= 0) {
      onSubmit({
        name: name.trim(),
        price: Number(price),
        priceDelivery: priceDelivery ? Number(priceDelivery) : undefined,
        priceB: priceB ? Number(priceB) : undefined,
        description: description.trim(),
        image: image.trim(),
        available: initialData?.available ?? true,
        modifierGroupTitles: selectedGroupTitles,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[60] p-4"
      onClick={onClose}
    >
      <div
        className="bg-[var(--surface-elevated)] rounded-[2.5rem] shadow-2xl border border-[var(--border-color)] p-6 sm:p-10 w-full max-w-lg max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-2xl font-black text-[var(--text-primary)] mb-8 flex-shrink-0 uppercase tracking-tight">{initialData ? 'Editar Producto' : 'Agregar Nuevo Producto'}</h2>
        <form className="space-y-6 overflow-y-auto pr-2 flex-grow" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="item-name" className="label-modern">
              Nombre del Producto
            </label>
            <input
              id="item-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-style"
              placeholder="Ej: Hamburguesa de Pollo"
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor="item-price" className="label-modern text-[10px]">
                Regular ($)
              </label>
              <input
                id="item-price"
                type="number"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="input-style font-black"
                required
                min="0"
                step="0.01"
              />
            </div>
            <div>
              <label htmlFor="item-price-delivery" className="label-modern text-[10px]">
                Delivery ($)
              </label>
              <input
                id="item-price-delivery"
                type="number"
                value={priceDelivery}
                onChange={(e) => setPriceDelivery(Number(e.target.value))}
                className="input-style font-black text-emerald-600"
                min="0"
                step="0.01"
                placeholder="Auto"
              />
            </div>
            <div>
              <label htmlFor="item-price-b" className="label-modern text-[10px]">
                Mayoreo ($)
              </label>
              <input
                id="item-price-b"
                type="number"
                value={priceB}
                onChange={(e) => setPriceB(Number(e.target.value))}
                className="input-style font-black text-indigo-600"
                min="0"
                step="0.01"
                placeholder="Auto"
              />
            </div>
          </div>
          <div>
            <label htmlFor="item-description" className="label-modern">
              Descripción (Opcional)
            </label>
            <textarea
              id="item-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-style resize-none"
              placeholder="Ej: (tostones, queso, ensalada...)"
              rows={3}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Imagen del Producto (Opcional)
            </label>

            {image && (
              <div className="mb-2 relative w-full h-32 bg-gray-100 rounded-lg overflow-hidden border border-gray-200 group">
                <img src={image} alt="Preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImage('')}
                  className="absolute top-2 right-2 bg-red-600 text-white rounded-full p-1 opacity-80 hover:opacity-100"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <input
                type="url"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="Pegar URL de imagen (https://...)"
                className="w-full px-4 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg"
              />
              <div className="text-center text-xs text-gray-400 font-bold">- O -</div>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
            </div>
          </div>

          {/* Modifier Group Assignment */}
          {allModifierGroups.length > 0 && (
            <div>
              <h3 className="text-md font-medium text-gray-700 border-b border-gray-200 pb-2 mb-3">Asignar Grupos de Modificadores</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {allModifierGroups.map(group => (
                  <label key={group.title} className="flex items-center p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100">
                    <input
                      type="checkbox"
                      checked={selectedGroupTitles.includes(group.title)}
                      onChange={() => handleToggleGroup(group.title)}
                      className="h-5 w-5 rounded text-[var(--brand-color)] border-gray-300 focus:ring-[var(--brand-color)]"
                    />
                    <span className="ml-3 text-sm font-medium text-gray-800">{group.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-col sm:flex-row gap-4 pt-4 border-t border-gray-200 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 font-bold text-gray-800 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="w-full py-3 font-bold text-white bg-[var(--brand-color)] rounded-lg hover:bg-[var(--brand-color-dark)] transition-colors"
            >
              {initialData ? 'Guardar Cambios' : 'Agregar Producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MenuItemFormModal;
