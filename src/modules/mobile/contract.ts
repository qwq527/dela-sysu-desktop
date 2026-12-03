import { z } from 'zod';
import { defineContract } from '../../core/protocol/contract';

/** 手机网关状态：桌面只负责把它拉起来并展示配对信息。 */
export const mobileGatewayStatus = z.object({
  running: z.boolean(),
  baseUrl: z.string(),
  code: z.string(),
  qr: z.string(),
  error: z.string().nullable(),
});

export type MobileGatewayStatus = z.infer<typeof mobileGatewayStatus>;

export const mobileGatewayContract = defineContract('mobile-gateway', {
  status: { input: z.void(), output: mobileGatewayStatus },
  start: { input: z.void(), output: mobileGatewayStatus },
});
