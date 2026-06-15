import type { PlayerStats } from '../game/types';

interface HUDProps {
  player: PlayerStats;
  onInventory: () => void;
  onSkillTree: () => void;
}

function Bar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-300 w-8 shrink-0">{label}</span>
      <div className="relative flex-1 h-4 bg-gray-900 rounded-sm border border-gray-600 overflow-hidden">
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
        <span className="absolute inset-0 flex items-center justify-center text-xs text-white font-bold drop-shadow">
          {value}/{max}
        </span>
      </div>
    </div>
  );
}

export function HUD({ player, onInventory, onSkillTree }: HUDProps) {
  const xpPct = Math.max(0, Math.min(100, (player.xp / player.xpToNext) * 100));

  return (
    <div className="absolute bottom-0 left-0 right-0 pointer-events-none select-none">
      {/* Bottom bar */}
      <div className="pointer-events-auto mx-auto max-w-2xl mb-3 px-3">
        <div
          className="rounded-lg border border-gray-600 p-3"
          style={{ background: 'linear-gradient(180deg, rgba(15,20,35,0.92) 0%, rgba(5,10,20,0.96) 100%)' }}
        >
          <div className="flex items-end gap-4">
            {/* Avatar + level */}
            <div className="shrink-0 flex flex-col items-center gap-1">
              <div
                className="w-12 h-12 rounded-lg border-2 border-blue-500 flex items-center justify-center text-2xl font-bold text-white"
                style={{ background: 'linear-gradient(135deg, #1a3a6e, #0d1f3c)' }}
              >
                B
              </div>
              <div className="text-xs text-yellow-300 font-bold">Lv.{player.level}</div>
            </div>

            {/* Bars */}
            <div className="flex-1 flex flex-col gap-1.5">
              <div className="text-xs font-bold text-blue-200 mb-0.5">Bodur</div>
              <Bar value={player.hp} max={player.maxHp} color="#e53935" label="HP" />
              <Bar value={player.mp} max={player.maxMp} color="#1565C0" label="MP" />
              {/* XP bar */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-300 w-8 shrink-0">XP</span>
                <div className="relative flex-1 h-2 bg-gray-900 rounded-sm border border-gray-700 overflow-hidden">
                  <div className="h-full bg-yellow-400 transition-all duration-500" style={{ width: `${xpPct}%` }} />
                </div>
                <span className="text-xs text-yellow-300">{player.xp}/{player.xpToNext}</span>
              </div>
            </div>

            {/* Stats */}
            <div className="shrink-0 flex flex-col gap-1 text-xs text-gray-300">
              <div className="flex items-center gap-1.5">
                <span className="text-red-400">⚔</span>
                <span>{player.attack}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-blue-400">🛡</span>
                <span>{player.defense}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-yellow-400">💰</span>
                <span>{player.gold}</span>
              </div>
            </div>

            {/* Buttons */}
            <div className="shrink-0 flex flex-col gap-2">
              <button
                onClick={onInventory}
                className="px-3 py-1.5 rounded text-xs font-bold text-white border border-amber-600 transition-colors"
                style={{ background: 'linear-gradient(180deg,#7c4d10,#4a2e07)' }}
              >
                🎒 Bag
              </button>
              <button
                onClick={onSkillTree}
                className="px-3 py-1.5 rounded text-xs font-bold text-white border border-purple-600 transition-colors relative"
                style={{ background: 'linear-gradient(180deg,#5b2d8c,#2d1256)' }}
              >
                ✨ Skills
                {player.skillPoints > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center font-bold">
                    {player.skillPoints}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Controls hint */}
      <div className="absolute top-3 right-3 text-xs text-gray-400 text-right pointer-events-none leading-relaxed">
        <div>🖱 Click ground to move</div>
        <div>🧙 Click NPC to talk</div>
        <div>⚔ Click enemy to fight</div>
      </div>
    </div>
  );
}
