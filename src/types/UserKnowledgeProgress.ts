/**
 * Types and schema for user knowledge progress tracking
 */

import { Static, Type } from '@sinclair/typebox';

/**
 * Status of knowledge point learning progress
 */
export enum KnowledgePointStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

/**
 * Base schema for user knowledge progress
 */
export const UserKnowledgeProgressSchema = Type.Object({
  id: Type.Optional(Type.Integer()),
  user_id: Type.Integer(),
  knowledge_point_id: Type.Integer(),
  status: Type.Enum(KnowledgePointStatus),
  proficiency_level: Type.Optional(Type.Integer({ minimum: 1, maximum: 5 })),
  last_reviewed_at: Type.Optional(Type.String({ format: 'date-time' })),
  created_at: Type.Optional(Type.String({ format: 'date-time' })),
  updated_at: Type.Optional(Type.String({ format: 'date-time' })),
});

/**
 * Schema for creating/updating knowledge progress
 */
export const UpdateKnowledgeProgressSchema = Type.Object({
  status: Type.Enum(KnowledgePointStatus),
  proficiency_level: Type.Optional(Type.Integer({ minimum: 1, maximum: 5 })),
});

/**
 * Schema for batch updating knowledge progress
 */
export const BatchUpdateKnowledgeProgressSchema = Type.Object({
  items: Type.Array(
    Type.Object({
      knowledge_point_id: Type.Integer(),
      status: Type.Enum(KnowledgePointStatus),
      proficiency_level: Type.Optional(Type.Integer({ minimum: 1, maximum: 5 })),
    })
  ),
});

/**
 * Schema for knowledge progress statistics
 */
export const KnowledgeProgressStatsSchema = Type.Object({
  total: Type.Object({
    completed: Type.Integer(),
    in_progress: Type.Integer(),
    not_started: Type.Integer(),
    total: Type.Integer(),
  }),
  by_category: Type.Record(
    Type.String(),
    Type.Object({
      completed: Type.Integer(),
      in_progress: Type.Integer(),
      not_started: Type.Integer(),
      total: Type.Integer(),
    })
  ),
});

/**
 * Response schema for knowledge progress with statistics
 */
export const KnowledgeProgressResponseSchema = Type.Object({
  progress: Type.Array(UserKnowledgeProgressSchema),
  statistics: KnowledgeProgressStatsSchema,
});

// Type exports for TypeScript
export type UserKnowledgeProgress = Static<typeof UserKnowledgeProgressSchema>;
export type UpdateKnowledgeProgress = Static<typeof UpdateKnowledgeProgressSchema>;
export type BatchUpdateKnowledgeProgress = Static<typeof BatchUpdateKnowledgeProgressSchema>;
export type KnowledgeProgressStats = Static<typeof KnowledgeProgressStatsSchema>;
export type KnowledgeProgressResponse = Static<typeof KnowledgeProgressResponseSchema>; 