# Upgrade Educação

Hub de Skills Intelligence. Esta versão liga a plataforma ao catálogo oficial
brasileiro: 643 cursos (CINE Brasil e CNCT), 3.340 ocupações (CBO, ISCO e ESCO),
452 competências, 3.141 instituições com 3.216 campi e as escolas do Censo.

## A espinha dorsal

Tudo se liga por competência, e a competência tem sempre a mesma régua:

```
          vídeo ──declara──> 1 a 5 competências (uma principal)
            │                         │
            │                   deriva por minuto
            ▼                         ▼
         módulo ────────────> competências do módulo (teto 2n, máx. 8)
            │
       assistir + prova
            ▼
   percentual = 0,4 × cobertura + 0,6 × desempenho   (social: 0,6 e 0,4)
            │
            ▼
      perfil do usuário ──comparado──> destino (curso ou ocupação)
                                          │
                                 10 competências, pesos 3/2/1, soma 21
                                          │
                        aderência = pesos obtidos ÷ 21
                        propensão = pesos obtidos ÷ (3 × competências do usuário)
```

O 21 é o ponto: por ser o mesmo denominador para curso e para ocupação, a
aderência de alguém a "Ciência da computação" e a "Cientista de dados" viram
números comparáveis entre si.

### O que vale saber antes de mexer

- **A etiqueta é do vídeo, nunca do módulo.** O creator escolhe de uma a cinco
  competências por vídeo, com uma principal. O módulo é derivado no banco, por
  fração de minutos. Foi isso que tornou o percentual mensurável: etiqueta de
  módulo não teria denominador.
- **Nada é calculado no navegador.** Percentual, nível, aderência, propensão e
  matching saem de funções SQL. O front lê e exibe.
- **Abaixo de três competências verificadas não há sugestão de destino.** Com
  uma só, qualquer destino daria número alto — e número alto sem lastro é pior
  que número nenhum.
- **O cadastro é sempre por campus.** É onde a pessoa estuda, e é a única
  unidade em que o relatório agregado responde alguma coisa.
- **Módulo tem formato livre.** Quantos vídeos o assunto pedir, com a duração
  real de cada arquivo. A carga do certificado sai da soma dos minutos.

## Carregar o catálogo

```sh
npm i
node scripts/seed-catalog.mjs --dry      # confere as contagens sem escrever
SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/seed-catalog.mjs
```

O seed lê `supabase/seed/*.csv.gz` (16 arquivos, 4,5 MB), carrega em lotes de
1.000, monta o dicionário de evidência e a busca unificada, e por fim chama
`regenerate_destination_competencies`. É idempotente: rodar de novo não duplica.

## Testar as regras

```sh
cd tests/db && npm test     # 63 testes em PGlite, com o catálogo real carregado
npm run build               # build do app
npx tsc --noEmit            # tipos
```

Os testes do catálogo provam, entre outras coisas, que todo destino soma 21,
que a busca ignora acento e não duplica código, que "só" não vira "Sistemas
operacionais", que a derivação do módulo não cresce quando um vídeo é dividido
em dois, e que o dicionário de evidência está revogado de `authenticated`.

## Telas novas

| Rota | O que faz |
|---|---|
| `/cadastro` | Cadastro guiado: campus ou escola, curso, ocupação atual e pretendida — tudo por código do catálogo |
| `/competencias` | Quadro do aluno: nível, percentual, estado e destinos sugeridos |
| `/trilha` | As dez competências do destino, por peso, com os módulos que as desenvolvem |
| `/conteudo` | Estúdio do creator: formato livre, transcrição e etiquetagem por vídeo com sugestão |
| `/ies/relatorios` | Acrescenta a média de competência por campus, suprimindo grupos abaixo de 5 |
| `/vagas/nova` | A vaga declara a ocupação e herda as dez competências com peso |

---

## Briefing original

Desenvolva um MVP completo chamado Upgrade Educação.

Slogan:

Aprendizado que vira oportunidade.

