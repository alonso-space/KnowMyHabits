// Pinta un archivo .svg con el color del texto: el SVG hace de máscara y currentColor lo rellena
function Icon({ src }: { src: string }) {
  const mask = { maskImage: `url("${src}")`, WebkitMaskImage: `url("${src}")`, maskSize: 'contain', WebkitMaskSize: 'contain', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat', maskPosition: 'center', WebkitMaskPosition: 'center' }
  return <span aria-hidden className="inline-block size-5 shrink-0 bg-current" style={mask} />
}

export default Icon
