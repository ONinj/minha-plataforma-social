/** Logo da Galhos: bambu roxo em pixel art, com uma folhinha na ponta. */
export default function Logo({ tamanho = 30 }: { tamanho?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo-galhos.png"
      width={tamanho}
      height={tamanho}
      alt="Galhos"
      draggable={false}
      style={{ flexShrink: 0, display: "block", borderRadius: tamanho * 0.17 }}
    />
  );
}
