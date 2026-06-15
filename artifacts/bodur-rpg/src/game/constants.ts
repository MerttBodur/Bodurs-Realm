import type { NPCData, EnemyData, Item, SkillNode, PlayerStats } from './types';

export const WORLD_WIDTH = 55;
export const WORLD_HEIGHT = 45;

export const NPC_DATA: NPCData[] = [
  {
    id: 'blacksmith',
    name: 'Goruk the Blacksmith',
    type: 'blacksmith',
    position: { x: 25, z: 13 },
    color: 0xCD7F32,
    roofColor: 0x5D3A1A,
    buildingColor: 0x8B4513,
    dialogs: [
      [
        "Welcome, Bodur! I forge the finest weapons in the land.",
        "My anvil has never failed me. These flames have burned for forty years.",
        "Come back when you have enough gold — I've got something special for you."
      ],
      [
        "Back again? You must be getting stronger, Bodur.",
        "The king asked me to forge a new sword last week. Finest blade I ever made.",
        "Check my wares. I just finished a new batch."
      ]
    ],
    shopItems: [
      { itemId: 'iron_sword', price: 50 },
      { itemId: 'iron_shield', price: 40 },
      { itemId: 'steel_axe', price: 80 },
    ]
  },
  {
    id: 'healer',
    name: 'Lyria the Healer',
    type: 'healer',
    position: { x: 33, z: 13 },
    color: 0x81C784,
    roofColor: 0x2E7D32,
    buildingColor: 0x388E3C,
    dialogs: [
      [
        "Greetings, brave Bodur. You look a little roughed up.",
        "My herbs and potions can mend any wound. Come to me if you're hurt.",
        "The forest spirits guide my hands. No injury is too great."
      ],
      [
        "Rest is just as important as battle, Bodur. Remember that.",
        "I've been gathering moonflowers lately. They make the strongest healing potions.",
        "Be careful out there. The creatures grow bolder every night."
      ]
    ],
    shopItems: [
      { itemId: 'health_potion', price: 15 },
      { itemId: 'greater_health_potion', price: 35 },
      { itemId: 'mana_potion', price: 20 },
    ]
  },
  {
    id: 'priest',
    name: 'Father Eldrin',
    type: 'priest',
    position: { x: 41, z: 13 },
    color: 0xFFF176,
    roofColor: 0xF9A825,
    buildingColor: 0xFDD835,
    dialogs: [
      [
        "May the light guide your path, Bodur.",
        "These are dark times. The undead stir beyond the eastern hills.",
        "Carry this blessing with you. It may protect you from dark magic.",
        "The ancient tome I study speaks of a great evil rising. Be vigilant."
      ],
      [
        "I have been praying for the village's safety, Bodur.",
        "The spirits are restless tonight. I can feel it in my old bones.",
        "Light always prevails. You are proof of that."
      ]
    ]
  },
  {
    id: 'warrior',
    name: 'Bram the Warrior',
    type: 'warrior',
    position: { x: 25, z: 29 },
    color: 0xEF5350,
    roofColor: 0xB71C1C,
    buildingColor: 0xC62828,
    dialogs: [
      [
        "Bodur! You're growing stronger every day I see you.",
        "I trained for twenty years before I could defeat a lion barehanded.",
        "Tip: Zombies are weak to heavy hits. Their bones crumble easily.",
        "Watch your flanks when fighting spiders. They strike fast and bite hard."
      ],
      [
        "A warrior's greatest weapon is his mind, Bodur. Never forget that.",
        "I saw a pack of lions near the eastern fields. Stay sharp.",
        "Use your skill when you're cornered. It can turn the tide of battle."
      ]
    ]
  },
  {
    id: 'king',
    name: 'King Aldric',
    type: 'king',
    position: { x: 34, z: 23 },
    color: 0xCE93D8,
    roofColor: 0x4A148C,
    buildingColor: 0x6A1B9A,
    dialogs: [
      [
        "Ah, Bodur. I have heard great things about you.",
        "My kingdom faces a terrible threat from the monsters that roam these lands.",
        "You are the only one brave enough to stand against them.",
        "Prove your worth by defeating them all, and you shall be rewarded handsomely.",
        "Go, champion. The people are counting on you. Do not fail us."
      ],
      [
        "How goes the hunt, Bodur?",
        "My scouts report the lion and zombie populations are growing dangerously.",
        "Each enemy you defeat makes the kingdom safer. We owe you a great debt.",
        "Return when your work is done. The throne awaits your report."
      ]
    ]
  }
];

