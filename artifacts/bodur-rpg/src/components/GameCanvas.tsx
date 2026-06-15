import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from '../game/GameEngine';
import { ENEMY_DATA, ITEMS, SKILL_TREE, INITIAL_PLAYER_STATS, XP_TABLE } from '../game/constants';
import type { PlayerStats, InventoryItem, CombatState, CombatEvent } from '../game/types';
import { HUD } from './HUD';
import { DialogUI } from './DialogUI';
import { CombatUI } from './CombatUI';
import { InventoryUI } from './InventoryUI';
import { SkillTreeUI } from './SkillTreeUI';

type Screen = 'world' | 'combat' | 'dialog' | 'inventory' | 'skillTree' | 'title';

function rollLoot(enemyId: string): InventoryItem[] {
  const enemy = ENEMY_DATA.find(e => e.id === enemyId);
  if (!enemy) return [];
  const results: InventoryItem[] = [];
  for (const entry of enemy.lootTable) {
    if (Math.random() < entry.chance) {
      const qty = entry.min + Math.floor(Math.random() * (entry.max - entry.min + 1));
      const item = ITEMS[entry.itemId];
      if (item) results.push({ item, quantity: qty });
    }
  }
  return results;
}

function mergeInventory(inv: InventoryItem[], newItems: InventoryItem[]): InventoryItem[] {
  const result = [...inv];
  for (const newItem of newItems) {
    const existing = result.find(i => i.item.id === newItem.item.id);
    if (existing) {
      existing.quantity += newItem.quantity;
    } else {
      result.push({ ...newItem });
    }
  }
  return result;
}

function calcDamage(attack: number, defense: number, multiplier: number): number {
  const base = Math.max(1, attack * multiplier - defense);
  const variance = (Math.random() - 0.5) * base * 0.3;
  return Math.max(1, Math.round(base + variance));
}

function checkLevelUp(player: PlayerStats): PlayerStats {
  let p = { ...player };
  while (p.xp >= p.xpToNext && p.level < 10) {
    p.level += 1;
    p.xp -= p.xpToNext;
    p.xpToNext = XP_TABLE[p.level] ?? 9999;
    const hpBonus = 20;
    const mpBonus = 10;
    p.maxHp += hpBonus;
    p.maxMp += mpBonus;
    p.attack += 3;
    p.defense += 2;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.skillPoints += 1;
  }
  return p;
}

function nextEvent(prev: CombatState, ev: Omit<CombatEvent, 'nonce'>): CombatEvent {
  return { ...ev, nonce: (prev.lastEvent?.nonce ?? 0) + 1 };
}

