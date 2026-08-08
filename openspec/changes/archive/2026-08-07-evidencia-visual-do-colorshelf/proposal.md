## Why

O case `colorshelf` entrou sem evidência visual porque a captura é ato manual e o original precisa estar
versionado antes de existir derivado. Agora a captura é viável e repetível: o produto roda localmente,
o modo convidado expõe as duas telas que interessam sem sessão autenticada, e o estado sai de um gesto
real — marcar um estojo Ohuhu como possuído — sobre o catálogo verdadeiro.

Dos quatro cases publicados, dois oferecem evidência. O `colorshelf` é o que mais precisa dela: sua
prova é escopo de produto, e escopo é justamente o que o visitante não consegue imaginar a partir de
texto. Um cliente que lê "produto inteiro" sem ver nada continua sem saber o tamanho da coisa.

## What Changes

- O case `colorshelf` passa a declarar duas evidências, na ordem em que o produto é usado: primeiro a
  coleção, depois a organização.
- As duas evidências são uma sequência, não duas decorações. Juntas elas atravessam a prova declarada —
  entra-se sem conta, monta-se a coleção, cada marcador ganha endereço, e a saída em papel é do plano
  pago. As legendas são o que amarra a imagem à cobrança, que não fotografa.
- Os originais capturados entram versionados, e o processo de derivação ganha os recortes por faixa dos
  dois novos registros.
- A evidência passa a recusar explicitamente conteúdo de semente e dado de teste apresentado como uso
  real — regra que este próprio lote precisou aplicar para descartar uma tela candidata.

### Não faz parte deste lote

- **Evidência da folha de swatch impressa e da cobrança.** Ambas exigem sessão autenticada e plano pago;
  o convidado alcança apenas o portão. A cobrança continua sustentada por texto, no resultado do case.
- **Reescrever a cópia do case.** Problema, restrição, entrega e resultado permanecem como estão.

## Capabilities

### New Capabilities

Nenhuma. O formato de evidência, o processo de derivação e a apresentação na página de case já existem.

### Modified Capabilities

- `case-evidence`: uma evidência não pode apresentar conteúdo de semente, dado de teste ou estado
  populado por automação de teste como se fosse uso real do produto.

## Impact

- `assets/evidencia/` — dois originais novos, versionados.
- `scripts/evidencias.ts` — dois registros com recorte próprio por faixa.
- `public/evidencia/` — quatro arquivos servidos por evidência, dentro do teto declarado.
- `src/content/cases.ts` — o campo de evidência do `colorshelf`, com texto alternativo, legenda e
  dimensões por faixa.
- `openspec/specs/case-evidence/spec.md` — via arquivamento.

Depende do case `colorshelf` existir, o que a change `colorshelf-como-quarto-case` entrega. Nenhuma
mudança de esquema, de componente ou de dependência: o teto de duas evidências, a apresentação e os
testes de referência e de peso já cobrem registros novos.