export const ENEMY_DATA: EnemyData[] = [
  {
    id: 'spider_1',
    name: 'Giant Spider',
    type: 'spider',
    position: { x: 43, z: 10 },
    baseHp: 30,
    baseAttack: 8,
    baseDefense: 3,
    speed: 8,
    xpReward: 15,
    goldReward: 5,
    color: 0x212121,
    lootTable: [
      { itemId: 'spider_fang', chance: 0.6, min: 1, max: 2 },
      { itemId: 'health_potion', chance: 0.25, min: 1, max: 1 },
    ]
  },
  {
    id: 'spider_2',
    name: 'Giant Spider',
    type: 'spider',
    position: { x: 47, z: 16 },
    baseHp: 30,
    baseAttack: 8,
    baseDefense: 3,
    speed: 8,
    xpReward: 15,
    goldReward: 5,
    color: 0x212121,
    lootTable: [
      { itemId: 'spider_fang', chance: 0.6, min: 1, max: 2 },
      { itemId: 'health_potion', chance: 0.25, min: 1, max: 1 },
    ]
  },
  {
    id: 'zombie_1',
    name: 'Undead Zombie',
    type: 'zombie',
    position: { x: 44, z: 22 },
    baseHp: 55,
    baseAttack: 12,
    baseDefense: 6,
    speed: 3,
    xpReward: 25,
    goldReward: 8,
    color: 0x558B2F,
    lootTable: [
      { itemId: 'rotten_cloth', chance: 0.5, min: 1, max: 1 },
      { itemId: 'health_potion', chance: 0.3, min: 1, max: 1 },
      { itemId: 'iron_fragment', chance: 0.2, min: 1, max: 2 },
    ]
  },
  {
    id: 'zombie_2',
    name: 'Undead Zombie',
    type: 'zombie',
    position: { x: 48, z: 28 },
    baseHp: 55,
    baseAttack: 12,
    baseDefense: 6,
    speed: 3,
    xpReward: 25,
    goldReward: 8,
    color: 0x558B2F,
    lootTable: [
      { itemId: 'rotten_cloth', chance: 0.5, min: 1, max: 1 },
      { itemId: 'health_potion', chance: 0.3, min: 1, max: 1 },
      { itemId: 'iron_fragment', chance: 0.2, min: 1, max: 2 },
    ]
  },
  {
    id: 'snake_1',
    name: 'Venom Snake',
    type: 'snake',
    position: { x: 28, z: 37 },
    baseHp: 40,
    baseAttack: 14,
    baseDefense: 4,
    speed: 10,
    xpReward: 20,
    goldReward: 6,
    color: 0x00695C,
    lootTable: [
      { itemId: 'snake_scale', chance: 0.65, min: 1, max: 3 },
      { itemId: 'venom_sac', chance: 0.3, min: 1, max: 1 },
    ]
  },
  {
    id: 'snake_2',
    name: 'Venom Snake',
    type: 'snake',
    position: { x: 35, z: 39 },
    baseHp: 40,
    baseAttack: 14,
    baseDefense: 4,
    speed: 10,
    xpReward: 20,
    goldReward: 6,
    color: 0x00695C,
    lootTable: [
      { itemId: 'snake_scale', chance: 0.65, min: 1, max: 3 },
      { itemId: 'venom_sac', chance: 0.3, min: 1, max: 1 },
    ]
  },
  {
    id: 'lion_1',
    name: 'Savage Lion',
    type: 'lion',
    position: { x: 44, z: 35 },
    baseHp: 80,
    baseAttack: 20,
    baseDefense: 10,
    speed: 7,
    xpReward: 40,
    goldReward: 15,
    color: 0xEF6C00,
    lootTable: [
      { itemId: 'lion_claw', chance: 0.5, min: 1, max: 2 },
      { itemId: 'lion_pelt', chance: 0.4, min: 1, max: 1 },
      { itemId: 'greater_health_potion', chance: 0.2, min: 1, max: 1 },
    ]
  }
];

