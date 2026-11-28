# Status das funcionalidades

Legenda: ✅ funciona e foi verificado · 🧪 implementado e coberto por testes automatizados, mas não executado de ponta a ponta · 🔒 bloqueado por credenciais/ambiente · ⏳ pendente

Verificação feita em 29/10/2026: `npm run check` (tsc + ESLint + 79 testes Vitest + `deno check` das 5 Edge Functions) passando, build web de produção (`expo export`) gerado, e navegação manual na versão web (desktop e 375 px) em modo demonstração.

## Funciona (verificado no app web)

- ✅ Onboarding, escolha de modo (conta / local / demonstração) e faixa de modo permanente
- ✅ Painel: saudação, data, agenda do dia com status/duração/categoria/lembrete, resumos de tarefas, hábitos (sequência), treinos e finanças derivados dos dados, cartão do assistente com sugestões
- ✅ Barra inferior com botão central e ações rápidas (tarefa, compromisso, hábito, treino, movimentação, assistente)
- ✅ Agenda: dia, semana, mês (marcadores por dia), lista de próximos, pesquisa
- ✅ Compromissos: criar/editar/excluir, frase natural que preenche o formulário, duração ou término, dia inteiro, local, link, categoria, lembrete (inclui personalizado), recorrência (diária/semanal com dias/mensal/anual, intervalo), aviso de conflito (inclusive com séries), editar/excluir só a ocorrência ou toda a série
- ✅ Tarefas: criar/editar/concluir/desfazer/excluir, subtarefas, tags, prioridade, categoria, listas personalizadas, filtros, pesquisa, visão semanal, atrasadas, progresso diário e semanal, repetição (gera a próxima sem duplicar), converter em compromisso vinculado
- ✅ Hábitos: dias específicos ou X vezes por semana, meta diária, ícone, horário/lembrete, marcar/desfazer, calendário de consistência, sequências corretas (dias não programados e futuros não contam), estatísticas semana/mês, arquivar
- ✅ Treinos: rotinas com exercícios (grupo, séries, reps, carga, descanso, notas), programar na agenda, registrar sessão (pré-preenche com a última carga), repetir/copiar treino anterior, histórico, evolução por exercício, rascunho salvo automaticamente
- ✅ Finanças: contas com saldo inicial, receitas/despesas/transferências, forma de pagamento, recorrência mensal idempotente, saldo e totais derivados, comparação com mês anterior, distribuição por categoria, filtros por período/tipo/categoria, metas com aportes/retiradas
- ✅ Assistente (interpretador local): prévia editável, confirmação explícita, distinção visual sugestão × salvo, perguntas quando falta horário/valor/qual evento, conflito antes de confirmar, remarcar/cancelar evento, consultas (dia, tarefas, gastos, saldo, horários livres, hábitos), histórico persistido
- ✅ Configurações: perfil, fuso horário, início da semana, preferências de notificação por categoria, dados e privacidade (exportar JSON, apagar dados locais, sair da demonstração)
- ✅ Persistência local (sobrevive a recarregar), estados vazios, carregamento, erros com reversão, confirmações de exclusão, rótulos de acessibilidade, layout responsivo sem rolagem horizontal

## Implementado, não executado de ponta a ponta

- 🧪 Esquema PostgreSQL, RLS e restrições — executados num Postgres embutido (PGlite) com as migrações reais, mas ainda não num projeto Supabase
- 🧪 Login, cadastro, confirmação de e-mail, recuperação e redefinição de senha (Supabase Auth) — código pronto; requer projeto Supabase
- 🧪 Repositório Supabase (CRUD com filhos: subtarefas, exercícios, séries, aportes) — mapeamento testado; requer projeto
- 🧪 Notificações locais no Android/iOS — plano e reconciliação testados; agendamento real requer celular
- 🧪 Gravação de voz (expo-audio) e reconhecimento de voz do navegador — requer microfone/celular

## Bloqueado por credenciais

- 🔒 Assistente com IA (Claude) — função `assistant` pronta; requer `ANTHROPIC_API_KEY` e Supabase
- 🔒 Transcrição de voz no servidor — função `transcribe` pronta; requer `TRANSCRIPTION_API_KEY`
- 🔒 Google Agenda (OAuth, importação, envio, incremental, conflitos) — requer projeto Google Cloud + Supabase (passo a passo em `google-calendar.md`)
- 🔒 Exclusão de conta no servidor — função pronta; requer Supabase
- 🔒 Token de push remoto — requer `EXPO_PUBLIC_EAS_PROJECT_ID`

