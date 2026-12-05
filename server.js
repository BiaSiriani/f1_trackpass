const express = require('express');
const session = require('express-session');
const path = require('path');

const { migrarSenhasParaHash } = require('./services/database');
const authRoutes = require('./routes/auth');
const credenciaisRoutes = require('./routes/credenciais');
const adminRoutes = require('./routes/admin');
const mediaRoutes = require('./routes/media');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
    secret: process.env.SESSION_SECRET || 'f1-trackpass-chave-sessao-2026',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 4
    }
}));

// Disponibiliza mensagens temporárias (flash) para todas as views
app.use((req, res, next) => {
    res.locals.erro = req.session.erro || null;
    res.locals.sucesso = req.session.sucesso || null;
    delete req.session.erro;
    delete req.session.sucesso;
    next();
});

// Registro das rotas modulares
app.use('/', authRoutes);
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