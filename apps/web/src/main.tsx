import { createRoot } from 'react-dom/client';
import { presentationFailed, startPresentation } from './presentation/startPresentation';

const root = createRoot(document.getElementById('root')!);
void startPresentation(root, () => import('./app/ui/Game')).catch(() => presentationFailed(root));
