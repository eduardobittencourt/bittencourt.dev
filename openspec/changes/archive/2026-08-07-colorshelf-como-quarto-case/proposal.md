## Why

O site apresenta três cases, todos de trabalho feito para terceiros — dois clientes pagantes e um
projeto beneficente. Falta a prova que um cliente de freela mais quer ver e que nenhum dos três oferece:
um produto inteiro, carregado sozinho, com conta de usuário, cobrança recorrente e responsabilidade
legal sobre dado de terceiro.

O `colorshelf.app` é esse produto. Está em produção desde junho de 2026, com assinatura cobrada de
verdade. Ele é a única evidência de que a frase da tese — "faço a coisa inteira" — inclui as camadas que
ninguém pede em briefing e que todo produto precisa.

## What Changes

- Um quarto case, `colorshelf`, entra no conteúdo. Ele declara resultado conhecido, e o texto desse
  resultado não contém número que envelheça sozinho.
- O campo de cliente passa a admitir explicitamente um case que não é encomenda. O `colorshelf` declara
  ali que é produto próprio, para que o visitante nunca o leia como trabalho contratado.
- O parágrafo de credibilidade da rota inicial passa a nomear a terceira esfera — produto próprio em
  produção — que hoje não aparece em superfície nenhuma.
- A prova do novo case é escopo de produto, e o texto SHALL separá-la da prova do `smarters`: um entrega
  engenharia que sobrevive sem o autor, o outro carrega todas as camadas com o autor dentro,
  indefinidamente.

### Não faz parte deste lote

- **Evidência visual do `colorshelf`.** A captura é ato manual, e o original precisa estar versionado
  antes de existir derivado. Fica para um lote próprio, como já foi feito uma vez.
- **Uma terceira lente.** As lentes são bifurcação de leitor, não taxonomia das esferas do autor: um
  usuário do ColorShelf chega pelo `colorshelf.app`, não por aqui. Uma superfície dedicada ainda
  duplicaria a homepage de marketing, as páginas de produto e o changelog que aquele site já mantém —
  em outro repositório, sem fonte compartilhada e sem teste que detecte a divergência.

## Capabilities

### New Capabilities

Nenhuma. O formato de case, o esquema de conteúdo e as rotas já existem e comportam o novo registro.

### Modified Capabilities

- `content-model`: um case pode ser produto próprio em vez de encomenda, e a natureza do case passa a
  ser declarada no lugar do cliente, nunca omitida.
- `public-surface`: a enumeração de cases publicados passa de três para quatro, e a credibilidade da
  rota inicial passa a nomear o produto próprio.

## Impact

- `src/content/cases.ts` — o quarto registro.
- `src/content/site.ts` — o parágrafo de credibilidade.
- `openspec/specs/content-model/spec.md` e `openspec/specs/public-surface/spec.md` — via arquivamento.
- `tests/content.test.ts` — a asserção de que os cases são exatamente três.
- Sitemap, imagem de compartilhamento por case, navegação entre cases e rota `/trabalho/colorshelf`
  derivam do conteúdo e não exigem alteração.

Nenhuma mudança de esquema, de componente ou de dependência. A ordem da lente muda: com início em
`2026-06`, o `colorshelf` entra depois do `lilele` e antes do `smarters`, e o destaque segue sendo o
`project-rs`.
