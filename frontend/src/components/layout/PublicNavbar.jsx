import React from 'react';
import { Link } from 'react-router-dom';
import { Hammer, Moon, Sun, ArrowRight } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';

export function BrandLogo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none group">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7A1C2E] via-[#8E2237] to-[#110E0E] flex items-center justify-center shadow-md shadow-[#7A1C2E]/25 shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
        <Hammer className="w-4.5 h-4.5 text-[#F5EFE6]" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="font-display font-extrabold text-base tracking-tight text-[#110E0E] dark:text-[#F5EFE6]">
            Mentora
          </div>
          <div className="text-[9.5px] font-bold tracking-[0.14em] uppercase text-[#7A1C2E] dark:text-[#E59AA9] -mt-0.5">
            Build This to Learn That
          </div>
        </div>
      )}
    </div>
  );
}

export function PublicNavbar() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#F5EFE6]/85 dark:bg-[#0B090A]/85 border-b border-[#DFD2BE]/90 dark:border-[#2A2224]/90 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/">
          <BrandLogo />
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#3A322D] dark:text-[#D9CBB7]">
          <a href="#how-it-works" className="nav-link-underline">
            Workflow
          </a>
          <a href="#features" className="nav-link-underline">
            12 Modules
          </a>
          <a href="#example-roadmap" className="nav-link-underline">
            Example Path
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl border border-[#DFD2BE] dark:border-[#2F2628] text-[#110E0E] dark:text-[#F5EFE6] hover:bg-[#EBE0D0] dark:hover:bg-[#1E181A] hover:border-[#7A1C2E]/40 transition-all duration-200 active:scale-95"
            aria-label="Toggle theme"
            title={theme === 'dark' ? 'Switch to Light Sand mode' : 'Switch to Obsidian Black mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <Link to="/dashboard">
              <Button size="sm">
                Dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm">
                  Start Building <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
