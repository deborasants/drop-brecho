import { formatBRL } from "@/lib/format";

export function whatsappHref(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const withCountry = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

export function saleMessage(name: string, piece: string, price: string) {
  return `Oi, ${name}! Você ficou em 1º na peça "${piece}" (${price}) do Drop Brechó. Podemos fechar a venda?`;
}

export const ATTENDANCE_TOKENS = ["{{nome}}", "{{quantidade}}", "{{lista}}"] as const;

export const DEFAULT_ATTENDANCE_TEMPLATE = `Oi, {{nome}}! ❤️
Você conseguiu {{quantidade}} do nosso Drop!
{{lista}}
Para finalizar sua compra, nos conte qual será a forma de pagamento:

Aguardamos sua resposta em até 10 minutos para confirmar suas peças! 💕`;

export function templateProblem(template: string) {
  const missing = ATTENDANCE_TOKENS.filter((token) => !template.includes(token));
  if (missing.length === 0) return null;
  return `A mensagem precisa manter ${missing.join(", ")}.`;
}

export function pieceList(pieces: { name: string; price: number }[]) {
  const total = pieces.reduce((sum, piece) => sum + piece.price, 0);
  const valor = `Valor: ${formatBRL(total)}`;
  if (pieces.length <= 1) {
    return `${pieces[0]?.name ?? ""}\n${valor}`;
  }
  const lines = pieces.map((piece) => `${piece.name} – ${formatBRL(piece.price)}`);
  return `${lines.join("\n")}\n${valor}`;
}

export function renderAttendanceMessage(
  template: string,
  name: string,
  pieces: { name: string; price: number }[],
) {
  const quantidade = pieces.length === 1 ? "uma peça" : "algumas peças";
  return template
    .replaceAll("{{nome}}", name)
    .replaceAll("{{quantidade}}", quantidade)
    .replaceAll("{{lista}}", pieceList(pieces));
}
