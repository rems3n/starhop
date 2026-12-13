import type { SkyImage, TargetRef } from '@/types';

// NASA, 7 December 2026. Two survey fields use their host constellations on the map.
// https://science.nasa.gov/mission/roman-space-telescope/first-images/
export const roman: (SkyImage & { target: TargetRef })[] = [
  {
    "target": "dso:M42",
    "file": "roman/orion.jpg",
    "title": "Orion Nebula",
    "kind": "false-color",
    "kindNote": "Bright gas and dark dust trace the clouds where stars form in Orion.",
    "telescope": "Nancy Grace Roman Space Telescope · Wide Field Instrument",
    "credit": "NASA, STScI, Caltech/IPAC; Image Processing: Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)",
    "license": "NASA media guidelines",
    "licenseUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    "sourceUrl": "https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-image-of-orion-nebula-showcases-widespread-star-birth/",
    "width": 1224,
    "height": 1280
  },
  {
    "target": "dso:NGC3372",
    "file": "roman/carina.jpg",
    "title": "Carina Nebula Complex",
    "kind": "false-color",
    "kindNote": "Young stars illuminate the ridges and cavities of the Carina Nebula Complex.",
    "telescope": "Nancy Grace Roman Space Telescope · Wide Field Instrument",
    "credit": "NASA, STScI, Caltech/IPAC; Image Processing: Joseph DePasquale (STScI), Alyssa Pagan (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)",
    "license": "NASA media guidelines",
    "licenseUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    "sourceUrl": "https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-sees-stellar-melting-pot-in-carina-nebula-complex/",
    "width": 1536,
    "height": 864
  },
  {
    "target": "con:Sgr",
    "file": "roman/galactic-center.jpg",
    "title": "Galactic Center",
    "kind": "false-color",
    "kindNote": "Infrared light reveals dense fields of stars behind dust in Sagittarius.",
    "telescope": "Nancy Grace Roman Space Telescope · Wide Field Instrument",
    "credit": "NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)",
    "license": "NASA media guidelines",
    "licenseUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    "sourceUrl": "https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-reveals-milky-way-heart-home-of-monster-black-hole/",
    "width": 1388,
    "height": 1536
  },
  {
    "target": "dso:LMC",
    "file": "roman/lmc.jpg",
    "title": "Large Magellanic Cloud",
    "kind": "false-color",
    "kindNote": "Millions of stars fill the central bar of this neighbouring galaxy.",
    "telescope": "Nancy Grace Roman Space Telescope · Wide Field Instrument",
    "credit": "NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard)",
    "license": "NASA media guidelines",
    "licenseUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    "sourceUrl": "https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-captures-oddball-stars-blinking-in-large-magellanic-cloud/",
    "width": 1536,
    "height": 864
  },
  {
    "target": "dso:NGC1316",
    "file": "roman/fornax-a.jpg",
    "title": "Fornax A and NGC 1317",
    "kind": "false-color",
    "kindNote": "Look for faint shells around Fornax A, traces of past galaxy mergers.",
    "telescope": "Nancy Grace Roman Space Telescope · Wide Field Instrument",
    "credit": "NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)",
    "license": "NASA media guidelines",
    "licenseUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    "sourceUrl": "https://science.nasa.gov/missions/roman-space-telescope/in-single-new-image-nasas-roman-captures-galaxy-in-flux/",
    "width": 1536,
    "height": 864
  },
  {
    "target": "con:Hor",
    "file": "roman/abell-3128.jpg",
    "title": "Abell 3128",
    "kind": "false-color",
    "kindNote": "This deep field in Horologium includes the galaxy cluster Abell 3128 and more distant galaxies behind it.",
    "telescope": "Nancy Grace Roman Space Telescope · Wide Field Instrument",
    "credit": "NASA, Caltech/IPAC, STScI; Image Processing: Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Joseph DePasquale (STScI), Dario Fadda (STScI), Vihang Mehta (Caltech/IPAC), Maxime Rizzo (NASA-GSFC)",
    "license": "NASA media guidelines",
    "licenseUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    "sourceUrl": "https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-reveals-cosmic-confetti-sprinkled-in-distant-galaxy-cluster/",
    "width": 1280,
    "height": 867
  },
  {
    "target": "star:Miaplacidus",
    "file": "roman/beta-carinae.jpg",
    "title": "Beta Carinae · Miaplacidus",
    "kind": "photograph",
    "kindNote": "Watch Roman’s coronagraph suppress the light of Beta Carinae over this eight-second sequence.",
    "telescope": "Nancy Grace Roman Space Telescope · Coronagraph Instrument",
    "credit": "NASA, JPL, Caltech/IPAC, STScI; Image Processing: Garreth Ruane (JPL), Joon Seo (JPL)",
    "license": "NASA media guidelines",
    "licenseUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    "sourceUrl": "https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-successfully-masks-glare-of-nearby-star-beta-carinae/",
    "width": 2512,
    "height": 1413,
    "video": "roman/beta-carinae.mp4"
  }
];
