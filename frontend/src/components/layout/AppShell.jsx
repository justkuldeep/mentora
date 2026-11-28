import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  Map,
  UserCircle,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  Flame,
  Compass,
  ClipboardCheck,
  Trophy,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { BrandLogo } from './PublicNavbar';
import { AIModeBadge } from '../ui/AIModeBadge';
import { cn } from '../../lib/utils';

const BASE_NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/onboarding', label: 'Goal & Assessment', icon: Compass },
  { to: '/analyze', label: 'Goal Analyzer', icon: Sparkles },
  { to: '/roadmaps', label: 'AI Roadmaps', icon: Map },
  { to: '/assessments', label: 'Quizzes & Challenges', icon: ClipboardCheck },
  { to: '/achievements', label: 'Achievements & Rank', icon: Trophy },
  { to: '/profile', label: 'Profile & Settings', icon: UserCircle },
];

export function AppShell({ children, title, subtitle, actions }) {
  const { user, logout, systemStatus } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems =
    user?.role === 'admin'
      ? [
          ...BASE_NAV_ITEMS.slice(0, 6),
          { to: '/admin', label: 'Admin Studio', icon: ShieldCheck, isAdmin: true },
          BASE_NAV_ITEMS[6],
        ]
      : BASE_NAV_ITEMS;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderLinks = (onSelect) => (
    <nav className="space-y-1">
      {navItems.map(({ to, label, icon: Icon, isAdmin }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onSelect}
          className={({ isActive }) =>
            cn(
              'flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
              isActive
                ? 'bg-[#7A1C2E] text-[#FBF8F3] shadow-sm shadow-[#7A1C2E]/25 border border-[#5E1423] translate-x-0.5'
                : 'text-[#4A403A] dark:text-[#CFC0AA] hover:bg-[#EBE0D0]/80 dark:hover:bg-[#1E181A] hover:text-[#110E0E] dark:hover:text-[#FBF8F3] hover:translate-x-0.5 border border-transparent'
            )
          }
        >
          <span className="flex items-center gap-3 min-w-0">
            <Icon className="w-4.5 h-4.5 shrink-0" />
            <span className="truncate">{label}</span>
          </span>
          {isAdmin && (
            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#110E0E]/10 dark:bg-[#F5EFE6]/10">
              Admin
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F5EFE6] dark:bg-[#0B090A] transition-colors duration-300">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-[#DFD2BE] dark:border-[#261F21] bg-[#FBF8F3]/90 dark:bg-[#110D0E]/95 backdrop-blur-xl p-4 sticky top-0 h-screen">
        <div className="px-1 pb-5 border-b border-[#E5D8C5] dark:border-[#261F21]">
          <Link to="/dashboard">
            <BrandLogo />
          </Link>
        </div>

        <div className="py-5 flex-1 overflow-y-auto">{renderLinks()}</div>

        {/* User footer card */}
        <div className="pt-4 border-t border-[#E5D8C5] dark:border-[#261F21] space-y-3">
          <AIModeBadge systemStatus={systemStatus} compact className="w-full justify-center" />
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F2E9DC] dark:bg-[#191415] border border-[#E2D5C2] dark:border-[#2C2426] transition-colors">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#7A1C2E] to-[#110E0E] flex items-center justify-center text-[#F5EFE6] font-bold text-sm shrink-0 shadow-sm">
              {(user?.name || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#110E0E] dark:text-[#F5EFE6] truncate">
                {user?.name}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize flex items-center gap-1.5">
                <span>{user?.currentLevel || 'beginner'}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-0.5 text-[#7A1C2E] dark:text-[#E59AA9] font-semibold">
                  <Flame className="w-3 h-3" /> {user?.streakDays || 0}d
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#7A1C2E] dark:hover:text-[#EE9EB0] hover:bg-[#7A1C2E]/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex animate-fade-in">
          <div
            className="fixed inset-0 bg-[#0B090A]/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#FBF8F3] dark:bg-[#110D0E] h-full p-4 flex flex-col z-10 border-r border-[#DFD2BE] dark:border-[#2A2224] animate-slide-in-left">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5D8C5] dark:border-[#2A2224]">
              <BrandLogo />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#EBE0D0] dark:hover:bg-[#1E181A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="py-5 flex-1 overflow-y-auto">{renderLinks(() => setMobileOpen(false))}</div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#7A1C2E] dark:text-[#EE9EB0] hover:bg-[#7A1C2E]/10 transition-colors"
            >
              <LogOut className="w-4 h-4" /> Log out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-[#DFD2BE] dark:border-[#261F21] bg-[#F5EFE6]/85 dark:bg-[#0B090A]/85 backdrop-blur-xl flex items-center justify-between gap-4 transition-colors duration-300">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#DFD2BE] dark:border-[#2E2527] text-[#110E0E] dark:text-[#F5EFE6]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              {title && (
                <h1 className="text-base sm:text-lg font-bold text-[#110E0E] dark:text-[#F5EFE6] truncate">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {actions}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-[#DFD2BE] dark:border-[#2E2527] text-[#110E0E] dark:text-[#F5EFE6] hover:bg-[#EBE0D0] dark:hover:bg-[#1E181A] hover:border-[#7A1C2E]/40 transition-all duration-200 active:scale-95"
              title={theme === 'dark' ? 'Switch to Light Sand mode' : 'Switch to Obsidian Black mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto page-enter">
          {children}
        </main>
      </div>
    </div>
  );
}
