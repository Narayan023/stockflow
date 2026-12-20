"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import { STORE_TYPES } from "@/config/storeTypes";
import {
  buildSeededProductsForStore,
  generateId,
  loadAppState,
  resetDemoState,
  saveAppState,
} from "@/lib/inventoryStore";
import {
  AppState,
  DEFAULT_OWNER_SETTINGS,
  OwnerSettings,
  Product,
  StockMovement,
  StockMovementType,
  StoreProfile,
  StoreTypeId,
  StoreTypePreset,
} from "@/types/inventory";

export type NewProductInput = Omit<Product, "id" | "storeId" | "updatedAt">;
export type UpdateProductInput = Partial<Omit<Product, "id" | "storeId">>;

export interface InventoryContextValue {
  stores: StoreProfile[];
  activeStore: StoreProfile | null;
  activeStoreConfig: StoreTypePreset | null;
  products: Product[];
  movements: StockMovement[];
  settings: OwnerSettings;
  isHydrated: boolean;
  switchStore: (storeId: string) => void;
  addStore: (
    name: string,
    type: StoreTypeId,
    seedDemo?: boolean
  ) => StoreProfile;
  updateActiveStore: (name: string, type: StoreTypeId) => void;
  addProduct: (input: NewProductInput) => Product | null;
  updateProduct: (productId: string, updates: UpdateProductInput) => void;
  deleteProduct: (productId: string) => void;
  adjustStock: (
    productId: string,
    delta: number,
    type: StockMovementType,
    reason: string
  ) => void;
  updateSettings: (updates: Partial<OwnerSettings>) => void;
  resetDemoData: () => void;
  formatCurrency: (amount: number) => string;
}

const INITIAL_SSR_STATE: AppState = {
  stores: [],
  activeStoreId: "",
  products: [],
  movements: [],
  settings: { ...DEFAULT_OWNER_SETTINGS },
};

let clientSnapshot: AppState | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emptySubscribe(): () => void {
  return () => {};
}

function getClientSnapshot(): AppState {
  if (clientSnapshot === null) {
    clientSnapshot = loadAppState();
  }
  return clientSnapshot;
}

function getServerSnapshot(): AppState {
  return INITIAL_SSR_STATE;
}

function commitState(updater: (prev: AppState) => AppState): void {
  const prev = getClientSnapshot();
  const next = updater(prev);
  if (next === prev) {
    return;
  }
  clientSnapshot = next;
  saveAppState(next);
  listeners.forEach((listener) => listener());
}

const InventoryContext = createContext<InventoryContextValue | undefined>(
  undefined
);

