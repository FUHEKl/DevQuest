export type ClassType =
  | 'frontend_knight'
  | 'backend_wizard'
  | 'fullstack_sorcerer'
  | 'devops_paladin'
  | 'design_enchanter'
  | 'data_oracle';

export type ReactionType = 'flame' | 'power' | 'epic';

export type QuestType = 'daily' | 'weekly' | 'epic';

export type ActionType =
  | 'post'
  | 'react'
  | 'connect'
  | 'profile_complete'
  | 'reach_level'
  | 'visit';

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  country: string | null;
  class: ClassType | null;
  lore: string;
  avatar_url: string | null;
  level: number;
  xp: number;
  xp_to_next_level: number;
  title: string;
  stat_str: number;
  stat_int: number;
  stat_cha: number;
  stat_wis: number;
  allies_count: number;
  following_count: number;
  created_at: string;
  updated_at: string;
}

export interface Skill {
  id: string;
  user_id: string;
  skill_name: string;
}

export interface PostMedia {
  url: string;
  type: 'image' | 'video';
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  xp_earned: number;
  media: PostMedia[];
  created_at: string;
}

export interface Reaction {
  id: string;
  post_id: string;
  user_id: string;
  type: ReactionType;
}

export interface Connection {
  id: string;
  follower_id: string;
  following_id: string;
  status: string;
  created_at: string;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  xp_reward: number;
  type: QuestType;
  required_count: number;
  action_type: ActionType;
}

export interface UserQuest {
  id: string;
  user_id: string;
  quest_id: string;
  progress: number;
  completed: boolean;
  completed_at: string | null;
  reset_at: string | null;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  xp_reward: number;
  condition_type: string;
  condition_value: number;
  unlocked?: boolean;
}

export interface UserAchievement {
  id: string;
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  xp_earned: number;
  media: PostMedia[];
  hashtags: string[];
  created_at: string;
}

export interface PostWithMeta extends Post {
  author_username?: string;
  author_display_name?: string;
  author_avatar_url?: string | null;
  author_class?: ClassType | null;
  author_is_platform?: boolean;
  reactions?: Reaction[];
  reaction_counts?: { flame: number; power: number; epic: number };
  user_reaction?: ReactionType | null;
}

export interface XpResult {
  xpGained: number;
  newTotal: number;
  leveledUp: boolean;
  newLevel: number;
  newTitle: string;
  questsCompleted: Quest[];
  achievementsUnlocked: Achievement[];
}

export interface ApiSuccess<T> {
  data: T;
  error: null;
}

export interface ApiError {
  data: null;
  error: { message: string; code?: string };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface Database {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Partial<Profile>; Update: Partial<Profile> };
      skills: { Row: Skill; Insert: Partial<Skill>; Update: Partial<Skill> };
      posts: { Row: Post; Insert: Partial<Post>; Update: Partial<Post> };
      reactions: { Row: Reaction; Insert: Partial<Reaction>; Update: Partial<Reaction> };
      connections: { Row: Connection; Insert: Partial<Connection>; Update: Partial<Connection> };
      quests: { Row: Quest; Insert: Partial<Quest>; Update: Partial<Quest> };
      user_quests: { Row: UserQuest; Insert: Partial<UserQuest>; Update: Partial<UserQuest> };
      achievements: { Row: Achievement; Insert: Partial<Achievement>; Update: Partial<Achievement> };
      user_achievements: { Row: UserAchievement; Insert: Partial<UserAchievement>; Update: Partial<UserAchievement> };
      xp_cooldowns: {
        Row: { id: string; user_id: string; action_type: string; last_action_at: string };
        Insert: { user_id: string; action_type: string; last_action_at?: string };
        Update: Partial<{ id: string; user_id: string; action_type: string; last_action_at: string }>;
      };
      rate_limit_log: {
        Row: { id: string; user_id: string; action: string; attempted_at: string };
        Insert: { user_id: string; action: string };
        Update: Partial<{ id: string; user_id: string; action: string; attempted_at: string }>;
      };
    };
  };
}
