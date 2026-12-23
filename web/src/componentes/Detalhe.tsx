import { conta } from '@/lib/frases'
import { TEXTOS } from '@/lib/investimentos'
import type { Produto } from '@/lib/tipos'

export function Detalhe({ produto }: { produto: Produto }) {
  const { oQueE, imposto } = TEXTOS[produto.codigo]
  return (
    <div className="detalhe">
      <p className="conta">
        {conta(produto).map(({ sinal, valor, nome }) => (
          <span key={sinal + nome}>
            <span>{sinal}</span> <b>{valor}</b> <span>{nome}</span>{' '}
          </span>
        ))}
      </p>
      <p>
        {oQueE} {imposto}
      </p>
      {produto.avisos.map((aviso) => (
        <p key={aviso}>Atenção: {aviso}</p>
      ))}
    </div>
  )
}
