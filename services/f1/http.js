const https = require('https');

function getJson(url, timeoutMs) {
    const timeout = timeoutMs || 10000;

    return new Promise((resolve, reject) => {
        const request = https.get(url, {
            headers: {
                Accept: 'application/json',
                'User-Agent': 'F1-TrackPass-Educational-Project/1.0'
            }
        }, response => {
            let body = '';

            response.setEncoding('utf8');
            response.on('data', chunk => {
                body += chunk;
                if (body.length > 8 * 1024 * 1024) {
                    request.destroy(new Error('Resposta da API excedeu o limite permitido.'));
                }
            });

            response.on('end', () => {
                if (response.statusCode < 200 || response.statusCode >= 300) {
                    return reject(new Error('API respondeu com HTTP ' + response.statusCode));
                }

                try {
                    resolve(JSON.parse(body));
                } catch (error) {
                    reject(new Error('A API retornou uma resposta JSON inválida.'));
                }
            });
        });

        request.setTimeout(timeout, () => {
            request.destroy(new Error('Tempo limite excedido ao consultar a API.'));
        });
        request.on('error', reject);
    });
}

module.exports = { getJson };
