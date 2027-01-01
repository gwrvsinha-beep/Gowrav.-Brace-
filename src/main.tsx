import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {preloadSplitImages} from './utils/preloadImages.ts';

preloadSplitImages();

createRoot(document.getElementById('root')!).render(<App />);
