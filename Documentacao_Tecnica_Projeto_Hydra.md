Documento de Arquitetura de Software (SAD) - Projeto Hydra

Versão: 1.0

Status: Aprovado para Desenvolvimento

Classificação: Confidencial / Interno

1. Visão Executiva

O Projeto Hydra visa desenvolver uma plataforma de trading de criptoativos híbrida (Semi-Automatizada). O sistema desacopla a lógica de análise de mercado da execução de ordens.

O objetivo é mitigar o risco de algoritmos "cegos" permitindo que a Inteligência Artificial (Freqtrade) atue como um Scanner de Oportunidades de alta frequência, enquanto a validação de contexto e a execução final da ordem permanecem sob controle humano, através de uma interface visual avançada.

2. Diagrama Conceitual da Arquitetura

O sistema adota uma arquitetura de Microsserviços Desacoplados baseada em eventos de banco de dados.

graph TD
    subgraph "Camada de Análise (Backend)"
        A[Binance Data Feed] -->|OHLCV| B(Freqtrade Engine)
        B -->|Sinais de Entrada| C[(SQLite DB - tradesv3)]
        B -.->|Modo Dry-Run| B
    end

    subgraph "Camada de Interface (Frontend)"
        C -->|Leitura Read-Only| D[Streamlit App]
        D -->|Renderização| E[TradingView Lightweight Charts]
        E -->|Interação Visual| F[Operador Humano]
    end

    subgraph "Camada de Execução (Real)"
        F -->|Aprovação Manual| G[Módulo Executor CCXT]
        G -->|API Key Validada| H[Binance Spot/Margin]
    end


3. Stack Tecnológica

Componente

Tecnologia

Justificativa

Engine de Estratégia

Python / Freqtrade

Framework robusto, testado pela comunidade, suporte a Backtesting.

Banco de Dados

SQLite

Nativo do Freqtrade, baixa latência para I/O local.

Frontend Framework

Streamlit

Desenvolvimento rápido de Dashboards de dados em Python.

Visualização

Lightweight Charts

Biblioteca open-source do TradingView. Performance superior para plotagem de candles.

Conectividade Exchange

CCXT

Biblioteca padrão da indústria para integração com APIs de Cripto.

Gestão de Ambiente

Docker (Opcional)

Para garantir isolamento entre o Bot Scanner e o Dashboard.

4. Detalhamento dos Módulos

4.1. Módulo Scanner (Freqtrade)

Este módulo roda em background de forma perpétua. Ele não tem permissão para gastar fundos reais.

Configuração Mandatória:

dry_run: true: Impede execução financeira.

force_entry_enable: true: Permite forçar sinais se necessário (opcional).

process_only_new_candles: true: Otimização de CPU.

Responsabilidade: Ler o mercado, aplicar indicadores técnicos, persistir sinais de compra ("open_trade") no banco de dados SQLite.

4.2. Módulo de Leitura (Data Access Layer)

Um módulo Python dedicado a ler o arquivo tradesv3.sqlite.

Requisito Crítico: A conexão com o SQLite deve ser aberta em modo READ ONLY ou gerenciada com context managers de curta duração para evitar "Database Locked", já que o Freqtrade estará escrevendo no mesmo arquivo simultaneamente.

Query Principal: Deve buscar apenas trades onde is_open = 1 e ordenar por open_date decrescente.

4.3. Módulo de Interface (Dashboard)

A interface do usuário será dividida em três painéis:

Sidebar de Alertas: Lista em tempo real das oportunidades encontradas pelo Scanner.

Painel Gráfico (Main):

Renderização de dados OHLCV do par selecionado.

Overlay: Plotagem automática de setas/marcadores no timestamp exato onde o Scanner sugeriu a entrada.

Indicadores: Plotagem opcional de médias móveis ou RSI calculados "on-the-fly" pelo Pandas TA para confirmação visual.

Painel de Ação (Action Deck):

Exibição do Risco/Retorno calculado.

Botão [EXECUTAR ORDEM REAL].

Botão [IGNORAR SINAL].

4.4. Módulo Executor (CCXT)

Este é o único módulo com acesso às credenciais da API de Produção (Real).

Fluxo de Execução:

Recebe o comando do Frontend (Par, Quantidade, Tipo).

Realiza Pre-Flight Check:

Verifica saldo disponível na Binance.

Verifica se o par está operacional.

Envia ordem Market ou Limit (configurável).

Retorna o ID da ordem para o Frontend.

5. Requisitos de Segurança e Infraestrutura

5.1. Gestão de Segredos (API Keys)

PROIBIDO: Hardcoding de chaves API no código fonte (.py).

MANDATÓRIO: Uso de variáveis de ambiente (.env) ou secrets.toml (nativo do Streamlit).

O arquivo de segredos deve ser incluído no .gitignore.

5.2. Network Security (Binance)

As chaves API utilizadas no Módulo Executor devem ter a restrição de IP ativada (Whitelist).

A opção de "Withdrawal" (Saque) deve estar DESABILITADA na chave API. Apenas "Spot & Margin Trading" deve ser permitido.

5.3. Proteção contra "Fat Finger"

O botão de execução deve ter um estado de confirmação (ex: Pop-up "Tem certeza que deseja comprar 1000 USDT de BTC?").

Implementar um limite máximo de alocação por ordem (ex: O sistema bloqueia ordens acima de $500 para evitar erros de digitação).

6. Roadmap de Implementação

Para a equipe de desenvolvimento, o projeto deve seguir estas fases:

Fase 1: Setup e Conectividade (Sprint 1)

Instalação e configuração do Freqtrade em modo dry-run.

Desenvolvimento do script de leitura do SQLite.

Teste de integridade: Verificar se os sinais do bot aparecem no script Python.

Fase 2: Visualização (Sprint 2)

Implementação do Streamlit.

Integração da biblioteca lightweight-charts.

Sincronização: Fazer o gráfico bater o timestamp com o sinal do banco de dados.

Fase 3: Execução (Sprint 3)

Implementação da classe BinanceExecutor com CCXT.

Testes de execução com valores mínimos (ex: 10 USD).

Tratamento de erros (ex: Saldo insuficiente, erro de API).

Fase 4: Refinamento (Sprint 4)

Melhoria de UI/UX.

Adição de stop-loss e take-profit automáticos no momento da ordem manual (Smart Entry).

7. Critérios de Aceite Final

O Scanner detecta um padrão e registra no banco.

O Dashboard atualiza em menos de 10 segundos exibindo o novo sinal.

O Gráfico carrega corretamente com o indicador de entrada.

O clique em "Executar" envia a ordem para a Binance com sucesso.

Nenhum erro de "Database Locked" ocorre durante operações simultâneas.