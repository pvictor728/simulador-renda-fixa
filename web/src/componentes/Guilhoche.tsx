const LARGURA = 2880
const ALTURA = 96
const CURVAS = 9

// Linhas trançadas, como o fundo de segurança impresso em cédulas.
const trancas = [
  { onda: 480, fase: 0 },
  { onda: 480, fase: Math.PI / 2 },
].flatMap(({ onda, fase }) =>
  Array.from({ length: CURVAS }, (_, i) => {
    const amplitude = (ALTURA / 2 - 2) * ((2 * i) / (CURVAS - 1) - 1)
    return tracar((x) => amplitude * Math.sin((2 * Math.PI * x) / onda + fase))
  }),
)

function tracar(altura: (x: number) => number) {
  const pontos = []
  for (let x = 0; x <= LARGURA; x += 12) {
    pontos.push(`${x} ${(ALTURA / 2 + altura(x)).toFixed(1)}`)
  }
  return `M${pontos.join('L')}`
}

export function Guilhoche() {
  return (
    <svg
      className="guilhoche"
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {trancas.map((caminho, i) => (
        <path key={i} d={caminho} />
      ))}
    </svg>
  )
}
