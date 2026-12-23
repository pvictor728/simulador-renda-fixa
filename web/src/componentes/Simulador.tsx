'use client'

import { useState } from 'react'
import { data, emReaisCurto } from '@/lib/formato'
import { conclusao } from '@/lib/frases'
import type { Codigo, Indicador, Pedido, Simulacao, UltimaColeta, Valores } from '@/lib/tipos'
import { useSimulacao } from '@/lib/useSimulacao'
import { CampoLista } from './CampoLista'
import { Detalhe } from './Detalhe'
import { Investimentos } from './Investimentos'
import { MesAMes, TabelaMensal } from './MesAMes'
import { Pergunta } from './Pergunta'
import { Rodape } from './Rodape'

interface Props {
  pedidoInicial: Pedido
  simulacaoInicial?: Simulacao
  poupanca?: Indicador
  ultimaColeta?: UltimaColeta | null
}

export function Simulador({ pedidoInicial, simulacaoInicial, poupanca, ultimaColeta }: Props) {
  const [valores, setValores] = useState<Valores>(pedidoInicial)
  const [aberto, setAberto] = useState<Codigo | null>(null)
  const [escolhido, setEscolhido] = useState<Codigo | null>(null)
  const pedido = completo(valores) ? valores : null
  const { simulacao, erro, calculando, ligando, tentarDeNovo } = useSimulacao(
    pedido,
    pedidoInicial,
    simulacaoInicial ?? null,
  )
  const primeiro = simulacao?.produtos[0]
  const destaque = simulacao?.produtos.find((p) => p.codigo === escolhido) ?? primeiro

  function mudar(campo: keyof Pedido, valor: number | null) {
    setValores((atuais) => ({ ...atuais, [campo]: valor }))
  }

  function escolher(codigo: Codigo) {
    setEscolhido(codigo)
    setAberto((atual) => (atual === codigo ? null : codigo))
  }

  return (
    <>
      <Pergunta inicial={pedidoInicial} valores={valores} aoMudar={mudar} />

      <main className="largura" aria-busy={calculando}>
        <p className="ligando" role="status">
          {ligando && 'Ligando o servidor, leva até um minuto. '}
          {ligando && simulacao && 'Os números abaixo ainda são da conta anterior.'}
          {!ligando && !simulacao && calculando && 'Calculando.'}
        </p>
        {erro && (
          <p className="falha" role="alert">
            {erro}{' '}
            <button type="button" onClick={tentarDeNovo}>
              Tentar de novo
            </button>
          </p>
        )}

        {simulacao && primeiro && destaque && (
          <div className={calculando || erro ? 'resposta antiga' : 'resposta'}>
            <div className="resumo">
              <p className="conclusao" aria-live="polite">
                {conclusao(simulacao.produtos)}
              </p>
              <p className="apoio">
                Você teria guardado {emReaisCurto(primeiro.investido)}. Escolha um para ver a conta.
              </p>
              {ultimaColeta?.atrasada && (
                <p className="apoio">
                  {ultimaColeta.data
                    ? `A última atualização completa das taxas foi em ${data(ultimaColeta.data)}.`
                    : 'As taxas ainda não foram atualizadas por completo.'}
                </p>
              )}
            </div>

            <Investimentos
              produtos={simulacao.produtos}
              titulos={simulacao.titulos_usados}
              poupanca={poupanca}
              inicial={pedidoInicial}
              valores={valores}
              aberto={aberto}
              destaque={destaque.codigo}
              aoEscolher={escolher}
              aoMudar={mudar}
            />

            <div className="ao-lado">
              <section className="escolhido">
                <h2>{destaque.nome}</h2>
                <Detalhe produto={destaque} />
              </section>

              <section className="mes-a-mes">
                <h2>E se eu tirar antes?</h2>
                <p className="apoio">
                  Quanto cada um já teria rendido, em reais, já descontados imposto e taxa. LCI e
                  LCA só saem depois de 6 meses, e o Tesouro vendido antes do vencimento pode valer
                  mais ou menos que isso.
                </p>
                <p className="seletor">
                  Em azul:{' '}
                  <CampoLista
                    rotulo="Investimento em destaque no gráfico"
                    valor={destaque.codigo}
                    opcoes={simulacao.produtos.map((p) => ({ valor: p.codigo, nome: p.nome }))}
                    aoMudar={setEscolhido}
                  />
                </p>
                <MesAMes produtos={simulacao.produtos} destaque={destaque.codigo} />
                <TabelaMensal produtos={simulacao.produtos} />
              </section>
            </div>
          </div>
        )}
      </main>

      <Rodape simulacao={simulacao} poupanca={poupanca} />
    </>
  )
}

function completo(valores: Valores): valores is Pedido {
  const preenchidos = Object.values(valores).every((valor) => valor !== null)
  return preenchidos && Boolean(valores.valor_inicial || valores.aporte_mensal)
}
