const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { lerBanco, salvarBanco, gerarCodigoIngressoUnico } = require('../services/database');
const { SETORES_INGRESSO_VALIDOS } = require('../config/regras');

const router = express.Router();

router.get('/login', (req, res) => {
    if (req.session.usuario) {
        return res.redirect('/');
    }
    res.render('login');
});

router.post('/login', async (req, res) => {
    try {
        const usuario = (req.body.usuario || '').trim().toLowerCase();
        const senha = req.body.senha || '';

        if (!usuario || !senha) {
            return res.status(400).render('login', { erro: 'Preencha usuário/e-mail e senha.' });
        }

        const db = await lerBanco();
        const user = db.usuarios.find(u => u.usuario.toLowerCase() === usuario);

        if (!user || user.ativo === false || !(await bcrypt.compare(senha, user.senha))) {
            return res.status(401).render('login', { erro: 'Usuário/E-mail ou senha incorretos!' });
        }

        req.session.usuario = {
            id: user.id,
            tipo_perfil: user.tipo_perfil,
            organizacao_id: user.organizacao_id || null,
            nome_exibicao: user.nome_exibicao
        };

        res.redirect('/');
    } catch (err) {
        console.error(err);
        res.status(500).render('login', { erro: 'Erro interno ao processar login.' });
    }
});

router.post('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/login');
    });
});

router.get('/comprar-ingresso', (req, res) => {
    res.render('comprar-ingresso');
});

router.post('/comprar-ingresso', async (req, res) => {
    try {
        const nome = (req.body.nome || '').trim();
        const email = (req.body.email || '').trim().toLowerCase();
        const senha = req.body.senha || '';
        const setor = (req.body.setor || '').trim();

        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

        if (!nome || !emailValido) {
            return res.status(400).render('comprar-ingresso', { erro: 'Informe um nome válido e um e-mail correto.' });
        }

        if (senha.length < 3) {
            return res.status(400).render('comprar-ingresso', { erro: 'A senha deve ter no mínimo 3 caracteres.' });
        }

        if (!SETORES_INGRESSO_VALIDOS.includes(setor)) {
            return res.status(400).render('comprar-ingresso', { erro: 'Setor selecionado inválido.' });
        }

        const db = await lerBanco();

        if (db.usuarios.some(u => u.usuario.toLowerCase() === email)) {
            return res.status(409).render('comprar-ingresso', { erro: 'Este e-mail já possui um ingresso cadastrado! Faça login.' });
        }

        const senhaHash = await bcrypt.hash(senha, 10);
        const codigoIngresso = gerarCodigoIngressoUnico(db);

        db.usuarios.push({
            id: crypto.randomUUID(),
            usuario: email,
            senha: senhaHash,
            tipo_perfil: 'publico',
            nome_exibicao: nome,
            setor,
            codigo_ingresso: codigoIngresso
        });

        db.credenciados.push({
            id: crypto.randomUUID(),
            nome_completo: nome,
            documento: codigoIngresso,
            funcao: 'Espectador',
            organizacao_id: 8,
            zona: setor
        });

        await salvarBanco(db);

        req.session.sucesso = 'Ingresso comprado! Faça login com seu e-mail e senha.';
        res.redirect('/login');
    } catch (err) {
        console.error(err);
        res.status(500).render('comprar-ingresso', { erro: 'Erro interno ao processar compra.' });
    }
});

module.exports = router;