"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Boxes,
  Check,
  ChevronDown,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Package,
  RotateCcw,
  ShieldCheck,
  Store,
  Sun,
  X,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import { StoreTypeId } from "@/types/inventory";

type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "stockflow_theme";
let currentTheme: Theme | null = null;
const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

function getClientTheme(): Theme {
  if (currentTheme !== null) {
    return currentTheme;
  }
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        currentTheme = saved;
        return currentTheme;
      }
      if (
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        currentTheme = "dark";
        return currentTheme;
      }
    } catch {
      // Ignore storage access errors.
    }
  }
  currentTheme = "light";
  return currentTheme;
}

function getServerTheme(): Theme {
  return "light";
}

function setAppTheme(nextTheme: Theme): void {
  currentTheme = nextTheme;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage access errors.
    }
  }
  themeListeners.forEach((listener) => listener());
}

const STORE_TYPE_SHORT_LABELS: Record<StoreTypeId, string> = {
  medical: "Medical",
  grocery: "Grocery",
  electronics: "Electronics",
  apparel: "Apparel",
  general: "General",
};

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isOwner?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Inventory", href: "/products", icon: Package },
  { label: "Movements", href: "/movements", icon: ArrowLeftRight },
  { label: "Reports & CSV", href: "/reports", icon: FileSpreadsheet },
  {
    label: "Owner Dashboard",
    href: "/owner",
    icon: ShieldCheck,
    isOwner: true,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    stores,
    activeStore,
    settings,
    isHydrated,
    switchStore,
    resetDemoData,
  } = useInventory();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const storeDropdownRef = useRef<HTMLDivElement>(null);

  const theme = useSyncExternalStore(
    subscribeTheme,
    getClientTheme,
    getServerTheme
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (!storeMenuOpen) {
      return;
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        storeDropdownRef.current &&
        !storeDropdownRef.current.contains(event.target as Node)
      ) {
        setStoreMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setStoreMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [storeMenuOpen]);

  const toggleTheme = useCallback(() => {
    setAppTheme(theme === "dark" ? "light" : "dark");
  }, [theme]);

  const isRouteActive = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isRouteActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-[#4F46E5] text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            <span className="flex items-center gap-3">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active
                    ? "text-white"
                    : "text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-200"
                }`}
              />
              <span>{item.label}</span>
            </span>

            {item.isOwner && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-indigo-50 text-[#4F46E5] ring-1 ring-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30"
                }`}
              >
                <Lock className="h-2.5 w-2.5" />
                PIN
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#0F172A] dark:text-slate-100">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-40 md:flex md:w-64 md:flex-col border-r border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B] print:hidden">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm">
            <Boxes className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              StockFlow
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Multi-Store Inventory
            </p>
          </div>
        </div>

        {renderNavLinks()}

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="rounded-xl bg-[#F8FAFC] p-3 text-xs text-slate-600 ring-1 ring-slate-200/80 dark:bg-[#0F172A] dark:text-slate-400 dark:ring-slate-800">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {isHydrated && activeStore
                ? activeStore.name
                : "Loading workspace..."}
            </p>
            <p className="mt-0.5">
              {isHydrated && activeStore
                ? `${STORE_TYPE_SHORT_LABELS[activeStore.type]} Preset`
                : "Syncing local store"}
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-[#FFFFFF] shadow-xl dark:border-slate-800 dark:bg-[#1E293B]">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5] text-white">
                  <Boxes className="h-4 w-4" />
                </div>
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  StockFlow
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col md:pl-64 print:pl-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-[#FFFFFF]/95 px-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-[#1E293B]/95 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-[#FFFFFF] p-2 text-slate-600 hover:bg-slate-100 md:hidden dark:border-slate-700 dark:bg-[#1E293B] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Active Store Switcher */}
            <div className="relative" ref={storeDropdownRef}>
              <button
                type="button"
                onClick={() => setStoreMenuOpen((open) => !open)}
                disabled={!isHydrated || stores.length === 0}
                aria-expanded={storeMenuOpen}
                aria-haspopup="listbox"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 py-1.5 text-sm font-medium text-slate-800 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800"
              >
                <Store className="h-4 w-4 shrink-0 text-[#4F46E5] dark:text-indigo-400" />
                <span className="max-w-[130px] truncate sm:max-w-[200px]">
                  {isHydrated && activeStore
                    ? activeStore.name
                    : "Loading store..."}
                </span>
                {isHydrated && activeStore && (
                  <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-[#4F46E5] sm:inline-flex dark:bg-indigo-500/15 dark:text-indigo-300">
                    {STORE_TYPE_SHORT_LABELS[activeStore.type]}
                  </span>
                )}
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              {storeMenuOpen && isHydrated && (
                <div
                  role="listbox"
                  aria-label="Select active store"
                  className="absolute left-0 mt-2 w-72 rounded-xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-lg dark:border-slate-700 dark:bg-[#1E293B]"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Switch Store ({stores.length})
                  </div>
                  <div className="max-h-64 space-y-0.5 overflow-y-auto">
                    {stores.map((store) => {
                      const isSelected = activeStore?.id === store.id;
                      return (
                        <button
                          key={store.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            switchStore(store.id);
                            setStoreMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                            isSelected
                              ? "bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300"
                              : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-medium">{store.name}</p>
                            <span className="mt-0.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {STORE_TYPE_SHORT_LABELS[store.type]}
                            </span>
                          </div>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-[#4F46E5] dark:text-indigo-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isHydrated && settings.isDemoMode && (
              <button
                type="button"
                onClick={resetDemoData}
                title="Reset demo data"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset Demo</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-[#FFFFFF] text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 print:p-0">{children}</main>
      </div>
    </div>
  );
}
