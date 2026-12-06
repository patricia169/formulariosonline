# Auditoria técnica do Formulista e plano de melhorias

## Situação atual (verificada)
- Testes: 1 teste (rota "/" existe) passa. Nenhum teste cobre a geração do código para o Google nem as regras do formulário.
- Verificação de código: 47 problemas (41 erros de formatação, 6 avisos), todos de estilo; corrigíveis automaticamente.
- Nenhum dado é guardado: o pedido vai para a IA e o resultado fica só na tela. Bom para privacidade, mas tudo se perde ao recarregar.
- Pontos fortes: a chave da IA fica no servidor; resposta da IA validada por um formato rígido; texto exportado escapado com segurança; página simples e leve.

## Prioridade 1 — Erros e riscos concretos
1. **Código para o Google pode falhar ao executar.** Se a IA devolver uma pergunta de escolha sem opções, o Google recusa a lista vazia e o script para no meio. Também não há proteção para títulos vazios ou opções repetidas.
   - Corrigir: completar/limpar opções antes de exportar (remover vazias e repetidas; converter escolha sem opções em resposta curta).
2. **Uso sem limite da IA.** Qualquer pessoa pode chamar a geração repetidamente, gastando créditos sem controle.
   - Corrigir: limite simples por visitante/minuto e tamanho máximo de resposta (ex.: até 15 perguntas, 10 opções, títulos até 300 caracteres).
3. **Botão "Copiar" pode falhar em silêncio** (navegadores ou janelas que bloqueiam a área de transferência). Hoje gera erro sem aviso.
   - Corrigir: tratar a falha e mostrar o código numa caixa para copiar manualmente.
4. **Mensagens de erro confusas:** ao falhar uma nova geração, o formulário anterior continua na tela sem indicação; não se explica o mínimo de 5 caracteres.

## Prioridade 2 — Formulários, campos e validações
- Mostrar contador e aviso de mínimo/máximo no campo de descrição.
- Permitir editar o resultado antes de exportar: renomear perguntas, trocar tipo, marcar obrigatória, remover/reordenar.
- Botão "Gerar novamente" e "Novo formulário".
- Opções com chave estável (hoje opções repetidas quebram a lista na tela).

## Prioridade 3 — Visual, organização e responsividade
- Página, erro 404 e tela de falha estão parcialmente em inglês; idioma da página marcado como inglês. Traduzir e marcar português.
- Estado de carregamento visível (esqueleto das perguntas) e rolagem automática até o resultado.
- Celular/tablet: conferir em 375px, 768px e 1024px o título grande, os botões de exemplo e os botões de copiar (largura total no celular).
- Mostrar o texto dos exemplos (hoje aparecem só "Exemplo 1, 2, 3").
- Guardar o último formulário no próprio navegador para não perder ao recarregar (opcional).

## Prioridade 4 — Desempenho e carregamento
- Fontes do Google carregam antes da página; adicionar pré-conexão correta e carregamento sem bloquear.
- A IA é chamada em modo contínuo mas só usada no fim; avaliar tempo de resposta e mostrar progresso.

## Prioridade 5 — Publicação
- Remover "Lovable" como autor e o perfil @Lovable das informações de compartilhamento; criar imagem de compartilhamento própria.
- Ícone próprio, página de privacidade curta ("não guardamos seus dados") e revisão de segurança antes de publicar.
- Corrigir os 41 erros de formatação.

## Detalhes técnicos
Arquivos afetados:
- `src/lib/apps-script.ts` — sanitizar opções, fallback de tipo, títulos vazios.
- `src/lib/form-schema.ts` — limites `.max()` / `.min(1)` em títulos, perguntas e opções; normalização pós-IA.
- `src/lib/forms.functions.ts` — rate limit (em memória por IP é frágil em Workers; preferir limite via Lovable Cloud ou cabeçalho + contador), `maxItems` no JSON schema, considerar chamada não-streaming.
- `src/routes/index.tsx` — clipboard com try/catch e fallback `<textarea readonly>`, limpar resultado em erro, editor de perguntas, chaves estáveis, responsividade.
- `src/routes/__root.tsx` — `lang="pt-BR"`, textos 404/erro em PT, meta author/twitter, preconnect `fonts.gstatic.com` com crossorigin.
- Novos testes: `src/lib/apps-script.test.ts` (escape de aspas/quebras, escolha sem opções vira texto, opções repetidas removidas) e `src/lib/form-schema.test.ts` (limites).

Riscos: limite de uso exige armazenamento (Lovable Cloud) para ser confiável; editor de perguntas é a mudança maior de interface.

## Critérios de validação
- `bun run lint` sem erros; `bun run test` com os novos testes passando; build OK.
- Script gerado com pergunta de escolha sem opções executa sem erro (teste unitário do texto gerado).
- Copiar funciona; com área de transferência bloqueada aparece a caixa manual.
- Página verificada no navegador em 375px, 768px e 1280px sem cortes ou rolagem lateral.
- Chamadas repetidas acima do limite recebem mensagem amigável.
