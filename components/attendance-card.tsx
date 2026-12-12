"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Package, PackageCheck, ShoppingBag, Truck } from "lucide-react";
import {
  markAttendanceWithdrawal,
  passAttendanceItem,
  passRemainingPieces,
  prepareAttendanceMessage,
  resumeAttendance,
  saveAttendanceTemplate,
  sellAttendanceItem,
  setPieceFulfillment,
  choosePieceDestination,
} from "@/app/attendance-actions";
import { PhotoImg } from "@/components/photo-img";
import {
  ATTENDANCE_LIMIT_MS,
  EVENT_LABEL,
  FULFILLMENT_LABEL,
  INDICATOR_LABEL,
  STATUS_LABEL,
  formatAttendanceClock,
  type BoardCard,
  type Destination,
  type Fulfillment,
} from "@/lib/attendance";
import { formatBRL } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";

const fulfillments: Fulfillment[] = ["in_bag", "awaiting_shipment", "shipped", "received"];

function FulfillmentIcon({ fulfillment }: { fulfillment: Fulfillment }) {
  const className = "size-4 text-shop-accent";
  if (fulfillment === "in_bag") return <ShoppingBag className={className} aria-hidden />;
  if (fulfillment === "awaiting_shipment") return <Package className={className} aria-hidden />;
  if (fulfillment === "shipped") return <Truck className={className} aria-hidden />;
  return <PackageCheck className={className} aria-hidden />;
}

function useServerClock(serverNow: string, stopAt: number | null) {
  const [now, setNow] = useState(() => {
    const start = new Date(serverNow).getTime();
    return stopAt != null && start >= stopAt ? stopAt : start;
  });

  useEffect(() => {
    const offset = new Date(serverNow).getTime() - Date.now();
    const current = () => Date.now() + offset;
    if (stopAt != null && current() >= stopAt) {
      setNow(stopAt);
      return;
    }
    const id = window.setInterval(() => {
      const next = current();
      if (stopAt != null && next >= stopAt) {
        setNow(stopAt);
        window.clearInterval(id);
        return;
      }
      setNow(next);
    }, 1000);
    return () => window.clearInterval(id);
  }, [serverNow, stopAt]);

  return now;
}

