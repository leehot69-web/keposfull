
import { useState, useEffect } from 'react';
import { secureEncrypt, secureDecrypt } from '../utils/security';

// Fix: Updated the hook's return type to correctly define the setter for functional updates, resolving the error in App.tsx.
export function useLocalStorage<T>(key: string, initialValue: T | (() => T)): [T, (value: T | ((val: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (item) {
        // Attempt to decrypt. If it fails (plaintext old data), it falls back to JSON.parse inside helper.
        const parsedItem = secureDecrypt(item);
        
        // If the stored item is null or undefined (e.g., from a previous invalid state),
        // fall back to the initial value to prevent app crashes.
        if (parsedItem !== null && parsedItem !== undefined) {
          return parsedItem;
        }
      }

      // If no item, or parsed item is null/undefined, use the initial value
      if (typeof initialValue === 'function') {
        return (initialValue as () => T)();
      }
      return initialValue;
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
      // Fallback to initial value on any parsing error
      if (typeof initialValue === 'function') {
        return (initialValue as () => T)();
      }
      return initialValue;
    }
  });

  // Fix: Updated the parameter type to match the new hook signature, allowing a function to be passed for state updates.
  const setValue = (value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      
      // ENCRYPT DATA BEFORE SAVING
      const encryptedValue = secureEncrypt(valueToStore);
      window.localStorage.setItem(key, encryptedValue);
      
    } catch (error) {
      console.error(error);
      if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
        alert('Error: No hay suficiente espacio para guardar los datos. Esto puede deberse a imágenes muy grandes. Por favor, intente usar imágenes más pequeñas o borre los datos de la aplicación.');
      }
    }
  };

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
        if (e.key === key) {
            try {
                if (e.newValue) {
                  // Decrypt incoming change
                  const parsedValue = secureDecrypt(e.newValue);
                  
                  if (parsedValue !== null && parsedValue !== undefined) {
                    setStoredValue(parsedValue);
                  } else {
                     if (typeof initialValue === 'function') {
                      setStoredValue((initialValue as () => T)());
                    } else {
                      setStoredValue(initialValue);
                    }
                  }
                } else {
                   if (typeof initialValue === 'function') {
                    setStoredValue((initialValue as () => T)());
                  } else {
                    setStoredValue(initialValue);
                  }
                }
            } catch (error) {
                console.error(error);
                 if (typeof initialValue === 'function') {
                    setStoredValue((initialValue as () => T)());
                  } else {
                    setStoredValue(initialValue);
                  }
            }
        }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
        window.removeEventListener('storage', handleStorageChange);
    };
  }, [key, initialValue]);

  return [storedValue, setValue];
}
