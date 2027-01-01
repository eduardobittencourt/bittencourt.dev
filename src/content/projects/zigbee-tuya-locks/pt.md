---
title: "Suporte a fechaduras Tuya TY0A01 no Zigbee2MQTT"
summary: "Engenharia reversa da Intelbras IFR 7001 com o Sonoff ZBDongle-E, sessões cifradas no cluster 0xEF00 e as diferenças entre os relatos de estado de cinco fechaduras TY0A01 da Intelbras, NEO by Avant e Moes."
publishedAt: 2027-01-01
updatedAt: 2027-01-01
status: "in-use"
disciplines:
  - home-assistant
  - reverse-engineering
  - typescript
  - hardware
repos:
  - label: "zigbee-herdsman-converters"
    url: "https://github.com/Koenkk/zigbee-herdsman-converters"
    status: "public"
updates:
  - date: 2027-01-01
    note: "Abri o PR #14349 em rascunho com o módulo compartilhado e os perfis das Moes ZDL-SNM10-BK-MS e X1-Pro. Incorporei os relatos de cartão e acesso remoto dos testes da comunidade."
  - date: 2026-12-21
    note: "Validei a IFR 7001 no Zigbee2MQTT 2.14.4 com o conversor incluído na distribuição, após remover o conversor externo e a extensão de observação."
  - date: 2026-12-09
    note: "A versão 26.141.0 dos conversores incorporou a IFR 3000+ e a identificação da credencial de acesso. A Stark Zigbee já havia entrado na 26.140.0."
  - date: 2026-11-15
    note: "O zigbee-herdsman-converters 26.132.0 incluiu o suporte à Intelbras IFR 7001 do PR #13801."
---

Na Intelbras IFR 7001, o valor `01` no datapoint 57 indica que o motor destravou a fechadura. Na Moes X1-Pro, o mesmo byte no datapoint 47 indica que ela **travou**. As duas se identificam na rede Zigbee como `TY0A01` e usam o mesmo protocolo cifrado da Tuya. Se o conversor da IFR esperasse pelo DP57 na X1-Pro, perderia o aviso de que a fechadura voltou a travar.

Implementei o [suporte à IFR 7001 no zigbee-herdsman-converters](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13801) e uso a versão distribuída com o Zigbee2MQTT em casa. O conversor permite trancar e destrancar a fechadura, acompanhar bateria e acessos, ajustar o volume e gerenciar senhas e digitais localmente. Outros dois colaboradores estenderam o suporte à NEO by Avant Stark Zigbee e à Intelbras IFR 3000+. O [PR das duas Moes](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14349) ainda está em rascunho.

## Dos logs do Zigbee2MQTT à captura de rádio

Queria usar a IFR 7001 no Home Assistant. Ao ler os logs, suspeitei que a fechadura usasse uma variante do protocolo da Tuya que o Zigbee2MQTT ainda não interpretava. A unidade que testei informava `TY0A01` em `modelID` e `_TYST12_snr3p274` em `manufacturerName`. Esse par forma o *fingerprint* que o Zigbee2MQTT usa para selecionar a definição do dispositivo.

Para observar o tráfego dentro do Zigbee2MQTT, usei uma extensão externa, `ifr7001-observer.mjs`. Ela registrava o horário, o cluster, o tipo da mensagem, a qualidade do enlace e o número de sequência da transação Zigbee. Também registrava eventos de entrega do driver de rádio. Limitei o arquivo a 5 MiB e configurei a extensão para expirar em 24 horas.

Entre 29 e 30 de outubro de 2026, o arquivo acumulou 3.357 linhas. A primeira mensagem depois da inicialização do observador foi um `attributeReport` do cluster `genBasic`. Uma sonda separada registrou a conclusão de uma consulta `dataQuery` em cerca de 2,7 segundos. Esse tempo mede apenas a duração da consulta.

Para ver o tráfego no ar, gravei um firmware de captura no meu Sonoff ZBDongle-E e usei o dongle como sniffer Zigbee. A captura de 10 de novembro gerou um `radio.pcap` de 160.519 bytes e um arquivo de eventos em JSONL. Em 12 de novembro fiz outra captura, dedicada à autorização remota. Nos testes de controle, usei o ZBDongle-E como coordenador com o driver Ember.

