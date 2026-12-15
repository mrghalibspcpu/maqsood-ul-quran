import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.maqsoodulquran.app',
  appName: 'Maqsood ul Quran',
  webDir: 'dist',
  backgroundColor: '#040d18',
  android: {
    backgroundColor: '#040d18',
    allowMixedContent: false,
    captureInput: true,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#00000000',
    },
  },
};

export default config;
