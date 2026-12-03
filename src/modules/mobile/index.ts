import { defineModule } from '../../app/module';
import { implement } from '../../core/protocol/contract';
import { mobileGatewayContract } from './contract';
import { startGateway, statusGateway } from './main/gateway';

export const mobileModule = defineModule({
  id: 'mobile-gateway',
  ipc: implement(mobileGatewayContract, {
    status: () => statusGateway(),
    start: () => startGateway(),
  }),
  start: () => {
    void startGateway();
  },
});
