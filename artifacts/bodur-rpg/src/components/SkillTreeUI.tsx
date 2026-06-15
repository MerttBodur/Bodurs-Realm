import { SKILL_TREE } from '../game/constants';
import type { PlayerStats } from '../game/types';

interface SkillTreeUIProps {
  player: PlayerStats;
  unlockedSkills: string[];
  onUnlock: (skillId: string) => void;
  onClose: () => void;
}

export function SkillTreeUI({ player, unlockedSkills, onUnlock, onClose }: SkillTreeUIProps) {
  const tiers = [1, 2, 3];
  const cols = [0, 1, 2, 3];

  const canUnlock = (skillId: string) => {
    const skill = SKILL_TREE.find(s => s.id === skillId);
    if (!skill) return false;
    if (unlockedSkills.includes(skillId)) return false;
    if (player.skillPoints < skill.cost) return false;
    return skill.prerequisites.every(p => unlockedSkills.includes(p));
  };

  const colLabels = ['Strength', 'Vitality', 'Defense', 'Mana'];
  const colColors = ['text-red-400', 'text-green-400', 'text-blue-400', 'text-purple-400'];

  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.75)' }}>
      <div
        className="w-full max-w-2xl mx-4 rounded-xl border border-purple-900/60 overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #0d0a1a 0%, #060410 100%)', maxHeight: '88vh' }}
      >
        {/* Header */}
        <div
          className="flex items-center gap-3 px-5 py-3 border-b border-purple-900/40"
          style={{ background: 'linear-gradient(90deg,#2d1256,#150826)' }}
        >
          <span className="text-2xl">✨</span>
          <span className="text-purple-200 font-black text-base">Skill Tree</span>
          <div className="ml-auto flex items-center gap-2">
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-purple-600 text-sm"
              style={{ background: 'rgba(80,20,150,0.3)' }}
            >
              <span className="text-purple-300">⭐</span>
              <span className="text-purple-200 font-bold">{player.skillPoints} points</span>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/40 text-gray-400 hover:text-white flex items-center justify-center text-lg"
            >
              ×
            </button>
          </div>
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-4 gap-2 px-5 pt-4 pb-2">
          {cols.map(col => (
            <div key={col} className={`text-center text-xs font-bold ${colColors[col]}`}>
              {colLabels[col]}
            </div>
          ))}
        </div>

        {/* Skill grid */}
        <div className="px-5 pb-5 flex flex-col gap-3 overflow-y-auto">
          {tiers.map(tier => (
            <div key={tier} className="flex flex-col gap-1">
              {/* Tier label */}
              <div className="flex items-center gap-2 mb-1">
                <div className="h-px flex-1 bg-gray-800" />
                <span className="text-gray-600 text-xs">Tier {tier}</span>
                <div className="h-px flex-1 bg-gray-800" />
              </div>

              {/* Skills in this tier */}
              <div className="grid grid-cols-4 gap-2">
                {cols.map(col => {
                  const skill = SKILL_TREE.find(s => s.tier === tier && s.col === col);
                  if (!skill) return <div key={col} />;

                  const unlocked = unlockedSkills.includes(skill.id);
                  const available = canUnlock(skill.id);
                  const prereqUnlocked = skill.prerequisites.every(p => unlockedSkills.includes(p));

                  return (
                    <div key={skill.id} className="flex flex-col items-center gap-1">
                      {/* Connection line from prerequisite */}
                      {skill.prerequisites.length > 0 && (
                        <div
                          className={`w-0.5 h-3 ${prereqUnlocked ? 'bg-purple-600' : 'bg-gray-700'}`}
                        />
                      )}

                      <div
                        className={`w-full rounded-lg border p-2 flex flex-col items-center gap-1 transition-all ${
                          unlocked
                            ? 'border-purple-500 bg-purple-900/30'
                            : available
                              ? 'border-purple-700 bg-purple-900/15 cursor-pointer hover:bg-purple-900/25'
                              : 'border-gray-700 bg-gray-900/20 opacity-50'
                        }`}
                        onClick={() => available && onUnlock(skill.id)}
                      >
                        <div className={`text-xs font-bold text-center leading-tight ${unlocked ? 'text-purple-200' : 'text-gray-400'}`}>
                          {skill.name}
                        </div>
                        <div className="text-xs text-center text-gray-500">{skill.description}</div>
                        <div className="mt-0.5 flex items-center gap-1">
                          {unlocked ? (
                            <span className="text-xs text-green-400 font-bold">✓</span>
                          ) : (
                            <>
                              <span className="text-xs text-purple-400">⭐</span>
                              <span className={`text-xs font-bold ${available ? 'text-purple-300' : 'text-gray-600'}`}>
                                {skill.cost}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Current stats */}
        <div className="border-t border-gray-800 px-5 py-3 flex flex-wrap gap-4 text-xs">
          <span className="text-gray-500">Current stats:</span>
          <span className="text-red-400">⚔ ATK {player.attack}</span>
          <span className="text-green-400">❤ HP {player.maxHp}</span>
          <span className="text-blue-400">🛡 DEF {player.defense}</span>
          <span className="text-purple-400">💧 MP {player.maxMp}</span>
          <button onClick={onClose} className="ml-auto text-gray-500 hover:text-white px-3 py-1 rounded border border-gray-700">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
