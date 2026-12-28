import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import SoloLanding from './SoloLanding';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SoloLanding />
  </StrictMode>,
);
