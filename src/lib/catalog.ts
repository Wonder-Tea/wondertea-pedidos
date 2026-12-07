// Catálogo da Wonder Tea. Fonte única de preços e composição das caixas.
// (Mais adiante o painel poderá editar disponibilidade/preços via banco.)

export const PRICES = { unit: 22, trio: 66, box3: 58, box6: 88 } as const; // em reais (unit = cada pedrinha; trio = 3 pedrinhas)
export const SHIPPING_SP_CAPITAL = 17;

export type Flavor = {
  id: string;
  name: string; // sabor
  shape: string; // formato da pedrinha
  hasSugar?: boolean; // contém açúcar (os demais são à base de eritritol)
};

export type Collection = {
  id: string;
  name: string;
  flavors: [Flavor, Flavor, Flavor];
};

export const COLLECTIONS: Collection[] = [
  {
    id: "blossom",
    name: "Wonder Blossom",
    flavors: [
      { id: "blossom-acerola", shape: "Flor rosa", name: "Chá de acerola, limão + lichia" },
      { id: "blossom-cereja", shape: "Flor coral", name: "Chá de limão, cereja + flor azul" },
      { id: "blossom-hibisco", shape: "Rosa escura", name: "Chá de hibisco com rosas" },
    ],
  },
  {
    id: "wishes",
    name: "Wonder Wishes",
    flavors: [
      { id: "wishes-maca", shape: "Gingerbread", name: "Chá de maçã, canela + gengibre", hasSugar: true },
      { id: "wishes-maracuja", shape: "Presente", name: "Chá de maracujá, frutas amarelas + spirulina" },
      { id: "wishes-camomila", shape: "Árvore", name: "Chá de camomila, maracujá + spirulina, erva cidreira" },
    ],
  },
  {
    id: "flakes",
    name: "Wonder Flakes",
    flavors: [
      { id: "flakes-pessego", shape: "Floco claro", name: "Chá de limão e pêssego" },
      { id: "flakes-maca", shape: "Floco escuro", name: "Chá de maçã, canela + gengibre", hasSugar: true },
      { id: "flakes-camomila", shape: "Floco verde", name: "Chá de camomila, maracujá + spirulina, erva cidreira" },
    ],
  },
  {
    id: "garden",
    name: "Wonder Garden",
    flavors: [
      { id: "garden-maracuja", shape: "Suculenta amarela", name: "Chá de maracujá, frutas amarelas + clorofila" },
      { id: "garden-hortela", shape: "Suculenta escura", name: "Chá de hortelã + spirulina" },
      { id: "garden-cidreira", shape: "Suculenta clara", name: "Chá de limão, cidreira + spirulina" },
    ],
  },
  {
    id: "mystic",
    name: "Wonder Mystic",
    flavors: [
      { id: "mystic-camomila", shape: "Roxo escuro", name: "Chá de camomila, maracujá, spirulina + lichia e flor azul" },
      { id: "mystic-hamsa", shape: "Hamsa", name: "Chá de limão + acerola, cereja + flor azul" },
      { id: "mystic-limao", shape: "Roxo claro", name: "Chá de limão, frutas amarelas + spirulina" },
    ],
  },
  {
    id: "sea",
    name: "Wonder Sea",
    flavors: [
      { id: "sea-estrela", shape: "Estrela-do-mar", name: "Chá de limão e frutas amarelas" },
      { id: "sea-pessego", shape: "Concha marrom", name: "Chá de pêssego", hasSugar: true },
      { id: "sea-acerola", shape: "Concha rosa", name: "Chá de limão, acerola + cereja" },
    ],
  },
];

export const ALL_FLAVORS: Flavor[] = COLLECTIONS.flatMap((c) => c.flavors);
export const FLAVOR_BY_ID = new Map(ALL_FLAVORS.map((f) => [f.id, f]));
export const COLLECTION_BY_ID = new Map(COLLECTIONS.map((c) => [c.id, c]));

/** Foto provisória de cada sabor (recorte da cartela). Para trocar, substitua o arquivo em public/fotos/ mantendo o nome. */
export const flavorPhoto = (flavorId: string) => `/fotos/${flavorId}.jpg`;

/** Fotos das caixas (opcional). Chave: "box3-<coleção>" ou "box6-<coleção>" → caminho em public/fotos/. Sem foto, o site monta a imagem com as pedrinhas. */
export const BOX_PHOTOS: Record<string, string> = {
  "box3-blossom": "/fotos/caixa3-blossom.jpg",
  "box3-wishes": "/fotos/caixa3-wishes.jpg",
  "box3-flakes": "/fotos/caixa3-flakes.jpg",
  "box3-garden": "/fotos/caixa3-garden.jpg",
  "box3-mystic": "/fotos/caixa3-mystic.jpg",
  "box3-sea": "/fotos/caixa3-sea.jpg",
  "box6-blossom": "/fotos/caixa6-blossom.jpg",
  "box6-wishes": "/fotos/caixa6-wishes.jpg",
  "box6-flakes": "/fotos/caixa6-flakes.jpg",
  "box6-garden": "/fotos/caixa6-garden.jpg",
  "box6-sea": "/fotos/caixa6-sea.jpg",
  "box6-mystic": "/fotos/caixa6-mystic.jpg",
};

/** Unitários: cada sabor é vendido como um trio (3 pedrinhas de formatos fixos, cada uma em embalagem individual).
 *  Sabores confirmados pela equipe; edite só esta lista para mudar. */
export type Trio = { id: string; name: string; shapes: [string, string, string]; hasSugar?: boolean; photo: string };
export const TRIOS: Trio[] = [
  // Ordem de exibição definida pela equipe (alterna cores).
  { id: "trio-flocos-claro", name: "Chá de limão e pêssego", shapes: ["Floco com folhas", "Floco clássico", "Floco com flor"], photo: "/fotos/trio-flocos-claro.jpg" },
  { id: "trio-blossom", name: "Chá de hibisco e rosas", shapes: ["Rosa", "Dália", "Peônia"], photo: "/fotos/trio-blossom.jpg" },
  { id: "trio-mar", name: "Chá de limão e frutas amarelas", shapes: ["Concha", "Estrela-do-mar", "Búzio"], photo: "/fotos/trio-mar.jpg" },
  { id: "trio-flocos", name: "Chá de camomila, maracujá, spirulina e cidreira", shapes: ["Floco com folhas", "Floco clássico", "Floco com flor"], photo: "/fotos/trio-flocos.jpg" },
  { id: "trio-lichia", name: "Chá de acerola, limão e lichia", shapes: ["Rosa", "Dália", "Peônia"], photo: "/fotos/trio-lichia.jpg" },
  { id: "trio-natal", name: "Chá de maçã, canela e gengibre", shapes: ["Gingerbread", "Árvore", "Presente"], hasSugar: true, photo: "/fotos/trio-natal.jpg" },
  { id: "trio-jardim", name: "Chá de limão, spirulina e cidreira", shapes: ["Cacho", "Peônia", "Suculenta"], photo: "/fotos/trio-jardim.jpg" },
  { id: "trio-mystic", name: "Chá de limão, acerola e cereja", shapes: ["Disco", "Hamsa", "Disco"], photo: "/fotos/trio-mystic.jpg" },
];
export const TRIO_BY_ID = new Map(TRIOS.map((t) => [t.id, t]));
export const trioShort = (t: Trio) => t.name.replace(/^Chá de /, "");