export function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screen, setScreen] = useState<Screen>('title');
  const [player, setPlayer] = useState<PlayerStats>({ ...INITIAL_PLAYER_STATS });
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [unlockedSkills, setUnlockedSkills] = useState<string[]>([]);
  const [equippedWeaponId, setEquippedWeaponId] = useState<string | null>(null);
  const [equippedArmorId, setEquippedArmorId] = useState<string | null>(null);
  const [defeatedEnemies, setDefeatedEnemies] = useState<string[]>([]);
  const [combat, setCombat] = useState<CombatState | null>(null);
  const [dialogNpcId, setDialogNpcId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<string[]>([]);

  const notify = useCallback((msg: string) => {
    setNotifications(prev => [...prev, msg]);
    setTimeout(() => setNotifications(prev => prev.filter(m => m !== msg)), 3000);
  }, []);

  // Init Three.js engine after title screen dismissed
  useEffect(() => {
    if (screen !== 'world' && screen !== 'combat' && screen !== 'dialog') return;
    if (!canvasRef.current || engineRef.current) return;

    const engine = new GameEngine(canvasRef.current, {
      onNPCInteract: (npcId) => {
        setDialogNpcId(npcId);
        setScreen('dialog');
        engine.setInteractionEnabled(false);
      },
      onEnemyEncounter: (enemyId) => {
        const enemy = ENEMY_DATA.find(e => e.id === enemyId);
        if (!enemy) return;
        setPlayer(prev => {
          const newCombat: CombatState = {
            enemyId,
            enemyHp: enemy.baseHp,
            enemyMaxHp: enemy.baseHp,
            turn: 'player',
            log: [`⚔ A ${enemy.name} appears!`, `Bodur prepares to fight!`],
            phase: 'selecting',
          };
          setCombat(newCombat);
          setScreen('combat');
          engine.setInteractionEnabled(false);
          return prev;
        });
      }
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [screen]);

  const handleCombatAction = useCallback((action: 'basic' | 'heavy' | 'skill' | 'flee' | 'item', itemId?: string) => {
    if (!combat) return;
    const enemy = ENEMY_DATA.find(e => e.id === combat.enemyId);
    if (!enemy) return;

    let newCombat = { ...combat, log: [...combat.log] };
    let newPlayer = { ...player };

    // --- Player action ---
    if (action === 'flee') {
      if (Math.random() < 0.5) {
        newCombat.log.push('Bodur fled from battle!');
        newCombat.phase = 'result';
        newCombat.result = undefined;
        setCombat(newCombat);
        setTimeout(() => {
          setCombat(null);
          setScreen('world');
          engineRef.current?.setInteractionEnabled(true);
        }, 1500);
        return;
      } else {
        newCombat.log.push('Failed to flee! The enemy attacks!');
        // Fall through to enemy turn
      }
    } else if (action === 'item' && itemId) {
      const item = ITEMS[itemId];
      if (!item) return;
      if (item.hpRestore) {
        newPlayer.hp = Math.min(newPlayer.maxHp, newPlayer.hp + item.hpRestore);
        newCombat.log.push(`Bodur used ${item.name}! Restored ${item.hpRestore} HP.`);
      }
      if (item.mpRestore) {
        newPlayer.mp = Math.min(newPlayer.maxMp, newPlayer.mp + item.mpRestore);
        newCombat.log.push(`Bodur used ${item.name}! Restored ${item.mpRestore} MP.`);
      }
      setInventory(prev => {
        const updated = [...prev];
        const idx = updated.findIndex(i => i.item.id === itemId);
        if (idx >= 0) {
          updated[idx] = { ...updated[idx], quantity: updated[idx].quantity - 1 };
          return updated.filter(i => i.quantity > 0);
        }
        return updated;
      });
      newCombat.lastEvent = nextEvent(newCombat, { source: 'player', type: 'heal' });
      // Item use = skip enemy turn? No, enemy still attacks
    } else {
      // Combat actions
      let playerDmg = 0;
      let mpCost = 0;

      if (action === 'basic') {
        playerDmg = calcDamage(newPlayer.attack, enemy.baseDefense, 1.0);
        newCombat.log.push(`Bodur attacks! Deals ${playerDmg} damage.`);
      } else if (action === 'heavy') {
        playerDmg = calcDamage(newPlayer.attack, enemy.baseDefense, 1.5);
        newCombat.log.push(`Bodur uses Heavy Hit! Deals ${playerDmg} damage!`);
      } else if (action === 'skill') {
        mpCost = 20;
        if (newPlayer.mp < mpCost) {
          newCombat.log.push('Not enough MP for Crushing Blow!');
          setCombat(newCombat);
          return;
        }
        newPlayer.mp -= mpCost;
        playerDmg = calcDamage(newPlayer.attack, enemy.baseDefense, 2.0);
        newCombat.log.push(`Bodur unleashes Crushing Blow! Deals ${playerDmg} damage!`);
      }

      newCombat.enemyHp = Math.max(0, newCombat.enemyHp - playerDmg);
      newCombat.lastEvent = nextEvent(newCombat, {
        source: 'player',
        type: 'attack',
        lethal: newCombat.enemyHp <= 0,
      });

      // Check enemy defeated
      if (newCombat.enemyHp <= 0) {
        const loot = rollLoot(newCombat.enemyId);
        const lootNames = loot.map(l => `${l.item.name} ×${l.quantity}`).join(', ');

        newPlayer = checkLevelUp({
          ...newPlayer,
          xp: newPlayer.xp + enemy.xpReward,
          gold: newPlayer.gold + enemy.goldReward,
          xpToNext: newPlayer.xpToNext,
        });

        const leveledUp = newPlayer.level > player.level;

        newCombat.log.push(`${enemy.name} is defeated!`);
        newCombat.log.push(`+${enemy.xpReward} XP · +${enemy.goldReward} Gold`);
        if (lootNames) newCombat.log.push(`Loot: ${lootNames}`);
        if (leveledUp) newCombat.log.push(`🎉 Level Up! Now level ${newPlayer.level}!`);

        newCombat.phase = 'result';
        newCombat.result = 'victory';

        setPlayer(newPlayer);
        setCombat(newCombat);

        if (loot.length) setInventory(prev => mergeInventory(prev, loot));

        setDefeatedEnemies(prev => [...prev, newCombat.enemyId]);
        engineRef.current?.removeEnemy(newCombat.enemyId);

        setTimeout(() => {
          setCombat(null);
          setScreen('world');
          engineRef.current?.setInteractionEnabled(true);
        }, 3000);

        return;
      }
    }

    // --- Enemy turn ---
    newCombat.turn = 'enemy';
    newCombat.phase = 'animating';
    setPlayer(newPlayer);
    setCombat(newCombat);

    setTimeout(() => {
      setCombat(prev => {
        if (!prev) return prev;
        const enemyDmg = calcDamage(enemy.baseAttack, newPlayer.defense, 1.0);
        const updatedHp = Math.max(0, newPlayer.hp - enemyDmg);
        const log = [...prev.log, `${enemy.name} attacks Bodur for ${enemyDmg} damage.`];

        if (updatedHp <= 0) {
          log.push(`Bodur has been defeated...`);
          setPlayer(p => ({ ...p, hp: Math.floor(p.maxHp * 0.3) }));
          setTimeout(() => {
            setCombat(null);
            setScreen('world');
            engineRef.current?.setInteractionEnabled(true);
          }, 3000);
          return {
            ...prev,
            phase: 'result',
            result: 'defeat',
            turn: 'player',
            log,
            lastEvent: nextEvent(prev, { source: 'enemy', type: 'attack', lethal: true }),
          };
        }

        setPlayer(p => ({ ...p, hp: updatedHp }));
        return {
          ...prev,
          turn: 'player',
          phase: 'selecting',
          log,
          lastEvent: nextEvent(prev, { source: 'enemy', type: 'attack', lethal: false }),
        };
      });
    }, 1200);
  }, [combat, player]);

  const handleUnlockSkill = useCallback((skillId: string) => {
    const skill = SKILL_TREE.find(s => s.id === skillId);
    if (!skill) return;
    if (player.skillPoints < skill.cost) return;
    if (unlockedSkills.includes(skillId)) return;

    setUnlockedSkills(prev => [...prev, skillId]);
    setPlayer(prev => {
      const updated = { ...prev, skillPoints: prev.skillPoints - skill.cost };
      const stat = skill.effect.stat as keyof PlayerStats;
      (updated as Record<string, number>)[stat] = (updated[stat] as number) + skill.effect.value;
      if (stat === 'maxHp') updated.hp = Math.min(updated.hp + skill.effect.value, updated.maxHp);
      if (stat === 'maxMp') updated.mp = Math.min(updated.mp + skill.effect.value, updated.maxMp);
      return updated;
    });
    notify(`✨ Skill unlocked: ${skill.name}!`);
  }, [player.skillPoints, unlockedSkills, notify]);

  const handleUseItem = useCallback((itemId: string) => {
    const item = ITEMS[itemId];
    if (!item) return;

    if (item.type === 'potion') {
      if (item.hpRestore) {
        setPlayer(p => ({ ...p, hp: Math.min(p.maxHp, p.hp + (item.hpRestore ?? 0)) }));
        notify(`❤ Used ${item.name}: +${item.hpRestore} HP`);
      }
      if (item.mpRestore) {
        setPlayer(p => ({ ...p, mp: Math.min(p.maxMp, p.mp + (item.mpRestore ?? 0)) }));
        notify(`💙 Used ${item.name}: +${item.mpRestore} MP`);
      }
      setInventory(prev => {
        const updated = [...prev];
        const idx = updated.findIndex(i => i.item.id === itemId);
        if (idx >= 0) {
          updated[idx] = { ...updated[idx], quantity: updated[idx].quantity - 1 };
          return updated.filter(i => i.quantity > 0);
        }
        return updated;
      });
    } else if (item.type === 'weapon') {
      if (equippedWeaponId === itemId) {
        // Unequip
        setEquippedWeaponId(null);
        setPlayer(p => ({ ...p, attack: p.attack - (item.attackBonus ?? 0) }));
        notify(`Unequipped ${item.name}`);
      } else {
        // Equip (unequip old first)
        if (equippedWeaponId) {
          const old = ITEMS[equippedWeaponId];
          if (old) setPlayer(p => ({ ...p, attack: p.attack - (old.attackBonus ?? 0) }));
        }
        setEquippedWeaponId(itemId);
        setPlayer(p => ({ ...p, attack: p.attack + (item.attackBonus ?? 0) }));
        notify(`⚔ Equipped ${item.name}`);
      }
    } else if (item.type === 'armor') {
      if (equippedArmorId === itemId) {
        setEquippedArmorId(null);
        setPlayer(p => ({ ...p, defense: p.defense - (item.defenseBonus ?? 0) }));
        notify(`Unequipped ${item.name}`);
      } else {
        if (equippedArmorId) {
          const old = ITEMS[equippedArmorId];
          if (old) setPlayer(p => ({ ...p, defense: p.defense - (old.defenseBonus ?? 0) }));
        }
        setEquippedArmorId(itemId);
        setPlayer(p => ({ ...p, defense: p.defense + (item.defenseBonus ?? 0) }));
        notify(`🛡 Equipped ${item.name}`);
      }
    }
  }, [equippedWeaponId, equippedArmorId, notify]);

  const handleSellItem = useCallback((itemId: string) => {
    const item = ITEMS[itemId];
    if (!item) return;

    // Unequip first if equipped
    if (equippedWeaponId === itemId) {
      setEquippedWeaponId(null);
      setPlayer(p => ({ ...p, attack: p.attack - (item.attackBonus ?? 0) }));
    }
    if (equippedArmorId === itemId) {
      setEquippedArmorId(null);
      setPlayer(p => ({ ...p, defense: p.defense - (item.defenseBonus ?? 0) }));
    }

    setPlayer(p => ({ ...p, gold: p.gold + item.value }));
    setInventory(prev => {
      const updated = [...prev];
      const idx = updated.findIndex(i => i.item.id === itemId);
      if (idx >= 0) {
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity - 1 };
        return updated.filter(i => i.quantity > 0);
      }
      return updated;
    });
    notify(`💰 Sold ${item.name} for ${item.value} gold`);
  }, [equippedWeaponId, equippedArmorId, notify]);

  const handleBuyItem = useCallback((itemId: string, price: number) => {
    if (player.gold < price) {
      notify('Not enough gold!');
      return;
    }
    const item = ITEMS[itemId];
    if (!item) return;
    setPlayer(p => ({ ...p, gold: p.gold - price }));
    setInventory(prev => mergeInventory(prev, [{ item, quantity: 1 }]));
    notify(`Bought ${item.name}`);
  }, [player.gold, notify]);

  const handleCloseDialog = useCallback(() => {
    setDialogNpcId(null);
    setScreen('world');
    engineRef.current?.setInteractionEnabled(true);
  }, []);

  // --- Title Screen ---
  if (screen === 'title') {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center relative overflow-hidden"
        style={{ background: 'radial-gradient(ellipse at center, #1a2744 0%, #050a15 70%)' }}
      >
        {/* Stars */}
        {Array.from({ length: 60 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              width: Math.random() * 2 + 1 + 'px',
              height: Math.random() * 2 + 1 + 'px',
              left: Math.random() * 100 + '%',
              top: Math.random() * 100 + '%',
              opacity: Math.random() * 0.7 + 0.3,
            }}
          />
        ))}

        <div className="relative z-10 flex flex-col items-center gap-6 text-center px-6">
          <div className="text-6xl mb-2">⚔️</div>
          <h1 className="text-5xl font-black text-white" style={{ textShadow: '0 0 30px rgba(100,150,255,0.6)', letterSpacing: '0.05em' }}>
            BODUR'S QUEST
          </h1>
          <p className="text-blue-300 text-base max-w-sm leading-relaxed">
            An isometric RPG adventure. Explore the village, talk to its inhabitants, and battle fearsome monsters.
          </p>

          <div className="flex flex-wrap justify-center gap-3 text-sm text-gray-400 mt-2">
            <span>🧙 5 NPCs to meet</span>
            <span>⚔ 4 enemy types</span>
            <span>🎒 Inventory & loot</span>
            <span>✨ Skill tree</span>
          </div>

          <button
            onClick={() => setScreen('world')}
            className="mt-4 px-10 py-4 rounded-xl text-lg font-black text-white border-2 border-blue-500 transition-all hover:scale-105 active:scale-95"
            style={{ background: 'linear-gradient(135deg, #1565C0, #0d47a1)', boxShadow: '0 0 30px rgba(21,101,192,0.5)' }}
          >
            ▶ Begin Adventure
          </button>

          <div className="text-xs text-gray-600 mt-2">
            Click to move · Click NPCs to talk · Click enemies to fight
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative overflow-hidden bg-black">
      {/* Three.js Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ touchAction: 'none' }}
      />

      {/* Notifications */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 flex flex-col gap-1.5 pointer-events-none z-50">
        {notifications.map((n, i) => (
          <div
            key={i}
            className="px-4 py-2 rounded-lg text-sm text-white font-bold text-center"
            style={{ background: 'rgba(0,0,0,0.8)', border: '1px solid rgba(255,255,255,0.2)' }}
          >
            {n}
          </div>
        ))}
      </div>

      {/* HUD - always visible in world */}
      {(screen === 'world') && (
        <HUD
          player={player}
          onInventory={() => setScreen('inventory')}
          onSkillTree={() => setScreen('skillTree')}
        />
      )}

      {/* Dialog */}
      {screen === 'dialog' && dialogNpcId && (
        <DialogUI
          npcId={dialogNpcId}
          player={player}
          inventory={inventory}
          onClose={handleCloseDialog}
          onBuy={handleBuyItem}
        />
      )}

      {/* Combat */}
      {screen === 'combat' && combat && (
        <CombatUI
          combat={combat}
          player={player}
          inventory={inventory}
          unlockedSkills={unlockedSkills}
          onAction={handleCombatAction}
        />
      )}

      {/* Inventory */}
      {screen === 'inventory' && (
        <InventoryUI
          inventory={inventory}
          player={player}
          onClose={() => setScreen('world')}
          onUseItem={handleUseItem}
          onSellItem={handleSellItem}
        />
      )}

      {/* Skill Tree */}
      {screen === 'skillTree' && (
        <SkillTreeUI
          player={player}
          unlockedSkills={unlockedSkills}
          onUnlock={handleUnlockSkill}
          onClose={() => setScreen('world')}
        />
      )}
    </div>
  );
}