export const ITEMS: Record<string, Item> = {
  iron_sword: { id: 'iron_sword', name: 'Iron Sword', type: 'weapon', description: 'A sturdy iron sword. Increases attack.', attackBonus: 8, value: 50 },
  steel_axe: { id: 'steel_axe', name: 'Steel Axe', type: 'weapon', description: 'Heavy but devastatingly powerful.', attackBonus: 14, value: 80 },
  iron_shield: { id: 'iron_shield', name: 'Iron Shield', type: 'armor', description: 'Blocks enemy attacks. Increases defense.', defenseBonus: 6, value: 40 },
  health_potion: { id: 'health_potion', name: 'Health Potion', type: 'potion', description: 'Restores 30 HP.', hpRestore: 30, value: 15 },
  greater_health_potion: { id: 'greater_health_potion', name: 'Greater Health Potion', type: 'potion', description: 'Restores 70 HP.', hpRestore: 70, value: 35 },
  mana_potion: { id: 'mana_potion', name: 'Mana Potion', type: 'potion', description: 'Restores 20 MP.', mpRestore: 20, value: 20 },
  spider_fang: { id: 'spider_fang', name: 'Spider Fang', type: 'misc', description: 'A venomous spider fang. Sell for gold.', value: 8 },
  rotten_cloth: { id: 'rotten_cloth', name: 'Rotten Cloth', type: 'misc', description: 'Tattered zombie wrappings. Sell for gold.', value: 3 },
  iron_fragment: { id: 'iron_fragment', name: 'Iron Fragment', type: 'misc', description: 'A broken piece of rusted iron.', value: 5 },
  snake_scale: { id: 'snake_scale', name: 'Snake Scale', type: 'misc', description: 'Shimmering venom snake scales.', value: 10 },
  venom_sac: { id: 'venom_sac', name: 'Venom Sac', type: 'misc', description: 'A sac of potent snake venom.', value: 20 },
  lion_claw: { id: 'lion_claw', name: 'Lion Claw', type: 'misc', description: 'A razor-sharp lion claw.', value: 18 },
  lion_pelt: { id: 'lion_pelt', name: 'Lion Pelt', type: 'misc', description: 'Thick, golden lion fur.', value: 30 },
};

export const SKILL_TREE: SkillNode[] = [
  { id: 'power_strike', name: 'Power Strike', description: '+5 Attack', cost: 1, tier: 1, col: 0, prerequisites: [], effect: { stat: 'attack', value: 5 } },
  { id: 'vitality', name: 'Vitality', description: '+20 Max HP', cost: 1, tier: 1, col: 1, prerequisites: [], effect: { stat: 'maxHp', value: 20 } },
  { id: 'iron_skin', name: 'Iron Skin', description: '+4 Defense', cost: 1, tier: 1, col: 2, prerequisites: [], effect: { stat: 'defense', value: 4 } },
  { id: 'inner_focus', name: 'Inner Focus', description: '+15 Max MP', cost: 1, tier: 1, col: 3, prerequisites: [], effect: { stat: 'maxMp', value: 15 } },

  { id: 'berserker', name: 'Berserker', description: '+10 Attack', cost: 2, tier: 2, col: 0, prerequisites: ['power_strike'], effect: { stat: 'attack', value: 10 } },
  { id: 'endurance', name: 'Endurance', description: '+30 Max HP', cost: 2, tier: 2, col: 1, prerequisites: ['vitality'], effect: { stat: 'maxHp', value: 30 } },
  { id: 'fortress', name: 'Fortress', description: '+8 Defense', cost: 2, tier: 2, col: 2, prerequisites: ['iron_skin'], effect: { stat: 'defense', value: 8 } },
  { id: 'arcane_reserve', name: 'Arcane Reserve', description: '+25 Max MP', cost: 2, tier: 2, col: 3, prerequisites: ['inner_focus'], effect: { stat: 'maxMp', value: 25 } },

  { id: 'warlord', name: 'Warlord', description: '+20 Attack', cost: 3, tier: 3, col: 0, prerequisites: ['berserker'], effect: { stat: 'attack', value: 20 } },
  { id: 'champion', name: 'Champion', description: '+50 Max HP', cost: 3, tier: 3, col: 1, prerequisites: ['endurance'], effect: { stat: 'maxHp', value: 50 } },
  { id: 'bastion', name: 'Bastion', description: '+15 Defense', cost: 3, tier: 3, col: 2, prerequisites: ['fortress'], effect: { stat: 'defense', value: 15 } },
  { id: 'mana_surge', name: 'Mana Surge', description: '+40 Max MP', cost: 3, tier: 3, col: 3, prerequisites: ['arcane_reserve'], effect: { stat: 'maxMp', value: 40 } },
];

export const INITIAL_PLAYER_STATS: PlayerStats = {
  hp: 100,
  maxHp: 100,
  mp: 50,
  maxMp: 50,
  attack: 15,
  defense: 8,
  level: 1,
  xp: 0,
  xpToNext: 50,
  gold: 30,
  skillPoints: 0,
};

export const XP_TABLE = [0, 50, 120, 220, 360, 540, 760, 1020, 1320, 1660, 2060];
