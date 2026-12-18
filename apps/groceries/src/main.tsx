import '@javel/shared-ui/styles.css';
import { captureInstallPrompt } from '@javel/groceries-feature/install';
import { applyTheme, readTheme } from '@javel/shared-ui/hooks/use-theme';
import { createRoot } from 'react-dom/client';

import { createApp } from './app/create-app.tsx';

const container = document.querySelector('#root');
if (container === null) {
  throw new Error('The #root element is missing from index.html.');
}

captureInstallPrompt();
applyTheme(readTheme());
createRoot(container).render(await createApp());
