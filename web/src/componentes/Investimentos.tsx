import { emReaisCurto, numero } from '@/lib/formato'
import { taxaDoTitulo } from '@/lib/frases'
import type { Codigo, Indicador, Pedido, Produto, Titulo, Valores } from '@/lib/tipos'
import { useTelaLarga } from '@/lib/useTelaLarga'
import { CampoNumero } from './CampoNumero'
import { Detalhe } from './Detalhe'

const CAMPO_DO_CDI: Partial<Record<Codigo, 'percentual_cdi_cdb' | 'percentual_cdi_lci_lca'>> = {
  cdb: 'percentual_cdi_cdb',
  lci_lca: 'percentual_cdi_lci_lca',
}

interface Props {
  produtos: Produto[]
  titulos: Titulo[]
  poupanca: Indicador | undefined
  inicial: Pedido
  valores: Valores
  aberto: Codigo | null
  destaque: Codigo
  aoEscolher: (codigo: Codigo) => void
  aoMudar: (campo: keyof Pedido, valor: number | null) => void
}

export function Investimentos(props: Props) {
  const { produtos, titulos, poupanca, inicial, valores, aberto, destaque } = props
  const telaLarga = useTelaLarga()
  const maiorRendimento = Math.max(...produtos.map((p) => Number(p.rendimento_liquido)))

  function taxaDe({ codigo, nome }: Produto) {
    const titulo = titulos.find((t) => t.tipo === nome)
    if (titulo) return taxaDoTitulo(titulo)
    if (codigo === 'poupanca' && poupanca) {
      return `${numero(poupanca.valor, 2, 2)}${poupanca.unidade}`
    }
    return null
  }

  return (
    <ol className="investimentos">
      {produtos.map((produto) => {
        const { codigo, nome } = produto
        const estaAberto = !telaLarga && codigo === aberto
        const campo = CAMPO_DO_CDI[codigo]
        const invalido = campo !== undefined && valores[campo] === null
        const proporcao =
          maiorRendimento > 0 ? Number(produto.rendimento_liquido) / maiorRendimento : 0

        return (
          <li key={codigo} className={codigo === destaque ? 'em-foco' : undefined}>
            <div className="linha">
              <h3>
                <button
                  type="button"
                  aria-expanded={telaLarga ? undefined : estaAberto}
                  aria-current={codigo === destaque}
                  onClick={() => props.aoEscolher(codigo)}
                >
                  {nome}
                  <svg className="seta" viewBox="0 0 12 8" aria-hidden="true">
                    <path d="M1 1.5 6 6.5 11 1.5" />
                  </svg>
                </button>
              </h3>
              <strong>{emReaisCurto(produto.liquido)}</strong>
              <div className="barra">
                <span style={{ width: `${proporcao * 100}%` }} />
              </div>
              <p className="rendeu">rendeu {emReaisCurto(produto.rendimento_liquido)}</p>
              <p className="taxa">
                {campo ? (
                  <>
                    <CampoNumero
                      rotulo={`Percentual do CDI pago por ${nome}`}
                      inicial={inicial[campo]}
                      minimo={1}
                      maximo={200}
                      idErro={`erro-${codigo}`}
                      aoMudar={(valor) => props.aoMudar(campo, valor)}
                    />
                    % do CDI
                  </>
                ) : (
                  taxaDe(produto)
                )}
              </p>
            </div>
            {invalido && (
              <p id={`erro-${codigo}`} className="erro" role="status">
                O percentual vai de 1 a 200.
              </p>
            )}
            {estaAberto && <Detalhe produto={produto} />}
          </li>
        )
      })}
    </ol>
  )
}
