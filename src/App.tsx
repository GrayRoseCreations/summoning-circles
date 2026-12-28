import { useEffect, useState } from 'react';
import { SettingsDialog } from './components/SettingsDialog';
import { LobbyScreen } from './screens/LobbyScreen';
import { MainScreen } from './screens/MainScreen';
import { MatchScreen } from './screens/MatchScreen';
import { PracticeScreen } from './screens/PracticeScreen';
import { applySettings, loadSettings, saveSettings, type Settings } from './settings';

const SCREENS = ['main', 'lobby', 'game', 'practice'] as const;
type Screen = (typeof SCREENS)[number];

// The screen lives in the address, so the phone's Back button works.
function currentScreen(): Screen {
  const name = window.location.hash.slice(1);
  return SCREENS.find((screen) => screen === name) ?? 'main';
}

export function App() {
  const [screen, setScreen] = useState(currentScreen);
  const [settings, setSettings] = useState(loadSettings);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const update = () => {
      setScreen(currentScreen());
      setShowSettings(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  const changeSettings = (next: Settings) => {
    setSettings(next);
    applySettings(next);
    saveSettings(next);
  };

  if (screen === 'game') return <MatchScreen />;
  if (screen === 'practice') return <PracticeScreen />;
  const openSettings = () => setShowSettings(true);
  return (
    <>
      {screen === 'lobby' ? <LobbyScreen onOpenSettings={openSettings} /> : <MainScreen onOpenSettings={openSettings} />}
      {showSettings && <SettingsDialog settings={settings} onChange={changeSettings} onClose={() => setShowSettings(false)} />}
    </>
  );
}
