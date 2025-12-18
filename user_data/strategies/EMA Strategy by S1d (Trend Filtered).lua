instrument { name = "Sniper KC/EMA Strategy (Trend Filtered)", overlay = true }

-- ===================================================================
-- 1. CONFIGURAES (INPUTS)
-- ===================================================================

input_group {
    "--- Estratgia Sniper ---",
    use_trend_filter = input(true, "Filtrar sinais pela EMA 200?", input.boolean),
    color_bars = input(true, "Pintar velas conforme tendncia?", input.boolean)
}

input_group {
    "Keltner Channel",
    period = input(20, "Periodo", input.integer, 1),
    shift = input(2.5, "Multiplicador (Shift)", input.double, 0.01, 300, 0.01),
    fn = input(averages.ema, "Tipo de Mdia", input.string_selection, averages.titles)
}

input_group {
    "Stochastic (Gatilho Reverso)",
    k_period = input(5, "K Period", input.integer, 1),
    smooth = input(3, "Smooth", input.integer, 1),
    stoch_upper = input(90, "Nvel Sobrecompra", input.integer, 50, 100),
    stoch_lower = input(10, "Nvel Sobrevenda", input.integer, 0, 50)
}

input_group {
    "Mdias Mveis (EMAs)",
    len20 = input(20, "Curta (Gatilho)", input.integer, 1),
    len50 = input(50, "Mdia (Tendncia)", input.integer, 1),
    len200 = input(200, "Longa (Mestra)", input.integer, 1)
}

-- Cores
input_group {
    "Visual",
    ema20_color = input { default = "#00FF00", type = input.color }, -- Verde Neon
    ema50_color = input { default = "#FFD700", type = input.color }, -- Ouro
    ema200_color = input { default = "#FF0000", type = input.color }, -- Vermelho
    bull_color = input { default = "#26A69A", type = input.color },
    bear_color = input { default = "#EF5350", type = input.color },
    neutral_color = input { default = "#B2B5BE", type = input.color }
}

-- ===================================================================
-- 2. CLCULOS
-- ===================================================================

-- EMAs
ema20 = ema(close, len20)
ema50 = ema(close, len50)
ema200 = ema(close, len200)

-- Keltner Channel
local averageFunction = averages[fn]
middle = averageFunction(hlc3, period)
offset = rma(tr, period) * shift
upper_band = middle + offset
lower_band = middle - offset

-- Stochastic
k = sma(stochastic(close, k_period), smooth) * 100
d = sma(k, 3)

-- ===================================================================
-- 3. LGICA SNIPER (Sinais Filtrados)
-- ===================================================================

-- Definio de Tendncia Macro
is_uptrend = close > ema200
is_downtrend = close < ema200

-- Sinais de Cruzamento (EMA 20 cruzando 50)
cross_up = ema50[1] > ema20[1] and ema20 > ema50 
cross_down = ema50[1] < ema20[1] and ema20 < ema50 

-- Aplicao do Filtro
final_buy_signal = cross_up
final_sell_signal = cross_down

if use_trend_filter then
    final_buy_signal = cross_up and is_uptrend
    final_sell_signal = cross_down and is_downtrend
end

-- Sinais de Reverso (Keltner + Estocstico)
-- S mostra reverso de venda se estiver longe da EMA 200
reversal_sell = k >= stoch_upper and upper_band <= close
reversal_buy = k <= stoch_lower and lower_band >= close

-- ===================================================================
-- 4. PLOTAGEM E VISUAL
-- ===================================================================

-- Linhas
plot(ema20, "EMA 20", ema20_color, 2)
plot(ema50, "EMA 50", ema50_color, 2)
plot(ema200, "EMA 200", ema200_color, 3)

plot(upper_band, "Keltner Top", "rgba(33, 177, 144, 0.4)", 1)
plot(lower_band, "Keltner Bottom", "rgba(33, 177, 144, 0.4)", 1)

-- Sinais (Setas Grandes)
plot_shape(final_buy_signal, "COMPRA FORTE", shape_style.triangleup, shape_size.large, 'green', shape_location.belowbar, 0, 'SNIPER BUY', 'green')
plot_shape(final_sell_signal, "VENDA FORTE", shape_style.triangledown, shape_size.large, 'red', shape_location.abovebar, 0, 'SNIPER SELL', 'red')

-- Sinais de Reverso (Tringulos Pequenos - Cuidado com estes!)
plot_shape(reversal_sell, "Alerta Topo", shape_style.triangledown, shape_size.small, 'orange', shape_location.abovebar)
plot_shape(reversal_buy, "Alerta Fundo", shape_style.triangleup, shape_size.small, 'orange', shape_location.belowbar)

-- Colorao das Barras (Bar Color)
bar_color = neutral_color
if color_bars then
    if is_uptrend and ema20 > ema50 then
        bar_color = bull_color -- Tendncia Forte de Alta
    elseif is_downtrend and ema20 < ema50 then
        bar_color = bear_color -- Tendncia Forte de Baixa
    end
    plot_candle(open, high, low, close, bar_color, bar_color, bar_color)
end