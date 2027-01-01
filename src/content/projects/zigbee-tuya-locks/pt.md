---
title: "Suporte a fechaduras Tuya TY0A01 no Zigbee2MQTT"
summary: "Como integrei a Intelbras IFR 7001 ao Home Assistant pelo Zigbee2MQTT, das capturas de rádio com o Sonoff ZBDongle-E aos testes da comunidade com outras quatro fechaduras Tuya."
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

Queria controlar a Intelbras IFR 7001 de casa pelo Home Assistant. A fechadura aparecia nos logs do Zigbee2MQTT e, pelo que vi nas mensagens, suspeitei que ela usasse um protocolo proprietário que o Zigbee2MQTT ainda não interpretava.

A IFR se identificava na rede como `TY0A01`, com `_TYST12_snr3p274` no campo `manufacturerName`. Esse par de valores é o *fingerprint* que o Zigbee2MQTT usa para escolher o conversor. Para escrever o da IFR, eu precisava descobrir como pedir à fechadura que travasse e como saber se o motor tinha se movido.

## Dos logs do Zigbee2MQTT à captura de rádio

Para observar o tráfego dentro do Zigbee2MQTT, usei uma extensão externa, `ifr7001-observer.mjs`. Ela registrava o horário, o cluster, o tipo da mensagem, a qualidade do enlace e o número de sequência da transação Zigbee. Também registrava eventos de entrega do driver de rádio. Limitei o arquivo a 5 MiB e configurei a extensão para expirar em 24 horas.

Entre 29 e 30 de outubro de 2026, o arquivo acumulou 3.357 linhas. A primeira mensagem depois da inicialização do observador foi um `attributeReport` do cluster `genBasic`.

Para ver o tráfego no ar, gravei um firmware de captura no meu Sonoff ZBDongle-E e usei o dongle como sniffer Zigbee. A captura de 10 de novembro gerou um `radio.pcap` e um arquivo de eventos em JSONL. Em 12 de novembro fiz outra captura, dedicada à autorização remota. Nos testes de controle, usei o ZBDongle-E como coordenador com o driver Ember.

## O primeiro conversor externo para a IFR 7001

Escrevi o protótipo em JavaScript e carreguei o código como conversor externo no Zigbee2MQTT. Mesmo depois de entrar na rede Zigbee, a IFR precisava negociar uma sessão com o conversor. As mensagens da aplicação trafegam cifradas com AES-128-ECB no cluster `0xEF00` da Tuya.

O protocolo organiza os dados e comandos em *datapoints* (DPs), cada um com um identificador numérico. O DP48, por exemplo, serve para registrar uma autorização de controle remoto gerada localmente. Essa autorização é independente da senha que o morador digita no teclado. Depois de registrar a autorização, consegui destrancar e trancar a IFR pelo Home Assistant sem usar uma conta Tuya. O protótipo também permitia ajustar o volume e cadastrar senhas e digitais.

## Como distinguir um acesso do estado do motor

Depois de decifrar um `commandReport`, o conversor pula os dois bytes de sequência. Em um `commandLogReport`, ele confirma o recebimento do log e começa a ler os datapoints depois de um cabeçalho de sete bytes. Cada datapoint tem um identificador de um byte, um tipo de um byte, o comprimento do valor em dois bytes *big-endian* e o valor propriamente dito.

Para conferir o que acontecia depois de um comando remoto, acompanhei três datapoints da IFR 7001.

| Datapoint | O que a fechadura informou | Uso no conversor |
| --- | --- | --- |
| DP49 | Resultado do comando enviado ao motor | Um código diferente de zero gera um aviso de rejeição |
| DP41 | Acesso remoto no histórico | Publica `action: access_remote` |
| DP57 | Estado atual do motor em um relatório ao vivo | Publica `state: LOCK` ou `state: UNLOCK` |

