const KEYWORDS = [
  "amor", "anel", "arco", "asa", "ave", "azul", "bala", "banco", "barco", "belo",
  "bico", "boa", "boca", "bolo", "bota", "brasa", "brilho", "cabo", "cacho", "cafe",
  "caixa", "calma", "canoa", "canto", "capa", "casa", "cedo", "ceu", "cha", "chave",
  "chuva", "ciclo", "claro", "cobra", "coco", "copo", "corpo", "couro", "cravo", "dente",
  "doce", "dono", "duna", "fada", "fardo", "farol", "favo", "feno", "festa", "fita",
  "flor", "fogo", "folha", "forno", "fruta", "galo", "gato", "gelo", "grama", "hora",
  "janela", "lago", "laco", "leite", "leoa", "livro", "lobo", "louca", "lua", "luz",
  "maca", "mago", "mala", "mapa", "mar", "mel", "mesa", "milho", "moeda", "molho",
  "monte", "morro", "navio", "ninho", "noite", "nuvem", "olho", "onda", "ouro", "ovo",
  "pao", "pato", "pedra", "peixe", "pelo", "pena", "pente", "pera", "pista", "ponte",
  "porco", "porta", "pote", "prato", "pulo", "raio", "ramo", "rede", "rei", "rio",
  "roda", "rosa", "rua", "sabao", "sapo", "seda", "selo", "sol", "sonho", "sopa",
  "suco", "tarde", "tela", "tempo", "tigre", "toca", "trigo", "uva", "vaca", "vaso",
  "vela", "vento", "verde", "vida", "vidro", "vinho", "viola", "voo",
] as const;

for (const word of KEYWORDS) {
  if (!/^[a-z]{1,6}$/.test(word)) {
    throw new Error(`Palavra-chave inválida: ${word}`);
  }
}

export type ClaimMode = "button" | "keyword";

export function normalizeKeyword(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ç/g, "c");
}

export function pickKeyword(used: Array<string | null | undefined>) {
  const taken = new Set(used.map((word) => (word ? normalizeKeyword(word) : "")).filter(Boolean));
  const free = KEYWORDS.filter((word) => !taken.has(word));
  const pool = free.length > 0 ? free : KEYWORDS;
  return pool[Math.floor(Math.random() * pool.length)];
}
