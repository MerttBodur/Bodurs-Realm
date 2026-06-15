export interface Position {
  x: number;
  z: number;
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  attack: number;
  defense: number;
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;
  skillPoints: number;
}

export type NPCType = 'blacksmith' | 'healer' | 'priest' | 'warrior' | 'king';
export type EnemyType = 'spider' | 'zombie' | 'snake' | 'lion';

export interface NPCData {
  id: string;
  name: string;
  type: NPCType;
  position: { x: number; z: number };
  color: number;
  roofColor: number;
  buildingColor: number;
  dialogs: string[][];
  shopItems?: ShopItem[];
}

export interface EnemyData {
  id: string;
  name: string;
  type: EnemyType;
  position: { x: number; z: number };
  baseHp: number;
  baseAttack: number;
  baseDefense: number;
  speed: number;
  xpReward: number;
  goldReward: number;
  lootTable: LootEntry[];
  color: number;
}

export interface LootEntry {
  itemId: string;
  chance: number;
  min: number;
  max: number;
}

export interface Item {
  id: string;
  name: string;
  type: 'weapon' | 'armor' | 'potion' | 'misc';
  description: string;
  attackBonus?: number;
  defenseBonus?: number;
  hpRestore?: number;
  mpRestore?: number;
  value: number;
}

export interface InventoryItem {
  item: Item;
  quantity: number;
}

export interface SkillNode {
  id: string;
  name: string;
  description: string;
  cost: number;
  tier: number;
  col: number;
  prerequisites: string[];
  effect: { stat: keyof PlayerStats; value: number };
}

export interface ShopItem {
  itemId: string;
  price: number;
}

export type GameScreen = 'world' | 'combat' | 'dialog' | 'inventory' | 'skillTree';

export interface CombatEvent {
  source: 'player' | 'enemy'; // who acted
  type: 'attack' | 'heal';    // basic/heavy/skill all map to 'attack'
  lethal?: boolean;           // did this blow defeat the target?
  nonce: number;              // increments per event so identical actions re-fire
}

export interface CombatState {
  enemyId: string;
  enemyHp: number;
  enemyMaxHp: number;
  turn: 'player' | 'enemy';
  log: string[];
  phase: 'selecting' | 'animating' | 'result';
  result?: 'victory' | 'defeat';
  statusEffect?: { type: 'poison' | 'stun'; duration: number };
  lastEvent?: CombatEvent;
}
