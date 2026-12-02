import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './components/auth/auth-theme.css';
import './index.css';
import { validateEnv } from './libraries/env';
import { Providers } from './providers';

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
const configError = validateEnv();

if (configError) {
  root.render(
    <div role='alert' style={{ fontFamily: 'sans-serif', maxWidth: '32rem', margin: '4rem auto', padding: '1.5rem', border: '1px solid #ccc', borderRadius: '0.75rem' }}>
      <h1 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Configuration error</h1>
      <p>{configError}</p>
    </div>
  );
} else {
  root.render(
    <React.StrictMode>
      <Providers>
        <App />
      </Providers>
    </React.StrictMode>
  );
}