## Context

O repositório é um `create-next-app` intocado: Next 16.3, React 19.2, Tailwind 4, TypeScript, pnpm,
`babel-plugin-react-compiler` já presente, e nenhum componente próprio. Não há remote configurado.

Duas restrições vêm de fora deste documento e mandam sobre ele:

1. **Este Next não é o Next da memória.** O `AGENTS.md` da raiz exige ler `node_modules/next/dist/docs/`
   antes de escrever código, e o bloco é reescrito pelo `next dev`. Toda API citada aqui foi conferida
   na documentação local desta versão, não presumida.
2. **A direção visual foi escolhida a partir de comparação de comps** — moldura fixa, duas lentes,
   tipografia humanista, quase sem cor. Ver `proposal.md — Why` para a motivação e as especificações
   para o comportamento exigido.

O projeto irmão `~/workspace/lilele` já estabelece as convenções do autor: identidade declarada como
código, testes que falham quando a identidade quebra, variáveis de ambiente sem valor padrão, prévia
não indexável. Este design segue essas convenções deliberadamente.

## Goals / Non-Goals

**Goals:**

- Fazer a permanência da moldura ser uma propriedade da arquitetura, não um cuidado manual repetido.
- Deixar o conteúdo em um formato que aceite o inglês depois sem tocar em componente.
- Reduzir a superfície onde a identidade visual pode degradar em silêncio.
- Chegar em produção sem quebrar o domínio nem o e-mail que já existem.

**Non-Goals:**

- CMS ou edição fora do repositório. O conteúdo é pequeno, estável e do próprio autor.
- Biblioteca de animação, framework de estado, camada de dados. Nada disso é necessário na escala deste
  site e cada um deles custaria bytes em rede móvel.
- Tema escuro. Ver `visual-foundation` — o tema claro único é escolha declarada.

## Decisions

### As lentes são rotas, servidas por um layout persistente

`/` e `/carreira` são rotas irmãs sob o mesmo `app/layout.tsx`. A moldura vive no layout; as lentes são
o `children`.

Isso não é acomodação ao framework — é a mesma frase dita duas vezes. A regra de design é "a moldura é
fixa, o miolo troca"; o modelo do App Router é "o layout não remonta, o segmento troca". Quando conceito
e ferramenta descrevem a mesma coisa, a permanência exigida por `site-shell` vira consequência estrutural
em vez de disciplina.

*Alternativas descartadas:* estado de componente (`useState`) quebraria link direto, botão voltar e
indexação — os três problemas nomeados em `public-surface`. Parâmetro de query (`?lente=carreira`)
resolveria o link mas produziria URL feia para o uso principal, que é mandar o endereço a uma pessoa.

### A transição usa `<ViewTransition>` do React, sem configuração

A documentação local desta versão (`01-app/02-guides/view-transitions.md`) confirma: `ViewTransition` é
importado de `react`, funciona no App Router sem configuração, e navegação de rota já é uma Transition —
portanto as animações ativam sozinhas na troca de lente e na entrada de case. A mesma página registra
que, sem suporte do navegador, a aplicação funciona normalmente e apenas não anima.

Esse último ponto é o que satisfaz o requisito de `motion-system` sobre conteúdo existir sem movimento:
a degradação é da plataforma, não algo que precisamos construir.

Para a entrada em um case, o padrão aplicável é o de elemento compartilhado — o item da lista e o
cabeçalho do case levam o mesmo `name` e o navegador liga um ao outro. Existe uma skill oficial
(`vercel-react-view-transitions`) com as receitas de CSS e a solução de problemas; vale instalá-la antes
de escrever as transições em vez de derivar tudo do zero.

### O retrato grande é fundo de CSS declarado dentro de media query

`site-shell` exige que abaixo de 640px o retrato de destaque não seja apenas invisível, mas nem chegue a
ser transferido. `display: none` em um `<img>` não satisfaz isso, e `next/image` com `sizes` também não —
em ambos os casos a requisição acontece.

A regra é bem definida no navegador: `background-image` declarado dentro de uma media query que não
casa não gera requisição. Então o retrato de destaque é aplicado como fundo, dentro de
`@media (min-width: 640px)`, apontando para recortes estáticos gerados de antemão.

*Trade-off aceito:* perde-se o pipeline do `next/image`. É aceitável porque este retrato tem recorte fixo,
poucos tamanhos e nenhuma variação por conteúdo. Compensa-se gerando os arquivos já otimizados na
autoria, em AVIF com fallback, servidos por `image-set()`. O retrato em miniatura da barra, esse sim,
continua sendo `next/image` — ele é pequeno e aparece em toda largura.

Os recortes são três, todos derivados do original de 1449×2170: quadrado para a miniatura, 4:5 para
telas médias e 3:4 para o destaque. O de destaque vai **espelhado**: o olhar do retratado sai do quadro
para a direita, e ele fica à direita do conteúdo.

### O conteúdo é TypeScript validado por zod, não MDX nem JSON

Cargos e cases vivem em `src/content/` como objetos TypeScript, validados por esquema zod na carga.
Campos de texto voltados ao visitante têm a forma `{ pt: string; en?: string }`.

TypeScript dá autocompletar e erro no editor; o zod dá a falha de build que `content-model` exige,
inclusive para regras que o tipo não expressa — como "português obrigatório, inglês opcional" e
"resultado ausente é explícito, não string vazia". MDX seria a escolha se o conteúdo fosse longo e
formatado; aqui ele é curto, estruturado e consumido em recortes diferentes por cada superfície, o que
é exatamente o caso ruim para MDX.

