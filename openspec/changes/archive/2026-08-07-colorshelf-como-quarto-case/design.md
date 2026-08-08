## Context

O esquema de conteúdo, o formato de case, as rotas e os testes já existem e comportam um quarto
registro sem alteração de tipo. Este lote é, quase inteiro, uma decisão editorial — e é por isso que a
cópia está escrita aqui: o que precisa de revisão antes de existir são as palavras, não o código.

Três restrições do próprio repositório moldam o que se segue: o formato de case é um formato de
encomenda; a curadoria em três estava declarada em comentário, spec e teste ao mesmo tempo; e a
vigência é sempre derivada de datas, nunca escrita à mão. Motivação em `proposal.md`, requisitos em
`specs/`.

## Goals / Non-Goals

**Goals:**

- Fixar a cópia do quarto case antes da implementação, para que aplicar seja mecânico.
- Manter a prova do `colorshelf` distinta da prova do `smarters`, que é a única sobreposição real.
- Não introduzir fato que precise de manutenção manual para continuar verdadeiro.

**Non-Goals:**

- Reescrever a tese ou a tese de carreira. Elas continuam corretas.
- Alterar `featuredCaseId`, o esquema, os componentes ou a suíte de motion.

## Decisions

### Um quarto case, não uma terceira lente

**Alternativas consideradas:** terceira lente `/produto` com página dedicada e mais detalhada; trocar o
`lilele` pelo `colorshelf`; não fazer nada.

As lentes são bifurcação de leitor — quem contrata projeto em `/`, quem contrata vaga em `/carreira` —
e não taxonomia das esferas do autor. Uma lente de produto não tem leitor próprio: o usuário do
ColorShelf chega pelo `colorshelf.app`. Ela também duplicaria homepage de marketing, páginas de produto
e changelog que aquele site já mantém, em outro repositório e sem fonte compartilhada — exatamente o
que a requirement "uma informação é escrita uma vez" existe para impedir. E daria a superfície mais
detalhada do site ao projeto com menos tração, o que o visitante lê como afirmação e vai querer ver
sustentada.

Trocar pelo `lilele` foi descartado porque as provas não se substituem: acabamento de marca e escopo de
produto são coisas diferentes.

A promoção a lente continua disponível de graça no futuro — o case guarda o mesmo `id`, e promover é
movimento aditivo. Os gatilhos: alguém chegar ao produto através do site pessoal, existir um segundo
produto, ou o autor passar a se vender como fundador.

### A quarta prova é escopo, e a cópia a separa do `smarters`

`Engenharia que sobrevive à entrega` e `Produto inteiro, do acesso à cobrança` colidem se o texto falar
de teste e CI nos dois. A separação é de eixo, não de vocabulário:

```
smarters     entregar engenharia que sobrevive SEM o autor
             (o time publica, o autor saiu de cena)

colorshelf   carregar um produto inteiro COM o autor dentro
             (conta, dinheiro, lei, releases, indefinidamente)
```

Por isso a entrega do `colorshelf` cita conta, cobrança, idioma e direitos sobre dado pessoal — camadas
que o `smarters` não tem — e evita se apoiar em teste e orçamento de performance, que os dois têm.

### O resultado é conhecido e não contém contagem

`outcome: known` com texto qualitativo já tem precedente: o `smarters` é `known` e não declara métrica
nenhuma. Adoção não é o que este case afirma — quem lê está decidindo contratar, e não liga para quantos
artistas de marcador usam a ferramenta. Contagem de usuários fica fora, e não por omissão conveniente:
ela não sustenta a prova declarada, do mesmo jeito que nenhum outro case declara tráfego.

Contagem de releases também fica fora, por outro motivo — ela apodrece para baixo, e ninguém é avisado.

### Início em `2026-06`, com o período aberto

O primeiro commit é de 30/06/2026. Consequência na ordem da lente:

