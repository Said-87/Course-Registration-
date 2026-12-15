import { useQuery } from '@tanstack/react-query';

export async function request(path, body) {
  const token = sessionStorage.getItem('token');
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && path !== '/login') {
      window.dispatchEvent(new Event('session-ended'));
    }
    throw new Error(data.message || 'Request failed.');
  }
  return data;
}

export function useRegistrations(regNo) {
  return useQuery({
    queryKey: ['registrations', regNo],
    queryFn: () => request('/registrations/' + encodeURIComponent(regNo)),
    enabled: Boolean(regNo),
    retry: false,
  });
}
