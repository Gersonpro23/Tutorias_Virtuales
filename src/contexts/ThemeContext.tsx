import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';

interface ThemeContextType {
  theme: string;
  setTheme: (theme: string) => void;
  themeColors: {
    primary: string;
    primaryHover: string;
    primaryLight: string;
    primaryText: string;
  };
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const themeColorMap: Record<string, any> = {
  red: {
    primary: 'bg-red-600',
    primaryHover: 'hover:bg-red-700',
    primaryLight: 'bg-red-100',
    primaryText: 'text-red-600',
  },
  blue: {
    primary: 'bg-blue-600',
    primaryHover: 'hover:bg-blue-700',
    primaryLight: 'bg-blue-100',
    primaryText: 'text-blue-600',
  },
  green: {
    primary: 'bg-green-600',
    primaryHover: 'hover:bg-green-700',
    primaryLight: 'bg-green-100',
    primaryText: 'text-green-600',
  },
  purple: {
    primary: 'bg-purple-600',
    primaryHover: 'hover:bg-purple-700',
    primaryLight: 'bg-purple-100',
    primaryText: 'text-purple-600',
  },
  orange: {
    primary: 'bg-orange-600',
    primaryHover: 'hover:bg-orange-700',
    primaryLight: 'bg-orange-100',
    primaryText: 'text-orange-600',
  },
  pink: {
    primary: 'bg-pink-600',
    primaryHover: 'hover:bg-pink-700',
    primaryLight: 'bg-pink-100',
    primaryText: 'text-pink-600',
  },
  teal: {
    primary: 'bg-teal-600',
    primaryHover: 'hover:bg-teal-700',
    primaryLight: 'bg-teal-100',
    primaryText: 'text-teal-600',
  },
  indigo: {
    primary: 'bg-indigo-600',
    primaryHover: 'hover:bg-indigo-700',
    primaryLight: 'bg-indigo-100',
    primaryText: 'text-indigo-600',
  },
  yellow: {
    primary: 'bg-yellow-600',
    primaryHover: 'hover:bg-yellow-700',
    primaryLight: 'bg-yellow-100',
    primaryText: 'text-yellow-600',
  },
  gray: {
    primary: 'bg-gray-600',
    primaryHover: 'hover:bg-gray-700',
    primaryLight: 'bg-gray-100',
    primaryText: 'text-gray-600',
  },
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState('red');
  const { profile } = useAuth();

  useEffect(() => {
    loadTheme();
  }, [profile]);

  const loadTheme = async () => {
    const savedTheme = localStorage.getItem('theme');

    if (profile?.id) {
      try {
        const { data } = await supabase
          .from('usuarios')
          .select('theme_color')
          .eq('id', profile.id)
          .maybeSingle();

        if (data?.theme_color) {
          setThemeState(data.theme_color);
          applyTheme(data.theme_color);
          return;
        }
      } catch (error) {
        console.error('Error loading theme:', error);
      }
    }

    if (savedTheme) {
      setThemeState(savedTheme);
      applyTheme(savedTheme);
    }
  };

  const applyTheme = (themeId: string) => {
    document.documentElement.setAttribute('data-theme', themeId);
    localStorage.setItem('theme', themeId);
  };

  const setTheme = (newTheme: string) => {
    setThemeState(newTheme);
    applyTheme(newTheme);
  };

  const themeColors = themeColorMap[theme] || themeColorMap.red;

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themeColors }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
