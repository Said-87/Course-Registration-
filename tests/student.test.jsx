/** @jest-environment jsdom */
import React from 'react';
import '@testing-library/jest-dom';
import { screen, render, renderHook, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Dashboard, { CourseTable } from '../src/Dashboard';
import RegistrationForm from '../src/RegistrationForm';
import { useRegistrations } from '../src/api';

const student = { name: 'Said Ul Amin', regNo: 'SP24-BCS-088' };
const courses = [
  { code: 'CSC303', title: 'Mobile Application Development', creditHours: 3, semester: 6 },
  { code: 'CSC339', title: 'Computer Networks', creditHours: 4, semester: 6 },
];
let client;
function wrapper({ children }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => courses });
});
afterEach(() => {
  client.clear();
  delete global.fetch;
});

test('Dashboard shows the signed-in student and heading', async () => {
  render(<Dashboard student={student} />, { wrapper });
  expect(screen.getByRole('heading', { name: 'Student Dashboard' })).toBeVisible();
  expect(screen.getByText(student.name)).toBeVisible();
  expect(screen.getByText(student.regNo)).toBeVisible();
  expect(await screen.findByRole('table')).toBeVisible();
});

test('Each course row shows its code, title, credits and semester with the correct total', () => {
  render(<CourseTable courses={courses} />);
  for (const c of courses) {
    const row = screen.getByText(c.code).closest('tr');
    expect(
      within(row)
        .getAllByRole('cell')
        .map((td) => td.textContent),
    ).toEqual([c.code, c.title, String(c.creditHours), String(c.semester)]);
  }
  expect(screen.getByText('7')).toBeVisible();
});

function form() {
  const submit = jest.fn();
  render(<RegistrationForm courses={courses} student={student.regNo} onRegister={submit} />);
  return submit;
}
test('Empty fields prevent registration and show both required messages', () => {
  const submit = form();
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByText('Registration number is required.')).toBeVisible();
  expect(screen.getByText('Course is required.')).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
});

test('A malformed registration number is rejected with a valid course', () => {
  const submit = form();
  fireEvent.change(screen.getByLabelText('Registration number'), { target: { value: '088' } });
  fireEvent.change(screen.getByLabelText('Course'), { target: { value: 'CSC303' } });
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByText('Invalid registration number format.')).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
});

test('Registration hook retrieves and caches the correct API records', async () => {
  const { result } = renderHook(() => useRegistrations(student.regNo), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(fetch).toHaveBeenCalledWith(
    '/registrations/SP24-BCS-088',
    expect.objectContaining({ method: 'GET' }),
  );
  expect(result.current.data).toEqual(courses);
  expect(client.getQueryData(['registrations', student.regNo])).toEqual(courses);
});

test('Failed API call sets the hook error and shows a working retry', async () => {
  const message = 'Registration service unavailable.';
  fetch.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ message }) });
  render(<Dashboard student={student} />, { wrapper });
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  const state = client.getQueryState(['registrations', student.regNo]);
  expect(state.status).toBe('error');
  expect(state.error.message).toBe(message);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Computer Networks')).toBeVisible();
  expect(screen.queryByRole('alert')).toBeNull();
});