export function AttendanceCard({ card, serverNow }: { card: BoardCard; serverNow: string }) {
  const router = useRouter();
  const preparedAt = card.messagePreparedAt ? new Date(card.messagePreparedAt).getTime() : null;
  const now = useServerClock(serverNow, preparedAt == null ? null : preparedAt + ATTENDANCE_LIMIT_MS);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sellingId, setSellingId] = useState<number | null>(null);

  const active = card.pieces.some((piece) => piece.outcome === "pending" || piece.outcome === "sold");
  const shown = card.pieces.filter((piece) => (active ? piece.outcome !== "passed" : true));
  const offered = card.pieces.filter((piece) => piece.outcome === "pending" || piece.outcome === "sold");
  const pendingPieces = card.pieces.filter((piece) => piece.outcome === "pending");
  const total = offered.reduce((sum, piece) => sum + piece.price, 0);
  const elapsed = preparedAt == null ? null : now - preparedAt;
  const clock = elapsed == null ? null : formatAttendanceClock(elapsed);
  const over = clock?.over ?? false;
  const locked = card.status === "sold" || card.status === "closed";
  const resumeValue = card.messagePreparedAt ? "in_progress" : "not_started";

  async function run(action: () => Promise<{ error: string | null }>) {
    setPending(true);
    setError(null);
    const result = await action();
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSellingId(null);
    router.refresh();
  }

  async function sendMessage() {
    setPending(true);
    setError(null);
    const result = await prepareAttendanceMessage(card.id);
    setPending(false);
    if (result.error || !result.href) {
      setError(result.error ?? "Não consegui preparar a mensagem.");
      return;
    }
    window.open(result.href, "_blank", "noopener,noreferrer");
    router.refresh();
  }

  const pieceNames = (offered.length > 0 ? offered : shown).map((piece) => piece.name).join(" · ");

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/admin/pessoas/${card.participantId}`} className="font-medium text-shop-ink underline-offset-4 hover:underline">
              {card.name}
            </Link>
            {clock && pendingPieces.length > 0 ? (
              <span className={`font-mono text-sm tabular-nums ${clock.over ? "text-shop-accent" : "text-shop-ink"}`}>
                {clock.text}
              </span>
            ) : null}
          </div>
          <Link
            href={`/admin/pessoas/${card.participantId}`}
            className="block text-sm text-shop-muted underline-offset-4 hover:underline"
          >
            {card.whatsapp ? formatWhatsapp(card.whatsapp) : "Sem WhatsApp"}
          </Link>
          {pieceNames ? <p className="truncate text-sm text-shop-muted">{pieceNames}</p> : null}
          <div className="flex flex-wrap gap-2">
            {card.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-shop-accent/10 px-2 py-0.5 text-xs text-shop-accent">
                {EVENT_LABEL[tag]}
              </span>
            ))}
            {card.indicators.map((indicator) => (
              <span key={indicator} className="rounded-full bg-shop-paper px-2 py-0.5 text-xs text-shop-ink">
                {INDICATOR_LABEL[indicator]}
              </span>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-sm text-shop-muted">{STATUS_LABEL[card.status]}</span>
          <button
            type="button"
            className="h-10 rounded-full border border-black/10 px-4 text-sm"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Ver menos" : "Ver mais"}
          </button>
        </div>
      </div>

      {open ? (
        <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-start justify-end gap-3">
        <label className="text-sm text-shop-muted">
          Situação
          <select
            className="mt-1 block h-10 rounded-full border border-black/10 bg-white px-3 text-shop-ink"
            value={card.status}
            disabled={pending || locked}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "withdrew") {
                void run(() => markAttendanceWithdrawal(card.id));
                return;
              }
              if (card.status === "withdrew") void run(() => resumeAttendance(card.id));
            }}
          >
            {(Object.keys(STATUS_LABEL) as (keyof typeof STATUS_LABEL)[]).map((status) => (
              <option
                key={status}
                value={status}
                disabled={
                  status !== card.status &&
                  status !== "withdrew" &&
                  !(card.status === "withdrew" && status === resumeValue)
                }
              >
                {STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ul className="space-y-3">
        {shown.map((piece, index) => {
          const canSell = piece.outcome === "pending" && Boolean(card.messagePreparedAt);
          const canPass = piece.outcome === "pending" && (card.status === "withdrew" || card.status === "in_progress" || over);
          const passLabel = card.status === "withdrew" || over ? "Passar para a próxima da fila" : "Passar esta peça";
          return (
            <li key={piece.itemId} className="rounded-2xl bg-shop-paper px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-shop-ink">
                    {piece.name}
                    {index === 0 && offered.length > 1 ? (
                      <span className="ml-2 text-sm font-normal text-shop-muted">{offered.length} peças</span>
                    ) : null}
                  </p>
                  <p className="text-sm text-shop-muted">
                    {piece.outcome === "passed" ? "Passou a vez" : formatBRL(piece.price)}
                  </p>
                  <PieceDetails piece={piece} />
                </div>
                {piece.outcome === "sold" && piece.fulfillment ? (
                  <div className="flex items-center gap-2">
                    <FulfillmentIcon fulfillment={piece.fulfillment} />
                    <select
                      aria-label={`Destino de ${piece.name}`}
                      className="h-10 rounded-full border border-black/10 bg-white px-3 text-sm"
                      value={piece.fulfillment}
                      disabled={pending}
                      onChange={(event) => {
                        void run(() => setPieceFulfillment(piece.itemId, event.target.value as Fulfillment));
                      }}
                    >
                      {fulfillments.map((fulfillment) => (
                        <option key={fulfillment} value={fulfillment}>
                          {FULFILLMENT_LABEL[fulfillment]}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>

              {piece.outcome === "sold" && !piece.fulfillment ? (
                <DestinationChoice
                  disabled={pending}
                  onChoose={(destination) => void run(() => choosePieceDestination(piece.itemId, destination))}
                />
              ) : null}

              {canSell || canPass ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {canSell ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setSellingId(sellingId === piece.itemId ? null : piece.itemId)}
                      className="inline-flex h-10 items-center rounded-full bg-shop-ink px-4 text-sm text-white"
                    >
                      Marcar vendida
                    </button>
                  ) : null}
                  {canPass ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void run(() => passAttendanceItem(piece.itemId))}
                      className="inline-flex h-10 items-center rounded-full border border-black/10 bg-white px-4 text-sm"
                    >
                      {passLabel}
                    </button>
                  ) : null}
                </div>
              ) : null}

              {sellingId === piece.itemId ? (
                <DestinationChoice
                  disabled={pending}
                  onChoose={(destination) => void run(() => sellAttendanceItem(piece.itemId, destination))}
                />
              ) : null}
            </li>
          );
        })}
      </ul>

      {offered.length > 0 ? <p className="text-sm font-medium text-shop-ink">Total: {formatBRL(total)}</p> : null}

      <div className="flex flex-wrap gap-2">
        {pendingPieces.length > 0 && (card.status === "not_started" || card.status === "in_progress") ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void sendMessage()}
            className="inline-flex h-10 items-center rounded-full bg-[#128C7E] px-4 text-sm font-medium text-white"
          >
            Enviar mensagem
          </button>
        ) : null}
        {card.status === "withdrew" && pendingPieces.length > 1 ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void run(() => passRemainingPieces(card.id))}
            className="inline-flex h-10 items-center rounded-full border border-black/10 px-4 text-sm"
          >
            Seguir a fila
          </button>
        ) : null}
      </div>

      {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
        </div>
      ) : null}
    </li>
  );
}

function PieceDetails({ piece }: { piece: BoardCard["pieces"][number] }) {
  const photos = piece.photos.filter((photo) => photo.src);
  if (!piece.size && !piece.measurements && !piece.details && photos.length === 0) return null;

  return (
    <div className="mt-2 space-y-1 text-sm">
      {piece.size ? <p className="text-shop-muted">Tamanho {piece.size}</p> : null}
      {piece.measurements ? <p className="text-shop-muted">{piece.measurements}</p> : null}
      {piece.details ? <p className="whitespace-pre-wrap text-shop-ink">{piece.details}</p> : null}
      {photos.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {photos.map((photo) => (
            <PhotoImg
              key={photo.src}
              src={photo.src}
              alt={photo.alt}
              width={240}
              className="h-24 w-24 rounded-xl object-cover"
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AttendanceList({ cards, serverNow }: { cards: BoardCard[]; serverNow: string }) {
  return (
    <ul className="divide-y divide-black/10 overflow-hidden rounded-[24px] border border-black/10 bg-white">
      {cards.map((card) => (
        <AttendanceCard key={card.id} card={card} serverNow={serverNow} />
      ))}
    </ul>
  );
}

function DestinationChoice({
  disabled,
  onChoose,
}: {
  disabled: boolean;
  onChoose: (destination: Destination) => void;
}) {
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs uppercase tracking-[0.14em] text-shop-muted">Destino da peça</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChoose("bag")}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-sm"
        >
          <ShoppingBag className="size-4" aria-hidden />
          Adicionar à sacolinha
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChoose("ship_now")}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-sm"
        >
          <Truck className="size-4" aria-hidden />
          Enviar imediatamente
        </button>
      </div>
    </div>
  );
}

export function MessageTemplateForm({ template }: { template: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const router = useRouter();

  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const result = await saveAttendanceTemplate(new FormData(event.currentTarget));
        setPending(false);
        if (result.error) {
          setError(result.error);
          return;
        }
        router.refresh();
      }}
    >
      <label className="block text-sm text-shop-muted" htmlFor="attendance-template">
        Mensagem padrão. Os campos {"{{nome}}"}, {"{{quantidade}}"} e {"{{lista}}"} são preenchidos sozinhos.
      </label>
      <textarea
        id="attendance-template"
        name="template"
        defaultValue={template}
        rows={8}
        className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm text-shop-ink"
      />
      {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center rounded-full bg-shop-ink px-4 text-sm text-white"
      >
        Atualizar mensagem
      </button>
    </form>
  );
}
