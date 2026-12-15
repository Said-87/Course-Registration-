const { createApp } = require('./app.cjs');
const { app } = createApp('said-registration.sqlite');
app.listen(3088, '127.0.0.1', () => console.log('http://127.0.0.1:3088'));
