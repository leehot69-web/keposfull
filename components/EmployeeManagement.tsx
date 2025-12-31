
import React, { useState } from 'react';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { db } from '../db';
import { Employee, EmployeeRole, EmployeePermissions } from '../types';

const getPermissionsForRole = (role: EmployeeRole): EmployeePermissions => {
    switch (role) {
        case 'admin':
            return { viewReports: true, viewAudit: true, accessSettings: true, performClosure: true };
        case 'supervisor':
            return { viewReports: true, viewAudit: true, accessSettings: false, performClosure: true };
        case 'waiter':
        default:
            return { viewReports: false, viewAudit: false, accessSettings: false, performClosure: true };
    }
};

const EmployeeManagement: React.FC = () => {
    const employees = useLiveQuery(() => db.employees.toArray(), []) ?? [];

    const [name, setName] = useState('');
    const [pin, setPin] = useState('');
    const [confirmPin, setConfirmPin] = useState('');
    const [role, setRole] = useState<EmployeeRole>('waiter');
    const [permissions, setPermissions] = useState<EmployeePermissions>(getPermissionsForRole('waiter'));
    const [editingId, setEditingId] = useState<number | null>(null);

    const resetForm = () => {
        setName('');
        setPin('');
        setConfirmPin('');
        setRole('waiter');
        setPermissions(getPermissionsForRole('waiter'));
        setEditingId(null);
    };

    const handleRoleChange = (newRole: EmployeeRole) => {
        setRole(newRole);
        // Siempre aplicar los permisos por defecto del rol seleccionado
        // Esto corrige el bug donde cambiar de Admin a Mesonero dejaba los permisos de Admin activos
        setPermissions(getPermissionsForRole(newRole));
    };

    const togglePermission = (key: keyof EmployeePermissions) => {
        setPermissions(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || pin.length !== 4) {
            alert('Nombre requerido y PIN de 4 dígitos');
            return;
        }
        if (pin !== confirmPin) {
            alert('Los PINs no coinciden');
            return;
        }

        const payload: Employee = {
            name: name.trim(),
            pin,
            role,
            permissions
        };

        if (editingId) {
            await db.employees.update(editingId, payload);
        } else {
            await db.employees.add(payload);
        }
        resetForm();
    };

    const handleEdit = (emp: Employee) => {
        setName(emp.name);
        setPin(emp.pin);
        setConfirmPin(emp.pin);
        setRole(emp.role);
        setPermissions(emp.permissions || getPermissionsForRole(emp.role));
        setEditingId(emp.id!);
    };

    const handleDelete = async (id: number) => {
        if (confirm('¿Eliminar empleado? Esta acción no se puede deshacer.')) {
            await db.employees.delete(id);
        }
    };

    return (
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm mt-8">
            <h2 className="text-xl font-black text-gray-800 uppercase tracking-tighter mb-6 border-b pb-4">Gestión de Personal y Accesos</h2>

            <form onSubmit={handleSave} className="space-y-6 mb-8 bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Nombre Completo</label>
                            <input
                                className="w-full p-3 bg-white border border-gray-200 rounded-xl font-bold text-gray-800 outline-none focus:ring-2 focus:ring-orange-500 shadow-sm"
                                placeholder="Ej: Juan Pérez"
                                value={name}
                                onChange={e => setName(e.target.value)}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">PIN (4 dígitos)</label>
                                <input
                                    type="password"
                                    maxLength={4}
                                    className="w-full p-3 bg-white border border-gray-200 rounded-xl font-bold text-gray-800 outline-none focus:ring-2 focus:ring-orange-500 text-center tracking-widest"
                                    placeholder="****"
                                    value={pin}
                                    onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Confirmar PIN</label>
                                <input
                                    type="password"
                                    maxLength={4}
                                    className="w-full p-3 bg-white border border-gray-200 rounded-xl font-bold text-gray-800 outline-none focus:ring-2 focus:ring-orange-500 text-center tracking-widest"
                                    placeholder="****"
                                    value={confirmPin}
                                    onChange={e => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Rol Base (Predeterminado)</label>
                            <div className="grid grid-cols-3 gap-2">
                                {(['admin', 'supervisor', 'waiter'] as EmployeeRole[]).map(r => (
                                    <button
                                        key={r}
                                        type="button"
                                        onClick={() => handleRoleChange(r)}
                                        className={`py-3 rounded-xl text-[10px] font-black uppercase transition-all border-2 ${role === r ? 'bg-orange-500 border-orange-600 text-white shadow-md' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-100'}`}
                                    >
                                        {r === 'admin' ? 'Admin' : r === 'supervisor' ? 'Súper' : 'Personal'}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-inner">
                        <label className="block text-[10px] font-black text-orange-600 uppercase tracking-widest mb-4 text-center">Autorizar Módulos de Forma Individual</label>
                        <div className="space-y-3">
                            {[
                                { key: 'viewReports', label: '📊 Ver Reportes / Ventas' },
                                { key: 'viewAudit', label: '🔒 Acceso a Cierre / Auditoría' },
                                { key: 'accessSettings', label: '⚙️ Acceso a Ajustes' },
                                { key: 'performClosure', label: '✅ Realizar Cierre de Turno' }
                            ].map(perm => (
                                <button
                                    key={perm.key}
                                    type="button"
                                    onClick={() => togglePermission(perm.key as keyof EmployeePermissions)}
                                    className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all ${permissions[perm.key as keyof EmployeePermissions] ? 'border-orange-200 bg-orange-50 text-orange-900 shadow-sm' : 'border-gray-50 bg-gray-50 text-gray-400 opacity-60'}`}
                                >
                                    <span className="text-xs font-bold uppercase tracking-tight">{perm.label}</span>
                                    <div className={`w-10 h-5 rounded-full relative transition-colors ${permissions[perm.key as keyof EmployeePermissions] ? 'bg-orange-500' : 'bg-gray-300'}`}>
                                        <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${permissions[perm.key as keyof EmployeePermissions] ? 'left-6' : 'left-1'}`}></div>
                                    </div>
                                </button>
                            ))}
                        </div>
                        <p className="text-[9px] text-gray-400 font-bold uppercase mt-4 text-center">Permite que un mesero haga cierres activando "Cierre / Auditoría"</p>
                    </div>
                </div>

                <div className="flex gap-3 pt-4 border-t border-gray-200">
                    <button
                        type="button"
                        onClick={resetForm}
                        className="flex-1 py-4 bg-gray-200 text-gray-600 font-black rounded-xl uppercase text-xs tracking-widest hover:bg-gray-300 transition-all"
                    >
                        Limpiar
                    </button>
                    <button
                        type="submit"
                        className="flex-[2] py-4 bg-gray-900 text-white font-black rounded-xl uppercase text-xs tracking-widest shadow-lg hover:bg-black active:scale-95 transition-all"
                    >
                        {editingId ? 'Actualizar Datos' : 'Registrar Empleado'}
                    </button>
                </div>
            </form>

            <div className="space-y-4">
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest">Personal del Establecimiento</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {employees.map(item => (
                        <div key={item.id} className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center text-2xl shadow-sm">
                                    {item.role === 'admin' ? '🔒' : item.role === 'supervisor' ? '🛡️' : '🍽️'}
                                </div>
                                <div>
                                    <p className="font-black text-gray-800 uppercase text-sm leading-none mb-1">{item.name}</p>
                                    <div className="flex gap-1 flex-wrap">
                                        {item.permissions?.viewAudit && <span className="text-[7px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-black uppercase tracking-tighter">Cierre</span>}
                                        {item.permissions?.viewReports && <span className="text-[7px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-black uppercase tracking-tighter">Ventas</span>}
                                        {item.permissions?.accessSettings && <span className="text-[7px] bg-gray-200 text-gray-700 px-1.5 py-0.5 rounded font-black uppercase tracking-tighter">Ajustes</span>}
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-1">
                                <button onClick={() => handleEdit(item)} className="p-2.5 text-blue-500 hover:bg-blue-50 rounded-xl transition-colors shadow-sm bg-white border border-blue-50">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                </button>
                                <button onClick={() => handleDelete(item.id!)} className="p-2.5 text-red-400 hover:bg-red-50 rounded-xl transition-colors shadow-sm bg-white border border-red-50">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default EmployeeManagement;
