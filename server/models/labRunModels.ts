import { z } from 'zod';

export const ExperimentKindSchema = z.enum([
  'titration',
  'salt',
  'crystallization',
  'distillation',
]);

export type ExperimentKind = z.infer<typeof ExperimentKindSchema>;

export const MAX_LAB_RUN_PAYLOAD_BYTES = 64 * 1024; // 64 KB

export const CreateLabRunSchema = z.object({
  experiment: ExperimentKindSchema,
  title: z.string().trim().min(1).max(160),
  mode: z.string().trim().min(1).max(60).default('guided'),
  score: z.number().finite().min(0).max(100).optional(),
  grade: z.string().trim().min(1).max(40).optional(),
  integrityScore: z.number().finite().min(0).max(100).optional(),
  summary: z.string().trim().min(1).max(600),
  payload: z
    .record(z.string(), z.unknown())
    .default({})
    .refine(
      (value) => Buffer.byteLength(JSON.stringify(value), 'utf8') <= MAX_LAB_RUN_PAYLOAD_BYTES,
      {
        message: 'Lab run payload must not exceed 64 KB',
      }
    ),
});

export type CreateLabRunInput = z.infer<typeof CreateLabRunSchema>;

export interface LabRunRecord extends CreateLabRunInput {
  id: string;
  userId: string;
  createdAt: string;
}