export function InventoryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const state = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const activeStore = useMemo<StoreProfile | null>(() => {
    if (state.stores.length === 0) {
      return null;
    }
    return (
      state.stores.find((store) => store.id === state.activeStoreId) ??
      state.stores[0]
    );
  }, [state.stores, state.activeStoreId]);

  const activeStoreConfig = useMemo<StoreTypePreset | null>(() => {
    if (!activeStore) {
      return null;
    }
    return STORE_TYPES[activeStore.type];
  }, [activeStore]);

  const products = useMemo<Product[]>(() => {
    if (!activeStore) {
      return [];
    }
    return state.products.filter(
      (product) => product.storeId === activeStore.id
    );
  }, [state.products, activeStore]);

  const movements = useMemo<StockMovement[]>(() => {
    if (!activeStore) {
      return [];
    }
    return state.movements
      .filter((movement) => movement.storeId === activeStore.id)
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
  }, [state.movements, activeStore]);

  const switchStore = useCallback((storeId: string) => {
    commitState((prev) => {
      if (!prev.stores.some((store) => store.id === storeId)) {
        return prev;
      }
      return {
        ...prev,
        activeStoreId: storeId,
      };
    });
  }, []);

  const addStore = useCallback(
    (name: string, type: StoreTypeId, seedDemo = false): StoreProfile => {
      const now = new Date().toISOString();
      const newStore: StoreProfile = {
        id: generateId("store"),
        name: name.trim() || STORE_TYPES[type].label,
        type,
        createdAt: now,
      };

      const seededProducts = seedDemo
        ? buildSeededProductsForStore(newStore.id, type, now)
        : [];

      const seededMovements: StockMovement[] = seededProducts
        .filter((product) => product.quantity > 0)
        .slice(0, 3)
        .map((product) => ({
          id: generateId("mov"),
          storeId: newStore.id,
          productId: product.id,
          productName: product.name,
          type: "IN",
          quantityChange: product.quantity,
          reason: "Initial demo stock",
          timestamp: now,
        }));

      commitState((prev) => ({
        ...prev,
        stores: [...prev.stores, newStore],
        activeStoreId: newStore.id,
        products: [...prev.products, ...seededProducts],
        movements: [...seededMovements, ...prev.movements],
      }));

      return newStore;
    },
    []
  );

  const updateActiveStore = useCallback((name: string, type: StoreTypeId) => {
    commitState((prev) => {
      const targetId =
        prev.stores.find((s) => s.id === prev.activeStoreId)?.id ??
        prev.stores[0]?.id;
      if (!targetId) {
        return prev;
      }

      return {
        ...prev,
        stores: prev.stores.map((store) =>
          store.id === targetId
            ? {
                ...store,
                name: name.trim() || store.name,
                type,
              }
            : store
        ),
      };
    });
  }, []);

  const addProduct = useCallback((input: NewProductInput): Product | null => {
    const current = getClientSnapshot();
    const targetStore =
      current.stores.find((s) => s.id === current.activeStoreId) ??
      current.stores[0];

    if (!targetStore) {
      return null;
    }

    const now = new Date().toISOString();
    const newProduct: Product = {
      ...input,
      id: generateId("prod"),
      storeId: targetStore.id,
      updatedAt: now,
      meta: input.meta ? { ...input.meta } : undefined,
    };

    const initialMovement: StockMovement | null =
      newProduct.quantity > 0
        ? {
            id: generateId("mov"),
            storeId: targetStore.id,
            productId: newProduct.id,
            productName: newProduct.name,
            type: "IN",
            quantityChange: newProduct.quantity,
            reason: "Initial stock",
            timestamp: now,
          }
        : null;

    commitState((prev) => ({
      ...prev,
      products: [newProduct, ...prev.products],
      movements: initialMovement
        ? [initialMovement, ...prev.movements]
        : prev.movements,
    }));

    return newProduct;
  }, []);

  const updateProduct = useCallback(
    (productId: string, updates: UpdateProductInput) => {
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        products: prev.products.map((product) =>
          product.id === productId
            ? {
                ...product,
                ...updates,
                meta: updates.meta
                  ? { ...product.meta, ...updates.meta }
                  : product.meta,
                updatedAt: now,
              }
            : product
        ),
      }));
    },
    []
  );

  const deleteProduct = useCallback((productId: string) => {
    commitState((prev) => ({
      ...prev,
      products: prev.products.filter((product) => product.id !== productId),
    }));
  }, []);

  const adjustStock = useCallback(
    (
      productId: string,
      delta: number,
      type: StockMovementType,
      reason: string
    ) => {
      const now = new Date().toISOString();
      commitState((prev) => {
        const target = prev.products.find(
          (product) => product.id === productId
        );
        if (!target) {
          return prev;
        }

        const signedDelta =
          type === "IN"
            ? Math.abs(delta)
            : type === "OUT"
              ? -Math.abs(delta)
              : delta;

        const nextQuantity = Math.max(0, target.quantity + signedDelta);
        const actualChange = nextQuantity - target.quantity;

        if (actualChange === 0) {
          return prev;
        }

        const movement: StockMovement = {
          id: generateId("mov"),
          storeId: target.storeId,
          productId: target.id,
          productName: target.name,
          type,
          quantityChange: actualChange,
          reason: reason.trim() || "Manual stock update",
          timestamp: now,
        };

        return {
          ...prev,
          products: prev.products.map((product) =>
            product.id === productId
              ? {
                  ...product,
                  quantity: nextQuantity,
                  updatedAt: now,
                }
              : product
          ),
          movements: [movement, ...prev.movements],
        };
      });
    },
    []
  );

  const updateSettings = useCallback((updates: Partial<OwnerSettings>) => {
    commitState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...updates,
      },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const freshState = resetDemoState();
    clientSnapshot = freshState;
    listeners.forEach((listener) => listener());
  }, []);

  const formatCurrency = useCallback(
    (amount: number): string => {
      const safeAmount = Number.isFinite(amount) ? amount : 0;
      const locale = state.settings.currencySymbol === "₹" ? "en-IN" : "en-US";
      const formatted = Math.abs(safeAmount).toLocaleString(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return safeAmount < 0
        ? `-${state.settings.currencySymbol}${formatted}`
        : `${state.settings.currencySymbol}${formatted}`;
    },
    [state.settings.currencySymbol]
  );

  const value = useMemo<InventoryContextValue>(
    () => ({
      stores: state.stores,
      activeStore,
      activeStoreConfig,
      products,
      movements,
      settings: state.settings,
      isHydrated,
      switchStore,
      addStore,
      updateActiveStore,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      updateSettings,
      resetDemoData,
      formatCurrency,
    }),
    [
      state.stores,
      state.settings,
      activeStore,
      activeStoreConfig,
      products,
      movements,
      isHydrated,
      switchStore,
      addStore,
      updateActiveStore,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      updateSettings,
      resetDemoData,
      formatCurrency,
    ]
  );

  return (
    <InventoryContext.Provider value={value}>
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory(): InventoryContextValue {
  const context = useContext(InventoryContext);
  if (!context) {
    throw new Error("useInventory must be used within an InventoryProvider");
  }
  return context;
}