A identidade visual deve utilizar como referência a logomarca fornecida, preservando as cores institucionais (azul escuro e verde), utilizando uma interface moderna, limpa, profissional e inspirada em plataformas como LinkedIn, Coursera, Notion e Stripe.

A aplicação deve ser totalmente responsiva.

Objetivo da plataforma

A Upgrade Educação não é apenas uma plataforma de cursos.

Ela é um Hub de Skills Intelligence.

Nossa missão é conectar educação, empregabilidade e empresas através das competências desenvolvidas pelos usuários durante sua trajetória acadêmica.

Os cursos assistidos, certificados obtidos, testes comportamentais e demais atividades constroem continuamente um perfil inteligente de competências.

Esse perfil será utilizado pelo motor de matching para sugerir oportunidades de trabalho compatíveis.

A plataforma nunca toma decisões de contratação.

Ela apenas conecta talentos e oportunidades.

Toda decisão permanece com o usuário e com a empresa.

Hero da Home

Utilizar um layout moderno com animações suaves.

Grande destaque para a frase:

Aprendizado que vira oportunidade.

Logo abaixo:

Somos um Hub de Skills Intelligence que conecta estudantes, profissionais, instituições de ensino e empresas por meio de competências verificadas, transformando aprendizado em oportunidades reais de carreira, desenvolvimento profissional e inteligência para o mercado.

Adicionar dois botões:

Começar Agora

Conheça a Plataforma

Cards dos seis perfis

Na página inicial mostrar os seis perfis.

Cada card deve possuir ícone próprio.

Estudante

Aprende.

Constrói competências.

Recebe certificados.

Pode receber sugestões de vagas.

Usuário Geral

Mesmo funcionamento do estudante.

Plano pago.

Sem vínculo com instituição.

Colaborador

Funcionário de empresa.

Possui plano de desenvolvimento.

Recebe trilhas para crescimento interno.

Não participa do matching externo.

Professor

Publica cursos.

Acompanha audiência.

Visualiza score.

Recebe remuneração.

IES

Publica conteúdos.

Visualiza indicadores agregados.

Empregabilidade.

Relatórios para MEC.

Não visualiza dados individuais.

Empresa

Publica vagas.

Gerencia colaboradores.

Recebe candidatos compatíveis.

Acompanha indicadores.

Fluxo da plataforma

Representar visualmente o seguinte fluxo:

Aprender

↓

Desenvolver Competências

↓

Construir Perfil

↓

Receber Matching Inteligente

↓

Aceitar candidatura

↓

Empresa avalia

↓

Contratação

Deixar claro que:

A Upgrade apenas recomenda.

Nunca contrata.

Nunca elimina candidatos.

Estrutura do sistema

Criar autenticação.

Tela de Login.

Cadastro.

Recuperação de senha.

Login Social (Google).

Após login o usuário escolhe um perfil.

Os perfis são:

Estudante

Usuário Geral

Colaborador

Professor

IES

Empresa

Cada perfil deve possuir dashboard independente.

Dashboard do Estudante

Mostrar:

Olá João.

Score de Competências.

Horas complementares.

Cursos em andamento.

Cursos concluídos.

Certificados.

Teste comportamental.

Perfil de empregabilidade.

Status do Matching

Ativado

Desativado

Botão:

Editar Preferências

Painel:

Vagas sugeridas

Mostrar:

Compatibilidade

Empresa

Competências em comum

Botão

Quero me candidatar

Botão

Ignorar

Adicionar painel:

Por que recebi esta vaga?

Mostrar:

Você recebeu esta vaga porque:

Concluiu o curso X

Possui competência Y

Selecionou interesse nesta área

Isso atende às diretrizes de transparência do sistema.

Dashboard do Usuário Geral

Mesmo painel do estudante.

Sem vínculo acadêmico.

Plano Premium.

Dashboard do Colaborador

Minha Empresa

Cargo Atual

Cargo Desejado

Trilha recomendada

Cursos obrigatórios

Competências desenvolvidas