## Sessão cifrada e autorização remota no cluster 0xEF00

A [implementação que entrou na versão 26.132.0](https://github.com/Koenkk/zigbee-herdsman-converters/blob/0b239eb93654e717f22ac65dbc256f564a6d1837/src/devices/intelbras.ts) registra um cluster customizado com ID `0xEF00` no zigbee-herdsman. O conversor recebe o payload cifrado e mantém a sessão da aplicação por dispositivo. Mesmo depois de a fechadura entrar na rede Zigbee, ainda há uma negociação antes do primeiro comando de motor.

O estado da sessão passa por `base`, `session` e `ready`. As duas primeiras fases tratam da troca de chave base e da negociação da chave de sessão. Com a sessão pronta, o conversor sincroniza o relógio, informa o estado do gateway e registra uma autorização remota gerada localmente pelo datapoint 48 (DP48). Essa autorização é distinta da senha que o morador digita no teclado. A integração funciona sem uma conta Tuya.

Os payloads da aplicação usam AES-128-ECB. Antes de transmitir, o conversor salva os contadores com `device.save()` para preservar a sequência entre reinícios. A versão original mantém a sessão em `device.meta.intelbrasLock`. O herdsman guarda as chaves no `database.db`. Os testes públicos usam chaves de teste e dispensam o banco e as capturas reais.

Nos ensaios com a implementação em TypeScript, a negociação da chave base expirou enquanto o pareamento antigo ainda estava registrado. Depois de uma nova entrada na rede, da entrevista do dispositivo e de um pedido explícito de **Configure** no Zigbee2MQTT, recebi sucesso no DP48 sem importar os arquivos de sessão do protótipo. Destranquei e tranquei a fechadura antes e depois de reiniciar o Zigbee2MQTT. O contador de uso passou de dois para quatro e uma nova configuração preservou a sessão pronta.

## Como ler um datapoint

Depois de decifrar um `commandReport`, o conversor pula os dois bytes de sequência. Em um `commandLogReport`, ele confirma o recebimento do log e começa a ler os datapoints depois de um cabeçalho de sete bytes. Cada datapoint tem um identificador de um byte, um tipo de um byte, o comprimento do valor em dois bytes *big-endian* e o valor propriamente dito.

![Dois datapoints da Moes em hexadecimal. O DP47 de tipo 4 traz um byte 00, que indica UNLOCK. O DP10 de tipo 2 traz quatro bytes terminados em 2C, que indicam 44% de bateria.](./datapoints.svg)

O diagrama reconstrói dois registros individuais a partir dos [valores observados na Moes ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8281807895). Os IDs 47 e 10 aparecem em hexadecimal como `2F` e `0A`. O comprimento importa tanto quanto o ID. O perfil Moes aceita um enum de um byte para o DP47 e um inteiro sem sinal de quatro bytes para o DP10. Leituras de bateria acima de 100 são descartadas.

Na IFR 7001, o conversor trata separadamente o resultado do comando, o evento de acesso e o estado do motor.

| Datapoint | O que a fechadura informou | Uso no conversor |
| --- | --- | --- |
| DP49 | Resultado do comando enviado ao motor | Um código diferente de zero gera um aviso de rejeição |
| DP41 | Acesso remoto no histórico | Publica `action: access_remote` |
| DP57 | Estado atual do motor em um relatório ao vivo | Publica `state: LOCK` ou `state: UNLOCK` |

Um registro de acesso pode chegar depois que a fechadura já travou de novo. Por isso, a [leitura do DP57](https://github.com/Koenkk/zigbee-herdsman-converters/blob/0b239eb93654e717f22ac65dbc256f564a6d1837/src/devices/intelbras.ts#L296-L314) só atualiza `state` fora do histórico. Para uma automação que precisa saber se a porta encostou no batente, o estado do motor é insuficiente.

## Seis acionamentos com a API pública do herdsman

A IFR podia responder com um número de transação da Zigbee Cluster Library (ZCL) diferente do pedido. No protótipo, correlacionei as respostas pela sequência interna do protocolo da fechadura. Ao desativar a espera pela resposta ZCL, o driver Ember também deixava de pedir a confirmação de entrega na camada APS do Zigbee.

Abri o [PR #1954 no zigbee-herdsman](https://github.com/Koenkk/zigbee-herdsman/pull/1954) para permitir que o conversor pedisse essa confirmação separadamente e definisse um prazo para transmitir comandos na fila do adaptador. A [primeira versão do conversor](https://github.com/Koenkk/zigbee-herdsman-converters/commit/508ecc3664fc37baa7b2e3a4d14711a401c04e62) dependia desse patch.

Para testar a dependência, troquei apenas o transporte do protótipo externo em JavaScript pela API pública `endpoint.command()` do herdsman `11.2.0`, sem modificações no driver.

| Condição | Movimentos confirmados na IFR 7001 |
| --- | --- |
| Início do ensaio | Trancar e destrancar |
| Mais de dois minutos sem tocar no teclado, contados após o travamento automático | Destrancar e trancar |
| Depois de reiniciar o Zigbee2MQTT | Destrancar e trancar |

Nos seis acionamentos confirmei o movimento fisicamente, o retorno de sucesso no DP49 e o estado correspondente no DP57. [Removi a dependência](https://github.com/Koenkk/zigbee-herdsman-converters/commit/94d0536e684f04174ace6135dd314dc449b13703) e fechei o PR do herdsman. O resultado se aplica à unidade e ao adaptador testados.

Há um limite importante para quem automatiza a fechadura. A API usada no ensaio não consegue cancelar um pacote já enfileirado no adaptador. Se a espera expirar, a entrega continua incerta. Na versão simplificada durante a revisão, o método que envia o comando pode retornar antes de chegarem as confirmações que acompanhei no ensaio. Na IFR, o conversor aguarda o relato do motor para publicar a mudança de estado.

## Cadastro de senhas e digitais na IFR 7001

O Zigbee2MQTT inicia o cadastro pelo DP54. A pessoa digita a senha no teclado ou apresenta o dedo ao leitor da fechadura. O pedido MQTT identifica o membro, o tipo de credencial e a permissão de administrador. Este é o exemplo de cadastro usado no teste da IFR 7001.

```json title="Payload de credential_enroll no teste do conversor"
{
  "credential_enroll": {
    "type": "pin",
    "member_id": 50,
    "administrator": false
  }
}
```

A fechadura escolhe a sequência das respostas de cadastro. O conversor associa essa sequência e o ID atribuído à primeira resposta válida e acompanha o progresso por `credential_status`, `credential_progress` e `credential_total`. A exclusão pelo DP55 exige também o `credential_id` específico. O ID do membro e o da credencial são campos separados.

A implementação aceita uma operação de credencial por vez em cada fechadura. O prazo é de 90 segundos para cadastro e 15 para exclusão. Durante a operação, o conversor bloqueia comandos de motor e volume. O campo `credential_cancel` permite interromper um cadastro em andamento.

[Validei na IFR 7001](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13801#issuecomment-6858034896) o cadastro de uma senha e de uma digital, o acesso com cada uma, a exclusão individual e a recusa das credenciais excluídas. Também testei o cancelamento. A fechadura mantém os cadastros e o conversor acompanha a operação em curso, sem manter uma segunda base de usuários.

## Cinco modelos TY0A01 e três formas de informar o estado

[ovosimpatico adicionou a Stark Zigbee](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13990) e [giulianosrebuli adicionou a IFR 3000+](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14078), que tem teclado e não tem leitor de digitais. Na [discussão sobre a Moes](https://github.com/Koenkk/zigbee2mqtt/issues/33589), usuários conseguiram testar outras duas variantes a partir do conversor da IFR 7001. A tabela mostra as versões do pacote `zigbee-herdsman-converters` e o mapeamento de estado de cada perfil.

| Modelo | `manufacturerName` | Origem de `state` | Suporte |
| --- | --- | --- | --- |
| Intelbras IFR 7001 | `_TYST12_snr3p274` | DP57 do motor | `26.132.0` |
| NEO by Avant Stark Zigbee | `_TYST12_srptwvak` | Pulso no DP8 e temporizador | `26.140.0` |
| Intelbras IFR 3000+ | `_TYST12_xjxt08px` | DP57 do motor | `26.141.0` |
| Moes ZDL-SNM10-BK-MS | `_TYST12_yr4g31kf` | Enum no DP47 | PR #14349 em rascunho |
| Moes X1-Pro | `_TYST12_bfejtdig` | Enum no DP47 | PR #14349 em rascunho |

A Stark informa o destravamento com um pulso no DP8 e volta a travar sem emitir um relatório equivalente. O conversor estima o travamento automático depois de `auto_relock_time`, por padrão oito segundos. O valor zero desliga essa estimativa. Um comando explícito de travamento também atualiza o estado publicado nesse perfil.

Na [X1-Pro testada por bodi1000000-cmyk](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8275162402), o DP57 apareceu uma única vez, durante um acesso por senha. Já o DP47 passou de `00` para `01` em cerca de quatro segundos no teste com digital. O perfil Moes usa o ciclo observado no DP47 e ignora o DP57 e o DP8 para fins de estado.

[erwan56450 testou a ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8281807895) com o conversor externo e observou uma divergência que importa para o Home Assistant. Em uma ocasião, a maçaneta já tinha travado e o Zigbee2MQTT continuava em `UNLOCK`. Abrir e fechar a porta por si só também não gerou relatórios nos testes dele.

## Testes do conversor compartilhado

No [PR #14349](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14349), extraí a sessão e o processamento dos datapoints para [`encryptedLock.ts`](https://github.com/Koenkk/zigbee-herdsman-converters/blob/8e5f045761d6f439fdbb51284563a5f973cfd08b/src/lib/tuya/encryptedLock.ts). O módulo procura a sessão em `device.meta.tuyaEncryptedLock` e aceita também a chave antiga `device.meta.intelbrasLock`. Validei essa compatibilidade na minha IFR 7001 com Zigbee2MQTT `2.14.4`, preservando o pareamento.

Os testes da comunidade mostraram por que o conversor precisa inspecionar o tipo da mensagem junto com o datapoint. Na X1-Pro, a bateria chegou por `commandReport` e o acesso remoto por `commandLogReport`. Na ZDL-SNM10-BK-MS, os dois vieram pelos caminhos opostos. O módulo aceita ambos os tipos de mensagem para o DP10 e o DP41.

Na ZDL-SNM10-BK-MS, o ID de credencial `0` era válido para digital, senha e cartão. Uma condição como `if (id)` em JavaScript descartaria esse ID. O conversor verifica se o valor tem quatro bytes e publica o inteiro em `action_user`. Para um cartão com ID zero, o [teste do DP5](https://github.com/Koenkk/zigbee-herdsman-converters/blob/8e5f045761d6f439fdbb51284563a5f973cfd08b/test/intelbras.test.ts#L319-L325) espera estes campos.

```json title="Evento de cartão esperado pelo teste do perfil Moes"
{
  "action": "access_card",
  "action_user": 0
}
```

A [suíte de 21 testes](https://github.com/Koenkk/zigbee-herdsman-converters/blob/8e5f045761d6f439fdbb51284563a5f973cfd08b/test/intelbras.test.ts) parte de uma sessão estabelecida com uma chave de teste. Ela simula os relatórios cifrados da fechadura, passa as mensagens pelos conversores e confere os campos publicados e os comandos enviados. O comando abaixo roda a suíte no checkout do PR com as dependências instaladas.

```sh title="Teste offline dos cinco modelos no commit 8e5f045"
pnpm exec vitest run --config ./test/vitest.config.mts test/intelbras.test.ts
```

Os perfis Moes deixam de fora o controle de volume e o gerenciamento de credenciais, que ainda não validei nesses modelos. Em 1º de janeiro de 2027, faltava [repetir o teste na ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8282218361) com o conversor atualizado para confirmar a publicação de `access_card` pelo DP5 e `access_remote` pelo DP41.
