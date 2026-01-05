import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.smartstudent.app",
  appName: "Smart Student",
  webDir: "out",
  server: {
    androidScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: "#1a1a2e",
      showSpinner: true,
      spinnerColor: "#FFFFFF",
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#1a1a2e",
      overlaysWebView: false,
    },
  },
  android: {
    allowMixedContent: true,
    backgroundColor: "#1a1a2e",
  },
  ios: {
    contentInset: "automatic",
  },
};

export default config;
