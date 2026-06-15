import { ITEMS } from '../game/constants';
import type { InventoryItem, PlayerStats } from '../game/types';

interface InventoryUIProps {
  inventory: InventoryItem[];
  player: PlayerStats;
  onClose: () => void;
  onUseItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
}

const TYPE_ICON: Record<string, string> = {
  weapon: '⚔️',
  armor: '🛡️',
  potion: '🧪',
  misc: '💎',
};

export function InventoryUI({ inventory, player, onClose, onUseItem, onSellItem }: InventoryUIProps) {
  const equippedWeapon = inventory.find(i => i.item.type === 'weapon');
  const equippedArmor = inventory.find(i => i.item.type === 'armor');

  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div
        className="w-full max-w-lg mx-4 rounded-xl border border-amber-800/60 overflow-hidden flex flex-col"
        style={{ background: 'linear-gradient(180deg, #12100a 0%, #0a0803 100%)', maxHeight: '85vh' }}
      >
        {/* Header */}
        <div
          className="flex items-center gap-3 px-5 py-3 border-b border-amber-900/40"
          style={{ background: 'linear-gradient(90deg,#3d2400,#1e1200)' }}
        >
          <span className="text-2xl">🎒</span>
          <span className="text-amber-200 font-black text-base">Inventory</span>
          <span className="ml-auto text-yellow-300 text-sm font-bold">💰 {player.gold} gold</span>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-black/40 text-gray-400 hover:text-white flex items-center justify-center text-lg ml-2"
          >
            ×
          </button>
        </div>

        {/* Equipment slots */}
        <div className="px-5 py-3 border-b border-gray-800 flex gap-3">
          <div className="flex-1">
            <div className="text-xs text-gray-500 mb-1">Weapon</div>
            <div
              className={`rounded-lg border px-3 py-2 text-sm ${equippedWeapon ? 'border-amber-700 bg-amber-900/20 text-amber-200' : 'border-gray-700 bg-gray-900/40 text-gray-600'}`}
            >
              {equippedWeapon ? `⚔️ ${equippedWeapon.item.name}` : '— Empty —'}
            </div>
          </div>
          <div className="flex-1">
            <div className="text-xs text-gray-500 mb-1">Armor</div>
            <div
              className={`rounded-lg border px-3 py-2 text-sm ${equippedArmor ? 'border-blue-700 bg-blue-900/20 text-blue-200' : 'border-gray-700 bg-gray-900/40 text-gray-600'}`}
            >
              {equippedArmor ? `🛡️ ${equippedArmor.item.name}` : '— Empty —'}
            </div>
          </div>
        </div>

        {/* Item list */}
        <div className="overflow-y-auto flex-1 px-5 py-3">
          {inventory.length === 0 ? (
            <div className="text-center py-8 text-gray-600">
              <div className="text-3xl mb-2">📦</div>
              <div className="text-sm">Your bag is empty.</div>
              <div className="text-xs mt-1 text-gray-700">Defeat enemies to collect loot!</div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {inventory.map(invItem => {
                const item = invItem.item;
                const isEquipment = item.type === 'weapon' || item.type === 'armor';
                const isPotion = item.type === 'potion';
                const isEquipped = (equippedWeapon?.item.id === item.id) || (equippedArmor?.item.id === item.id);

                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 border ${isEquipped ? 'border-amber-600 bg-amber-900/15' : 'border-gray-700 bg-gray-900/30'}`}
                  >
                    <span className="text-xl">{TYPE_ICON[item.type]}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-white text-sm font-bold">{item.name}</span>
                        {isEquipped && <span className="text-xs text-amber-400 bg-amber-900/40 px-1.5 py-0.5 rounded">Equipped</span>}
                        <span className="text-gray-500 text-xs ml-auto">×{invItem.quantity}</span>
                      </div>
                      <div className="text-gray-400 text-xs truncate">{item.description}</div>
                      {item.attackBonus && <div className="text-red-400 text-xs">+{item.attackBonus} ATK</div>}
                      {item.defenseBonus && <div className="text-blue-400 text-xs">+{item.defenseBonus} DEF</div>}
                      {item.hpRestore && <div className="text-green-400 text-xs">Restores {item.hpRestore} HP</div>}
                      {item.mpRestore && <div className="text-blue-300 text-xs">Restores {item.mpRestore} MP</div>}
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      {(isEquipment || isPotion) && (
                        <button
                          onClick={() => onUseItem(item.id)}
                          className="px-3 py-1 rounded text-xs font-bold text-white border border-green-700 hover:bg-green-900/30"
                          style={{ background: 'rgba(0,80,40,0.4)' }}
                        >
                          {isPotion ? 'Use' : isEquipped ? 'Unequip' : 'Equip'}
                        </button>
                      )}
                      <button
                        onClick={() => onSellItem(item.id)}
                        className="px-3 py-1 rounded text-xs text-gray-400 border border-gray-700 hover:text-yellow-300 hover:border-yellow-700"
                      >
                        {item.value}g Sell
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-gray-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg text-sm font-bold text-white border border-gray-600 hover:bg-gray-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
