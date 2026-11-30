import React from 'react';
import ReactDOM from 'react-dom/client';
import FounderApp from './apps/FounderApp';
import ClientApp from './apps/ClientApp';
import EmployeeApp from './apps/EmployeeApp';
import { Toaster } from './components/ui/toaster';
import { Analytics } from '@vercel/analytics/react';
import { initAnalytics } from './lib/analytics';
import './styles/index.css';
import './styles/iksha.css';
import './styles/controls.css';
import './styles/actions.css';

initAnalytics();
const rootElement = document.getElementById('app');
if (rootElement) {
  const isClientView = window.location.pathname.startsWith('/c/');
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      {isClientView ? (
        <ClientApp />
      ) : window.location.pathname.startsWith('/employee') ? (
        <EmployeeApp />
      ) : (
        <FounderApp />
      )}
      <Toaster />
      {/* Client links are /c/<token>; never send the token to analytics. */}
      <Analytics beforeSend={(event) => ({ ...event, url: event.url.replace(/\/c\/[^/?#]+/, '/c/[token]') })} />
    </React.StrictMode>,
  );
}