Um registro de acesso pode chegar depois que a fechadura já travou de novo. Por isso, a [leitura do DP57](https://github.com/Koenkk/zigbee-herdsman-converters/blob/0b239eb93654e717f22ac65dbc256f564a6d1837/src/devices/intelbras.ts#L296-L314) só atualiza `state` fora do histórico. Para uma automação que precisa saber se a porta encostou no batente, o estado do motor é insuficiente.

## Seis acionamentos com a API pública do herdsman

A IFR podia responder com um número de transação da Zigbee Cluster Library (ZCL) diferente do pedido. No protótipo, correlacionei as respostas pela sequência interna do protocolo da fechadura. Ao desativar a espera pela resposta ZCL, o driver Ember também deixava de pedir a confirmação de entrega na camada APS do Zigbee.

Em 12 de novembro, abri o [PR #1954 no zigbee-herdsman](https://github.com/Koenkk/zigbee-herdsman/pull/1954) para permitir que o conversor pedisse essa confirmação separadamente e definisse um prazo para transmitir comandos na fila do adaptador. Oito minutos depois, abri o [PR #13801 com o suporte à IFR 7001](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13801). A [primeira versão em TypeScript](https://github.com/Koenkk/zigbee-herdsman-converters/commit/508ecc3664fc37baa7b2e3a4d14711a401c04e62) dependia desse patch.

Para testar a dependência, troquei apenas o transporte do protótipo externo em JavaScript pela API pública `endpoint.command()` do herdsman `11.2.0`, sem modificações no driver.

| Condição | Movimentos confirmados na IFR 7001 |
| --- | --- |
| Início do ensaio | Trancar e destrancar |
| Mais de dois minutos sem tocar no teclado, contados após o travamento automático | Destrancar e trancar |
| Depois de reiniciar o Zigbee2MQTT | Destrancar e trancar |

Nos seis acionamentos confirmei o movimento fisicamente, o retorno de sucesso no DP49 e o estado correspondente no DP57. [Removi a dependência](https://github.com/Koenkk/zigbee-herdsman-converters/commit/94d0536e684f04174ace6135dd314dc449b13703). A API pública bastou para a combinação de fechadura e coordenador que testei.

Ainda havia um limite para as automações. Depois que um pacote entrava na fila do adaptador, o conversor já não conseguia cancelar o envio. Se o tempo de espera acabasse, a entrega continuava incerta.

## Pareamento e reinício com o conversor em TypeScript

Naquela noite, testei se o conversor em TypeScript conseguia estabelecer a própria sessão sem depender dos arquivos do protótipo. Ele guardava a sessão nos metadados de cada fechadura. A sessão passa por `base`, `session` e `ready` durante a troca da chave base e a negociação da chave de sessão. Antes de transmitir, o conversor salva os contadores com `device.save()` para preservar a sequência entre reinícios.

A negociação da chave base expirou enquanto o pareamento antigo ainda estava registrado. Depois de uma nova entrada na rede, da entrevista do dispositivo e de um pedido explícito de **Configure** no Zigbee2MQTT, recebi sucesso no DP48 sem importar os arquivos de sessão do protótipo. Destranquei e tranquei a fechadura antes e depois de reiniciar o Zigbee2MQTT. O contador de uso passou de dois para quatro e uma nova configuração preservou a sessão pronta.

Fechei o PR do herdsman no fim da noite. No dia 13, repeti o pareamento com sucesso depois de um reset completo da fechadura e da configuração dela no Zigbee2MQTT.

## Cadastro de senhas e digitais na IFR 7001

Nesse mesmo dia, [Koen simplificou o conversor e pediu um novo teste](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13801#issuecomment-6855313564). Verifiquei a negociação da sessão e o controle do motor na IFR e [reintegrei o cadastro e a exclusão de credenciais](https://github.com/Koenkk/zigbee-herdsman-converters/commit/8fa83bd9a259d039747562a87529a2e745f5e5bf) à estrutura que ele propôs.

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

Em 15 de novembro, o [conversor da IFR 7001](https://github.com/Koenkk/zigbee-herdsman-converters/blob/0b239eb93654e717f22ac65dbc256f564a6d1837/src/devices/intelbras.ts) entrou na versão `26.132.0` do zigbee-herdsman-converters. Nessa versão, o método que envia o comando pode retornar antes de chegarem as confirmações que acompanhei nos seis acionamentos. O conversor espera o relato do motor para publicar a mudança de estado. A versão publicada guarda a sessão em `device.meta.intelbrasLock`, no `database.db` do herdsman. Esse arquivo contém as chaves da sessão.

## A Stark Zigbee e a IFR 3000+

Em dezembro, [ovosimpatico adicionou a NEO by Avant Stark Zigbee](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13990). A Stark informa o destravamento com um pulso no DP8 e volta a travar sem emitir um relatório equivalente. O conversor estima o travamento automático depois de `auto_relock_time`, por padrão oito segundos. O valor zero desliga essa estimativa. Um comando explícito de travamento também atualiza o estado publicado nesse perfil.

Na versão `26.141.0`, [giulianosrebuli adicionou a Intelbras IFR 3000+](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14078). Ela tem teclado, sem leitor de digitais, e informa o estado do motor pelo mesmo DP57 da IFR 7001.

Em 21 de dezembro, removi o conversor externo e a extensão de observação da minha instalação. Depois de reiniciar a IFR 7001, confirmei o funcionamento do conversor incluído no Zigbee2MQTT `2.14.4`. Os logs mostraram `access_remote` seguido de `UNLOCK` e, sete segundos depois, outro `access_remote` seguido de `LOCK`.

## O que mudou nas fechaduras Moes

Dois dias depois, na [discussão sobre a Moes](https://github.com/Koenkk/zigbee2mqtt/issues/33589), [um usuário relatou o teste da X1-Pro com o perfil da IFR 7001](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-7993512685). A fechadura destravava pelo cartão NFC, mas o Zigbee2MQTT não publicava o evento nem a mudança de estado.

Em 28 de dezembro, [erwan56450 publicou os logs de uma ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8167837535). Com uma adaptação do conversor da Intelbras, registrou um ciclo completo no DP47. Quando a maçaneta destravou, o valor foi `00`. Cinco segundos depois, ela voltou a travar e o valor passou a `01`.

Na IFR 7001, `01` no DP57 indica que o motor **destravou** a fechadura. Na Moes, `01` no DP47 indica que a maçaneta **travou**. As duas usam o mesmo protocolo cifrado e informam `TY0A01` como modelo. Era preciso escolher como interpretar o estado a partir do `manufacturerName` de cada uma.

Em 1º de janeiro de 2027, abri o [PR #14349](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14349) em rascunho e extraí o gerenciamento da sessão e a leitura dos datapoints para [`encryptedLock.ts`](https://github.com/Koenkk/zigbee-herdsman-converters/blob/8e5f045761d6f439fdbb51284563a5f973cfd08b/src/lib/tuya/encryptedLock.ts). O módulo procura a sessão em `device.meta.tuyaEncryptedLock` e aceita também a chave antiga `device.meta.intelbrasLock`. Validei essa compatibilidade na minha IFR 7001 com Zigbee2MQTT `2.14.4`, preservando o pareamento.

Nos [novos testes da X1-Pro por bodi1000000-cmyk](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8275162402), o DP57 apareceu uma única vez, durante um acesso por senha. Já o DP47 passou de `00` para `01` em cerca de quatro segundos no teste com digital. O perfil Moes usa o ciclo observado no DP47 e ignora o DP57 e o DP8 para fins de estado.

[erwan56450 testou a ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8281807895) com o conversor externo e observou uma divergência que importa para o Home Assistant. Em uma ocasião, a maçaneta já tinha travado e o Zigbee2MQTT continuava em `UNLOCK`. Abrir e fechar a porta por si só também não gerou relatórios nos testes dele.

![Dois datapoints da Moes em hexadecimal. O DP47 de tipo 4 traz um byte 00, que indica UNLOCK. O DP10 de tipo 2 traz quatro bytes terminados em 2C, que indicam 44% de bateria.](./datapoints.svg)

O diagrama reconstrói dois datapoints a partir dos valores que erwan56450 registrou para o estado da maçaneta e a bateria. Os IDs 47 e 10 aparecem em hexadecimal como `2F` e `0A`. O comprimento importa tanto quanto o ID. O perfil Moes aceita um enum de um byte para o DP47 e um inteiro sem sinal de quatro bytes para o DP10. Leituras de bateria acima de 100 são descartadas.

## Cinco modelos TY0A01 e três formas de informar o estado

A tabela reúne as versões do pacote `zigbee-herdsman-converters` e os dois perfis ainda em teste no PR #14349.

| Modelo | `manufacturerName` | Origem de `state` | Suporte |
| --- | --- | --- | --- |
| Intelbras IFR 7001 | `_TYST12_snr3p274` | DP57 do motor | `26.132.0` |
| NEO by Avant Stark Zigbee | `_TYST12_srptwvak` | Pulso no DP8 e temporizador | `26.140.0` |
| Intelbras IFR 3000+ | `_TYST12_xjxt08px` | DP57 do motor | `26.141.0` |
| Moes ZDL-SNM10-BK-MS | `_TYST12_yr4g31kf` | Enum no DP47 | PR #14349 em rascunho |
| Moes X1-Pro | `_TYST12_bfejtdig` | Enum no DP47 | PR #14349 em rascunho |

## Testes do conversor compartilhado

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
