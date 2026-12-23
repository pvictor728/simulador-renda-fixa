import { data, mesEAno, numero } from '@/lib/formato'
import { taxaDoTitulo } from '@/lib/frases'
import type { Indicador, Simulacao } from '@/lib/tipos'

interface Props {
  simulacao: Simulacao | null
  poupanca: Indicador | undefined
}

export function Rodape({ simulacao, poupanca }: Props) {
  const taxas = simulacao ? listarTaxas(simulacao, poupanca) : []
  const dataDosDados = maisComum(taxas.map((taxa) => taxa.quando))

  return (
    <footer className="rodape largura">
      <h2>De onde vêm essas contas</h2>
      <p>
        <strong>
          {simulacao?.aviso ??
            'Simulação com as taxas de hoje. Não é recomendação de investimento.'}
        </strong>
      </p>
      {simulacao && (
        <>
          <dl className="taxas">
            {taxas.map(({ nome, taxa, quando }) => (
              <div key={nome}>
                <dt>{nome}</dt>
                <dd>
                  <span>{taxa}</span>
                  {quando !== dataDosDados && (
                    <>
                      {' '}
                      <span>({quando})</span>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <p>Taxas de {dataDosDados}, salvo quando há outra data ao lado.</p>
          <p>{simulacao.observacoes.join(' ')}</p>
        </>
      )}
      <p>Os dados são do Banco Central, do Tesouro Nacional e da B3.</p>
    </footer>
  )
}

function listarTaxas({ premissas, titulos_usados }: Simulacao, poupanca: Indicador | undefined) {
  return [
    ...premissas.map(({ nome, valor, unidade, data: dia }) => ({
      nome,
      taxa: numero(valor, 2) + unidade,
      quando: nome.startsWith('IPCA') ? `até ${mesEAno(dia)}` : data(dia),
    })),
    ...(poupanca
      ? [
          {
            nome: 'Poupança',
            taxa: numero(poupanca.valor, 2, 2) + poupanca.unidade,
            quando: data(poupanca.data),
          },
        ]
      : []),
    ...titulos_usados.map((titulo) => ({
      nome: `${titulo.tipo} ${titulo.vencimento.slice(0, 4)}`,
      taxa: taxaDoTitulo(titulo),
      quando: data(titulo.data_base),
    })),
  ]
}

function maisComum(valores: string[]) {
  const vezes = (valor: string) => valores.filter((outro) => outro === valor).length
  return valores.toSorted((a, b) => vezes(b) - vezes(a))[0]
}
