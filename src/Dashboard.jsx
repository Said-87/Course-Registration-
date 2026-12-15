import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRegistrations, request } from './api';
import RegistrationForm from './RegistrationForm';

function creditTotal(courses) {
  return courses.reduce((n, course) => n + course.creditHours, 0);
}

export function CourseTable({ courses }) {
  const total = creditTotal(courses);
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Course Code</th>
            <th>Course Title</th>
            <th>Credit Hours</th>
            <th>Semester</th>
          </tr>
        </thead>
        <tbody>
          {courses.map((c) => (
            <tr key={c.code}>
              <td>
                <b>{c.code}</b>
              </td>
              <td>{c.title}</td>
              <td>{c.creditHours}</td>
              <td>{c.semester}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan="2">Total Credit Hours</th>
            <td>{total}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Failure({ query }) {
  return (
    <div className="notice">
      <p role="alert">{query.error.message}</p>
      <button onClick={() => query.refetch()}>Retry</button>
    </div>
  );
}

function AddCourse({ regNo, registered, close }) {
  const cache = useQueryClient();
  const catalog = useQuery({
    queryKey: ['courses'],
    queryFn: () => request('/courses'),
    retry: false,
  });
  const save = useMutation({
    mutationFn: (values) => request('/registrations', values),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['registrations', regNo] });
      close();
    },
  });
  if (catalog.isPending) return <p role="status">Loading courses…</p>;
  if (catalog.isError) return <Failure query={catalog} />;
  const available = catalog.data.filter((c) => !registered.some((r) => r.code === c.code));
  if (!available.length) return <p>All available courses are registered.</p>;
  return (
    <>
      <RegistrationForm
        courses={available}
        student={regNo}
        onRegister={save.mutate}
        busy={save.isPending}
      />
      {save.isError && <p role="alert">{save.error.message}</p>}
    </>
  );
}

export default function Dashboard({ student }) {
  const query = useRegistrations(student.regNo);
  const [open, setOpen] = useState(false);
  return (
    <main className="dashboard">
      <h1>Student Dashboard</h1>
      <section className="profile">
        <div className="identity">
          <span className="avatar" aria-hidden="true">{student.name.split(' ').map(w=>w[0]).join('')}</span>
          <strong>{student.name}</strong>
          <span>{student.regNo}</span>
        </div>
        {query.isSuccess && <dl>
          <div><dt>Courses</dt><dd>{query.data.length}</dd></div>
          <div><dt>Credit hours</dt><dd>{creditTotal(query.data)}</dd></div>
        </dl>}
      </section>
      <section className="card">
        <div className="row">
          <h2>Registered courses</h2>
          {query.isSuccess && (
            <button onClick={() => setOpen(!open)}>{open ? 'Cancel' : '+ Add course'}</button>
          )}
        </div>
        {query.isFetching && (
          <p role="status">
            <span className="spinner" /> Loading registrations…
          </p>
        )}
        {query.isError && <Failure query={query} />}
        {query.isSuccess && (
          <>
            {open && (
              <aside>
                <AddCourse
                  regNo={student.regNo}
                  registered={query.data}
                  close={() => setOpen(false)}
                />
              </aside>
            )}
            {query.data.length ? (
              <CourseTable courses={query.data} />
            ) : (
              <div className="notice">
                You have not registered for any courses yet. Total credit hours: 0
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
