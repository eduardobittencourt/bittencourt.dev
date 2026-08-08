## Context

O processo de evidência já existe e não muda: original versionado em `assets/evidencia/`, derivação por
`pnpm evidencias` sem rede e sem servidor, teto de 90 KB por arquivo servido, duas faixas com recorte
próprio, teste que verifica referência e peso. Motivação em `proposal.md`, requisitos em `specs/`.

O que este documento fixa é o material: quais telas, de onde vêm, como são recortadas, e o texto que as
amarra à prova. Ver `colorshelf-como-quarto-case/design.md` para a cópia do case que estas imagens
sustentam.

## Goals / Non-Goals

**Goals:**

- Fixar o par de imagens e as legendas antes da implementação.
- Manter as duas imagens dentro do teto sem que os rótulos de dentro delas fiquem ilegíveis.
- Não deixar a página de case virar a mancha de cor mais alta do site.

**Non-Goals:**

- Capturar tela autenticada, folha impressa ou fluxo de cobrança.
- Alterar o processo de derivação, o teto, o esquema ou a apresentação.

## Decisions

### O par é coleção → organização, e a sequência é o argumento

A prova do case é `Produto inteiro, do acesso à cobrança`. Nenhuma imagem isolada mostra isso. O par,
lido na ordem, atravessa a frase:

```
1. coleção       entra sem conta, marca os estojos que tem
                 → "do acesso"
2. organização   cada marcador ganha endereço; a folha que sai daqui é paga
                 → "à cobrança"
```

É a mesma estrutura que funcionou no `smarters` — painel e página no ar, uma sequência e não duas
decorações. A cobrança em si não fotografa a partir do modo convidado, então quem a declara é a legenda
da segunda imagem, do mesmo jeito que a velocidade do `project-rs` é declarada em texto.

**Alternativas descartadas:**

- **Portão do Pro em `/print`.** É a única tela que o convidado vê da cobrança, e é uma tela vazia:
  um ícone e um botão de entrar. Prova que existe cobrança e não mostra produto nenhum.
- **Explore, com paletas públicas.** Está ligada ao Convex de produção e vem tomada de registros de
  medição — "Performance palette 36", "Performance author 4". É o que motivou a nova requirement.
- **Uma imagem só.** Metade da prova. Escopo é justamente o que uma tela não consegue afirmar sozinha.

### A faixa larga vem do desktop; a estreita, da renderização móvel do produto

**Esta decisão foi corrigida durante a implementação.** A primeira versão mandava as duas faixas saírem
do mesmo original desktop, por causa de uma leitura apressada da tela de organização em 390px: a grade
aparece só no rodapé, e concluí que o móvel não servia para nenhuma das duas.

O recorte desktop foi implementado e falhou na verificação de 360px. O motivo é aritmético, e é o que
torna este produto diferente dos anteriores: a interface é densa, e qualquer região que ainda afirme
alguma coisa cobre mais de 500 CSS px do aplicativo. Espremida na coluna de 360px, ela chega a menos de
metade do tamanho original, e o rótulo de dentro — que é justamente o que a legenda promete — vira
borrão. Apertar o recorte não resolve: some o contexto antes de o texto crescer.

A renderização móvel resolve as duas, e por caminhos diferentes:

```
coleção        em 390px os estojos empilham em largura cheia
               → cartão inteiro legível, com o selo de cobertura

organização    em 390px a grade não cabe, e o produto troca ela por
               linhas, colunas e vagas em número, mais a primeira
               linha de células em tamanho grande
               → o índice RxCy fica maior aqui do que no desktop
```

A segunda foi a surpresa: a tela que eu tinha descartado é a que entrega o índice no maior tamanho de
todo o material. Isso também devolve estas evidências à regra da lista em vez de deixá-las como exceção.

O original versionado é a captura já aparada para a região de trabalho — não a página inteira. A de
coleção tem 7392px de altura em densidade 2, e quase toda ela é catálogo que nenhuma faixa alcança.

### O teto de 90 KB é o risco técnico deste lote

Grade de swatches é área de cor chapada com texto pequeno por cima. A cor chapada comprime muito bem; o
texto é o que esfarela primeiro e o que decide a qualidade. A ordem de ajuste, se algum arquivo estourar
o teto, é: **apertar o recorte antes de baixar a qualidade, e baixar a qualidade antes de reduzir a
largura** — reduzir largura é o que apaga os rótulos, que são exatamente o que a legenda afirma.

### O tema é o claro, e o recorte é apertado por causa da identidade

Este site é monocromático e vive de cinco tokens. Duas grades de cor saturada são, por construção, os
objetos mais altos de todas as páginas. A spec já mitiga pelo enquadramento — a imagem lê como espécime
montado na página, não como capa — mas ela foi escrita para uma imagem de cliente por vez.

O recorte apertado é a mitigação adicional: quanto menos moldura de aplicação e quanto mais amostra, mais
a imagem se comporta como espécime. O tema claro fica porque o papel do site é claro; o escuro criaria
uma placa preta no meio da página.

### Cópia proposta

```
file         colorshelf-colecao
alt          Tela de coleção do ColorShelf com o campo unificado de 320 cores
             acima do catálogo de estojos Ohuhu, cada estojo com um controle
             para marcar como possuído
legenda      O catálogo da Ohuhu inteiro modelado: estojos que se sobrepõem
             contam a mesma cor uma vez só. Esta é a porta de entrada — sem
             conta e sem cadastro.

file         colorshelf-grade
alt          Grade gerada de 27 linhas por 12 colunas, cada célula com o código
             do marcador, seu índice de linha e coluna, e o nome da cor
legenda      A mesma coleção virada em endereço físico: cada marcador ganha um
             índice para ser achado na mesa, não na tela. A folha impressa que
             sai daqui é do plano pago, e é onde o produto cobra.
```

As dimensões por faixa são declaradas depois da derivação, com os valores que o processo imprime.

## Risks / Trade-offs

**Os rótulos somem na faixa estreita** → É o modo de falha que o recorte por faixa existe para evitar. A
verificação é direta: abrir a página de case em 360px e ler um índice sem ampliar.

**Duas grades coloridas dominam a página** → Recorte apertado, tema claro, e a moldura que a spec já
exige. Se ainda assim sequestrar a página, o ajuste é apertar mais o recorte da segunda, não trocar a
imagem: a sequência é o argumento.

**A captura depende de o produto rodar local** → Só a captura, que é ato manual e raro. O original fica
versionado e a derivação não toca rede nem servidor, como as demais.

**O produto muda e a imagem envelhece** → As legendas afirmam mecanismo, não estado momentâneo, e nenhuma
delas cita número que precise ser revisado. O `smarters` já carrega data de captura na legenda quando o
que ela afirma é um instante; aqui não é o caso.
