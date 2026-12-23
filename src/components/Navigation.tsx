import React, { useState } from 'react';
import {
  Home,
  Users,
  CalendarDays,
  Landmark,
  Award,
  BookOpen,
  MoreHorizontal,
  FolderTree,
  Settings,
  Download,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ActiveTab } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallModal } from './pwa/PWAInstallModal';

export const Navigation: React.FC = () => {
  const { activeTab, setActiveTab, isPublicView } = useApp();
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const { isInstallable, isInstalled } = usePWAInstall();

  const isMoreActive =
    activeTab === 'organizers' ||
    activeTab === 'student-points' ||
    activeTab === 'program-categories' ||
    activeTab === 'settings';

  const navItems: {
    id: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    isActive: () => boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: Home,
      isActive: () => activeTab === 'dashboard',
      onClick: () => handleTabClick('dashboard'),
    },
    {
      id: 'programs',
      label: 'Programs',
      icon: CalendarDays,
      isActive: () =>
        activeTab === 'programs' ||
        activeTab === 'program_details' ||
        activeTab === 'program-details',
      onClick: () => handleTabClick('programs'),
    },
    {
      id: 'publications',
      label: 'Publications',
      icon: BookOpen,
      isActive: () => activeTab === 'publications',
      onClick: () => handleTabClick('publications'),
    },
    {
      id: 'treasury-dashboard',
      label: 'Treasury',
      icon: Landmark,
      isActive: () => activeTab.startsWith('treasury'),
      onClick: () => handleTabClick('treasury-dashboard'),
    },
    {
      id: 'more',
      label: 'More',
      icon: MoreHorizontal,
      isActive: () => showMoreSheet || isMoreActive,
      onClick: () => setShowMoreSheet(true),
    },
  ];

  const handleTabClick = (tabId: ActiveTab) => {
    setShowMoreSheet(false);
    setActiveTab(tabId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const drawerItems: {
    id: string;
    label: string;
    description: string;
    icon: React.FC<{ className?: string }>;
    active: boolean;
    onClick: () => void;
    hidden?: boolean;
  }[] = [
    {
      id: 'organizers',
      label: 'Organizers & Bearers',
      description: 'Executive committee & leadership directory',
      icon: Users,
      active: activeTab === 'organizers',
      onClick: () => handleTabClick('organizers'),
    },
    {
      id: 'student-points',
      label: 'Student Points',
      description: 'Merit records, awards & leaderboard',
      icon: Award,
      active: activeTab === 'student-points',
      onClick: () => handleTabClick('student-points'),
    },
    {
      id: 'program-categories',
      label: 'Categories & Subcategories',
      description: 'Organize program taxonomy',
      icon: FolderTree,
      active: activeTab === 'program-categories',
      onClick: () => handleTabClick('program-categories'),
      hidden: isPublicView,
    },
    {
      id: 'settings',
      label: 'Organization Settings',
      description: 'Profile, backups & preferences',
      icon: Settings,
      active: activeTab === 'settings',
      onClick: () => handleTabClick('settings'),
      hidden: isPublicView,
    },
    {
      id: 'install-app',
      label: isInstalled ? 'App Installed' : 'Install App',
      description: isInstallable
        ? 'Add Munazzam to your home screen'
        : 'Offline reading & mobile quick access',
      icon: Download,
      active: false,
      onClick: () => {
        setShowMoreSheet(false);
        setShowInstallModal(true);
      },
      hidden: isInstalled,
    },
  ];

  return (
    <>
      <nav
        id="bottom-navigation-bar"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] no-print pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-md sm:max-w-lg md:max-w-xl lg:max-w-2xl mx-auto px-2 pt-1.5">
          <div className="grid grid-cols-5 gap-1 items-center justify-between text-center">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.isActive();

              return (
                <button
                  key={item.id}
                  id={`bottom-nav-${item.id}`}
                  type="button"
                  onClick={item.onClick}
                  className={`flex flex-col items-center justify-center min-h-[44px] py-1 px-1 rounded-2xl transition-all duration-200 cursor-pointer select-none group touch-manipulation ${
                    active
                      ? 'text-[#1e3a8a] font-bold'
                      : 'text-slate-400 hover:text-slate-600 font-medium'
                  }`}
                  aria-label={item.label}
                  aria-expanded={item.id === 'more' ? showMoreSheet : undefined}
                >
                  <div
                    className={`relative flex items-center justify-center p-1.5 rounded-xl transition-all duration-200 ${
                      active
                        ? 'bg-blue-50 text-[#1e3a8a] scale-105 shadow-2xs ring-1 ring-blue-900/10'
                        : 'group-active:scale-95 text-slate-400 group-hover:text-slate-600'
                    }`}
                  >
                    <Icon className="w-5 h-5 stroke-[2.1]" />
                    {active && (
                      <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[#1e3a8a]" />
                    )}
                  </div>
                  <span
                    className={`text-[10px] sm:text-[11px] tracking-tight mt-0.5 leading-tight transition-colors truncate w-full text-center ${
                      active ? 'text-[#1e3a8a] font-bold' : 'text-slate-500 font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Mobile "More" Slide-Up Sheet */}
      {showMoreSheet && (
        <div
          className="lg:hidden fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/45 backdrop-blur-[2px] no-print"
          role="dialog"
          aria-modal="true"
          aria-label="More navigation options"
          onClick={() => setShowMoreSheet(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-t-3xl border-t border-slate-200 shadow-2xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between px-1 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900 font-heading">More Modules</h2>
                <p className="text-[11px] text-slate-500">Additional Munazzam workspaces</p>
              </div>
              <button
                type="button"
                onClick={() => setShowMoreSheet(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 mt-1">
              {drawerItems
                .filter((d) => !d.hidden)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`w-full min-h-[56px] px-2 py-3 flex items-center gap-3.5 text-left transition-colors rounded-xl cursor-pointer ${
                        item.active
                          ? 'bg-emerald-50/70 text-[#0B7A5A]'
                          : 'text-slate-800 hover:bg-slate-50 active:bg-slate-100'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          item.active
                            ? 'bg-emerald-100 border-emerald-200 text-[#0B7A5A]'
                            : 'bg-slate-50 border-slate-200/80 text-slate-600'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold leading-tight truncate">{item.label}</div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">{item.description}</div>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      <PWAInstallModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
      />
    </>
  );
};