## Pendente

- ⏳ Testes automatizados de interface (React Native Testing Library) — a interface foi verificada manualmente no navegador
- ⏳ Tema claro (o tema escuro é o padrão e único por enquanto)
- ⏳ Sincronização automática periódica com o Google (hoje: ao conectar e pelo botão)
- ⏳ Edição de recorrência "esta e as seguintes"; recorrência de despesas além de mensal na interface (o domínio já suporta)
- ⏳ Modo offline com fila de reenvio para a conta Supabase (hoje a gravação exige conexão e é revertida com aviso se falhar)
- ⏳ Integração bancária (fora do escopo da v1, estrutura preparada em `finance_accounts.provider`)

## Backend configurado (29/10/2026)

- Projeto Supabase `rmehewjjepjnrtudipju` (us-east-1): as 5 migrações foram aplicadas, as 5 Edge Functions publicadas, os segredos de cifra/OAuth enviados e as URLs de login configuradas.
- Verificado: as funções recusam chamadas sem sessão (401) e a API do banco não devolve linhas a quem não está logado.
- O `.env` local aponta para o projeto. O APK gerado antes **não** tem essas variáveis: é preciso cadastrá-las no EAS e gerar um novo build.
- Ainda faltam: `ANTHROPIC_API_KEY`, `TRANSCRIPTION_API_KEY` e as credenciais do Google.

## Correções (02/11/2026)

- ✅ Nova movimentação (Despesa/Receita/Transferir) travava com "Maximum update depth exceeded": o seletor de contas filtrava dentro do `useData`, devolvendo um array novo a cada leitura (loop no zustand v5). Agora lê `s.accounts` e filtra com `useMemo`.
- ✅ Aporte/retirada em Metas mostrava "Unexpected text node": ao fechar a folha o título virava `''` e `{title && …}` renderizava a string vazia dentro de uma `View`. `Sheet` e os demais componentes de UI com textos opcionais passaram a usar `!!`.
- Verificado na web em modo demonstração (os três tipos de movimentação e aporte de R$ 200) sem overlay nem aviso; `npm run check` passando.

## O que você precisa configurar

1. Projeto Supabase → `.env` com URL e anon key → `npx supabase db push` → URLs de redirecionamento do Auth.
2. Segredos das funções (`supabase/functions/.env`): `ANTHROPIC_API_KEY`, `TRANSCRIPTION_API_KEY`, `TOKEN_ENCRYPTION_KEY`, `OAUTH_STATE_SECRET` → `supabase secrets set` → deploy das funções.
3. Google Cloud: Calendar API, tela de consentimento, cliente OAuth Web com o redirect da função → `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`.
4. (Opcional) `pg_cron` para a rotina de retenção; conta Expo/EAS para builds e push.

## Evolução — Fase 2: fundação (15/11/2026)

