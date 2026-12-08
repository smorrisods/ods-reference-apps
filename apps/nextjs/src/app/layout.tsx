import '@ongov/ontario-design-system-component-library-react/theme.css';
import './styles.css';
import type { ReactNode } from 'react';

export const metadata = { title: 'Trillium Community Centre' };

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	);
}
