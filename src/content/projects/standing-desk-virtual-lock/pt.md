---
title: "Trava virtual para mesa regulável com ESPHome"
summary: "Interceptando o barramento UART do teclado em uma ESP32 para bloquear os botões físicos contra curiosos sem perder o controle remoto no Home Assistant — com case 3D paramétrica sem solda e testes C++17 no host."
publishedAt: 2026-11-22
updatedAt: 2026-11-29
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
  - date: 2026-11-29
    note: "Expandido para a segunda mesa do escritório (Mesa Esquerda) reutilizando exatamente os mesmos 7 cabeçalhos C++, com chave própria na flash em ESPHome 2026.11.1."
  - date: 2026-11-22
    note: "Corrigidos pedidos remotos de altura e memória com o visor em standby, enviando um pulso de M e aguardando até 2 s por leitura numérica estável."
  - date: 2026-11-22
    note: "Substituída a trava nativa por emulação de M pela trava virtual persistida na flash da ESP32, com suíte C++17 sob ASan/UBSan."
---

Mesas com regulagem elétrica costumam ter uma trava nativa acionada segurando o botão `M` do teclado. Nas nossas mesas do escritório (controladora CT08-JS), tentar automatizar essa trava original pelo barramento não funcionava de forma confiável: emular `M` e esperar a confirmação do visor expirava após oito segundos e voltava para `unlocked`, deixando o teclado físico liberado para mãos curiosas.

Em vez de brigar com a trava interna da controladora, coloquei uma ESP32 DevKit no meio do caminho entre o teclado físico e a controladora do motor. A ESP32 intercepta todos os quadros UART, aplica uma **trava virtual gravada na flash**, mantém os comandos remotos do Home Assistant funcionando mesmo com o teclado físico bloqueado e fica alojada numa case impressa em 3D sem solda entre dois módulos RJ45.

## Arquitetura e topologia do barramento

A placa original continua responsável pelos motores, proteções elétricas e memórias internas. A ESP32 entra como um *man-in-the-middle* determinístico em um **ciclo nominal de 12 ms**:

![Diagrama de ligação da ESP32 entre o teclado físico, a controladora CT08-JS e o Home Assistant](./bus-topology.svg)

As duas UARTs operam a **9600 baud**. A linha `KEY` original do teclado fica isolada para que a controladora só receba teclas arbitradas pela ESP32:

| Pino da ESP32 | Direção | Função |
| --- | --- | --- |
| `GPIO32` | Entrada (RX, pull-up) | Recebe os quadros de 7 segmentos do visor vindos da controladora |
| `GPIO33` | Entrada (RX) | Recebe os quadros brutos enviados pelo teclado físico |
| `GPIO25` | Saída (TX) | Envia os quadros de tecla arbitrados para a controladora |
| `GPIO26` | Saída (`KEY`) | Aciona o sinal de tecla emulado para a controladora |

No boot, a sondagem transmite apenas quadros de repouso até receber o primeiro quadro válido do visor ou completar **1,5 s**. Ao liberar o barramento — inclusive durante OTA ou desligamento — a ESP32 baixa `KEY`, tenta enviar repouso se o TX estava ativo e coloca `GPIO25` e `GPIO26` como entradas flutuantes para nunca travar a mesa.

## Engenharia reversa do protocolo

A captura das duas linhas em 9600 baud revelou dois protocolos binários curtos e de tamanho fixo, ambos com checksum:

- **Quadros do visor (`CT08-JS`):** `5A <seg1> <seg2> <seg3> <status> <soma>`
  Cada dígito vem codificado em 7 segmentos, com o bit alto indicando o ponto decimal. O parser distingue alturas numéricas (`62–128 cm`), os três traços da trava nativa, quadros de visor apagado (standby) e as fases `S-` de gravação de memória.
- **Quadros do teclado:** `A5 00 <tecla> 01 <tecla+1>` (soma módulo 256)
  Os códigos em hexadecimal são `00` (repouso), `01` (`M`), `02` / `04` / `08` (memórias 1–3), `20` (subir) e `40` (descer).

Os dois parsers buscam o próximo byte de cabeçalho após qualquer checksum inválido, e o coordenador filtra teclas não permitidas (evitando, por exemplo, gravação acidental de memória).

## Trava virtual e despertar do standby

A entidade de trava (`lock.*_trava`) começa destravada na primeira instalação e grava toda mudança de estado na flash da ESP32, restaurando o bloqueio antes de habilitar as saídas no boot.

| Origem do comando | Destravada | Trava virtual ativa |
| --- | --- | --- |
| Setas, memórias 1–3 e `M` no teclado físico | Encaminhados normalmente | Bloqueados; cancela memória local em andamento |
| Alvos de altura e memórias pelo Home Assistant | Executados normalmente | Continuam disponíveis remotamente |
| Destravamento com tecla física segurada | — | Aguarda novo quadro de repouso antes de aceitar teclas |

> **Detalhe crítico do visor em standby:** quando o visor apagava após ficar ocioso, a primeira versão descartava comandos remotos de altura e memória por falta de leitura numérica (`Posicao ignorada: Visor apagado`). A correção envia um único pulso de `M` (até **200 ms**, encerrando assim que sai do standby) e aguarda até **2 s** por uma leitura numérica estável antes de executar o pedido. Parar, perda de comunicação, quadros inválidos ou uma tecla física habilitada cancelam a espera imediatamente.

No teste real, pedir `27%` (`79,8 cm`) pelo Home Assistant com a mesa parada em `75,3 cm` e o visor físico apagado acordou a telemetria e moveu a mesa até `79,8 cm` sem que os dígitos precisassem acender e mantendo o teclado físico travado.

