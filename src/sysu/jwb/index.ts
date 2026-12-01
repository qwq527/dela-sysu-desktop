import { defineModule } from '../../app/module';
import { implement } from '../../core/protocol/contract';
import { jwbContract } from './contract';
import { extractDeadlines } from './main/deadlines';
import { registerJwbNotices } from './main/notice-source';

export const sysuJwbModule = defineModule({
  id: 'sysu-jwb',
  ipc: implement(jwbContract, { deadlines: extractDeadlines }),
  register() {
    registerJwbNotices();
  },
});

