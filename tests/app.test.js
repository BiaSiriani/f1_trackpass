require('./helpers/ambiente');

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const app = require('../app');

test('app exporta uma instancia Express configurada', () => {
    assert.equal(typeof app, 'function');
    assert.equal(app.get('view engine'), 'ejs');
    assert.equal(path.resolve(app.get('views')), path.resolve(__dirname, '..', 'views'));
});

test('importar o app nao inicia um servidor HTTP', () => {
    // Se o app escutasse, o processo filho nao terminaria e o timeout falharia.
    execFileSync(process.execPath, ['-e', "require('./app');"], {
        cwd: path.join(__dirname, '..'),
        env: { ...process.env },
        timeout: 4000,
        stdio: 'ignore'
    });
});
