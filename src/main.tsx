import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { PublicPage, publicRoute } from './components/PublicPage.tsx';
import './index.css';

const route = publicRoute(window.location.pathname);

createRoot(document.getElementById('root')!).render(
  route ? <PublicPage route={route} /> : <App />,
);