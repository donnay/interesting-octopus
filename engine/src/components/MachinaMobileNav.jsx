import React from 'react';
import { Link } from 'react-router-dom';
import { Crosshair, Dices, FolderOpen, ShoppingBag, UserPlus } from 'lucide-react';
import { openFloatingDiceTray } from '../services/rollLogService';

const MOBILE_NAV_ITEMS = [
  { id: 'generator', label: 'Create', to: '/generator', match: ['generator', 'manual', 'create'], icon: UserPlus },
  { id: 'vault', label: 'Vault', to: '/vault', match: ['vault', 'character'], icon: FolderOpen },
  { id: 'shop', label: 'Shop', to: '/shop', match: ['shop', 'outfitter'], icon: ShoppingBag },
  { id: 'combat', label: 'Combat', to: '/combat', match: ['combat', 'wizard', 'adventure', 'life'], icon: Crosshair }
];

export default function MachinaMobileNav({ activeTab }) {
  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-800 bg-[#0a0e1a]/95 backdrop-blur-md print:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      aria-label="Mobile quick tool navigation"
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.match.includes(activeTab);
          return (
            <Link
              key={item.id}
              to={item.to}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide transition-colors ${
                isActive ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => openFloatingDiceTray()}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide bg-transparent border-0 cursor-pointer transition-colors ${
            activeTab === 'dice' ? 'text-amber-400' : 'text-slate-400 hover:text-amber-300'
          }`}
          aria-label="Open Dice Roller Tray"
        >
          <Dices className="w-5 h-5" aria-hidden="true" />
          <span>Dice</span>
        </button>
      </div>
    </nav>
  );
}
