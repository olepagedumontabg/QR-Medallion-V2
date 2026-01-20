import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface CartItem {
  partId: number;
  partNumber: number;
  name: string;
  quantity: number;
  isOptional: boolean;
}

interface PartsCartContextType {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  removeItem: (partId: number) => void;
  updateQuantity: (partId: number, quantity: number) => void;
  clearCart: () => void;
  getItemQuantity: (partId: number) => number;
  totalItems: number;
}

const PartsCartContext = createContext<PartsCartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'parts-cart';

export function PartsCartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(CART_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  });

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = (item: Omit<CartItem, 'quantity'>, quantity: number = 1) => {
    setItems(prev => {
      const existingIndex = prev.findIndex(i => i.partId === item.partId);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex].quantity += quantity;
        return updated;
      }
      return [...prev, { ...item, quantity }];
    });
  };

  const removeItem = (partId: number) => {
    setItems(prev => prev.filter(item => item.partId !== partId));
  };

  const updateQuantity = (partId: number, quantity: number) => {
    if (quantity <= 0) {
      removeItem(partId);
      return;
    }
    setItems(prev => prev.map(item => 
      item.partId === partId ? { ...item, quantity } : item
    ));
  };

  const clearCart = () => {
    setItems([]);
  };

  const getItemQuantity = (partId: number): number => {
    return items.find(item => item.partId === partId)?.quantity || 0;
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <PartsCartContext.Provider value={{
      items,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      getItemQuantity,
      totalItems,
    }}>
      {children}
    </PartsCartContext.Provider>
  );
}

export function usePartsCart() {
  const context = useContext(PartsCartContext);
  if (!context) {
    throw new Error('usePartsCart must be used within a PartsCartProvider');
  }
  return context;
}
