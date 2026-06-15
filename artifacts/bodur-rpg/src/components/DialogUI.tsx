import { useState } from 'react';
import { NPC_DATA, ITEMS } from '../game/constants';
import type { InventoryItem, PlayerStats } from '../game/types';

interface DialogUIProps {
  npcId: string;
  player: PlayerStats;
  inventory: InventoryItem[];
  onClose: () => void;
  onBuy: (itemId: string, price: number) => void;
}

export function DialogUI({ npcId, player, inventory, onClose, onBuy }: DialogUIProps) {
  const npc = NPC_DATA.find(n => n.id === npcId);
  if (!npc) return null;

  const [dialogSet] = useState(() => Math.floor(Math.random() * npc.dialogs.length));
  const lines = npc.dialogs[dialogSet] ?? npc.dialogs[0];
  const [lineIndex, setLineIndex] = useState(0);
  const [showShop, setShowShop] = useState(false);

  const isLastLine = lineIndex >= lines.length - 1;

  const handleNext = () => {
    if (isLastLine) {
      if (npc.shopItems && !showShop) {
        setShowShop(true);
      } else {
        onClose();
      }
    } else {
      setLineIndex(i => i + 1);
    }
  };

  const npcPortraitColors: Record<string, string> = {
    blacksmith: 'from-amber-900 to-yellow-700',
    healer: 'from-green-800 to-green-500',
    priest: 'from-yellow-700 to-yellow-400',
    warrior: 'from-red-900 to-red-600',
    king: 'from-purple-900 to-purple-500',
  };

  const gradient = npcPortraitColors[npc.type] ?? 'from-gray-700 to-gray-500';

  return (
    <div className="absolute inset-0 flex items-end justify-center pb-24 pointer-events-none">
      <div
        className="pointer-events-auto w-full max-w-2xl mx-4 rounded-xl border border-gray-500 overflow-hidden"
        style={{ background: 'linear-gradient(180deg, rgba(10,15,30,0.96) 0%, rgba(5,8,18,0.98) 100%)' }}
      >
        {!showShop ? (
          <>
            {/* NPC Header */}
            <div className={`flex items-center gap-4 px-5 py-3 bg-gradient-to-r ${gradient}`}>
              <div className="w-12 h-12 rounded-full bg-black/30 border-2 border-white/30 flex items-center justify-center text-2xl font-bold text-white">
                {npc.name[0]}
              </div>
              <div>
                <div className="text-white font-bold text-base">{npc.name}</div>
                <div className="text-white/70 text-xs capitalize">{npc.type}</div>
              </div>
              <button
                onClick={onClose}
                className="ml-auto w-8 h-8 rounded-full bg-black/30 text-white/70 hover:text-white flex items-center justify-center text-lg"
              >
                ×
              </button>
            </div>

            {/* Dialog line */}
            <div className="px-6 py-5 min-h-[4.5rem]">
              <p className="text-gray-100 text-sm leading-relaxed">
                "{lines[lineIndex]}"
              </p>
              <div className="flex gap-1 mt-3">
                {lines.map((_, i) => (
                  <div key={i} className={`h-1 rounded-full flex-1 ${i <= lineIndex ? 'bg-blue-500' : 'bg-gray-700'}`} />
                ))}
              </div>
            </div>

            {/* Buttons */}
            <div className="flex gap-3 px-5 pb-4 justify-end">
              {npc.shopItems && isLastLine && (
                <button
                  onClick={() => setShowShop(true)}
                  className="px-4 py-2 rounded-lg text-sm font-bold text-white border border-amber-500 hover:bg-amber-900/30"
                  style={{ background: 'rgba(120,70,0,0.4)' }}
                >
                  🛒 Browse Wares
                </button>
              )}
              <button
                onClick={handleNext}
                className="px-5 py-2 rounded-lg text-sm font-bold text-white border border-blue-500 hover:bg-blue-900/30"
                style={{ background: 'rgba(21,101,192,0.4)' }}
              >
                {isLastLine ? (npc.shopItems ? 'Browse Wares →' : 'Farewell') : 'Next →'}
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Shop header */}
            <div className={`flex items-center gap-4 px-5 py-3 bg-gradient-to-r ${gradient}`}>
              <span className="text-white font-bold text-base">{npc.name}'s Wares</span>
              <span className="ml-auto text-yellow-300 font-bold text-sm">💰 {player.gold} gold</span>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-black/30 text-white/70 hover:text-white flex items-center justify-center text-lg ml-2"
              >
                ×
              </button>
            </div>

            <div className="px-5 py-4 flex flex-col gap-2 max-h-56 overflow-y-auto">
              {npc.shopItems?.map(si => {
                const item = ITEMS[si.itemId];
                if (!item) return null;
                const owned = inventory.find(inv => inv.item.id === si.itemId);
                const canAfford = player.gold >= si.price;
                return (
                  <div
                    key={si.itemId}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 border border-gray-700 bg-gray-900/40"
                  >
                    <span className="text-lg">
                      {item.type === 'weapon' ? '⚔️' : item.type === 'armor' ? '🛡️' : '🧪'}
                    </span>
                    <div className="flex-1">
                      <div className="text-white text-sm font-bold">{item.name}</div>
                      <div className="text-gray-400 text-xs">{item.description}</div>
                      {owned && <div className="text-green-400 text-xs">Owned: {owned.quantity}</div>}
                    </div>
                    <div className="text-yellow-300 text-sm font-bold mr-2">{si.price}g</div>
                    <button
                      onClick={() => onBuy(si.itemId, si.price)}
                      disabled={!canAfford}
                      className={`px-3 py-1 rounded text-xs font-bold border transition-colors ${
                        canAfford
                          ? 'text-white border-amber-500 hover:bg-amber-900/40'
                          : 'text-gray-600 border-gray-700 cursor-not-allowed'
                      }`}
                      style={canAfford ? { background: 'rgba(100,60,0,0.5)' } : {}}
                    >
                      Buy
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="px-5 pb-4 flex justify-end">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-bold text-white border border-gray-500 hover:bg-gray-800"
              >
                Leave Shop
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
