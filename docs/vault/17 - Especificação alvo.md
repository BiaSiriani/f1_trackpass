---
titulo: "Especificação alvo"
atualizado: 2026-12-06
status: proposta
tags: [especificacao, requisitos]
---

# Especificação alvo

Regras desejadas, derivadas do pedido do usuário. **Não implementado** até aprovação.

## Princípios

1. Preservar o que funciona: compra, Pix simulado, QR, login, rotas e banco.
2. Nenhum dado fictício em dashboard ou relatórios.
3. Autorização sempre no backend.
4. Identidade visual própria, não template genérico.
5. 100% gratuito; sem APIs pagas.
6. Migração incremental, com backup e testes.

## 1. Plataforma pública

- Catálogo de GPs, circuitos, setores, preços e disponibilidade.
- Checkout preservado; melhorias incrementais.
- Ingresso digital com QR assinado, download e impressão.
- Histórico de pedidos e pagamentos simulados.
- Perfil do comprador (nome, e-mail, telefone, CPF mascarado).
- Cancelamento conforme regra aprovada.
- Prevenção de duplicidade e venda acima da capacidade.
- Página de detalhe do pedido com timeline.

## 2. Painel administrativo

- Dashboard com dados reais: usuários por perfil, compradores, escuderias, jornalistas, GPs,
  ingressos disponíveis/vendidos, pedidos, receita, solicitações pendentes, alertas.
- Usuários: consultar, ativar/desativar, perfil, organização, último acesso, redefinir senha.
- Organizações: identidade, status, responsáveis, vínculos, permissões.
- Solicitações: aprovar, rejeitar, solicitar correção, histórico, decisão registrada.
- Configurações: parâmetros do evento, permissões, módulos.
- Auditoria: filtros, entidade, antes/depois, IP, retenção.
- Pedidos: lista, detalhe, cancelamento auditado, exportação.

## 3. Portal das escuderias

- Acesso somente à própria organização.
- Dashboard com identidade, pilotos, integrantes, temporada, próximo GP, calendário,
  resultados, estatísticas e comunicados.
- Página da equipe com país, histórico, pilotos e dados da temporada.
- Separação clara entre credenciais de evento e usuários da plataforma.
- Gestão limitada: visualizar, solicitar, consultar status.
- Página de acessos com usuários, cargos, permissões e status.
- Página de solicitações com histórico e justificativas.
- Identidade visual adaptável com contraste validado.

## 4. Portal da imprensa

- Identidade editorial, não cópia do admin.
- Dashboard com próximo GP, calendário, circuito, programação, notícias, equipes, pilotos,
  resultados e estatísticas.
- Agenda gerenciada apenas pelo admin; imprensa consulta.
- Notícias criadas/editadas/publicadas apenas pelo admin (ou papel definido em D1).
- Circuito configurável por GP, com traçado e orientações.
- Pilotos com foto prioritária do rosto, número, equipe, país, bandeira e estatísticas.
- Escuderias com logo, país, pilotos, identidade e dados da temporada.
- Busca, filtros e paginação.

## 5. Módulo F1

- Usar apenas OpenF1 e Jolpica (gratuitas).
- Services isolados, cache com TTL, timeout, fallback e snapshot.
- Falha externa não derruba o restante do sistema.
- Registrar falhas sem vazar PII.
- Não prometer dados ao vivo.
- Não inventar telemetria, biografia ou estatística.

## 6. Segurança e permissões

- Autenticação segura, sessão regenerada, cookie seguro.
- RBAC + escopo por organização.
- Permissões validadas no backend.
- CSRF em escrita; XSS escapado; SQL parametrizado.
- Proteção contra IDOR.
- Logs de segurança e auditoria.
- Nenhuma credencial sensível em tela.
- Separação rigorosa entre escuderias.

## 7. UX e componentes

- Layout base e partials reutilizáveis.
- Sidebar, header, breadcrumbs, cards, tabelas, modais, botões, formulários, alertas, toasts,
  indicadores, gráficos, componentes de perfil/equipe/piloto/evento/ingresso.
- Estados de carregamento, vazio, erro e sucesso.
- Responsivo real em desktop, notebook, tablet e celular.
- Acessibilidade AA, foco visível, labels, contraste, teclado, movimento reduzido.

## 8. Testes e qualidade

- Login/logout, autorização, redirecionamentos, 404.
- Compra, checkout, Pix, confirmação, histórico.
- Solicitações e aprovação.
- Isolamento por organização.
- Responsividade e imagens.
- Integrações com falha simulada.
- Nenhuma alteração é “concluída” só porque o servidor iniciou.

## 9. Critérios de conclusão por módulo

- Funciona com dados reais do banco.
- Permissões testadas.
- Sem regressão nos fluxos protegidos.
- Visual consistente e responsivo.
- Documentação e changelog atualizados.
- Nenhum segredo ou dado sensível exposto.

## Fora de escopo (salvo aprovação)

- Pagamento real.
- Publicação de notícias por jornalistas.
- Migração para React/Vue/Next.
- APIs pagas ou assinaturas.
- Dados ao vivo de telemetria.
- App mobile nativo.
