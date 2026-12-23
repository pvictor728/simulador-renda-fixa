# Simulador de renda fixa

[![CI](https://github.com/pvictor728/simulador-renda-fixa/actions/workflows/ci.yml/badge.svg)](https://github.com/pvictor728/simulador-renda-fixa/actions/workflows/ci.yml)

Projeto pessoal que compara quanto um valor renderia em poupança, CDB, LCI/LCA e Tesouro Direto, já com impostos e taxas. Usa dados do Banco Central e do Tesouro Nacional.

No ar em https://simulador-renda-fixa-nine.vercel.app. A hospedagem é gratuita, e a primeira simulação pode levar até um minuto.

As simulações mantêm as taxas atuais até o fim do prazo e não são recomendação de investimento.

<p>
  <img src="docs/computador.png" alt="Simulador no computador, com a lista de investimentos ao lado da conta e do gráfico" width="73%">
  <img src="docs/celular.png" alt="Simulador no celular, com um investimento por linha" width="25%">
</p>

## Tecnologias

- **Tela:** Next.js, React, TypeScript e Recharts
- **API:** Python, FastAPI, SQLAlchemy e PostgreSQL
- **Testes e entrega:** pytest, Vitest, Playwright, Docker e GitHub Actions
- **Publicação:** Vercel (tela), Render (API), Supabase (banco) e GitHub Actions (coleta diária)

## Como rodar

Requer Docker. Copie `.env.example` para `.env`, defina a senha do banco e execute:

```
docker compose up -d --build
```

A tela abre em http://localhost:3000 e a documentação da API, em http://localhost:8000/docs. A primeira coleta de dados leva cerca de um minuto.

Os dados são atualizados ao subir e todo dia às 21h30, no horário de Fortaleza, enquanto os contêineres estiverem ligados. Se a coleta falhar, a seguinte busca os dias que faltaram. Para atualizar na hora:

```
docker compose run --rm coleta
```

Para parar:

```
docker compose stop
```

## Rotas

| Rota | Descrição |
| --- | --- |
| `POST /simulacoes` | Compara os investimentos, do maior para o menor valor líquido |
| `GET /tesouro/titulos` | Títulos do Tesouro a vencer, com taxa e preço |
| `GET /indicadores` | Indicadores coletados |
| `GET /indicadores/ultimos` | Último valor de cada indicador |
| `GET /indicadores/{codigo}/valores` | Histórico por período |
| `GET /coletas/ultima` | Data da última coleta completa e se está atrasada |
| `GET /saude` | Situação da API e do banco |

## Regras aplicadas

| Investimento | Rendimento | Descontos |
| --- | --- | --- |
| Poupança | TR + 0,5% ao mês, ou TR + 70% da Selic quando a meta é de até 8,5% | Nenhum |
| CDB | Percentual do CDI | IR de 22,5% a 15% e IOF antes de 30 dias |
| LCI/LCA | Percentual do CDI | IR de 5% para emissões a partir de 2027 |
| Tesouro Direto | Selic, taxa prefixada ou IPCA + taxa | IR, IOF e custódia da B3 de 0,20% ao ano |

No Tesouro Selic, a custódia incide só sobre o que passa de R$ 10.000.

Fontes: [Lei 11.033/2004](https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2004/lei/l11033.htm), [Lei 15.588/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15588.htm), [Lei 8.177/1991](https://www.planalto.gov.br/ccivil_03/leis/l8177.htm), [Decreto 6.306/2007](https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2007/decreto/d6306.htm), [Resolução CMN 5.215/2025](https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?tipo=RESOLU%C3%87%C3%83O%20CMN&numero=5215) e [tarifas da B3](https://b3.com.br/pt_br/produtos-e-servicos/tarifas/tarifas-de-tesouro-direto/).

## Limitações

- No plano grátis, a API desliga após 15 minutos sem visitas. A página abre com o último resultado guardado, e a primeira conta nova leva cerca de um minuto.
- O prazo mínimo de 6 meses de LCI e LCA gera um aviso, mas não muda o cálculo.
- Os títulos do Tesouro são simulados até o fim do prazo, sem variação de preço no caminho.
- A lista de títulos inclui alguns que o Tesouro já não oferece para compra.