- ✅ Paleta nova (#0B0F1A, #1E1B4B, #5046E5, #8B7CF6, #C7C1FF, #F5F7FF) nos tokens, com contraste AA conferido; logo e ícones em lavanda e íris.
- ✅ Desktop (a partir de 1024 px) com barra lateral fixa e conteúdo mais largo; celular mantém a barra inferior. Verificado na web a 1366 px.
- ✅ Migração `20261115000001_evolution.sql`: status de tarefa, meta mensal de hábitos, metas de água e sono, e tabelas `categories`, `budgets`, `personal_goals`, `goal_checkins`, `wellness_logs`, `inbox_items`, `app_notifications`, `ai_actions`, `ai_reports`, `xp_events`, `achievements`, todas com RLS. Testada no Postgres embutido (17 testes de banco).
- ✅ Coleções novas na camada de dados; dados antigos recebem status coerente ao carregar.
- 🔒 A migração ainda precisa ser aplicada no projeto Supabase (`npx.cmd supabase@latest db push --linked`, confirmação no terminal).
- ⏳ Fase 3: painel novo, status e ordenação de tarefas, metas mensais de hábitos.

## Evolução — Fase 3: organização (15/11/2026)

- ✅ Painel novo: relógio, próxima atividade (compromisso em andamento ou próximo, ou tarefa com horário, com contagem regressiva), progresso do dia (tarefas + hábitos), tarefas prioritárias, hábitos pendentes com marcação rápida, visão da semana, finanças e performance. Duas colunas no desktop, coluna única no celular. Regras em `src/domain/dashboard.ts` (testadas).
- ✅ Tarefas: status pendente / em andamento / concluída (seletor no formulário, selo na lista, filtro "Em andamento") e ordenação por prazo, prioridade, recentes ou A–Z. Verificado na web: o status persiste após recarregar.
- ✅ Hábitos: meta mensal opcional (dias no mês) no formulário, progresso no detalhe e na lista.
- `npm run check` passando com 94 testes.
- ⏳ Fase 4: Northline AI (execução de ações com "desfazer", briefing diário, planejamento da semana, relatório semanal, captura rápida). Depende de `ANTHROPIC_API_KEY`.

## Evolução — Fase 4: Northline AI (15/11/2026)

- ✅ Smart Planning (`src/domain/planner.ts`): "Organize minha semana" encaixa tarefas pendentes (atrasadas e de alta prioridade primeiro) nos horários livres, respeitando compromissos, prazo e limite por dia; o plano vira compromissos ligados às tarefas após confirmar. Verificado na web.
- ✅ Daily Briefing e Weekly Intelligence (`src/domain/reports.ts`, tela `/briefing`): agenda, prioridades, atrasos, hábitos pendentes, primeiro bloco livre; números da semana e recomendações. Cartão no painel. Com a IA ligada, o texto é escrito pelo Claude e guardado em `ai_reports` (gera uma vez por dia/semana).
- ✅ Captura rápida (`/inbox`): texto ou voz, vira tarefa ou pedido ao assistente.
- ✅ Assistente local entende "organize minha semana", "analise minha produtividade", "resumo do meu dia", "crie uma meta de X todos os dias" e "ideia: ...".
- ✅ Função `assistant` (servidor): a IA EXECUTA criar tarefa, compromisso (se houver conflito vira prévia), receita/despesa, hábito, registro de hábito, conclusão de tarefa e captura, cada uma registrada em `ai_actions`; alterar/cancelar segue com confirmação. O app mostra "Feito" com **Desfazer**. `deno check` passando.
- 🔒 Falta: publicar a função (`npx.cmd supabase@latest functions deploy assistant --use-api --yes`), aplicar a migração 0006 e configurar `ANTHROPIC_API_KEY`. Até lá, tudo acima funciona com o interpretador local.

## Evolução — Fase 5: ecossistema (27/11/2026, em andamento)

- ✅ Senha do app (PIN de 6 dígitos, biometria opcional) só para quem tem conta; pedida ao abrir e ao voltar depois de 30 s. Só o hash fica no aparelho.
- ✅ Animações: cards tocáveis, barras e anéis de progresso, avisos, checkbox e entrada do painel. Respeitam "reduzir movimento".
- ✅ Bem-estar (`/wellness`, `src/domain/wellness.ts`): água (+250/+500 ml, meta diária) e sono da última noite (duração em passos de 15 min, qualidade, meta), com resumo dos últimos 7 dias. Atalho em Performance. Registros manuais.
- ✅ Orçamentos por categoria (`/finance/budgets`, `budgetStatus`): limite mensal, aviso a partir de 80% e marcação de estouro; resumo na tela de Finanças.
- ✅ Cadastro: confirmação por e-mail desligada no Supabase (o envio padrão só entrega para a equipe do projeto); o app avisa quando o e-mail já tem conta.
- 🔒 Falta: SMTP próprio no Supabase para "Esqueci a senha" chegar aos clientes.
- ✅ Metas pessoais e conquistas (`/goals`, `src/domain/gamification.ts`): metas com alvo, unidade, prazo e registros de progresso; XP derivado das ações (tarefa 10, hábito 5, treino 20, meta de água ou sono 5, progresso 5, meta concluída 50), níveis, sequência de dias e 13 conquistas gravadas uma vez em `achievements`, com aviso.
- ⏳ Próximo: categorias personalizadas e gráficos de finanças.
