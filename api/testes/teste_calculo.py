from datetime import date
from decimal import Decimal as D

import pytest

from simulador import calculo, regras
from simulador.calculo import Plano, simular

SEGUNDA = date(2027, 1, 4)


def plano(inicial="1000", aporte="0", meses=12, inicio=SEGUNDA):
    return Plano(D(inicial), D(aporte), meses, inicio)


def fim(produto, plano):
    return simular(produto, plano)[-1]


@pytest.mark.parametrize(
    ("dias", "aliquota"),
    [
        (1, "0.225"),
        (180, "0.225"),
        (181, "0.20"),
        (360, "0.20"),
        (361, "0.175"),
        (720, "0.175"),
        (721, "0.15"),
    ],
)
def teste_faixas_do_ir_regressivo(dias, aliquota):
    assert regras.aliquota_ir(regras.IR_REGRESSIVO, SEGUNDA, dias) == D(aliquota)


@pytest.mark.parametrize(
    ("dias", "aliquota"), [(1, "0.96"), (10, "0.66"), (15, "0.50"), (29, "0.03"), (30, "0")]
)
def teste_tabela_do_iof(dias, aliquota):
    assert regras.aliquota_iof(dias) == D(aliquota)


def teste_cdb_de_um_ano():
    # 12% sobre 1.000 = 120. São 365 dias, então 17,5% de 120 = 21.
    posicao = fim(calculo.cdb(D("0.12"), D(1)), plano())

    assert (posicao.investido, posicao.bruto) == (D("1000.00"), D("1120.00"))
    assert (posicao.iof, posicao.ir, posicao.custodia) == (0, D("21.00"), 0)
    assert (posicao.liquido, posicao.rendimento_liquido) == (D("1099.00"), D("99.00"))


def teste_percentual_do_cdi_incide_na_taxa_diaria():
    # CDI de 13,65% dá 0,050788% ao dia, o valor publicado pelo Banco Central.
    # 110% dele, em 252 dias: 1,00055867 ** 252 = 1,1511...
    posicao = fim(calculo.cdb(D("0.1365"), D("1.10")), plano("100000"))

    assert float(posicao.bruto) == pytest.approx(100000 * 1.000558668**252, abs=0.5)


def teste_resgate_em_menos_de_trinta_dias_paga_iof():
    # 1º/2 a 1º/3 são 28 dias. Rendimento de 948,88; IOF de 6% = 56,93;
    # IR de 22,5% sobre os 891,95 restantes = 200,69.
    posicao = fim(calculo.cdb(D("0.12"), D(1)), plano("100000", meses=1, inicio=date(2027, 2, 1)))

    assert (posicao.bruto, posicao.iof, posicao.ir) == (D("100948.88"), D("56.93"), D("200.69"))
    assert posicao.liquido == D("100691.26")


def teste_aportes_rendem_desde_a_propria_data():
    # 1% ao mês: 1.100 x 1,030301 + 100 x 1,0201 + 100 x 1,01 = 1.336,34
    produto = calculo.tesouro_prefixado(D("1.01") ** 12 - 1)
    posicoes = simular(produto, plano("1000", "100", meses=3))

    assert [p.investido for p in posicoes] == [D("1100.00"), D("1200.00"), D("1300.00")]
    assert posicoes[-1].bruto == D("1336.34")


def teste_cada_aporte_tem_o_proprio_prazo_no_ir():
    # Com 1% ao mês, de 4/1/2027 a 4/8/2027: só o 1º aporte (212 dias) e o 2º (181) pagam 20%.
    posicao = fim(calculo.cdb(D("1.01") ** 12 - 1, D(1)), plano("0", "1000", meses=7))

    rendimentos = [1000 * (D("1.01") ** n - 1) for n in range(7, 0, -1)]
    esperado = sum(rendimentos[:2]) * D("0.20") + sum(rendimentos[2:]) * D("0.225")
    assert posicao.ir == calculo.centavos(esperado)


def teste_lci_emitida_em_2026_continua_isenta():
    produto = calculo.lci_lca(D("0.12"), D(1))

    assert fim(produto, plano(inicio=date(2026, 12, 31))).ir == 0
    # 5% sobre 120
    assert fim(produto, plano(inicio=date(2027, 1, 1))).ir == D("6.00")


def teste_lci_aplica_a_regra_da_data_de_cada_aporte():
    # 1% ao mês. O aporte de 15/12/2026 é isento; o de 15/1/2027 paga 5% de 10,00.
    produto = calculo.lci_lca(D("1.01") ** 12 - 1, D(1))
    posicao = fim(produto, plano("0", "1000", meses=2, inicio=date(2026, 12, 15)))

    assert posicao.bruto == D("2030.10")
    assert posicao.ir == D("0.50")


def teste_poupanca_igual_a_publicada_pelo_banco_central():
    # Período iniciado em 21/12/2026: TR de 0,1688% e poupança de 0,6696%.
    fator = calculo.poupanca(D("0.1375"), D("0.001688")).fator_mensal

    assert round((fator - 1) * 100, 4) == D("0.6696")


@pytest.mark.parametrize(
    ("selic", "bruto"),
    [
        ("0.085", "1059.50"),  # 70% de 8,5% = 5,95% ao ano
        ("0.0851", "1061.68"),  # 0,5% ao mês: 1,005 ** 12
    ],
)
def teste_poupanca_muda_de_regra_com_a_selic(selic, bruto):
    posicao = fim(calculo.poupanca(D(selic), D(0)), plano())

    assert posicao.bruto == posicao.liquido == D(bruto)


def teste_poupanca_so_rende_mes_completo():
    assert calculo.meses_completos(date(2027, 1, 10), date(2027, 2, 9)) == 0
    assert calculo.meses_completos(date(2027, 1, 10), date(2027, 2, 10)) == 1
    # Depósito do dia 30 conta a partir do dia 1º seguinte.
    assert calculo.meses_completos(date(2027, 1, 30), date(2027, 2, 28)) == 0
    assert calculo.meses_completos(date(2027, 1, 30), date(2027, 3, 30)) == 1

    posicao = fim(calculo.poupanca(D("0.1375"), D(0)), plano(meses=1, inicio=date(2027, 1, 30)))
    assert posicao.bruto == D("1000.00")


def teste_custodia_do_tesouro():
    # Sem rendimento, 0,20% ao ano: 24,00 sobre 12.000.
    assert fim(calculo.tesouro_prefixado(D(0)), plano("12000")).custodia == D("24.00")


def teste_tesouro_selic_so_paga_custodia_acima_de_dez_mil():
    produto = calculo.tesouro_selic(D(0), D(0))

    assert fim(produto, plano("10000")).custodia == 0
    # 0,20% sobre os 5.000 que passam do limite
    assert fim(produto, plano("15000")).custodia == D("10.00")


def teste_tesouro_ipca_soma_inflacao_e_juro_real():
    # 1,05 x 1,06 = 1,113
    assert fim(calculo.tesouro_ipca(D("0.05"), D("0.06")), plano()).bruto == D("1113.00")


def teste_soma_meses_no_fim_do_mes():
    assert calculo.somar_meses(date(2027, 12, 31), 2) == date(2028, 2, 29)
    assert calculo.somar_meses(date(2027, 1, 31), 12) == date(2028, 1, 31)
