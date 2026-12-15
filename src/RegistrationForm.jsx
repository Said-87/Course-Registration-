import React, { useState } from 'react';

export default function RegistrationForm({ courses, student, onRegister, busy }) {
  const [errors, setErrors] = useState({});
  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const regNo = fields.get('regNo').trim().toUpperCase();
    const code = fields.get('course');
    const issues = {};
    if (!regNo) issues.regNo = 'Registration number is required.';
    else if (!/^(SP|FA)\d{2}-[A-Z]{3}-\d{3}$/.test(regNo))
      issues.regNo = 'Invalid registration number format.';
    else if (regNo !== student) issues.regNo = 'Enter your own registration number.';
    if (!code) issues.course = 'Course is required.';
    else if (!courses.some((c) => c.code === code)) issues.course = 'Invalid course selection.';
    setErrors(issues);
    if (!Object.keys(issues).length) onRegister({ regNo, code });
  }
  return (
    <form onSubmit={submit} noValidate>
      <label>
        Registration number
        <input required name="regNo" placeholder="SP24-BCS-088" />
      </label>
      {errors.regNo && <p role="alert">{errors.regNo}</p>}
      <label>
        Course
        <select required name="course" defaultValue="">
          <option value="">Select a course</option>
          {courses.map((c) => (
            <option value={c.code} key={c.code}>
              {c.code} · {c.title}
            </option>
          ))}
        </select>
      </label>
      {errors.course && <p role="alert">{errors.course}</p>}
      <button disabled={busy}>{busy ? 'Registering…' : 'Register course'}</button>
    </form>
  );
}
