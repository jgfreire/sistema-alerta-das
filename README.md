# Alerta DAS

Compara o valor total do DAS (Simples Nacional) de dois meses para **vários clientes de uma vez**
(sem limite fixo; testado com 300 PDFs simulados = 150 clientes) e gera uma planilha Excel única.

- Entrada: todos os PDFs de uma vez, soltos ou numa pasta inteira (arrastar ou "Selecionar pasta"; inclui subpastas e ignora o que não for PDF). O sistema lê no navegador e agrupa pelo CNPJ.
- Saída (`.xlsx`):
  - aba **Alertas**: um cliente por linha, com o alerta na primeira coluna (texto + cor), empresa, CNPJ,
    competência e valor total dos dois DAS, variação em R$ e %. Ordenada do mais grave para o menos grave.
  - aba **Pendências**: o que não pôde ser analisado e o motivo (PDF que não é DAS, cliente com só 1 DAS,
    mesma competência com valores diferentes).
- **Faturamento:** além do DAS, o sistema lê dois relatórios da Domínio, um por cliente e por mês (período dentro de um único mês): "Acompanhamento de Serviços" e "Acompanhamento de Saídas" (vendas). O valor de cada um é o "Valor Contábil" da linha "Total Geral"; nas saídas, os acumuladores de devolução (com "DEV" no nome) e de remessa ou retorno (com "REMESSA" ou "RETORN" no nome) são descontados e não entram no faturamento; os demais contam, e a Observação lista os que não são venda. Linhas sem tipo de imposto (ex.: locação) ou com vários impostos (ISS Ret, INSS-RET) também são lidas. O faturamento do mês é a soma de vendas e serviços do que foi enviado, ligado ao DAS pelo CNPJ e pela competência. Aparece nas colunas "Faturamento (anterior/atual)" da planilha e fica guardado na memória (vendas e serviços separados). Sem nenhum relatório a célula fica em branco (nunca zero, nunca estimado); se só houver um dos dois, a Observação avisa. A soma dos acumuladores precisa bater com o Total Geral. Relatório sem DAS correspondente, com mais de um mês ou que não bate vai para Pendências. Antes de analisar, a tela mostra uma conferência do que foi lido em cada PDF.
- Variações (planilha e tela, sempre sobre o mês anterior, com sinal: queda = negativa): **Variação do imposto (R$ e %)**, do valor total do DAS, e **Variação do faturamento (R$ e %)**, que só aparece quando os dois meses têm faturamento. A cor do alerta vem **só da variação do imposto**.
- Alerta (variação em módulo sobre o DAS mais antigo): até 20% = Normalidade (verde); 21% a 50% = Atenção (amarelo); acima de 50% = Crítico (vermelho).
- **Memória:** para cada cliente o sistema guarda (no servidor) o mês mais recente e o anterior. Depois da primeira vez basta enviar só o mês novo: ele compara com o mês guardado, grava o novo par e descarta o mais antigo (ex.: guardado 8 e 9; ao enviar o 10, compara 9 x 10 e o 8 é apagado). Reenviar o mesmo mês não muda nada. Se o valor de um mês enviado for diferente do guardado (retificação), o cliente vai para Pendências sem alterar a memória; apague o cliente na aba "Memória DAS" do painel e reenvie.
- Se um cliente tiver mais de 2 competências, compara as duas mais recentes e avisa na coluna Observação.
- Não há login: a tela principal e o painel (`/admin`, com dashboard, memória e logs) abrem direto.

## Passar para o servidor (Windows)
1. Instale o Node.js 22 ou mais novo no servidor.
2. Copie a pasta do sistema para o servidor (ou clone o repositório). Para levar os clientes já guardados na memória, copie também `server/data/app.db`.
3. Dê dois cliques em `Iniciar Alerta DAS.bat`. Ele confere o Node, instala as dependências na primeira vez e sobe o servidor.
4. Libere no firewall do servidor a porta que o servidor usar. Os outros computadores acessam por `http://IP-DO-SERVIDOR:PORTA`.

- **Sem login:** quem alcançar o endereço na rede usa o sistema inteiro, inclusive apagar a memória. Mantenha o servidor só na rede interna.
- **Porta:** vem da variável `PORT` (do servidor ou de um `server/.env`, que é opcional); sem ela, é 3000. O servidor escuta em todas as interfaces (`0.0.0.0`).

## Iniciar no próprio computador
Dê dois cliques em `Iniciar Alerta DAS.bat`, ou rode `npm install` e `npm start` dentro de `server/`.
