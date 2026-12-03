import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '@app/App.jsx';
import './styles/index.css';

const container = document.getElementById('root');
const tree = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Hydrate only a page prerendered for this path: a rewrite can serve another
// route's document, and correcting that tree costs more than a fresh render.
const path = window.location.pathname.replace(/(.)\/$/, '$1');

if (container.getAttribute('data-prerendered') === path) {
  hydrateRoot(container, tree);
} else {
  createRoot(container).render(tree);
}
