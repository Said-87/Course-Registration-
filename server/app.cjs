const express = require('express');
const { DatabaseSync } = require('node:sqlite');
const { randomBytes, scryptSync, timingSafeEqual } = require('node:crypto');
const path = require('node:path');

function createApp(file = ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT, role TEXT, salt TEXT, hash BLOB);
    CREATE TABLE IF NOT EXISTS courses (
      code TEXT PRIMARY KEY, title TEXT, creditHours INTEGER, semester INTEGER);
    CREATE TABLE IF NOT EXISTS registrations (
      student TEXT REFERENCES users(id), course TEXT REFERENCES courses(code),
      PRIMARY KEY(student,course));
  `);
  // Local demonstration accounts are seeded only when the database is new.
  if (!db.prepare('SELECT id FROM users LIMIT 1').get()) {
    const add = db.prepare('INSERT INTO users VALUES (?,?,?,?,?)');
    function account(id, name, role, password) {
      const salt = randomBytes(16).toString('hex');
      add.run(id, name, role, salt, scryptSync(password, salt, 32));
    }
    account('SP24-BCS-001', 'Demo Student', 'student', 'Student001!');
    account('SP24-BCS-088', 'Said Ul Amin', 'student', 'Student088!');
    account('admin', 'Course Administrator', 'admin', 'AdminLab4!');
    db.exec(`
      INSERT INTO courses VALUES
      ('CSC401','Advanced Web Technologies',3,6),
      ('CSC462','Introduction to Computer Vision',3,6),
      ('CSC303','Mobile Application Development',3,6),
      ('CSC339','Computer Networks',4,6),
      ('CSC350','Information Security',3,6),
      ('CSC411','Artificial Intelligence',3,6);
      INSERT INTO registrations SELECT 'SP24-BCS-088',code FROM courses WHERE code IN ('CSC303','CSC339','CSC401','CSC462');
    `);
  }
  const app = express();
  const sessions = new Map();
  app.use(express.json({ limit: '16kb' }));
  function auth(req, res, next) {
    const token = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
    const session = sessions.get(token);
    if (!session || Date.now() >= session.expires) {
      sessions.delete(token);
      return res.status(401).json({ message: 'Please sign in again.' });
    }
    req.user = session.user;
    req.token = token;
    next();
  }
  const role = (expected) => (req, res, next) => {
    if (req.user.role !== expected) return res.status(403).json({ message: 'Access denied.' });
    next();
  };
  app.post('/login', (req, res) => {
    const { id, password } = req.body || {};
    const row = typeof id === 'string' && db.prepare('SELECT * FROM users WHERE id=?').get(id);
    if (
      !row ||
      typeof password !== 'string' ||
      !timingSafeEqual(scryptSync(password, row.salt, 32), row.hash)
    ) {
      return res.status(401).json({ message: 'Incorrect ID or password.' });
    }
    const token = randomBytes(32).toString('hex');
    const user = { regNo: row.id, name: row.name, role: row.role };
    sessions.set(token, { user, expires: Date.now() + 3600000 });
    res.json({ token, user });
  });
  app.get('/me', auth, role('student'), (req, res) => res.json(req.user));
  app.post('/logout', auth, (req, res) => {
    sessions.delete(req.token);
    res.sendStatus(204);
  });
  app.get('/registrations/:regNo', auth, role('student'), (req, res) => {
    if (req.params.regNo !== req.user.regNo)
      return res.status(403).json({ message: 'Access denied.' });
    res.json(
      db
        .prepare(
          `SELECT c.* FROM courses c JOIN registrations r ON c.code=r.course
      WHERE r.student=? ORDER BY c.code`,
        )
        .all(req.user.regNo),
    );
  });
  app.get('/courses', auth, (req, res) =>
    res.json(db.prepare('SELECT * FROM courses ORDER BY code').all()),
  );
  const course = (code) => db.prepare('SELECT * FROM courses WHERE code=?').get(code);
  app.post('/registrations', auth, role('student'), (req, res) => {
    const { regNo, code } = req.body || {};
    if (regNo !== req.user.regNo)
      return res.status(403).json({ message: 'Use your own registration number.' });
    if (typeof code !== 'string' || !course(code))
      return res.status(422).json({ message: 'Invalid course.' });
    const result = db
      .prepare('INSERT OR IGNORE INTO registrations VALUES (?,?)')
      .run(regNo, code);
    if (!result.changes)
      return res.status(409).json({ message: 'Already registered for this course.' });
    res.status(201).json(course(code));
  });
  app.get('/courses/:code', auth, (req, res) => {
    const item = course(req.params.code);
    if (!item) return res.status(404).json({ message: 'Course not found.' });
    res.json(item);
  });
  app.patch('/courses/:code', auth, role('admin'), (req, res) => {
    const old = course(req.params.code);
    if (!old) return res.status(404).json({ message: 'Course not found.' });
    const body = req.body || {};
    if (Object.hasOwn(body, 'code') || Object.hasOwn(body, 'courseCode')) {
      return res
        .status(422)
        .json({ code: 'READ_ONLY_FIELD', message: 'Course code cannot be changed.' });
    }
    const keys = Object.keys(body);
    const next = { ...old, ...body };
    const valid = (v, max) => Number.isInteger(v) && v >= 1 && v <= max;
    if (
      !keys.length ||
      keys.some((k) => !['title', 'creditHours', 'semester'].includes(k)) ||
      typeof next.title !== 'string' ||
      !next.title.trim() ||
      next.title.length > 120 ||
      !valid(next.creditHours, 6) ||
      !valid(next.semester, 8)
    ) {
      return res.status(422).json({ message: 'Invalid course information.' });
    }
    db.prepare('UPDATE courses SET title=?,creditHours=?,semester=? WHERE code=?').run(
      next.title.trim(),
      next.creditHours,
      next.semester,
      old.code,
    );
    res.json(course(old.code));
  });
  const dist = path.resolve(__dirname, '../dist');
  app.use(express.static(dist));
  app.get(['/dashboard', '/login'], (req, res) => res.sendFile(path.join(dist, 'index.html')));
  return { app, db };
}
module.exports = { createApp };
