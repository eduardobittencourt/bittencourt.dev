---
title: "Trava virtual para mesa regulável com ESPHome"
summary: "Ponte UART em ESP32 entre o teclado físico e a controladora CT08-JS de mesas reguláveis como a Slikdesk High para bloquear os botões na flash sem perder o controle pelo Home Assistant, com testes C++17 no host e case 3D sem solda."
publishedAt: 2026-11-22
updatedAt: 2026-12-21
status: "in-use"
disciplines:
  - hardware
  - esphome
  - cpp
  - 3d-printing
  - home-assistant
repos:
  - label: "standing-desk-esphome"
    url: "https://github.com/eduardobittencourt/standing-desk-esphome"
    status: "public"
updates:
  - date: 2026-12-21
    note: "Separada a lógica compartilhada, os hooks de segurança e os sete cabeçalhos C++ em um pacote reutilizável do ESPHome (firmware/packages/standing-desk.yaml), deixando o YAML de cada mesa apenas com identidade, placa, logger, lock_pref_key e segredos."
  - date: 2026-11-29
    note: "Replicado na segunda mesa do escritório usando os mesmos sete cabeçalhos C++ em ESPHome 2026.11.1, com chave de flash separada para cada trava."
  - date: 2026-11-22
    note: "Corrigidos pedidos remotos de altura e memória com o visor em standby, enviando um pulso de M e aguardando até 2 s por leitura numérica estável."
  - date: 2026-11-22
    note: "Trocada a emulação da trava nativa de M pela trava virtual persistida na flash da ESP32, com testes C++17 no host sob ASan e UBSan."
---

Mesas com regulagem elétrica como a Slikdesk High costumam trazer uma trava de teclado acionada segurando o botão `M`. Nas nossas duas Slikdesk High do escritório, equipadas com controladora CT08-JS, automatizar essa trava original pelo barramento falhava na prática: ao acionar o bloqueio, o firmware emulava `M` esperando a confirmação no visor, estourava o limite de oito segundos e voltava para `unlocked`, deixando os botões físicos livres.

