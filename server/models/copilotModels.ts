import { z } from 'zod';

export const CopilotExperimentSchema = z.enum([
  'titration',
  'salt',
  'crystallization',
  'distillation',
]);

export type CopilotExperiment = z.infer<typeof CopilotExperimentSchema>;

export const CopilotHistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(600),
});

export type CopilotHistoryMessage = z.infer<typeof CopilotHistoryMessageSchema>;

export const CopilotRequestSchema = z.object({
  experiment: CopilotExperimentSchema,
  question: z.string().trim().min(1).max(600),
  isUnknownExam: z.boolean(),
  telemetrySummary: z.string().trim().max(800).optional(),
  history: z.array(CopilotHistoryMessageSchema).max(8).optional(),
});

export type CopilotRequest = z.infer<typeof CopilotRequestSchema>;

export const CopilotResponseSchema = z.object({
  reply: z.string().trim().min(1).max(2000),
  followUpPrompts: z.array(z.string().trim().min(1).max(160)).min(1).max(4),
  examSafeMode: z.boolean(),
  source: z.enum(['gemini', 'offline_socratic']),
});

export type CopilotResponse = z.infer<typeof CopilotResponseSchema>;
