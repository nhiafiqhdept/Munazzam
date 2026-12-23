import React, { useState } from 'react';
import {
  ChevronDown,
  PlusCircle,
  Settings,
  LogOut,
  Eye,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEFAULT_ORG_LOGO } from '../utils/helpers';
import { NotificationBell } from './notifications/NotificationBell';

interface HeaderProps {
  onOpenAdminLogin?: () => void;
  onOpenNewOrgModal?: () => void;
  onOpenOnboarding?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenNewOrgModal,
  onOpenOnboarding,
}) => {
  const handleOpenNewOrg = onOpenNewOrgModal || onOpenOnboarding || (() => {});
  const {
    currentOrg,
    organizations,
    currentOrgId,
    setCurrentOrgId,
    activeTab,
    setActiveTab,
    isPublicView,
    exitPublicView,
  } = useApp();
  const [showOrgDropdown, setShowOrgDropdown] = useState(false);

  if (!currentOrg) return null;

  const isSettingsActive = activeTab === 'settings';

  const desktopNavTabs = [
    { id: 'dashboard' as const, label: 'Dashboard' },
    { id: 'organizers' as const, label: 'Organizers' },
    { id: 'programs' as const, label: 'Programs' },
    { id: 'treasury-dashboard' as const, label: 'Treasury' },
    { id: 'student-points' as const, label: 'Points' },
    { id: 'publications' as const, label: 'Publications' },
  ];

  const isNavActive = (id: string) => {
    if (id === 'dashboard') return activeTab === 'dashboard';
    if (id === 'organizers') return activeTab === 'organizers';
    if (id === 'programs') return activeTab === 'programs' || activeTab === 'program_details' || activeTab === 'program-details';
    if (id === 'treasury-dashboard') return activeTab.startsWith('treasury');
    if (id === 'student-points') return activeTab === 'student-points';
    if (id === 'publications') return activeTab === 'publications';
    return false;
  };

  return (
    <header className="bg-white border-b border-slate-200/80 sticky top-0 z-40 shadow-xs backdrop-blur-md bg-white/95">
      <div className="max-w-7xl lg:max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-start sm:items-center justify-between py-2.5 sm:py-3.5 lg:py-4 gap-3 sm:gap-4">
          {/* Main Brand Identity Section */}
          <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 lg:gap-4 min-w-0">
            {/* Organization Logo */}
            <div className="relative group shrink-0 mt-0.5 sm:mt-0">
              <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-slate-50 border-2 border-blue-900/20 p-1 shadow-xs flex items-center justify-center overflow-hidden transition-transform group-hover:scale-105">
                <img
                  src={currentOrg.logo || DEFAULT_ORG_LOGO}
                  alt={`${currentOrg.name} Logo`}
                  className="w-full h-full object-contain rounded-xl"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = DEFAULT_ORG_LOGO;
                  }}
                />
              </div>
            </div>

            {/* Organization & Institution Name */}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-sm sm:text-lg md:text-xl font-bold text-slate-900 tracking-tight font-heading leading-snug break-words">
                  {currentOrg.name}
                </h1>

                {/* Multi-Org Switcher dropdown button (only in private admin view) */}
                {organizations.length > 1 && !isPublicView && (
                  <div className="relative shrink-0 inline-flex items-center">
                    <button
                      id="org-switcher-dropdown-btn"
                      onClick={() => setShowOrgDropdown(!showOrgDropdown)}
                      className="p-1 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                      title="Switch Organization"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>

                    {showOrgDropdown && (
                      <div className="absolute left-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95">
                        <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                          Switch Organization
                        </div>
                        {organizations.map((org) => (
                          <button
                            key={org.id}
                            onClick={() => {
                              setCurrentOrgId(org.id);
                              setShowOrgDropdown(false);
                            }}
                            className={`w-full px-3 py-2.5 text-left flex items-center gap-2.5 text-xs transition-colors cursor-pointer ${
                              org.id === currentOrgId
                                ? 'bg-blue-50 text-blue-950 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <img
                              src={org.logo || DEFAULT_ORG_LOGO}
                              alt=""
                              className="w-6 h-6 rounded-md object-cover border border-slate-200"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = DEFAULT_ORG_LOGO;
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{org.name}</p>
                              <p className="text-[10px] text-slate-500 truncate">{org.college_name}</p>
                            </div>
                          </button>
                        ))}
                        <div className="pt-2 mt-1 border-t border-slate-100 px-2">
                          <button
                            onClick={() => {
                              setShowOrgDropdown(false);
                              handleOpenNewOrg();
                            }}
                            className="w-full py-1.5 px-2.5 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                            <span>Add New Organization</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap text-xs sm:text-sm text-slate-600 font-medium leading-snug">
                <span className="text-blue-950 font-semibold break-words">{currentOrg.college_name}</span>
                {currentOrg.academic_year && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500 text-xs sm:text-sm font-medium">
                      {currentOrg.academic_year}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Center: Desktop Navigation Bar (Desktop Only) */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/80 shadow-2xs">
            {desktopNavTabs.map((tab) => {
              const active = isNavActive(tab.id);
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer select-none whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#1e3a8a] shadow-xs border border-slate-200/60 font-black'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Upper Right Corner: Academic Year Pill & Settings / Exit Public Button */}
          <div className="flex items-center gap-2 shrink-0 pt-0.5">
            {isPublicView ? (
              <>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-900 border border-blue-200/80 rounded-full text-[11px] font-bold tracking-tight">
                  <Eye className="w-3 h-3 text-blue-700" />
                  <span>Public View</span>
                </span>
                <button
                  id="header-exit-public-btn"
                  onClick={exitPublicView}
                  className="p-2 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900 shadow-2xs transition-all duration-200 flex items-center gap-1.5 cursor-pointer select-none text-xs font-semibold"
                  title="Return to Login & Search"
                  aria-label="Exit to Sign In"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Sign In</span>
                </button>
              </>
            ) : (
              <>
                {currentOrg.academic_year && (
                  <span className="hidden xs:inline-flex px-2.5 py-0.5 sm:px-3 sm:py-1 bg-emerald-50 text-emerald-800 border border-emerald-200/80 rounded-full text-[11px] sm:text-xs font-bold tracking-tight">
                    {currentOrg.academic_year}
                  </span>
                )}
                <NotificationBell />
                <button
                  id="header-settings-btn"
                  onClick={() => {
                    setActiveTab('settings');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`p-2 sm:px-3 sm:py-1.5 rounded-xl border transition-all duration-200 flex items-center gap-1.5 cursor-pointer select-none text-xs font-semibold ${
                    isSettingsActive
                      ? 'bg-emerald-50 text-[#0B7A5A] border-emerald-300 shadow-xs'
                      : 'bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border-slate-200 shadow-2xs'
                  }`}
                  title="Organization Settings"
                  aria-label="Settings"
                >
                  <Settings className={`w-4 h-4 transition-transform duration-200 ${isSettingsActive ? 'rotate-45 text-[#0B7A5A]' : 'group-hover:rotate-45'}`} />
                  <span className="hidden sm:inline">Settings</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

