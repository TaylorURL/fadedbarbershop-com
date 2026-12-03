import { ROUTES } from '@constants/shops/ShopConstants.js';

// The client wraps each loader in lazy(); the server build awaits them so prerendered
// HTML holds the real page, not a placeholder.
export const ROUTE_TABLE = [
  { path: ROUTES.services, load: () => import('@views/services/ServicesView.jsx') },
  { path: ROUTES.shop, load: () => import('@views/shops/ShopView.jsx') },
  { path: ROUTES.reviews, load: () => import('@views/reviews/ReviewsView.jsx') },
  { path: ROUTES.visit, load: () => import('@views/visits/VisitView.jsx') },
  { path: ROUTES.contact, load: () => import('@views/contact/ContactView.jsx') },
  { path: ROUTES.privacy, load: () => import('@views/privacy/PrivacyView.jsx') },
  { path: ROUTES.terms, load: () => import('@views/terms/TermsView.jsx') },
  { path: '*', load: () => import('@views/errors/NotFoundView.jsx') },
];