## Controle de altura em malha fechada e proteções

Como a controladora aceita apenas comandos momentâneos de seta e memória (e não um comando direto de altura absoluta), a ESP32 fecha a malha usando a leitura do visor:

- **Faixa e arredondamento:** `62–128 cm`, arredondando em `0,1 cm` abaixo de `100 cm` e em `1 cm` a partir de `100 cm`, acompanhando a resolução de 3 dígitos do visor.
- **Pré-condições:** exige leitura numérica válida, mínimo de `1,2 s` após habilitar o controle, `500 ms` de tela estável, `24` quadros normais e `350 ms` de altura estável antes de iniciar.
- **Chegada ao alvo:** estima a velocidade em amostras de pelo menos `100 ms`, solta a seta antes da meta com margem de `0,15` a `1,2 cm`, aguarda `400 ms` para estabilizar e aplica até `5` pulsos curtos (`<= 100 ms`) até atingir a tolerância de `0,1005 cm`.
- **Cortes de segurança:** perder o teclado por `> 150 ms` ou o visor por `> 300 ms` corta a tecla ativa; seta contínua tem limite de `40 s`; percurso remoto total limita-se a `45 s`; falta de progresso por `5 s` ou movimento no sentido oposto trava o coordenador em estado de falha.

Ao cancelar uma memória nativa em andamento, o firmware aplica um pulso de `100 ms` de seta porque o movimento nativo da controladora continua depois que o botão de memória é solto.

## Verificação em C++17 no host

A máquina de estados vive em sete cabeçalhos C++ isolados (`desk_protocol.h`, `keyboard_protocol.h`, `keyboard_bridge.h`, `desk_limits.h`, `control_guard.h`, `desk_coordinator.h`, `tx_test.h`), permitindo compilar e simular toda a arbitragem no Linux antes de subir OTA na placa:

```sh title="Rodar os testes unitários no host com ASan e UBSan"
mesa_test_dir=$(mktemp -d)
c++ -std=c++17 -Wall -Wextra -Wpedantic -Werror \
  -fsanitize=address,undefined -I firmware/components \
  tests/keyboard_lock.cpp -o "$mesa_test_dir/keyboard_lock"
"$mesa_test_dir/keyboard_lock"
rm -rf -- "$mesa_test_dir"
```

Os testes cobrem transições da trava, tecla física segurada ao destravar, quadros corrompidos, perda do Home Assistant e do feedback, cancelamento de memória local, espera de standby, falha de sentido e comandos remotos com teclado bloqueado — tudo validado com GCC 14.2.0 e sanitizadores de memória e comportamento indefinido.

## Case paramétrica impressa em 3D

Para manter a montagem limpa embaixo da mesa sem soldar uma PCB customizada, modelei uma case compacta (`143,5 × 64,5 × 38,9 mm`) em Python com **build123d**, acomodando uma ESP32 DevKit de 38 pinos no centro e dois módulos RJ45 com borne a parafuso (PCB `24,3 × 33 mm`) nas pontas, ligados por jumpers Dupont macho↔fêmea de 10 cm.

![Render da case paramétrica em build123d para ESP32 DevKit e dois módulos RJ45 com borne](./esp32-rj45-case.png)

Escolhas mecânicas importantes do modelo:

- **Travas snap nas três placas:** quatro travas de encaixe seguram a ESP32 (`0,8 mm` de dente) e cada módulo RJ45 (`0,6 mm`), evitando que o conector se mova ao plugar ou puxar o cabo de rede mesmo sem a tampa.
- **Vão sob a ESP32 para os jumpers:** `26 mm` livres sob a PCB acomodam o conector Dupont fêmea e a curva do fio; o vão de `22 mm` até cada borne absorve a sobra dos cabos de 10 cm.
- **Janela lateral micro-USB:** abertura de `12 × 8 mm` para gravação serial de emergência mantendo o uso diário via OTA.
- **Impressão sem suporte:** feita em PLA ou PETG a `0,2 mm` (pontes `<= 17 mm`) e fechada com quatro parafusos `M2` em insertos térmicos (`Ø3,2 × 6 mm`).

## Integração no Home Assistant e escala para duas mesas

Cada mesa expõe o mesmo conjunto de entidades nativas pelo ESPHome:

| Entidade | Função |
| --- | --- |
| `cover.<mesa>` | Mapeamento linear (`62–128 cm`), abrir/fechar/parar e controle nos dashboards |
| `lock.<mesa>_trava` | Trava virtual do teclado físico persistida na flash |
| `sensor.<mesa>_altura` | Última altura numérica válida em centímetros |
| `number.<mesa>_altura_desejada` + `button.*_ir_para_altura` | Alvo explícito em cm e disparo do movimento |
| `button.<mesa>_memoria_1/2/3` | Dispara as três memórias gravadas na controladora original |
| `button.<mesa>_acordar_visor` e `button.*_parar` | Pulso manual de despertar do standby e parada imediata |
| `binary_sensor.<mesa>_conectada` e `*_falha` | Saúde do barramento e indicador de falha retida |

Um botão de cenas Zigbee embaixo da mesa alterna entre sentado (`75,2 cm` / `20%`) e em pé (`102 cm` / `61%`) com um clique simples, e vai para uma posição intermediária (`79,8 cm` / `27%`) no clique longo.

Levar o mesmo sistema para a segunda mesa do escritório exigiu zero mudanças no C++: basta compilar os mesmos sete cabeçalhos em ESPHome `2026.11.1`, alterando apenas o nome do dispositivo e a chave de preferência na flash para que cada mesa preserve sua própria trava de forma independente.
