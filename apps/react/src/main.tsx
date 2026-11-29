import '@ongov/ontario-design-system-component-library-react/theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './app.css';
import { registerMockWorker } from './mocks/browser';

async function startApp() {
	if (import.meta.env.DEV) {
		await registerMockWorker();
	}

	const rootElement = document.getElementById('root');
	if (!rootElement) {
		throw new Error('The application root element is missing.');
	}

	createRoot(rootElement).render(
		<StrictMode>
			<App />
		</StrictMode>,
	);
}

void startApp();
