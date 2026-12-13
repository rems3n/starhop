// Preprojected HYG positions in degrees, east to the left. See CREDITS.md.
export interface Pattern {
  pts: Record<string, number[]>;
  lines: string[];
  fea: string[];
  id: string;
}
export const patterns: Record<string, Pattern> = {
  Orion: {
    id: 'Ori',
    pts: {
      Betelgeuse: [-4.78, -7.43],
      Meissa: [0.21, -9.96],
      Bellatrix: [2.71, -6.36],
      Mintaka: [1.0, 0.3],
      Alnilam: [-0.05, 1.2],
      Alnitak: [-1.19, 1.94],
      Saiph: [-2.92, 9.7],
      Rigel: [5.34, 8.23],
    },
    lines: ['Betelgeuse Meissa Bellatrix Mintaka Alnilam Alnitak Betelgeuse', 'Alnitak Saiph Rigel Mintaka'],
    fea: ['Betelgeuse', 'Rigel', 'Alnilam'],
  },
  Cygnus: {
    id: 'Cyg',
    pts: { Deneb: [-3.79, -8.41], Sadr: [-0.43, -3.26], Albireo: [10.95, 8.42], Fawaris: [6.21, -8.46], Aljanah: [-5.44, 2.85] },
    lines: ['Deneb Sadr Albireo', 'Fawaris Sadr Aljanah'],
    fea: ['Deneb', 'Albireo', 'Sadr'],
  },
  Leo: {
    id: 'Leo',
    pts: {
      Regulus: [7.77, 5.9],
      Algieba: [4.71, -1.91],
      Adhafera: [5.36, -5.52],
      Rasalas: [10.69, -8.44],
      Chertan: [-8.27, 2.39],
      Denebola: [-16.82, 2.71],
      Zosma: [-8.0, -2.72],
    },
    lines: ['Regulus Algieba Adhafera Rasalas', 'Regulus Chertan Denebola Zosma Algieba', 'Chertan Zosma'],
    fea: ['Denebola', 'Regulus', 'Algieba'],
  },
};
export const starHints: Record<string, string> = {
  Betelgeuse: 'The reddish star at Orion’s shoulder. Compare its warm color with blue-white Rigel across the belt.',
  Rigel: 'Look across the belt from Betelgeuse. The bright blue-white star at Orion’s foot is Rigel.',
  Alnilam: 'The middle star in the short line of three that makes up Orion’s Belt.',
  Deneb: 'The tail of the Swan and one of the three corners of the Summer Triangle.',
  Albireo: 'The Swan’s beak. A small telescope splits it into two stars, one gold and one blue.',
  Sadr: 'The central star of the Northern Cross, where the Swan’s wings meet its body.',
  Regulus: 'The bright star at the bottom of the backward question mark that outlines Leo’s head.',
  Denebola: 'The tip of the Lion’s tail. Look for it at the narrow end of the triangle behind Leo’s head.',
  Algieba: 'Look above Regulus along the curved line that outlines the Lion’s mane.',
};
export const ids: Record<string, number> = {
  Betelgeuse: 27919,
  Rigel: 24378,
  Alnilam: 26246,
  Deneb: 101767,
  Albireo: 95648,
  Sadr: 100128,
  Regulus: 49528,
  Denebola: 57459,
  Algieba: 50440,
};
