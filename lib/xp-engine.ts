import { createAdminClient } from '@/lib/supabase/admin';
import type { ActionType, XpResult, Quest, Achievement } from '@/lib/types';

const COOLDOWNS: Record<string, number> = {
  post: 5 * 60 * 1000,
  react: 60 * 1000,
  connect: 2 * 60 * 1000,
  visit: 60 * 60 * 1000,
};

const XP_REWARDS: Record<string, number> = {
  post: 20,
  react: 5,
  connect: 15,
  visit: 5,
  profile_complete: 0,
  reach_level: 0,
};

const LEVEL_TITLES: Record<number, string> = {
  1: 'Wandering Dev',
  3: 'Apprentice Coder',
  5: 'Code Squire',
  8: 'Bug Hunter',
  10: 'Code Knight',
  15: 'Senior Slayer',
  20: 'Archmage of the Stack',
  25: 'Legendary Hacker',
  30: 'Grand Wizard',
  40: 'Mythic Engineer',
  50: 'DevGod',
};

export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.floor(100 * Math.pow(level - 1, 1.5));
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

export function titleForLevel(level: number): string {
  let title = LEVEL_TITLES[1];
  for (const [lvl, t] of Object.entries(LEVEL_TITLES)) {
    if (level >= Number(lvl)) title = t;
  }
  return title;
}

export function xpToNext(level: number): number {
  return xpForLevel(level + 1) - xpForLevel(level);
}

export async function processXPAction(
  userId: string,
  actionType: ActionType,
  options?: { postOwnerId?: string; skipCooldown?: boolean },
): Promise<XpResult> {
  const supabase = createAdminClient();

  const xpGained = XP_REWARDS[actionType] ?? 0;
  const questsCompleted: Quest[] = [];
  const achievementsUnlocked: Achievement[] = [];

  // 1. Check cooldown (skip for non-XP actions like reach_level, profile_complete)
  if (!options?.skipCooldown && COOLDOWNS[actionType]) {
    const { data: cooldown } = await supabase
      .from('xp_cooldowns')
      .select('last_action_at')
      .eq('user_id', userId)
      .eq('action_type', actionType)
      .maybeSingle();

    if (cooldown) {
      const elapsed = Date.now() - new Date(cooldown.last_action_at).getTime();
      if (elapsed < COOLDOWNS[actionType]) {
        return {
          xpGained: 0,
          newTotal: 0,
          leveledUp: false,
          newLevel: 0,
          newTitle: '',
          questsCompleted: [],
          achievementsUnlocked: [],
        };
      }
    }
  }

  // 2. Fetch current profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (!profile) {
    throw new Error('Profile not found');
  }

  const oldLevel = profile.level;
  const newTotal = profile.xp + xpGained;
  const newLevel = levelFromXp(newTotal);
  const leveledUp = newLevel > oldLevel;
  const newTitle = leveledUp ? titleForLevel(newLevel) : profile.title;

  // 3. Update profile XP + level
  const update: Record<string, number | string> = {
    xp: newTotal,
    level: newLevel,
    xp_to_next_level: xpToNext(newLevel),
  };
  if (leveledUp) update.title = newTitle;

  await supabase.from('profiles').update(update).eq('id', userId);

  // 4. Update quest progress for matching action_type
  const { data: quests } = await supabase
    .from('quests')
    .select('*, user_quests!inner(*)')
    .eq('user_quests.user_id', userId)
    .eq('action_type', actionType)
    .eq('user_quests.completed', false);

  for (const quest of quests ?? []) {
    const userQuest = (quest.user_quests as any)[0];
    if (!userQuest) continue;

    const newProgress = userQuest.progress + 1;
    const completed = newProgress >= quest.required_count;

    await supabase
      .from('user_quests')
      .update({
        progress: newProgress,
        completed,
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq('id', userQuest.id);

    if (completed) {
      questsCompleted.push(quest);
      // Award bonus XP for quest completion
      const bonusXp = quest.xp_reward;
      const { data: p2 } = await supabase
        .from('profiles')
        .select('xp, level')
        .eq('id', userId)
        .maybeSingle();
      if (p2) {
        const bonusTotal = p2.xp + bonusXp;
        const bonusLevel = levelFromXp(bonusTotal);
        await supabase
          .from('profiles')
          .update({
            xp: bonusTotal,
            level: bonusLevel,
            xp_to_next_level: xpToNext(bonusLevel),
            title: bonusLevel > oldLevel ? titleForLevel(bonusLevel) : newTitle,
          })
          .eq('id', userId);
      }
    }
  }

  // 5. Check achievement conditions
  const { data: allAchievements } = await supabase.from('achievements').select('*');
  const { data: unlocked } = await supabase
    .from('user_achievements')
    .select('achievement_id')
    .eq('user_id', userId);

  const unlockedIds = new Set((unlocked ?? []).map((u) => u.achievement_id));

  const { data: freshProfile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  for (const ach of allAchievements ?? []) {
    if (unlockedIds.has(ach.id)) continue;
    if (checkAchievement(ach, freshProfile, actionType, xpGained)) {
      await supabase
        .from('user_achievements')
        .insert({ user_id: userId, achievement_id: ach.id });
      achievementsUnlocked.push(ach);

      // Award achievement XP
      if (freshProfile) {
        const achTotal = freshProfile.xp + ach.xp_reward;
        const achLevel = levelFromXp(achTotal);
        await supabase
          .from('profiles')
          .update({
            xp: achTotal,
            level: achLevel,
            xp_to_next_level: xpToNext(achLevel),
            title: achLevel > oldLevel ? titleForLevel(achLevel) : newTitle,
          })
          .eq('id', userId);
      }
    }
  }

  // 6. Update cooldown
  if (!options?.skipCooldown && COOLDOWNS[actionType]) {
    await supabase
      .from('xp_cooldowns')
      .upsert(
        { user_id: userId, action_type: actionType, last_action_at: new Date().toISOString() },
        { onConflict: 'user_id,action_type' },
      );
  }

  const finalProfile = await supabase
    .from('profiles')
    .select('xp, level, title')
    .eq('id', userId)
    .maybeSingle();

  return {
    xpGained,
    newTotal: finalProfile.data?.xp ?? newTotal,
    leveledUp: (finalProfile.data?.level ?? newLevel) > oldLevel,
    newLevel: finalProfile.data?.level ?? newLevel,
    newTitle: finalProfile.data?.title ?? newTitle,
    questsCompleted,
    achievementsUnlocked,
  };
}

function checkAchievement(
  ach: Achievement,
  profile: any,
  actionType: string,
  xpGained: number,
): boolean {
  const cond = ach.condition_type;
  const val = ach.condition_value;

  switch (cond) {
    case 'level':
      return profile?.level >= val;
    case 'post':
      // checked via post count — handled separately if needed
      return actionType === 'post' && val <= 1;
    case 'connect':
      return actionType === 'connect' && val <= 1;
    case 'allies':
      return profile?.allies_count >= val;
    case 'following':
      return profile?.following_count >= val;
    case 'xp':
      return profile?.xp >= val;
    default:
      return false;
  }
}
