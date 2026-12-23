import { useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  usePlotArea,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { emReais, marcasRedondas, prazo, resumido } from '@/lib/formato'
import { TEXTOS } from '@/lib/investimentos'
import type { Codigo, Produto } from '@/lib/tipos'

// Abaixo desta largura, os nomes não cabem ao lado das linhas. O CSS usa a mesma medida.
const SEM_NOMES_AO_LADO = 420
const NOMES_CURTOS = 700
const ENTRE_NOMES = 21
// As linhas do Recharts ficam no nível 400.
const NA_FRENTE = 450
const LARGURA_DO_NOME = 70

type Mes = { mes: number } & Partial<Record<Codigo, number>>

interface Props {
  produtos: Produto[]
  destaque: Codigo
}

export function MesAMes({ produtos, destaque }: Props) {
  const [largura, setLargura] = useState(1000)
  const estreito = largura < SEM_NOMES_AO_LADO
  const curto = largura < NOMES_CURTOS
  const meses = montarMeses(produtos)
  const maximo = Math.max(...meses.flatMap((mes) => produtos.map((p) => mes[p.codigo] ?? 0)))
  const marcas = marcasRedondas(maximo)
  const topo = marcas.at(-1) ?? 0
  const texto = { fill: 'var(--tinta-2)', fontSize: 14 }

  return (
    <div className="grafico">
      <ResponsiveContainer width="100%" height="100%" onResize={(nova) => setLargura(nova)}>
        <LineChart
          data={meses}
          margin={{ top: 28, right: estreito ? 18 : curto ? 88 : 160, bottom: 4, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--linha)" />
          <XAxis
            dataKey="mes"
            type="number"
            domain={[0, 'dataMax']}
            ticks={marcasDoTempo(meses.length - 1, curto ? 3 : 6)}
            tickFormatter={nomeDoTempo}
            stroke="var(--tinta)"
            tick={texto}
            tickLine={false}
          />
          <YAxis
            width={curto ? 54 : 64}
            ticks={marcas}
            domain={[0, topo]}
            tickFormatter={(valor: number) => (valor === 0 ? '' : resumido(valor))}
            tick={texto}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={(props) => <NoMes {...props} produtos={produtos} />}
            cursor={{ stroke: 'var(--tinta)' }}
            isAnimationActive={false}
          />
          {produtos.map(({ codigo }) => (
            <Line
              key={codigo}
              dataKey={codigo}
              stroke={codigo === destaque ? 'var(--azul)' : 'var(--apagado)'}
              strokeWidth={codigo === destaque ? 4 : 2}
              zIndex={codigo === destaque ? NA_FRENTE : undefined}
              dot={false}
              activeDot={codigo === destaque ? { r: 5 } : false}
              isAnimationActive={false}
            />
          ))}
          {estreito ? (
            <NomesNaLinha produtos={produtos} meses={meses} topo={topo} destaque={destaque} />
          ) : (
            <NomesNaPonta
              pontas={produtos.map((p) => ({
                codigo: p.codigo,
                nome: curto ? TEXTOS[p.codigo].curto : p.nome,
                proporcao: topo > 0 ? Number(p.rendimento_liquido) / topo : 0,
              }))}
              destaque={destaque}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

interface Ponta {
  codigo: Codigo
  nome: string
  proporcao: number
}

function NomesNaPonta({ pontas, destaque }: { pontas: Ponta[]; destaque: Codigo }) {
  const area = usePlotArea()
  if (!area) return null
  const fim = area.x + area.width
  const alturas = pontas.map((p) => area.y + area.height * (1 - p.proporcao))
  const separadas = afastar(alturas, ENTRE_NOMES, area.y + area.height)

  return (
    <g>
      {pontas.map(({ codigo, nome }, i) => (
        <g key={codigo} className={codigo === destaque ? 'ponta em-destaque' : 'ponta'}>
          <path d={`M${fim + 3} ${alturas[i]}L${fim + 14} ${separadas[i]}`} />
          <text x={fim + 18} y={separadas[i]} dominantBaseline="central">
            {nome}
          </text>
        </g>
      ))}
    </g>
  )
}

interface NaLinha extends Props {
  meses: Mes[]
  topo: number
}

/** Em telas estreitas, só o destaque e a poupança têm nome: um acima da linha, outro abaixo. */
function NomesNaLinha({ produtos, meses, topo, destaque }: NaLinha) {
  const area = usePlotArea()
  if (!area || topo === 0) return null
  const fim = area.x + area.width
  const base = area.y + area.height
  // Os produtos chegam em ordem, então o primeiro é a linha de cima.
  const nomeados = produtos.filter((p) => p.codigo === destaque || p.codigo === 'poupanca')

  function altura(codigo: Codigo, x: number) {
    const mes = Math.floor(((x - (area?.x ?? 0)) / (area?.width ?? 1)) * (meses.length - 1))
    return base - ((meses[Math.max(mes, 0)]?.[codigo] ?? 0) / topo) * (area?.height ?? 0)
  }

  return (
    <g>
      {nomeados.map(({ codigo, nome }, i) => {
        const y =
          i === 0
            ? altura(codigo, fim) - 14
            : Math.min(altura(codigo, fim - LARGURA_DO_NOME) + 14, base - 10)
        return (
          <g key={codigo} className={codigo === destaque ? 'ponta em-destaque' : 'ponta'}>
            <text x={fim} y={y} textAnchor="end" dominantBaseline="central">
              {nome}
            </text>
          </g>
        )
      })}
    </g>
  )
}

/** Desce os nomes que ficariam um em cima do outro; se faltar espaço, sobe todos. */
export function afastar(alturas: number[], distancia: number, limite: number) {
  const novas: number[] = []
  for (const altura of alturas) {
    novas.push(Math.max(altura, (novas.at(-1) ?? -Infinity) + distancia))
  }
  for (let i = novas.length - 1; i >= 0; i--) {
    const maximo = i === novas.length - 1 ? limite : (novas[i + 1] ?? limite) - distancia
    novas[i] = Math.min(novas[i] ?? maximo, maximo)
  }
  return novas
}

function NoMes({
  active,
  label,
  payload,
  produtos,
}: TooltipContentProps & { produtos: Produto[] }) {
  if (!active || !label) return null
  const mes = payload[0]?.payload as Mes | undefined
  const valores = produtos
    .map(({ codigo, nome }) => ({ nome, valor: mes?.[codigo] ?? 0 }))
    .sort((a, b) => b.valor - a.valor)

  return (
    <div className="no-mes">
      <p>Depois de {prazo(Number(label))}</p>
      <dl>
        {valores.map(({ nome, valor }) => (
          <div key={nome}>
            <dt>{nome}</dt>
            <dd>{emReais(valor)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function TabelaMensal({ produtos }: { produtos: Produto[] }) {
  return (
    <details>
      <summary>Ver os números de cada mês</summary>
      <div className="rolagem" tabIndex={0} role="region" aria-label="Rendimento em cada mês">
        <table>
          <thead>
            <tr>
              <th scope="col">Mês</th>
              {produtos.map(({ codigo, nome }) => (
                <th key={codigo} scope="col">
                  {nome}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {montarMeses(produtos)
              .slice(1)
              .map((mes) => (
                <tr key={mes.mes}>
                  <th scope="row">{mes.mes}</th>
                  {produtos.map(({ codigo }) => (
                    <td key={codigo}>{emReais(mes[codigo] ?? 0)}</td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function montarMeses(produtos: Produto[]): Mes[] {
  const total = produtos[0]?.evolucao.length ?? 0
  return Array.from({ length: total + 1 }, (_, mes) => {
    const linha: Mes = { mes }
    for (const { codigo, evolucao } of produtos) {
      const posicao = evolucao[mes - 1]
      linha[codigo] = posicao ? Number(posicao.liquido) - Number(posicao.investido) : 0
    }
    return linha
  })
}

function marcasDoTempo(meses: number, partes: number) {
  const passo = [1, 2, 3, 6, 12, 24, 60, 120].find((passo) => meses / passo <= partes) ?? 120
  return Array.from({ length: Math.floor(meses / passo) + 1 }, (_, i) => i * passo)
}

const nomeDoTempo = (mes: number) => (mes === 0 ? 'hoje' : prazo(mes))
