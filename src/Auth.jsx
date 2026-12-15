import React, { useState, useEffect, createContext, useContext } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate } from 'react-router-dom';
import { request } from './api';

const Auth = createContext(null);
export const useAuth = () => useContext(Auth);

export function AuthProvider({ children }) {
  const cache = useQueryClient();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  function clear() {
    sessionStorage.removeItem('token');
    cache.clear();
    setUser(null);
  }
  useEffect(() => {
    window.addEventListener('session-ended', clear);
    if (sessionStorage.getItem('token')) {
      request('/me')
        .then(setUser)
        .catch(clear)
        .finally(() => setChecking(false));
    } else setChecking(false);
    return () => window.removeEventListener('session-ended', clear);
  }, []);
  async function login(id, password) {
    const result = await request('/login', { id, password });
    if (result.user.role !== 'student') throw new Error('A student account is required.');
    sessionStorage.setItem('token', result.token);
    setUser(result.user);
  }
  function logout() {
    request('/logout', {}).catch(() => {});
    clear();
  }
  if (checking) return <p role="status">Checking session…</p>;
  return <Auth.Provider value={{ user, login, logout }}>{children}</Auth.Provider>;
}

export function Protected({ children }) {
  const { user } = useAuth();
  return user?.role === 'student' ? children : <Navigate to="/login" replace />;
}

export function Login() {
  const { user, login } = useAuth();
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/dashboard" replace />;
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await login(fields.get('id').trim().toUpperCase().replace(/[ –—]+/g, '-'), fields.get('password'));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <form onSubmit={submit}>
        <small>COURSE REGISTRATION</small>
        <h1>Student sign in</h1>
        <label>
          Registration number
          <input name="id" defaultValue="SP24-BCS-088" autoComplete="username" required />
        </label>
        <div className="password">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type={visible ? 'text' : 'password'}
            autoComplete="current-password" required />
          <button type="button" onClick={()=>setVisible(!visible)}>
            {visible ? 'Hide' : 'Show'}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in →'}</button>
      </form>
    </main>
  );
}