Coloquei uma ESP32 DevKit de 38 pinos em série entre o teclado físico e a controladora do motor. A placa intercepta os quadros UART dos dois lados, mantém uma trava virtual salva na flash que continua ativa mesmo sem rede e preserva o controle de altura e memórias pelo Home Assistant. O firmware, os testes em C++17 e os arquivos da case impressa em 3D estão no repositório [standing-desk-esphome](https://github.com/eduardobittencourt/standing-desk-esphome).

## Arquitetura e ligação física

A placa original da mesa continua cuidando dos motores, das proteções elétricas e das três posições de memória gravadas na controladora. A ESP32 entra no meio do barramento rodando um ciclo nominal de 12 ms em ESPHome com ESP-IDF (`logger.baud_rate: 0`, com logs via API).

![Diagrama de ligação da ESP32 entre o teclado físico, a controladora CT08-JS e o Home Assistant](./bus-topology.svg)

As duas UARTs operam a 9600 baud. A linha `KEY` original do teclado físico fica isolada da controladora, de modo que somente o `GPIO26` da ESP32 leva o sinal `KEY` a nível alto quando há uma tecla ativa.

| Pino da ESP32 | Direção | Função |
| --- | --- | --- |
| `GPIO32` | Entrada (RX, pull-up) | Recebe quadros de 6 bytes do visor vindos da controladora |
| `GPIO33` | Entrada (RX) | Recebe quadros brutos de 5 bytes do teclado físico |
| `GPIO25` | Saída (TX) | Envia quadros arbitrados de 5 bytes para a controladora |
| `GPIO26` | Saída (`KEY`) | Aciona o sinal de tecla habilitada na controladora (`HIGH` com tecla ativa) |

Mesmo quando `GPIO25` e `GPIO26` ficam liberados como entradas flutuantes, o firmware mantém o pull-up interno ativo no `GPIO32`. A mesa e a ESP32 compartilham alimentação, e o teclado em standby não puxa essa linha sozinho; sem o pull-up no receptor, a placa perderia a escuta dos quadros do visor enquanto estivesse ociosa.

## Protocolo UART da controladora CT08-JS

A captura das duas linhas em 9600 baud revelou dois formatos binários curtos e de tamanho fixo, ambos protegidos por checksum aditivo módulo 256.

Os quadros vindos da controladora para o visor têm 6 bytes no formato `5A <seg1> <seg2> <seg3> <status> <checksum>`, onde `checksum = (seg1 + seg2 + seg3 + status) & 0xFF`. Em cada byte de segmento, os bits 0 a 6 codificam os dígitos de 7 segmentos e o bit 7 (`0x80`) marca o ponto decimal. O parser em `desk_protocol.h` classifica quatro estados principais:

- Alturas numéricas entre 62 e 128 cm.
- Tela da trava nativa `---`, enviada como `0x40 0x40 0x40`.
- Standby com visor apagado, enviado como `0x00 0x00 0x00` com byte de status `0x00` ou `0x10`.
- Fases `S-` e `S` piscando da gravação de memória (`seg1 = 0x6D`, `seg2 = 0x40` ou `0x00`, `seg3 = 0x00`, `status = 0x10`).

Os quadros enviados do teclado físico para a controladora têm 5 bytes no formato `A5 00 <tecla> 01 <tecla+1>`, com o último byte igual à soma módulo 256 dos bytes 1 a 3. Os códigos encaminhados pela ponte são `0x00` (repouso), `0x01` (`M`), `0x02`, `0x04` e `0x08` (memórias 1, 2 e 3), `0x20` (subir) e `0x40` (descer). Outros códigos, como `0x10` (timer), e sequências de gravação de memória (`S-`) são bloqueados para impedir que alguém sobrescreva as memórias salvas por acidente.

Quando qualquer um dos dois parsers recebe um checksum inválido, ele procura o próximo byte de cabeçalho (`0x5A` ou `0xA5`) dentro do próprio buffer para ressincronizar sem perder um quadro parcial válido.

## Trava virtual e despertar do standby

A trava virtual começa destravada na primeira gravação e persiste toda mudança de estado na flash da ESP32. No boot, o estado gravado é restaurado antes de habilitar as saídas. Como `wifi` e `api` usam `reboot_timeout: 0s`, a placa não reinicia se o Wi-Fi ou o Home Assistant caírem, e o teclado físico continua bloqueado offline.

| Situação | Teclado destravado | Trava virtual ativa |
| --- | --- | --- |
| Setas, memórias 1 a 3 e `M` no teclado físico | Encaminhados normalmente | Bloqueados; cancela memória local em andamento |
| Alvos de altura e memórias pelo Home Assistant | Executados normalmente | Continuam disponíveis remotamente |
| Tecla física apertada durante movimento remoto | Cancela o movimento remoto primeiro | Ignorada; movimento remoto continua |

Quando a trava é ligada no meio de uma memória disparada no teclado físico, a ponte envia um pulso de 100 ms da seta de subida (`0x20`), porque o movimento nativo da controladora continua correndo depois que a tecla de memória é solta. Se alguém estiver segurando um botão físico no momento do destravamento, a ponte ignora esse botão até receber um novo quadro limpo de repouso (`0x00`). Já com a trava desligada, apertar qualquer botão físico durante um percurso remoto apenas interrompe o movimento atual; é preciso soltar e apertar de novo para mover a mesa manualmente.

O primeiro teste real expôs um problema com o visor em standby. Quando os dígitos apagavam após um tempo ocioso, a versão inicial descartava pedidos remotos de altura e memória por falta de leitura numérica no barramento (`Posicao ignorada: Visor apagado`). A correção trata quadros válidos de standby no `DeskCoordinator`: ao receber um alvo de altura ou pedido de memória com a tela apagada, o firmware envia um único pulso de `M` por até 200 ms (encerrado assim que sai do standby) e aguarda até 2 s por uma leitura numérica estável antes de iniciar o movimento.

Essa espera é cancelada imediatamente se ocorrer qualquer uma destas seis condições, para que um comando antigo não dispare atrasado:

- Comando de parada (`Stop`).
- Queda da conexão com o Home Assistant.
- Perda de feedback do visor.
- Quadro de trava nativa (`---`), gravação (`S-`) ou erro no visor.
- Tecla física pressionada enquanto a trava virtual está desligada.
- Tempo limite de 2 s sem leitura numérica estável.

No teste presencial após a correção, a mesa estava parada em 75,3 cm com o visor completamente apagado. Pedir 27% (79,8 cm) pelo Home Assistant acordou a telemetria e levou a mesa até 79,8 cm mesmo com os dígitos físicos ainda apagados, mantendo a trava virtual ativa e sem gerar falha.

## Controle de altura em malha fechada e proteções

Como a controladora CT08-JS só aceita teclas momentâneas de seta e memória, sem um comando direto de altura absoluta, o `ControlGuard` fecha a malha acompanhando as leituras do visor dentro da faixa de 62 a 128 cm. Os alvos são arredondados em 0,1 cm abaixo de 100 cm e em 1 cm a partir de 100 cm, conforme a resolução de três dígitos do visor.

Antes de iniciar um percurso remoto, o controlador exige leitura numérica válida, pelo menos 1,2 s desde a habilitação do controle remoto, 500 ms de modo de tela estável, 24 quadros normais consecutivos, 350 ms de altura estável e 350 ms de intervalo após a última parada. Durante o deslocamento, o firmware estima a velocidade em janelas de pelo menos 100 ms e solta a seta antes da meta com margem proporcional à velocidade, limitada entre 0,15 e 1,2 cm (fator de 0,22 na subida e 0,25 na descida). Depois de soltar, espera 400 ms para a altura estabilizar e aplica até 5 pulsos de ajuste fino de no máximo 100 ms cada até entrar na tolerância de 0,1005 cm. Alvos a até 0,35 cm já começam direto no ajuste fino.

O movimento ativo é interrompido em qualquer uma destas situações:

- Falta de quadros do teclado por mais de 150 ms durante movimento manual, ou falta de quadros do visor por mais de 300 ms em movimento manual ou remoto.
- Desconexão do Home Assistant durante alvo remoto ou memória disparada remotamente.
- Tempo acumulado de seta em 40 s (`TRAVEL_MS`), tempo total de percurso ou memória em 45 s (`TRAVEL_TOTAL_MS`), tecla `M` segurada por 3,5 s ou tecla de memória segurada por 750 ms.
- Alvo remoto sem progresso de pelo menos 0,09 cm durante 5 s.

No boot, `GPIO25` e `GPIO26` iniciam flutuantes, a trava é lida da flash e a ponte executa uma sondagem de link enviando apenas quadros de repouso (sem encaminhar teclas) até receber o primeiro quadro válido do visor ou completar 1,5 s. Durante uma atualização OTA ou desligamento, o script `release_outputs` derruba `KEY`, envia um quadro de repouso com flush se o TX estava ativo e coloca `GPIO25` e `GPIO26` como entradas flutuantes.

Uma queda passageira nos quadros do visor com a mesa parada se recupera sozinha assim que quadros válidos ficam estáveis por 500 ms. Já um erro no visor durante movimento, uma altura fora da faixa de 62 a 128 cm, um salto maior que 2 cm entre quadros ou um deslocamento maior que 0,3 cm no sentido contrário ao da seta acionada travam o estado `Fault`. Com `Fault` retido, tanto o teclado físico quanto os comandos remotos permanecem bloqueados até alguém conferir a mesa e reiniciar a ESP32.

## Verificação em C++17 no host

Toda a lógica de protocolo, arbitragem e proteção fica isolada em sete cabeçalhos C++17 dentro de `firmware/components/`: `desk_limits.h`, `desk_protocol.h`, `keyboard_protocol.h`, `keyboard_bridge.h`, `control_guard.h`, `desk_coordinator.h` e `tx_test.h`. Isso permite compilar e testar a máquina de estados no Linux antes de subir OTA na placa:

```sh title="Rodar os testes no host com ASan e UBSan"
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror \
  -fsanitize=address,undefined \
  -I firmware/components \
  tests/keyboard_lock.cpp \
  -o /tmp/standing_desk_test && /tmp/standing_desk_test && rm -f /tmp/standing_desk_test
```

A suíte em `tests/keyboard_lock.cpp` roda no GitHub Actions a cada push e pull request com AddressSanitizer e UndefinedBehaviorSanitizer. Ela exercita o bloqueio de todas as teclas físicas sem Home Assistant, a espera por um quadro limpo de repouso após destravar (incluindo rejeição de quadros corrompidos), a continuidade de alvos e memórias remotos enquanto uma tecla física fica segurada, a tomada de controle físico quando destravada, o pulso único de 100 ms ao travar durante uma memória local, o despertar manual com teclado bloqueado e o fluxo de despertar em standby com todas as condições de cancelamento sem disparo tardio.

## Case 3D sem solda

Para prender tudo embaixo da mesa sem soldar uma placa dedicada, modelei uma case paramétrica de `143,5 × 64,5 × 38,9 mm` em Python com build123d (`36,5 mm` de base e `2,4 mm` de tampa, paredes e fundo de `2 mm`, cantos `R4`). Ela acomoda uma ESP32 DevKit de 38 pinos no centro e dois módulos RJ45 com borne a parafuso (PCB de `24,3 × 33 mm`) nas extremidades, ligados com jumpers Dupont macho-fêmea de 10 cm.

![Render da case paramétrica em build123d para ESP32 DevKit e dois módulos RJ45 com borne](./esp32-rj45-case.png)

Na parte interna, a case fixa as três placas e acomoda a fiação sem solda:

- Quatro travas de encaixe seguram a ESP32 (dente de 0,8 mm entre os botões EN/BOOT e os pinos) e outras quatro seguram cada módulo RJ45 (dente de 0,6 mm), para que os conectores não se mexam ao plugar ou puxar o cabo de rede mesmo sem a tampa; com a tampa fechada, nervuras internas apoiam o topo dos conectores RJ45.
- O vão de 26 mm sob a PCB da ESP32 acomoda os conectores Dupont fêmea e a curva dos fios sem forçar os pinos; o espaço horizontal de 22 mm até cada borne e os cerca de 11 mm acima dos conectores RJ45 absorvem a sobra dos jumpers de 10 cm.
- Uma abertura lateral de `12 × 8 mm` deixa a porta micro-USB acessível para gravação serial se necessário, enquanto as atualizações de rotina seguem por OTA.
- A tampa fecha com quatro parafusos M2 em insertos térmicos (furos de `Ø3,2 × 6 mm` na base e furos passantes de `Ø2,4 mm` com rebaixo de `Ø4,4 × 1,2 mm` na tampa).

A peça imprime em PLA ou PETG com camada de 0,2 mm e sem suportes, já que as pontes dos recortes ficam em no máximo 17 mm. Os arquivos `.3mf` (com base e tampa já orientadas para impressão), `.step` e `.stl` estão na pasta `enclosure/` do repositório.

## Home Assistant, botão Zigbee e segunda mesa

O pacote compartilhado em `firmware/packages/standing-desk.yaml` (importado por `firmware/examples/standing-desk.yaml`) expõe estas entidades nativas pelo ESPHome sob o `friendly_name` escolhido:

| Plataforma | Nome | Comportamento |
| --- | --- | --- |
| `cover` | `Desk Height` | Mapeia 62 a 128 cm linearmente em 0 a 100%, com abrir (128 cm), fechar (62 cm), parar e posição alvo |
| `lock` | `Keypad Lock` | Trava virtual do teclado físico persistida na flash (começa destravada na primeira gravação) |
| `sensor` | `Height` | Altura atual do visor em cm, atualizada apenas com leitura numérica fora de telas de configuração |
| `number` | `Target Height` | Alvo explícito em cm (62 a 128, passo 0,1, inicial 75); alterar o valor também aciona `Stop` |
| `button` | `Go to Target Height` | Move a mesa para o valor definido em `Target Height` |
| `button` | `Memory 1`, `Memory 2`, `Memory 3` | Envia pulso de 100 ms para acionar as três memórias internas da controladora |
| `button` | `Stop` | Cancela imediatamente alvos, memórias e esperas de despertar |
| `button` | `Wake Display` | Envia um pulso de `M` (até 200 ms) quando o visor está apagado |
| `binary_sensor` | `Connected` | Ligado enquanto chegam quadros válidos do visor dentro de 300 ms |
| `binary_sensor` | `Fault` | Ligado em caso de falha retida ou quadro de erro no visor |

No uso cotidiano, um botão de cenas Zigbee colado embaixo da mesa controla as posições principais via Zigbee2MQTT. Um clique simples alterna entre em pé e sentado: se a posição do cover estiver abaixo de 40,5%, pede 61% (102 cm); caso contrário, desce para 20% (75,2 cm). O clique longo move para uma altura intermediária de 27% (79,8 cm). Antes de enviar o comando, a automação verifica se o cover está disponível e com posição numérica válida.

Levar o mesmo conjunto para a segunda Slikdesk High do escritório não exigiu nenhuma mudança nos sete cabeçalhos C++ nem duplicação do firmware em YAML. Toda a lógica da ponte, os hooks de segurança de `wifi` e `api`, o hook de `ota` (`id: desk_ota`) e os includes relativos `../components/*.h` ficam no pacote reutilizável `firmware/packages/standing-desk.yaml`, sem guardar credenciais. O arquivo de cada mesa (seguindo `firmware/examples/standing-desk.yaml`, rodando em ESPHome 2026.11.1) importa esse pacote via `!include ../packages/standing-desk.yaml` e define apenas um `esphome.name` único, um `friendly_name` distinto, `esp32.board`, `logger`, as credenciais de `wifi` e `api` (mescladas por chave com o pacote), a entrada `ota` estendendo apenas o hook do pacote com `- id: !extend desk_ota` e uma chave `lock_pref_key` de 32 bits separada da padrão `"0x4445534B"` (mantida igual em migrações para preservar o estado gravado na flash). Para usar o firmware a partir de outro diretório ESPHome, basta trocar o `!include` local por `github://eduardobittencourt/standing-desk-esphome/firmware/packages/standing-desk.yaml@<commit-or-tag>`, puxando o pacote e os sete cabeçalhos da mesma revisão.
