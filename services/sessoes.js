/*
 * Store de sessões do express-session persistida no SQLite.
 *
 * Substitui o MemoryStore padrão, que perde todas as sessões ao reiniciar
 * o servidor. Usa a mesma conexão de arquivo do banco principal (WAL),
 * com uma conexão própria para não bloquear as escritas do domínio.
 */

const session = require('express-session');
const Database = require('better-sqlite3');
const { SQLITE_PATH } = require('./database');

const MAX_IDADE_MS = 24 * 60 * 60 * 1000; // fallback quando a sessão não define expiração
const INTERVALO_LIMPEZA_MS = 15 * 60 * 1000;

class LojaSessoesSQLite extends session.Store {
    constructor(opcoes = {}) {
        super();

        this.db = new Database(opcoes.arquivo || SQLITE_PATH);
        this.db.pragma('journal_mode = WAL');
        this.db.pragma('busy_timeout = 5000');

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS sessoes (
                sid TEXT PRIMARY KEY,
                sessao TEXT NOT NULL,
                expira INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_sessoes_expira ON sessoes (expira);
        `);

        this.inserir = this.db.prepare('INSERT OR REPLACE INTO sessoes (sid, sessao, expira) VALUES (?, ?, ?)');
        this.ler = this.db.prepare('SELECT sessao, expira FROM sessoes WHERE sid = ?');
        this.remover = this.db.prepare('DELETE FROM sessoes WHERE sid = ?');
        this.removerExpiradas = this.db.prepare('DELETE FROM sessoes WHERE expira < ?');
        this.contar = this.db.prepare('SELECT COUNT(*) AS n FROM sessoes WHERE expira >= ?');

        const limpar = () => this.removerExpiradas.run(Date.now());
        limpar();
        this.timerLimpeza = setInterval(limpar, INTERVALO_LIMPEZA_MS);
        this.timerLimpeza.unref(); // não impede o processo de encerrar
    }

    expiracaoDaSessao(sessao) {
        if (sessao && sessao.cookie) {
            if (sessao.cookie.expires) {
                const data = new Date(sessao.cookie.expires).getTime();
                if (!Number.isNaN(data)) return data;
            }
            if (typeof sessao.cookie.maxAge === 'number') {
                return Date.now() + sessao.cookie.maxAge;
            }
        }
        return Date.now() + MAX_IDADE_MS;
    }

    get(sid, cb) {
        try {
            const linha = this.ler.get(sid);
            if (!linha) return cb(null, null);

            if (linha.expira < Date.now()) {
                this.remover.run(sid);
                return cb(null, null);
            }

            return cb(null, JSON.parse(linha.sessao));
        } catch (erro) {
            return cb(erro);
        }
    }

    set(sid, sessao, cb) {
        try {
            this.inserir.run(sid, JSON.stringify(sessao), this.expiracaoDaSessao(sessao));
            return cb(null);
        } catch (erro) {
            return cb(erro);
        }
    }

    touch(sid, sessao, cb) {
        try {
            this.inserir.run(sid, JSON.stringify(sessao), this.expiracaoDaSessao(sessao));
            return cb(null);
        } catch (erro) {
            return cb(erro);
        }
    }

    destroy(sid, cb) {
        try {
            this.remover.run(sid);
            return cb(null);
        } catch (erro) {
            return cb(erro);
        }
    }

    length(cb) {
        try {
            return cb(null, this.contar.get(Date.now()).n);
        } catch (erro) {
            return cb(erro);
        }
    }

    clear(cb) {
        try {
            this.removerExpiradas.run(0);
            return cb(null);
        } catch (erro) {
            return cb(erro);
        }
    }
}

module.exports = function criarLojaSessoes(opcoes) {
    return new LojaSessoesSQLite(opcoes);
};
