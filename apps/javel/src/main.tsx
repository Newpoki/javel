import '@javel/shared-ui/styles.css';
import { createRoot } from 'react-dom/client';

import { createApp } from './app/create-app.tsx';
import { enableMocking } from './mocks.ts';

const container = document.querySelector('#root');
if (container === null) {
  throw new Error('The #root element is missing from index.html.');
}

await enableMocking();
createRoot(container).render(await createApp());
