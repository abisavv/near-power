import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_STORAGE_KEY = 'near_power_theme';
type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  isDarkMode: boolean;
  themeMode: ThemeMode;
  isThemeHydrated: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [isThemeHydrated, setIsThemeHydrated] = useState(false);

  // 1. Load saved preference on mount
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (mounted && (saved === 'light' || saved === 'dark' || saved === 'system')) {
          setThemeMode(saved);
        }
      })
      .catch((error) => console.warn('Failed to load theme preference:', error))
      .finally(() => {
        if (mounted) setIsThemeHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // 2. Sync Appearance and storage only after hydration completes
  useEffect(() => {
    if (!isThemeHydrated) return;

    // React Native requires `auto` to reset to system default
    Appearance.setColorScheme(themeMode === 'system' ? 'auto' : themeMode);

    AsyncStorage.setItem(THEME_STORAGE_KEY, themeMode).catch((error) =>
      console.warn('Failed to save theme preference:', error)
    );
  }, [themeMode, isThemeHydrated]);

  // 3. Resolve actual dark mode state even when themeMode is 'system'
  const isDarkMode = useMemo(() => {
    if (themeMode === 'system') {
      return systemColorScheme === 'dark';
    }
    return themeMode === 'dark';
  }, [themeMode, systemColorScheme]);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeMode(mode);
  }, []);

  // Toggle based on the currently visible mode (handles 'system' smoothly)
  const toggleTheme = useCallback(() => {
    setThemeMode(isDarkMode ? 'light' : 'dark');
  }, [isDarkMode]);

  const value = useMemo(
    () => ({
      isDarkMode,
      themeMode,
      isThemeHydrated,
      toggleTheme,
      setTheme,
    }),
    [isDarkMode, themeMode, isThemeHydrated, toggleTheme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