*Alternativa descartada:* JSON perderia o tipo e o comentário. O `smarters` usa Payload CMS, mas ali
existe um time de marketing publicando — aqui o autor é a única pessoa que escreve, e um CMS seria
infraestrutura para um problema que não existe.

### A tipografia entra por `next/font` com arquivos no repositório

A família de texto é **Cabin** (Pablo Impallari, OFL), humanista, desenhada a partir de Edward Johnston
e Eric Gill, com itálico desenhado e não obliquado.

A escolha saiu de uma comparação com **Alegreya Sans** (Huerta Tipográfica) e **Source Sans 3** (Adobe),
as três renderizando o texto real do site — tese, parágrafo de credibilidade, rótulos em caixa-alta e
números. A Source Sans entrou como controle: se ela vencesse, a conclusão seria que a diagramação
carregava o resultado, não a tipografia.

O desempate foi nos **algarismos em coluna**. O site tem período em toda linha de carreira e um valor em
reais no card de destaque; a Alegreya Sans, de raiz caligráfica, tem numerais que oscilam na linha de
base sob `tabular-nums`. A Cabin mantém a coluna estável e ainda entrega o lado Gill Sans que a direção
aprovada pedia.

Foundry brasileira ficou fora deste lote por falta de verificação de catálogo e licença, não por
decisão contrária — segue como possibilidade para uma troca futura, que custa editar um arquivo.

O uso é `next/font/local` com os arquivos versionados, não `next/font/google`: elimina a dependência de
rede em build e torna verificável o requisito de que a família servida é a declarada.

### Os testes são guardas de identidade, não cobertura

Vitest, seguindo o `lilele`. Os testes que este lote precisa não verificam lógica — verificam que a
identidade não vazou:

| Guarda | Sintoma que ela previne |
|---|---|
| Nenhuma cor literal em componente | duas superfícies deixam de casar, e ninguém percebe |
| Nenhuma duração ou curva fora dos tokens | o conjunto lê como feito por várias pessoas |
| Contraste AA sobre os tokens | texto ilegível em uma combinação pouco usada |
| Nenhum texto de conteúdo em componente | o mesmo fato diverge entre duas páginas |
| Nenhum tamanho fora da escala | a hierarquia se dissolve com o tempo |

Todos compartilham a mesma característica: o sintoma não aparece em nenhuma tela durante o
desenvolvimento. É o mesmo raciocínio do teste de `OG_COLORS` no `lilele`.

### O site declara sua URL absoluta sem valor padrão

`NEXT_PUBLIC_SITE_URL` é obrigatória e validada por zod, sem fallback. Quando ela não é o domínio de
produção, o `robots.txt` bloqueia todos os robôs. Padrão trazido do `lilele`, pelo mesmo motivo: o
esquecimento se manifesta como prévia indexada semanas depois, e não como erro.

## Risks / Trade-offs

**A tipografia é a decisão mais frágil do projeto** → A direção foi aprovada com Optima/Gill Sans, faces
de sistema que não estarão em produção. Se a substituta não sustentar a mesma voz, o resultado vai
decepcionar mesmo com tudo o mais correto. Mitigação: comparar candidatas com o texto real, na página
real, antes de qualquer outro trabalho visual — não com amostra de espécime.

**Duas lentes viram quatro superfícies quando o inglês entrar** → Quatro páginas de texto para não
divergir. Mitigação: a fonte única exigida por `content-model` e o teste que proíbe texto em componente.

**View Transitions se comportam de forma diferente no Safari** → A própria documentação registra isso.
Mitigação: o requisito de `motion-system` já é "sem suporte, funciona sem animar"; verificar em Safari
antes de publicar, e nunca usar transição como pré-requisito de leitura.

**O retrato como fundo de CSS sai do pipeline de imagem** → Se um dia o retrato mudar, os arquivos
precisam ser regerados à mão. Mitigação: gerar por script versionado, não manualmente, para que trocar
a foto seja rodar um comando.

**A direção tem teto de conteúdo** → Com três cases ela respira; com oito, a lente `Trabalho` vira uma
lista longa e a proposta de "uma tela" deixa de fazer sentido. Mitigação: páginas próprias de case
absorvem o crescimento, e a home permanece curada em três — a curadoria é a decisão editorial, não uma
limitação técnica.

**`push --force` destrói o histórico do repositório remoto** → São cinco commits de boilerplate sem
valor, mas a operação é irreversível. Mitigação: conferir com `git log` no remoto antes, e nunca deletar
o repositório nem o projeto Vercel — o domínio carrega o e-mail em produção.

## Migration Plan

1. Remover `Profile.pdf` da árvore e registrá-lo no `.gitignore`. **Ele contém telefone pessoal** e o
   repositório de destino é público — este passo vem antes de qualquer commit.
2. Renomear o projeto no `package.json` para `bittencourt-dev`.
3. Substituir o `README.md` de boilerplate pela documentação deste projeto.
4. Implementar e validar localmente.
5. `git remote add origin` apontando para `eduardobittencourt/bittencourt.dev` e `git push --force`.
6. Confirmar na Vercel que o projeto existente reconstruiu e que o domínio continua servindo.

*Rollback:* até o passo 5 não há efeito externo. Depois dele, a Vercel mantém os deploys anteriores e
permite promover o anterior — que é a página de boas-vindas do Next, ou seja, um rollback sem valor.
Na prática o rollback real é corrigir e publicar de novo.

## Open Questions

- **Qual case ocupa a posição de destaque em `/`.** `project-rs` é o mais forte narrativamente, mas
  `smarters` é o que mais se parece com o trabalho que um cliente pagante vai contratar. Decidível
  depois de os três textos estarem escritos, sem afetar specs, rotas ou tarefas.
- **Se o retrato aparece nas páginas de case.** Só dá para julgar com a página montada.
