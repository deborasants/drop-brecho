export function whatsappHref(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const withCountry = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

export function saleMessage(name: string, piece: string, price: string) {
  return `Oi, ${name}! Você ficou em 1º na peça "${piece}" (${price}) do Drop Brechó. Podemos fechar a venda?`;
}
