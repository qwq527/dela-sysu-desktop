import { Smartphone } from 'lucide-react';
import { defineView } from '../../../app/module';
import { MobileView } from './MobileView';

declare module '../../../app/module' {
  interface NavTargets {
    mobile: Record<never, never>;
  }
}

export const mobileView = defineView({
  pages: {
    mobile: {
      component: MobileView,
      nav: { label: '手机连接', icon: Smartphone },
    },
  },
});
