const newman = require('newman');
const { createApp } = require('../server/app.cjs');
const { app, db } = createApp();
const server = app.listen(0, '127.0.0.1', () => {
  const baseUrl = 'http://127.0.0.1:' + server.address().port;
  newman.run(
    {
      collection: require('./Courses.postman_collection.json'),
      envVar: [{ key: 'baseUrl', value: baseUrl }],
      reporters: 'cli',
    },
    (error, summary) => {
      if (error) console.error(error);
      if (error || summary.run.failures.length) process.exitCode = 1;
      server.close(() => db.close());
    },
  );
});
