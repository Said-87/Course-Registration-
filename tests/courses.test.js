const request = require('supertest');
const { createApp } = require('../server/app.cjs');
let app, db, admin, student;
async function login(id, password) {
  const result = await request(app).post('/login').send({ id, password }).expect(200);
  return 'Bearer ' + result.body.token;
}
beforeAll(async () => {
  ({ app, db } = createApp());
  admin = await login('admin', 'AdminLab4!');
  student = await login('SP24-BCS-088', 'Student088!');
});
afterAll(() => db.close());
const read = () => db.prepare("SELECT * FROM courses WHERE code='CSC303'").get();
const patch = (token, body, code = 'CSC303') =>
  request(app)
    .patch('/courses/' + code)
    .set('Authorization', token)
    .send(body);

test('200 administrator update persists in SQLite', async () => {
  const fields = { title: 'Mobile Development', creditHours: 4, semester: 7 };
  const response = await patch(admin, fields).expect(200);
  expect(response.body).toEqual({ code: 'CSC303', ...fields });
  expect(read()).toEqual(response.body);
});
test('422 course code is read-only', async () => {
  const before = read();
  const response = await patch(admin, { code: 'CSC999' }).expect(422);
  expect(response.body.code).toBe('READ_ONLY_FIELD');
  expect(read()).toEqual(before);
});
test('404 unknown course returns a meaningful error', async () => {
  const response = await patch(admin, { semester: 4 }, 'XYZ999').expect(404);
  expect(response.body.message).toBe('Course not found.');
});
test('403 authenticated student cannot modify the stored course', async () => {
  const before = read();
  await patch(student, { title: 'Changed by student' }).expect(403);
  expect(read()).toEqual(before);
});
