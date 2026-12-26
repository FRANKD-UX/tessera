import { useState } from 'react';
import BoardPage from './pages/board-vertex-terrain-intelligence-3e57308a-ba48-8002-8009-277f3953441c';
import './design-system/tokens.css';
import './design-system/themes.css';

const themes = [
  { id: "captured", label: "Light" },
  { id: "theme-3e57308a-ba48-8002-8009-277f38caa273", label: "Appearance: Dark" },
];

export default function App() {
  const [theme, setTheme] = useState(themes[0]!.id);
  return (
    <div data-tessera-theme={theme}>
      <BoardPage />
      <label style={{ display: 'inline-flex', gap: '0.5rem', padding: '1rem', fontFamily: 'system-ui' }}>
        Preview theme
        <select value={theme} onChange={event => setTheme(event.target.value)}>
          {themes.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>
    </div>
  );
}
