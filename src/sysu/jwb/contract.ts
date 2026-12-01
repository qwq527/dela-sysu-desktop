import { z } from 'zod';
import { defineContract } from '../../core/protocol/contract';

export const deadlineCandidateSchema = z.object({
  id: z.string(),
  title: z.string(),
  due: z.string(),
  url: z.string(),
  evidence: z.string(),
});

export const jwbContract = defineContract('sysu-jwb', {
  deadlines: { input: z.undefined(), output: z.array(deadlineCandidateSchema) },
});
