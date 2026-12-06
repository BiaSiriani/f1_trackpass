function criarCliente(baseUrl, { ip = '127.0.0.1' } = {}) {
    const cookies = new Map();

    function cabecalhos(extra = {}) {
        const headers = { 'X-Forwarded-For': ip, ...extra };
        if (cookies.size) {
            headers.Cookie = [...cookies.entries()].map(([nome, valor]) => `${nome}=${valor}`).join('; ');
        }
        return headers;
    }

    function guardarCookies(resposta) {
        const setCookie = resposta.headers.get('set-cookie');
        if (!setCookie) return;
        const encontrado = setCookie.match(/connect\.sid=([^;]+)/);
        if (encontrado) cookies.set('connect.sid', encontrado[1]);
    }

    async function executar(caminho, opcoes = {}) {
        const resposta = await fetch(baseUrl + caminho, {
            redirect: 'manual',
            ...opcoes,
            headers: cabecalhos(opcoes.headers)
        });

        guardarCookies(resposta);

        return {
            status: resposta.status,
            location: resposta.headers.get('location'),
            headers: resposta.headers,
            text: await resposta.text()
        };
    }

    function get(caminho, opcoes = {}) {
        return executar(caminho, { ...opcoes, method: 'GET' });
    }

    function postForm(caminho, dados = {}, opcoes = {}) {
        const corpo = new URLSearchParams(dados);
        return executar(caminho, {
            ...opcoes,
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                ...(opcoes.headers || {})
            },
            body: corpo.toString()
        });
    }

    async function csrf(caminho) {
        const resposta = await get(caminho);
        const encontrado = resposta.text.match(/name="_csrf" value="([^"]+)"/);
        return encontrado ? encontrado[1] : null;
    }

    return {
        baseUrl,
        ip,
        cookies,
        get,
        postForm,
        csrf
    };
}

module.exports = { criarCliente };
