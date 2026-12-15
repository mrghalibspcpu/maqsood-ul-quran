import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';

declare global {
  interface Window {
    MaqsoodAudioBridge?: {
      updateState: (title: string, subtitle: string, isPlaying: boolean) => void;
      stop: () => void;
    };
    __maqsoodMediaAction?: (action: 'toggle' | 'next' | 'prev' | 'stop') => void;
  }
}

export const isNativeAndroid = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export async function configureNativeChrome(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#00000000' });
  } catch {
    // ignore
  }
}

export function syncNativeAudioNotification(
  title: string,
  subtitle: string,
  isPlaying: boolean,
): void {
  try {
    window.MaqsoodAudioBridge?.updateState(title, subtitle, isPlaying);
  } catch {
    // ignore on web
  }
}

export function stopNativeAudioNotification(): void {
  try {
    window.MaqsoodAudioBridge?.stop();
  } catch {
    // ignore
  }
}

export async function hapticTap(style: 'light' | 'medium' = 'light'): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Haptics.impact({ style: style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
    } else if ('vibrate' in navigator) {
      navigator.vibrate(style === 'medium' ? 18 : 10);
    }
  } catch {
    // ignore
  }
}

export async function shareText(title: string, text: string): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, dialogTitle: title });
      return true;
    }
    if (navigator.share) {
      await navigator.share({ title, text });
      return true;
    }
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function registerBackButton(handler: () => boolean): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  let removed = false;
  const subPromise = CapApp.addListener('backButton', () => {
    if (removed) return;
    const handled = handler();
    if (!handled) {
      CapApp.exitApp();
    }
  });
  return () => {
    removed = true;
    subPromise.then((h) => h.remove()).catch(() => {});
  };
}
