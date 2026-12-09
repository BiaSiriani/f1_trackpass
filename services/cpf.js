function normalizarCpf(valor) {
    return String(valor || '').replace(/\D/g, '');
}

function validarCpf(valor) {
    const cpf = normalizarCpf(valor);
    if (cpf.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(cpf)) return false;

    let soma = 0;
    for (let i = 0; i < 9; i += 1) soma += Number(cpf[i]) * (10 - i);
    let primeiroDigito = (soma * 10) % 11;
    if (primeiroDigito === 10) primeiroDigito = 0;
    if (primeiroDigito !== Number(cpf[9])) return false;

    soma = 0;
    for (let i = 0; i < 10; i += 1) soma += Number(cpf[i]) * (11 - i);
    let segundoDigito = (soma * 10) % 11;
    if (segundoDigito === 10) segundoDigito = 0;
    if (segundoDigito !== Number(cpf[10])) return false;

    return true;
}

function formatarCpf(valor) {
    const cpf = normalizarCpf(valor);
    if (cpf.length !== 11) return cpf;
    return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

module.exports = { normalizarCpf, validarCpf, formatarCpf };
