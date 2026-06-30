import { z } from 'zod';

export const RESERVED_USERNAMES = [
  'admin', 'api', 'null', 'undefined', 'root', 'system',
  'devquest', 'support', 'help', 'moderator', 'superuser',
];

export const usernameSchema = z
  .string()
  .min(3, 'Username must be at least 3 characters')
  .max(20, 'Username must be at most 20 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers, and underscores allowed')
  .refine((v) => !RESERVED_USERNAMES.includes(v.toLowerCase()), 'This username is reserved');

export const classSchema = z.enum([
  'frontend_knight',
  'backend_wizard',
  'fullstack_sorcerer',
  'devops_paladin',
  'design_enchanter',
  'data_oracle',
]);

export const reactionTypeSchema = z.enum(['flame', 'power', 'epic']);

export const registerSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  username: usernameSchema,
  display_name: z.string().min(1, 'Name is required').max(50, 'Name too long'),
  country: z.string().max(60).optional().nullable(),
  class: classSchema,
  lore: z.string().max(500, 'Lore must be at most 500 characters').optional().default(''),
  skills: z.array(z.string().min(1).max(40)).max(8, 'Max 8 skills').default([]),
  _hp: z.string().max(0, 'Bot detected').optional().default(''), // honeypot — must be empty
});

export const updateProfileSchema = z.object({
  display_name: z.string().min(1).max(50).optional(),
  country: z.string().max(60).nullable().optional(),
  class: classSchema.optional(),
  lore: z.string().max(500).optional(),
  avatar_url: z.string().url().nullable().optional(),
  skills: z.array(z.string().min(1).max(40)).max(6).optional(),
});

export const createPostSchema = z.object({
  content: z.string().min(1, 'Post cannot be empty').max(1000, 'Post too long'),
  media: z.array(z.object({
    url: z.string().url(),
    type: z.enum(['image', 'video']),
  })).max(10, 'Max 10 media files').default([]),
  hashtags: z.array(z.string().max(40)).max(10).optional(),
});

export const createReactionSchema = z.object({
  post_id: z.string().uuid('Invalid post id'),
  type: reactionTypeSchema,
});

export const createConnectionSchema = z.object({
  following_id: z.string().uuid('Invalid user id'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type CreateReactionInput = z.infer<typeof createReactionSchema>;
export type CreateConnectionInput = z.infer<typeof createConnectionSchema>;
