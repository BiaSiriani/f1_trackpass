require('./helpers/ambiente');

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

test('notícias públicas e páginas dos 24 circuitos são acessíveis sem login', async t => {
    const raiz = path.join(__dirname, '..');
    const env = { ...process.env, MEDIA_SEED_SKIP_BACKUP: '1' };
    execFileSync(process.execPath, [path.join(raiz, 'scripts/seed-media-2027.js')], { cwd: raiz, env, stdio: 'pipe' });
    execFileSync(process.execPath, [path.join(raiz, 'scripts/seed-public-news.js')], { cwd: raiz, env, stdio: 'pipe' });

    const { lerBanco } = require('../services/database');
    const db = lerBanco();
    const temporada = db.circuitos.filter(c => Number(c.temporada) === 2027);
    assert.equal(temporada.length, 24);
    assert.ok(temporada.every(c => Number.isFinite(c.mapa_lat) && Number.isFinite(c.mapa_lon)));
    assert.ok(temporada.every(c => String(c.mapa_layout_url || '').endsWith('.svg')));
    const madrid = temporada.find(c => c.id === 'gp-2027-spain-madrid');
    assert.match(madrid.mapa_fonte, /aproximada/i);

    const app = require('../app');
    const server = app.listen(0);
    t.after(() => server.close());
    const base = 'http://127.0.0.1:' + server.address().port;

    const noticias = await fetch(base + '/noticias');
    assert.equal(noticias.status, 200);
    const noticiasHtml = await noticias.text();
    assert.match(noticiasHtml, /F1 2027: calendário completo/);
    assert.match(noticiasHtml, /Vai a um Grande Prêmio/);
    assert.doesNotMatch(noticiasHtml, /Boas práticas para a cobertura jornalística/);

    const privada = await fetch(base + '/noticias/media-news-press-coverage');
    assert.equal(privada.status, 404);

    const detalhe = await fetch(base + '/noticias/public-2027-calendar-guide');
    assert.equal(detalhe.status, 200);
    const detalheHtml = await detalhe.text();
    assert.match(detalheHtml, /Fontes e referências/);
    assert.match(detalheHtml, /fia.com/);
    assert.match(detalheHtml, /10 a 12 de dezembro/);

    const circuitos = await fetch(base + '/circuitos');
    assert.equal(circuitos.status, 200);
    const circuitosHtml = await circuitos.text();
    assert.match(circuitosHtml, /Os circuitos de 2027/);
    assert.match(circuitosHtml, /24/);
    assert.match(circuitosHtml, /Abu Dhabi Grand Prix/);

    const detalheCircuito = await fetch(base + '/circuitos/gp-2027-bahrain');
    assert.equal(detalheCircuito.status, 200);
    const mapaHtml = await detalheCircuito.text();
    assert.match(mapaHtml, /openstreetmap.org\/export\/embed/);
    assert.match(mapaHtml, /OpenStreetMap contributors/);
    assert.match(mapaHtml, /f1-circuits-svg/);
    assert.match(mapaHtml, /CC BY 4.0/);
});
