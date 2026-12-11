export function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const saopaulo = { timeZone: "America/Sao_Paulo" } as const;

export function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    ...saopaulo,
  });
}

export function formatClock(iso: string) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    ...saopaulo,
  });
  const millis = String(date.getMilliseconds()).padStart(3, "0");
  return `${time}.${millis}`;
}

export function friendlyDbError(message: string) {
  const line = message.split("\n")[0] ?? message;
  return line.replace(/^(ERROR:\s*)/i, "").replace(/^P0001:\s*/, "");
}
