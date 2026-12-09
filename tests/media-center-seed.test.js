require('./helpers/ambiente');

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { lerBanco } = require('../services/database');

test('seed do Media Center cria calendário 2027, notícias e agenda sem duplicar', () => {
    const script = path.join(__dirname, '..', 'scripts', 'seed-media-2027.js');
    const env = { ...process.env, MEDIA_SEED_SKIP_BACKUP: '1' };
    execFileSync(process.execPath, [script], { cwd: path.join(__dirname, '..'), env, stdio: 'pipe' });
    execFileSync(process.execPath, [script], { cwd: path.join(__dirname, '..'), env, stdio: 'pipe' });

    const db = lerBanco();
    const circuitos2027 = db.circuitos.filter(c => String(c.data_inicio || '').startsWith('2027'));
    const noticiasGerenciadas = db.noticias.filter(n => String(n.id || '').startsWith('media-'));
    const agendaAbuDhabi = db.agenda_imprensa.filter(e => String(e.id || '').startsWith('abu-dhabi-2026-media-'));

    assert.equal(circuitos2027.length, 24);
    assert.equal(noticiasGerenciadas.length, 9);
    assert.equal(agendaAbuDhabi.length, 16);
    assert.equal(new Set(agendaAbuDhabi.map(e => e.id)).size, 16);
    assert.ok(agendaAbuDhabi.every(e => e.tipo_horario === 'Demonstrativo'));
    assert.ok(agendaAbuDhabi.every(e => e.horario_fim && e.descricao));
});
