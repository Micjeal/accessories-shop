"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const CART_STORAGE_KEY = "accessories-shop:cart:v1";
export const MAX_CART_QUANTITY = 99;

export type CartItem = {
  variantId: string;
  productId: string;
  productName: string;
  variantLabel: string;
  /** Display only. The server always recomputes prices from the database. */
  price: number;
  imageUrl: string;
  quantity: number;
};

export type NewCartItem = Omit<CartItem, "quantity"> & { quantity?: number };

type CartContextValue = {
  items: CartItem[];
  /** True once localStorage has been read on the client. */
  hydrated: boolean;
  addItem: (item: NewCartItem) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
};

const CartContext = createContext<CartContextValue | null>(null);

// ---------------------------------------------------------------------------
// Pure cart helpers (also exported so they can be tested without a browser)
// ---------------------------------------------------------------------------

export function clampCartQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_CART_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

function isValidStoredItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.variantId === "string" &&
    item.variantId.length > 0 &&
    typeof item.productId === "string" &&
    item.productId.length > 0 &&
    typeof item.productName === "string" &&
    item.productName.length > 0 &&
    typeof item.variantLabel === "string" &&
    typeof item.imageUrl === "string" &&
    typeof item.price === "number" &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    typeof item.quantity === "number" &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1 &&
    item.quantity <= MAX_CART_QUANTITY
  );
}

/**
 * Parses a raw localStorage value. Corrupted JSON or malformed entries are
 * ignored instead of crashing the app. Duplicate variantIds are merged.
 */
export function parseStoredCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const merged: CartItem[] = [];
  for (const entry of parsed) {
    if (!isValidStoredItem(entry)) continue;
    const existing = merged.find((item) => item.variantId === entry.variantId);
    if (existing) {
      existing.quantity = clampCartQuantity(existing.quantity + entry.quantity);
    } else {
      merged.push({
        variantId: entry.variantId,
        productId: entry.productId,
        productName: entry.productName,
        variantLabel: entry.variantLabel,
        price: entry.price,
        imageUrl: entry.imageUrl,
        quantity: clampCartQuantity(entry.quantity),
      });
    }
  }
  return merged;
}

export function addItemToList(items: CartItem[], newItem: NewCartItem): CartItem[] {
  const quantity = clampCartQuantity(newItem.quantity ?? 1);
  const existing = items.find((item) => item.variantId === newItem.variantId);

  if (existing) {
    return items.map((item) =>
      item.variantId === newItem.variantId
        ? {
            ...item,
            productId: newItem.productId,
            productName: newItem.productName,
            variantLabel: newItem.variantLabel,
            price: newItem.price,
            imageUrl: newItem.imageUrl,
            quantity: clampCartQuantity(item.quantity + quantity),
          }
        : item,
    );
  }

  return [
    ...items,
    {
      variantId: newItem.variantId,
      productId: newItem.productId,
      productName: newItem.productName,
      variantLabel: newItem.variantLabel,
      price: newItem.price,
      imageUrl: newItem.imageUrl,
      quantity,
    },
  ];
}

export function updateItemQuantity(
  items: CartItem[],
  variantId: string,
  quantity: number,
): CartItem[] {
  if (!Number.isFinite(quantity)) return items;
  const nextQuantity = Math.trunc(quantity);
  if (nextQuantity < 1) {
    return items.filter((item) => item.variantId !== variantId);
  }
  const clamped = clampCartQuantity(nextQuantity);
  return items.map((item) =>
    item.variantId === variantId ? { ...item, quantity: clamped } : item,
  );
}

export function calculateTotalItems(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function calculateTotalPrice(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Load once on mount. localStorage is not available during server rendering.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(CART_STORAGE_KEY);
    } catch {
      stored = null;
    }
    setItems(parseStoredCart(stored));
    setHydrated(true);
  }, []);

  // Persist after hydration so the initial empty state never overwrites storage.
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage may be unavailable (private mode, quota). The cart still works in memory.
    }
  }, [items, hydrated]);

  // Keep multiple open tabs in sync.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === CART_STORAGE_KEY) {
        setItems(parseStoredCart(event.newValue));
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const addItem = useCallback((item: NewCartItem) => {
    setItems((current) => addItemToList(current, item));
  }, []);

  const removeItem = useCallback((variantId: string) => {
    setItems((current) => current.filter((item) => item.variantId !== variantId));
  }, []);

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    setItems((current) => updateItemQuantity(current, variantId, quantity));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      hydrated,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      totalItems: calculateTotalItems(items),
      totalPrice: calculateTotalPrice(items),
    }),
    [items, hydrated, addItem, removeItem, updateQuantity, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
