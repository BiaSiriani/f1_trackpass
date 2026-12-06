const { producao } = require('./config/env');

const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const crypto = require('crypto');
const path = require('path');

const { migrarSenhasParaHash } = require('./services/database');
const criarLojaSessoes = require('./services/sessoes');
const siteRoutes = require('./routes/site');
const authRoutes = require('./routes/auth');
const pagamentoRoutes = require('./routes/pagamento');
const credenciaisRoutes = require('./routes/credenciais');
const adminRoutes = require('./routes/admin');
const mediaRoutes = require('./routes/media');

const app = express();
const PORT = process.env.PORT || 3000;

function obterSegredoDeSessao() {
    if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;

    if (producao) {
        console.error('SESSION_SECRET é obrigatório quando NODE_ENV=production. Defina-o no arquivo .env.');
        process.exit(1);
    }

    console.warn('[aviso] SESSION_SECRET não definido. Usando um segredo temporário (as sessões serão encerradas ao reiniciar).');
    return crypto.randomBytes(32).toString('hex');
}

app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
if (producao) app.set('trust proxy', 1);

// Cabeçalhos de segurança. O CSP mantém 'unsafe-inline' em scripts/estilos
// enquanto as páginas ainda usam <script> e handlers inline; a próxima etapa
// de segurança pode externalizar esses scripts e endurecer a política.
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            'default-src': ["'self'"],
            'script-src': ["'self'", "'unsafe-inline'"],
            'script-src-attr': ["'unsafe-inline'"],
            'style-src': ["'self'", "'unsafe-inline'"],
            'img-src': ["'self'", 'data:', 'https:'],
            'connect-src': ["'self'"],
            'font-src': ["'self'", 'data:'],
            'form-action': ["'self'"],
            'frame-ancestors': ["'self'"],
            'base-uri': ["'self'"],
            'object-src': ["'none'"]
        }
    },
    referrerPolicy: { policy: 'same-origin' }
}));

app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
    secret: obterSegredoDeSessao(),
    store: criarLojaSessoes(),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: producao,
        maxAge: 1000 * 60 * 60 * 4
    }
}));

// Disponibiliza mensagens temporárias (flash) e o usuário logado para todas as views
app.use((req, res, next) => {
    res.locals.erro = req.session.erro || null;
    res.locals.sucesso = req.session.sucesso || null;
    res.locals.usuarioSessao = req.session.usuario || null;
    delete req.session.erro;
    delete req.session.sucesso;
    next();
});

// Proteção CSRF: token por sessão + validação em toda requisição de escrita.
app.use(require('./middlewares/csrf'));

// Serializa escritas enquanto as rotas usam a API lerBanco/salvarBanco.
app.use(require('./middlewares/serializarEscritas'));

// Registro das rotas modulares
app.use('/', siteRoutes);
app.use('/', authRoutes);
app.use('/', pagamentoRoutes);
app.use('/', adminRoutes);
app.use('/', mediaRoutes);
app.use('/', credenciaisRoutes);

migrarSenhasParaHash()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Servidor F1 TrackPass rodando em http://localhost:${PORT}`);
        });
    })
    .catch(err => {
        console.error('Erro ao inicializar o servidor:', err);
        process.exit(1);
    });
