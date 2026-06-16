import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { ENEMY_DATA, ITEMS } from '../game/constants';
import type { CombatState, EnemyType, PlayerStats, InventoryItem } from '../game/types';

function colorToHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function shadeColor(color: number, factor: number): string {
  const r = Math.max(0, Math.min(255, Math.round(((color >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((color >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((color & 0xff) * factor)));
  return colorToHex((r << 16) | (g << 8) | b);
}

type CombatFigureVariant = EnemyType | 'player';

function CombatFigure({
  variant,
  color,
  animate,
}: {
  variant: CombatFigureVariant;
  color: number;
  animate: ReturnType<typeof useAnimationControls>;
}) {
  const base = colorToHex(color);
  const light = shadeColor(color, 1.22);
  const dark = shadeColor(color, 0.62);
  const outline = '0 0 0 2px rgba(0,0,0,0.82)';

  if (variant === 'spider') {
    return (
      <motion.div animate={animate} className="relative h-16 w-16" style={{ transformOrigin: '50% 70%' }}>
        {[0, 1, 2, 3].map(i => (
          <div
            key={`l-${i}`}
            className="absolute h-2 w-9 rounded-sm"
            style={{
              left: i < 2 ? 4 : 26,
              top: 26 + (i % 2) * 8,
              background: dark,
              boxShadow: outline,
              transform: `rotate(${i < 2 ? -24 : 24}deg)`,
            }}
          />
        ))}
        <div className="absolute h-5 w-5 rounded-sm" style={{ left: 50, top: 24, background: base, boxShadow: outline }} />
        <div className="absolute h-8 w-11 rounded-md" style={{ left: 12, top: 20, background: base, boxShadow: outline }} />
        <div className="absolute h-1.5 w-1.5 rounded-sm bg-red-500" style={{ left: 56, top: 30 }} />
      </motion.div>
    );
  }

  if (variant === 'snake') {
    return (
      <motion.div animate={animate} className="relative h-16 w-16" style={{ transformOrigin: '50% 70%' }}>
        {[0, 1, 2, 3, 4].map(i => (
          <div
            key={`s-${i}`}
            className="absolute rounded-sm"
            style={{
              left: 10 + i * 8,
              top: 34 - Math.sin(i) * 4,
              width: 16 - i,
              height: 12 - i * 0.8,
              background: i === 0 ? light : base,
              boxShadow: outline,
            }}
          />
        ))}
        <div className="absolute h-1.5 w-1.5 rounded-sm bg-yellow-300" style={{ left: 8, top: 35 }} />
      </motion.div>
    );
  }

  if (variant === 'lion') {
    return (
      <motion.div animate={animate} className="relative h-16 w-16" style={{ transformOrigin: '50% 78%' }}>
        <div className="absolute h-5 w-2 rounded-sm" style={{ left: 12, top: 24, background: dark, boxShadow: outline, transform: 'rotate(-28deg)' }} />
        <div className="absolute h-7 w-10 rounded-sm" style={{ left: 13, top: 21, background: base, boxShadow: outline }} />
        {[17, 39].map(left => (
          <div key={left} className="absolute h-4 w-2 rounded-sm" style={{ left, top: 45, background: dark, boxShadow: outline }} />
        ))}
        <div className="absolute h-8 w-8 rounded-sm" style={{ left: 37, top: 17, background: '#6b3200', boxShadow: outline }} />
        <div className="absolute h-5 w-5 rounded-sm" style={{ left: 42, top: 21, background: light, boxShadow: outline }} />
      </motion.div>
    );
  }

  const isPlayer = variant === 'player';
  const body = isPlayer ? '#1a4a90' : base;
  const head = isPlayer ? '#d4904a' : '#88a060';

  return (
    <motion.div animate={animate} className="relative h-16 w-16" style={{ transformOrigin: '50% 84%' }}>
      <div className="absolute h-4 w-6 rounded-sm" style={{ left: 20, top: 42, background: dark, boxShadow: outline }} />
      <div className="absolute h-6 w-8 rounded-sm" style={{ left: 18, top: 22, background: body, boxShadow: outline }} />
      <div className="absolute h-7 w-7 rounded-sm" style={{ left: 19, top: 7, background: head, boxShadow: outline }} />
      <div className="absolute h-1.5 w-1.5 rounded-sm bg-black" style={{ left: 25, top: 18 }} />
      <div className="absolute h-1.5 w-1.5 rounded-sm bg-black" style={{ left: 35, top: 18 }} />
      {isPlayer && (
        <div className="absolute h-3 w-4 rounded-sm" style={{ left: 15, top: 28, background: shadeColor(0x1A4A90, 1.35), boxShadow: outline }} />
      )}
    </motion.div>
  );
}

interface CombatUIProps {
  combat: CombatState;
  player: PlayerStats;
  inventory: InventoryItem[];
  unlockedSkills: string[];
  onAction: (action: 'basic' | 'heavy' | 'skill' | 'flee' | 'item', itemId?: string) => void;
}

export function CombatUI({ combat, player, inventory, unlockedSkills, onAction }: CombatUIProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  const enemyControls = useAnimationControls();
  const playerControls = useAnimationControls();

  const enemy = ENEMY_DATA.find(e => e.id === combat.enemyId);

  // Drive attack/hit/heal/death animations off the explicit combat event.
  // LEARNING HANDOFF #2: the lunge + hit-react keyframes below define combat "feel".
  useEffect(() => {
    const ev = combat.lastEvent;
    if (!ev) return;

    if (ev.type === 'heal') {
      playerControls.start({
        filter: ['brightness(1)', 'brightness(1.15) hue-rotate(70deg) saturate(2)', 'brightness(1)'],
        scale: [1, 1.08, 1],
        transition: { duration: 0.5 },
      });
      return;
    }

    // attack: attacker lunges toward the opponent; target flashes + shakes (+ dies if lethal)
    const attacker = ev.source === 'player' ? playerControls : enemyControls;
    const target = ev.source === 'player' ? enemyControls : playerControls;
    const lungeX = ev.source === 'player' ? -28 : 28; // player is on the right, enemy on the left
    const shakeX = ev.source === 'player' ? [0, 8, -6, 4, 0] : [0, -8, 6, -4, 0];

    attacker.start({ x: [0, lungeX, 0], transition: { duration: 0.3, times: [0, 0.45, 1] } });
    target
      .start({
        x: shakeX,
        filter: ['brightness(1)', 'brightness(2.4) sepia(1) saturate(3) hue-rotate(-30deg)', 'brightness(1)'],
        transition: { duration: 0.4, delay: 0.12 },
      })
      .then(() => {
        if (ev.lethal) {
          target.start({ opacity: [1, 0], y: [0, 18], rotate: [0, 12], transition: { duration: 0.5 } });
        }
      });
  }, [combat.lastEvent?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [combat.log]);

  if (!enemy) return null;

  const enemyHpPct = Math.max(0, (combat.enemyHp / combat.enemyMaxHp) * 100);
  const playerHpPct = Math.max(0, (player.hp / player.maxHp) * 100);
  const playerMpPct = Math.max(0, (player.mp / player.maxMp) * 100);

  const potions = inventory.filter(
    inv => inv.item.type === 'potion' && inv.quantity > 0
  );

  const isPlayerTurn = combat.turn === 'player' && combat.phase === 'selecting';
  const isResult = combat.phase === 'result';

  const enemyColor: Record<string, string> = {
    spider: 'from-stone-700 to-stone-500',
    zombie: 'from-green-700 to-lime-600',
    snake: 'from-teal-700 to-emerald-600',
    lion: 'from-amber-700 to-orange-500',
  };

  const gradient = enemyColor[enemy.type] ?? 'from-stone-700 to-stone-500';

  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(21,34,18,0.62)' }}>
      <div
        className="w-full max-w-xl mx-4 rounded-xl border border-gray-500 overflow-hidden flex flex-col"
        style={{ background: 'linear-gradient(180deg, #182414 0%, #0d160c 100%)', maxHeight: '90vh' }}
      >
        {/* Header */}
        <div className={`flex items-center gap-3 px-5 py-3 bg-gradient-to-r ${gradient}`}>
          <span className="text-white font-black text-sm tracking-widest uppercase">⚔ Combat</span>
          {combat.phase === 'animating' && (
            <span className="text-yellow-300 text-xs animate-pulse ml-2">…</span>
          )}
        </div>

        {/* Battle field */}
        <div className="flex items-stretch gap-0 px-5 pt-4 pb-2">
          {/* Enemy */}
          <div className="flex-1 flex flex-col items-center gap-1">
            <div
              className="w-20 h-20 rounded-xl border-2 border-gray-600 flex items-center justify-center mb-1 overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.04)' }}
            >
              <CombatFigure variant={enemy.type} color={enemy.color} animate={enemyControls} />
            </div>
            <div className="text-white text-xs font-bold">{enemy.name}</div>
            <div className="w-full h-3 bg-gray-800 rounded-sm border border-gray-600 overflow-hidden mt-0.5">
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${enemyHpPct}%`, background: enemyHpPct > 50 ? '#e53935' : enemyHpPct > 25 ? '#FF9800' : '#f44336' }}
              />
            </div>
            <div className="text-xs text-gray-400">{combat.enemyHp}/{combat.enemyMaxHp} HP</div>
            <div className="text-xs text-gray-500 mt-0.5">
              <span className="text-red-400">⚔{enemy.baseAttack}</span>
              {' '}
              <span className="text-blue-400">🛡{enemy.baseDefense}</span>
            </div>
          </div>

          {/* VS */}
          <div className="flex items-center justify-center w-10 text-gray-500 font-black text-sm">VS</div>

          {/* Player */}
          <div className="flex-1 flex flex-col items-center gap-1">
            <div
              className="w-20 h-20 rounded-xl border-2 border-blue-500 flex items-center justify-center mb-1 overflow-hidden"
              style={{ background: 'linear-gradient(135deg,#1a3a6e,#0d1f3c)' }}
            >
              <CombatFigure variant="player" color={0x1A4A90} animate={playerControls} />
            </div>
            <div className="text-white text-xs font-bold">Bodur</div>
            <div className="w-full h-3 bg-gray-800 rounded-sm border border-gray-600 overflow-hidden mt-0.5">
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${playerHpPct}%`, background: playerHpPct > 50 ? '#e53935' : playerHpPct > 25 ? '#FF9800' : '#f44336' }}
              />
            </div>
            <div className="text-xs text-gray-400">{player.hp}/{player.maxHp} HP</div>
            <div className="w-full h-2 bg-gray-800 rounded-sm border border-gray-700 overflow-hidden mt-0.5">
              <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${playerMpPct}%` }} />
            </div>
            <div className="text-xs text-gray-500">{player.mp}/{player.maxMp} MP</div>
          </div>
        </div>

        {/* Combat log */}
        <div
          ref={logRef}
          className="mx-5 rounded-lg bg-gray-900/60 border border-gray-700 p-2 h-24 overflow-y-auto text-xs text-gray-300 flex flex-col gap-0.5"
        >
          {combat.log.map((line, i) => (
            <div
              key={i}
              className={
                line.includes('Bodur') && line.includes('damage') ? 'text-blue-300' :
                line.includes(enemy.name) ? 'text-red-300' :
                line.includes('defeated') || line.includes('Victory') ? 'text-yellow-300 font-bold' :
                line.includes('Fled') ? 'text-gray-400' : ''
              }
            >
              {line}
            </div>
          ))}
        </div>

        {/* Actions or Result */}
        {isResult ? (
          <div className="px-5 py-4 text-center">
            {combat.result === 'victory' ? (
              <div>
                <div className="text-yellow-300 font-black text-lg mb-1">🏆 Victory!</div>
                <div className="text-gray-300 text-sm mb-3">
                  +{enemy.xpReward} XP · +{enemy.goldReward} Gold
                </div>
              </div>
            ) : (
              <div>
                <div className="text-red-400 font-black text-lg mb-1">💀 Defeated!</div>
                <div className="text-gray-300 text-sm mb-3">You wake up at your house…</div>
              </div>
            )}
          </div>
        ) : (
          <div className="px-5 pt-3 pb-4 flex flex-col gap-2">
            {/* Turn indicator */}
            <div className="text-center text-xs mb-1">
              {combat.turn === 'player'
                ? <span className="text-blue-300 font-bold">Your Turn</span>
                : <span className="text-red-300 font-bold animate-pulse">Enemy Turn…</span>
              }
            </div>

            {/* Combat actions */}
            <div className="grid grid-cols-3 gap-2">
              <button
                disabled={!isPlayerTurn}
                onClick={() => onAction('basic')}
                className="flex flex-col items-center gap-1 rounded-lg py-2 px-1 border transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: 'rgba(180,30,30,0.3)', borderColor: '#7f1d1d' }}
              >
                <span className="text-xl">⚔️</span>
                <span className="text-white text-xs font-bold">Basic Hit</span>
                <span className="text-gray-400 text-xs">Normal dmg</span>
              </button>

              <button
                disabled={!isPlayerTurn}
                onClick={() => onAction('heavy')}
                className="flex flex-col items-center gap-1 rounded-lg py-2 px-1 border transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: 'rgba(150,60,0,0.3)', borderColor: '#7c2d12' }}
              >
                <span className="text-xl">🪓</span>
                <span className="text-white text-xs font-bold">Heavy Hit</span>
                <span className="text-gray-400 text-xs">150% / slow</span>
              </button>

              <button
                disabled={!isPlayerTurn || player.mp < 20}
                onClick={() => onAction('skill')}
                className="flex flex-col items-center gap-1 rounded-lg py-2 px-1 border transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: 'rgba(60,30,120,0.3)', borderColor: '#4c1d95' }}
              >
                <span className="text-xl">✨</span>
                <span className="text-white text-xs font-bold">Skill</span>
                <span className="text-gray-400 text-xs">200% · 20MP</span>
              </button>
            </div>

            {/* Item + Flee row */}
            <div className="flex gap-2">
              {/* Potions */}
              <div className="flex-1 flex gap-1.5 flex-wrap">
                {potions.slice(0, 3).map(inv => (
                  <button
                    key={inv.item.id}
                    disabled={!isPlayerTurn}
                    onClick={() => { onAction('item', inv.item.id); setSelectedItem(null); }}
                    className="flex items-center gap-1 px-2 py-1 rounded border border-green-700 text-xs text-white disabled:opacity-40"
                    style={{ background: 'rgba(0,80,40,0.4)' }}
                    title={inv.item.description}
                  >
                    🧪 {inv.item.name.replace(' Potion', '')} <span className="text-gray-400">×{inv.quantity}</span>
                  </button>
                ))}
              </div>
              <button
                disabled={!isPlayerTurn}
                onClick={() => onAction('flee')}
                className="px-3 py-1 rounded border border-gray-600 text-xs text-gray-300 hover:text-white disabled:opacity-40"
                style={{ background: 'rgba(50,50,50,0.4)' }}
              >
                🏃 Flee
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
