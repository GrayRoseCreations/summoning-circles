import { contrast, DEFAULT_SETTINGS, type Settings } from '../settings';
import { Dialog } from './Dialog';

interface Props { settings: Settings; onChange: (settings: Settings) => void; onClose: () => void }

export function SettingsDialog({ settings, onChange, onClose }: Props) {
  return (
    <Dialog title="Settings" onClose={onClose}>
      <label className="row">
        Font size
        <select value={settings.fontSize} onChange={(e) => onChange({ ...settings, fontSize: e.target.value as Settings['fontSize'] })}>
          <option value="small">Small</option>
          <option value="normal">Normal</option>
          <option value="large">Large</option>
        </select>
      </label>
      <label className="row">
        Font color
        <input type="color" value={settings.fontColor} onChange={(e) => onChange({ ...settings, fontColor: e.target.value })} />
      </label>
      <label className="row">
        Page background color
        <input type="color" value={settings.pageColor} onChange={(e) => onChange({ ...settings, pageColor: e.target.value })} />
      </label>
      {contrast(settings.fontColor, settings.pageColor) < 4.5 && (
        <p className="warning" role="status">These two colors are hard to read together.</p>
      )}
      <button type="button" onClick={() => onChange(DEFAULT_SETTINGS)}>Reset to defaults</button>
    </Dialog>
  );
}
