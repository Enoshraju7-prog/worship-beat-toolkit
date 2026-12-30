/** the drawings in public/stickers, with their width and height */
const SIZE = { count: [357, 93], cymbal: [235, 235], hihat: [212, 399], key: [119, 152], metronome: [173, 235], notes: [363, 199], phones: [224, 199], sampler: [223, 239], snare: [269, 222], sticks: [172, 171], stool: [171, 196] } as const;

/** One drawn sticker. It is only decoration, so screen readers skip it. Where it sticks, how big and how crooked: globals.css */
export const Sticker = ({ name }: { name: keyof typeof SIZE }) => <img className={`sticker s-${name}`} src={`/stickers/${name}.svg`} width={SIZE[name][0]} height={SIZE[name][1]} alt="" loading="lazy" decoding="async" draggable={false} />;
