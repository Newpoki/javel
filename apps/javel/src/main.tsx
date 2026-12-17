import '@javel/shared-ui/styles.css';
import { createRoot } from 'react-dom/client';

import { createApp } from './app/create-app.tsx';

const container = document.querySelector('#root');
if (container === null) {
  throw new Error('The #root element is missing from index.html.');
}

createRoot(container).render(await createApp());