```
/           1. project-rs   destaque fixo
            2. lilele       2026-07
            3. colorshelf   2026-06
            4. smarters     2025-10
```

O destaque segue `project-rs`: a justificativa registrada — o mais forte narrativamente, o único que
carrega resultado e encerramento na mesma frase — não mudou.

### A terceira esfera entra na credibilidade, em uma frase

O parágrafo de credibilidade é onde o visitante decide quem é a pessoa antes de olhar case algum, e é
onde as esferas já são nomeadas. Ele ganha o produto próprio e nada mais.

O nome do produto passa a existir em dois pontos do conteúdo — o título do case e a credibilidade. A
alternativa era interpolar o título dentro do texto da credibilidade, garantindo origem única de fato.
Foi descartada: o repositório não interpola conteúdo em lugar nenhum, e a prática existente é outra —
o teste deriva o valor esperado do conteúdo e afirma sobre a superfície. Um teste que busca o título do
case dentro da credibilidade dá a mesma detecção de divergência sem a esperteza.

### Cópia proposta

```
id           colorshelf
title        colorshelf.app
client       Produto próprio, para artistas que desenham com marcadores Ohuhu
period       start 2026-06, sem fim
solo         true
proof        Produto inteiro, do acesso à cobrança
stack        Next.js · TypeScript · Convex · Clerk · Stripe · Tailwind CSS
links        Ver o site → https://colorshelf.app
evidence     nenhuma neste lote
```

**problema**
> Quem desenha com marcador tem centenas de canetas e nenhum jeito de achar a certa. O código impresso
> no corpo não diz nada sobre a cor, o estojo vem na ordem em que a fábrica montou, e escolher a paleta
> vira tentativa e erro em cima do papel — onde o erro não tem desfazer.

**restrição**
> Produto próprio não tem cliente para decidir escopo nem alguém a quem passar a camada chata. Conta,
> cobrança, direitos sobre dado pessoal, três idiomas: tudo isso precisava existir, continuar
> funcionando com uma pessoa só, e nunca virar o assunto do produto.

**entrega**
> Um aplicativo que modela os estojos da Ohuhu, monta a coleção de quem chega e organiza os marcadores
> numa grade onde cada um ganha um índice — que sai impresso, porque a hora de achar o marcador é com a
> mão no estojo, não com o olho na tela. Em cima disso, paletas geradas por teoria de cor. Por baixo, o
> que ninguém pede em briefing: conta, assinatura cobrada, três idiomas e direitos sobre dado pessoal.

**resultado**
> Em produção, com assinatura cobrada de verdade. Segue evoluindo em releases publicadas, com changelog
> aberto a quem quiser conferir.

**credibilidade** — a frase final passa a ser:
> Fora do expediente, entrego sites inteiros sozinho — da marca ao deploy — e mantenho no ar um produto
> meu, o colorshelf.app, com assinatura.

## Risks / Trade-offs

**A lista deixa de respirar em três** → O comentário que declarava a curadoria em três é reescrito, não
apagado: ele passa a declarar quatro provas distintas e o critério que admite a quarta. Se um quinto
case aparecer sem prova nova, o comentário é onde a recusa está escrita.

**A prova pode ler como repetição do `smarters`** → Mitigado pela separação de vocabulário acima. Se
ainda assim colidir na leitura em voz alta, o campo a ajustar é a entrega do `colorshelf`, não a prova.

**"Assinatura cobrada de verdade" deixa de ser verdade se a cobrança for desligada** → É fato de estado,
não contagem, e o autor é quem o controla. Aceito conscientemente: a alternativa é um resultado que não
afirma nada.

**O nome do produto passa a existir em dois pontos do conteúdo** → Coberto por teste que deriva o
esperado do case; a divergência quebra a suíte em vez de chegar à tela.

**Um case sem evidência entre cases com evidência** → Já é o estado do `lilele`, e o esquema trata zero
evidências como estado legítimo, com a mesma medida de leitura. Nada a mitigar neste lote.
