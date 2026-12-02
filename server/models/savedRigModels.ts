import { z } from 'zod';
import { ExperimentKindSchema } from './labRunModels';

export const ApparatusModeSchema = z.enum(['pre_assembled', 'build_rig']);

export const SaveRigSchema = z.object({
  experiment: ExperimentKindSchema,
  name: z.string().trim().min(2, 'Rig name must be at least 2 characters').max(100),
  mode: ApparatusModeSchema.default('build_rig'),
  stagedIds: z.array(z.string().trim().min(1).max(60)).max(20),
});

export type SaveRigInput = z.infer<typeof SaveRigSchema>;

export interface SavedRigRecord extends SaveRigInput {
  id: string;
  userId: string;
  updatedAt: string;
}