Competências faltantes

Percentual para promoção

Sem módulo de vagas externas.

Dashboard do Professor

Meus Cursos

Minutos assistidos

Taxa de conclusão

Avaliação média

Receita estimada

Score

Ranking

Upload de novos cursos

Dashboard da IES

Número de alunos

Horas assistidas

Empregabilidade

Cursos mais populares

Indicadores agregados

Nenhum dado individual.

Relatórios exportáveis.

Dashboard da Empresa

Resumo

Número de colaboradores

Vagas abertas

Vagas encerradas

Dashboard de RH

Criar nova vaga

Pesquisar colaboradores

Pesquisar candidatos

Analytics

Cadastro de vaga

A empresa deve preencher:

Título

Descrição

Área

Competências obrigatórias

Competências desejáveis

Modalidade

Presencial

Remoto

Híbrido

Cidade

Estado

Tipo

CLT

PJ

Estágio

Aprendiz

Fit cultural

Nível

Júnior

Pleno

Sênior

Após salvar:

Executar Matching

Motor de Matching

O algoritmo deve comparar:

Cursos concluídos

Competências

Tempo de estudo

Certificados

Interesses

Teste comportamental

Preferências de vaga

Cidade

Modalidade

Área

Tipo de contrato

Gerar um índice:

95%

87%

82%

etc.

Importante:

Nunca enviar automaticamente o currículo.

Primeiro:

Usuário recebe a sugestão.

Depois:

Usuário decide.

Somente após aceitar:

Empresa recebe o perfil.

Nunca permitir contratação automática.

Nunca eliminar candidatos automaticamente.

Nunca criar ranking público.

A plataforma apenas recomenda oportunidades.

Preferências de Empregabilidade

Tela específica.

Área desejada

Cidade

Estado

Modelo de trabalho

Faixa salarial

Tipo de contrato

Botão:

Ativar Matching

Botão:

Desativar Matching

Ao desativar:

Congelar perfil de empregabilidade.

Transparência da IA

Adicionar área específica chamada

Como funciona nossa IA

Explicar:

A IA apenas sugere vagas.

Não toma decisões.

Não elimina candidatos.

Não utiliza:

Raça

Sexo

Idade

Religião

Saúde

Dados sensíveis

Explicar:

As recomendações são baseadas em:

Cursos

Competências

Preferências

Objetivos

Certificados

Cursos

Catálogo moderno.

Filtros.

Busca.

Categorias.

Página do curso.

Professor.

Carga horária.

Competências desenvolvidas.

Certificado.

Progresso.

Quiz.

Certificados

Visualização.

Download PDF.

Competências adquiridas.

Carga horária.

Gamificação

Adicionar:

XP

Badges

Nível

Sequência de estudos

Ranking pessoal

Nunca comparar usuários.

Tecnologias

React

TypeScript

Tailwind

Supabase

Autenticação Supabase

Banco PostgreSQL

Arquitetura modular

Dark Mode

Light Mode

Componentização

Banco de Dados

Criar tabelas para:

Usuários

Perfis

Cursos

Aulas

Competências

Categorias

Empresas

IES

Professores

Colaboradores

Vagas

Matching

Certificados

Testes comportamentais

Notificações

Preferências

Logs

UX

Design premium.

Minimalista.

Cards.

Gráficos.

Animações suaves.

Ícones do Lucide.

Interface semelhante ao LinkedIn Premium.

Objetivo final

Construir um MVP de um SAAS navegável e funcional que demonstre que a Upgrade Educação é uma plataforma de Skills Intelligence, onde a educação gera competências verificadas e essas competências alimentam um motor de empregabilidade responsável, transparente e centrado no usuário, respeitando os princípios de privacidade, agência humana e transparência definidos na arquitetura da plataforma.

Em anexo tem nossas logos, nosso AIA, uma sintese de o que é a upgrade, e o roteiro dos videos (parametro)

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://upgradeed.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ac78053e-4f86-4f1c-a8ec-75a2e25bbd37).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
