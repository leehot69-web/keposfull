import React, { useState } from 'react';

interface CategoryFormModalProps {
  initialName?: string;
  existingCategories: string[];
  onSubmit: (name: string) => void;
  onClose: () => void;
}

const CategoryFormModal: React.FC<CategoryFormModalProps> = ({ initialName = '', existingCategories, onSubmit, onClose }) => {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('El nombre no puede estar vacío.');
      return;
    }
    // Check for duplicates, ignoring the initial name if editing
    if (trimmedName.toLowerCase() !== initialName.toLowerCase() && existingCategories.some(cat => cat.toLowerCase() === trimmedName.toLowerCase())) {
      setError('Ya existe una categoría con este nombre.');
      return;
    }
    onSubmit(trimmedName);
  };

  return (
    <div
      className="fixed inset-0 glass-backdrop flex items-center justify-center z-[60] p-4"
      onClick={onClose}
    >
      <div
        className="bg-[var(--surface-elevated)] rounded-[2rem] shadow-2xl border border-[var(--border-color)] p-6 sm:p-10 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-2xl font-black text-[var(--text-primary)] mb-6 uppercase tracking-tight">{initialName ? 'Editar Categoría' : 'Nueva Categoría'}</h2>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="category-name" className="label-modern">
              Nombre de la Categoría
            </label>
            <input
              id="category-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              className="input-style"
              placeholder="Ej: Bebidas, Postres..."
              required
            />
            {error && <p className="mt-2 text-xs font-black text-red-500 uppercase">{error}</p>}
          </div>
          <div className="mt-8 flex flex-col sm:flex-row gap-4 pt-4 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-4 font-black text-[var(--text-secondary)] bg-[var(--surface-inset)] rounded-2xl hover:bg-[var(--border-color-strong)] transition-all uppercase text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="w-full py-4 font-black text-white bg-gradient-to-r from-orange-500 to-red-600 rounded-2xl shadow-lg shadow-orange-200/20 hover:scale-[1.02] active:scale-[0.98] transition-all uppercase text-xs"
            >
              {initialName ? 'Guardar Cambios' : 'Crear Categoría'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CategoryFormModal;