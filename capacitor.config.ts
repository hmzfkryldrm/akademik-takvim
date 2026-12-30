import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hamza.akademiktakvim',
  appName: 'Akademik Takvim',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
