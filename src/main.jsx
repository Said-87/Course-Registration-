import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, Protected, Login, useAuth } from './Auth';
import Dashboard from './Dashboard';
import './style.css';

const client = new QueryClient();
function App() {
  const { user, logout } = useAuth();
  return (
    <>
      <header>
        <div className="row">
          <strong>
            <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
              <rect width="36" height="36" rx="10" fill="#5845db"/>
              <path d="M6 10q6-2 11 2v15q-5-4-11-2Z" fill="white"/>
              <path d="M30 10q-6-2-11 2v15q5-4 11-2Z" fill="#d5ceff"/>
            </svg> Coursebook
          </strong>
          {user && <button onClick={logout}>Sign out</button>}
        </div>
      </header>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/dashboard"
          element={
            <Protected>
              <Dashboard student={user} />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  );
}
createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>,
);
