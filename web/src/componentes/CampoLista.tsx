interface Props<T extends string | number> {
  rotulo: string
  valor: T
  opcoes: { valor: T; nome: string }[]
  aoMudar: (valor: T) => void
}

/** Lista de opções com a aparência dos campos da frase. */
export function CampoLista<T extends string | number>(props: Props<T>) {
  const { rotulo, valor, opcoes, aoMudar } = props
  const nome = opcoes.find((opcao) => opcao.valor === valor)?.nome

  return (
    <span className="campo">
      <span className="elastico" data-texto={nome}>
        <select
          aria-label={rotulo}
          value={valor}
          onChange={(evento) => {
            const opcao = opcoes[evento.target.selectedIndex]
            if (opcao) aoMudar(opcao.valor)
          }}
        >
          {opcoes.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.nome}
            </option>
          ))}
        </select>
      </span>
    </span>
  )
}
