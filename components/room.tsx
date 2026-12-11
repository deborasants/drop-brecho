"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { joinKeyword, leaveDrop, tickDrop, withdraw } from "@/app/actions";
import { PieceView } from "@/components/piece-view";
import { ShopLogo } from "@/components/shop-logo";
import { createClient } from "@/lib/supabase/client";
import type { ActiveDrop, Participant, QueueCard } from "@/lib/drop-data";
import { formatBRL, formatClock, formatWhen } from "@/lib/format";

const FIVE_MINUTES = 5 * 60 * 1000;

function formatRemaining(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function RemainingClock({
  target,
  serverNow,
  hero = false,
  compact = false,
}: {
  target: string | null;
  serverNow: string;
  hero?: boolean;
  compact?: boolean;
}) {
  const [label, setLabel] = useState("--:--");

  useEffect(() => {
    if (!target) {
      setLabel("--:--");
      return;
    }
    const ends = new Date(target).getTime();
    const offset = new Date(serverNow).getTime() - Date.now();
    const tick = () => setLabel(formatRemaining(ends - (Date.now() + offset)));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [target, serverNow]);

  return (
    <p
      className={`font-serif tabular-nums leading-none ${compact ? "text-lg" : hero ? "text-7xl" : "text-4xl"}`}
    >
      {label}
    </p>
  );
}

export function Room({
  drop,
  me,
  logoUrl,
  serverNow,
}: {
  drop: ActiveDrop;
  me: Participant;
  logoUrl: string | null;
  serverNow: string;
}) {
  const router = useRouter();
  const serverNowMs = new Date(serverNow).getTime();
  const withinCountdown = new Date(drop.startsAt).getTime() - serverNowMs <= FIVE_MINUTES;
  const target =
    drop.status === "scheduled" && withinCountdown
      ? drop.startsAt
      : drop.status === "live"
        ? drop.phaseEndsAt
        : null;

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`drop-${drop.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "drops", filter: `id=eq.${drop.id}` },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "queue_entries" },
        () => router.refresh(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [drop.id, router]);

  useEffect(() => {
    if (drop.status !== "scheduled") return;
    const offset = new Date(serverNow).getTime() - Date.now();
    const id = window.setInterval(() => {
      if (new Date(drop.startsAt).getTime() - (Date.now() + offset) <= FIVE_MINUTES) {
        router.refresh();
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [drop.status, drop.startsAt, router, serverNow]);

  useEffect(() => {
    if (!target) return;
    const offset = new Date(serverNow).getTime() - Date.now();
    const delay = Math.max(0, new Date(target).getTime() - (Date.now() + offset)) + 40;
    const id = window.setTimeout(() => {
      void tickDrop(drop.id).then(() => router.refresh());
    }, delay);
    return () => window.clearTimeout(id);
  }, [target, drop.id, router, serverNow]);

  if (drop.status === "ended" || drop.phase === "done") {
    return <Ended drop={drop} logoUrl={logoUrl} />;
  }

  if (drop.status === "scheduled" && !withinCountdown) {
    return <Waiting drop={drop} me={me} logoUrl={logoUrl} />;
  }

  if (drop.status === "scheduled" || (drop.status === "live" && drop.phase === "waiting")) {
    return (
      <CountdownScreen
        title={drop.title}
        me={me}
        logoUrl={logoUrl}
        target={target}
        serverNow={serverNow}
        hint={
          drop.status === "scheduled"
            ? "A sala abre sozinha quando o relógio zerar."
            : "As roupas aparecem quando o relógio zerar."
        }
      />
    );
  }

  return <Live drop={drop} me={me} endsAt={drop.phaseEndsAt} logoUrl={logoUrl} serverNow={serverNow} />;
}

function CountdownScreen({
  title,
  me,
  logoUrl,
  target,
  serverNow,
  hint,
}: {
  title: string;
  me: Participant;
  logoUrl: string | null;
  target: string | null;
  serverNow: string;
  hint: string;
}) {
  return (
    <Stage title={title} me={me} logoUrl={logoUrl}>
      <p className="text-sm uppercase tracking-[0.2em] text-shop-accent">Começa em</p>
      <RemainingClock target={target} serverNow={serverNow} hero />
      <p className="text-shop-muted">{hint}</p>
    </Stage>
  );
}

function Waiting({ drop, me, logoUrl }: { drop: ActiveDrop; me: Participant; logoUrl: string | null }) {
  return (
    <Stage title={drop.title} me={me} logoUrl={logoUrl}>
      <p className="text-sm uppercase tracking-[0.2em] text-shop-accent">Próximo drop</p>
      <h2 className="font-serif text-4xl capitalize">{formatWhen(drop.scheduledFor)}</h2>
      <p className="text-shop-muted">
        A contagem de 5 minutos aparece perto do horário. Sua entrada fica salva neste aparelho.
      </p>
      <a
        href={drop.whatsappGroupUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 items-center justify-center rounded-full bg-shop-ink px-5 text-white"
      >
        Grupo do WhatsApp
      </a>
    </Stage>
  );
}

function Ended({ drop, logoUrl }: { drop: ActiveDrop; logoUrl: string | null }) {
  return (
    <Stage title={drop.title} logoUrl={logoUrl}>
      <p className="text-sm uppercase tracking-[0.2em] text-shop-accent">Encerrado</p>
      <h2 className="font-serif text-5xl">O drop acabou</h2>
      <p className="text-shop-muted">As peças desta rodada já passaram. O histórico fica com a loja.</p>
      <a
        href={drop.whatsappGroupUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 items-center justify-center rounded-full bg-shop-ink px-5 text-white"
      >
        Falar no grupo
      </a>
    </Stage>
  );
}

function Live({
  drop,
  me,
  endsAt,
  logoUrl,
  serverNow,
}: {
  drop: ActiveDrop;
  me: Participant;
  endsAt: string | null;
  logoUrl: string | null;
  serverNow: string;
}) {
  const [following, setFollowing] = useState(true);
  const [viewing, setViewing] = useState(drop.currentPosition);
  const [keyword, setKeyword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (following) setViewing(drop.currentPosition);
  }, [drop.currentPosition, following]);

  useEffect(() => {
    setKeyword("");
  }, [drop.currentPosition, drop.phase]);

  const piece = drop.pieces.find((item) => item.position === viewing) ?? drop.pieces[0];
  const livePiece = drop.pieces.find((item) => item.position === drop.currentPosition);
  const queue = useMemo(
    () => drop.queue.filter((entry) => entry.pieceId === piece?.id),
    [drop.queue, piece?.id],
  );
  const mine = queue.find((entry) => entry.mine && entry.status !== "withdrawn");
  const myWaiting = queue.find((entry) => entry.mine && entry.status === "waiting");
  const disputeOpen = drop.phase === "dispute" && viewing === drop.currentPosition;
  const reading = drop.phase === "reading" && viewing === drop.currentPosition;
  if (!piece) return null;

  const phaseLabel =
    drop.phase === "waiting"
      ? "Contagem regressiva"
      : reading
        ? "Leitura"
        : disputeOpen
          ? "Disputa"
          : "Peça anterior";

  const waitingCount = queue.filter((entry) => entry.status === "waiting").length;
  const description = [piece.details, piece.size ? `Tamanho ${piece.size}` : "", piece.measurements]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(". ");

  return (
    <>
    <main className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-6 pb-10 text-shop-ink lg:hidden">
      <header className="flex items-start justify-between gap-3">
        <div>
          <ShopLogo src={logoUrl} className="mb-3 h-10 w-auto max-w-[8rem] object-contain" />
          <p className="text-xs uppercase tracking-[0.18em] text-shop-accent">
            {drop.status === "live" ? "Ao vivo" : "Encerrada"} · peça {drop.currentPosition} de{" "}
            {drop.pieces.length}
          </p>
          <h1 className="mt-1 font-serif text-3xl leading-tight">{drop.title}</h1>
        </div>
        <form action={leaveDrop}>
          <button type="submit" className="text-sm text-shop-muted underline underline-offset-2">
            Sair
          </button>
        </form>
      </header>

      {viewing !== drop.currentPosition ? (
        <button
          type="button"
          onClick={() => setFollowing(true)}
          className="rounded-2xl bg-shop-ink px-4 py-3 text-left text-sm text-white"
        >
          Você está na peça {viewing}. Ao vivo é a {drop.currentPosition}
          {livePiece ? `, ${livePiece.name}` : ""}. Voltar.
        </button>
      ) : null}

      <PieceView
        name={piece.name}
        price={piece.price}
        size={piece.size}
        measurements={piece.measurements}
        details={piece.details}
        mockPosition={piece.position}
        photos={piece.photos.flatMap((photo) => (photo.url ? [{ src: photo.url, alt: photo.alt }] : []))}
      />

      <div className="flex gap-3">
        <button
          type="button"
          disabled={viewing <= 1}
          onClick={() => {
            setFollowing(false);
            setViewing((value) => Math.max(1, value - 1));
          }}
          className="h-11 flex-1 rounded-full border border-black/15 text-shop-muted disabled:opacity-40"
        >
          Anterior
        </button>
        <button
          type="button"
          disabled={viewing >= drop.currentPosition}
          onClick={() => {
            const next = Math.min(drop.currentPosition, viewing + 1);
            setViewing(next);
            setFollowing(next === drop.currentPosition);
          }}
          className="h-11 flex-1 rounded-full border border-black/15 text-shop-muted disabled:opacity-40"
        >
          Próxima
        </button>
      </div>

      <section className="rounded-[28px] border border-black/10 bg-white p-5 shadow-sm">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-shop-accent">{phaseLabel}</p>
            <div className="mt-1">
              {viewing === drop.currentPosition ? <RemainingClock target={endsAt} serverNow={serverNow} /> : <p className="font-serif text-4xl">—</p>}
            </div>
          </div>
          {me.standing === "reduced" ? (
            <p className="max-w-[11rem] text-right text-xs leading-snug text-shop-muted">
              Sua prioridade está reduzida: você entra atrás de quem está na prioridade normal.
            </p>
          ) : null}
        </div>

        {drop.claimMode === "button" ? (
          <button
            type="button"
            disabled={!disputeOpen || pending || Boolean(myWaiting)}
            onClick={async () => {
              setPending(true);
              setError(null);
              const result = await joinKeyword("");
              setPending(false);
              if (result?.error) setError(result.error);
            }}
            className="mt-5 h-12 w-full rounded-full bg-shop-accent font-medium text-white disabled:opacity-40"
          >
            {myWaiting ? "Na fila" : reading ? "Quero abre depois da leitura" : "Quero"}
          </button>
        ) : (
          <form
            className="mt-5 space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              setPending(true);
              setError(null);
              const result = await joinKeyword(keyword);
              setPending(false);
              if (result?.error) setError(result.error);
              else setKeyword("");
            }}
          >
            {disputeOpen && piece.keyword ? (
              <p className="text-sm text-shop-muted">
                A palavra-chave é:{" "}
                <span className="font-serif text-3xl text-shop-ink">{piece.keyword}</span>
              </p>
            ) : (
              <p className="text-sm text-shop-muted">
                {reading
                  ? "A palavra-chave aparece quando a disputa começar."
                  : "A palavra-chave aparece na disputa desta peça."}
              </p>
            )}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                disabled={!disputeOpen || pending || Boolean(myWaiting)}
                placeholder="Escreva a palavra-chave"
                aria-label="Palavra-chave"
                className="h-12 min-w-0 w-full flex-1 rounded-full border border-black/10 px-4 outline-none ring-shop-accent focus:ring-2 disabled:bg-shop-wash"
              />
              <button
                type="submit"
                disabled={!disputeOpen || pending || !keyword.trim() || Boolean(myWaiting)}
                className="h-12 w-full shrink-0 rounded-full bg-shop-accent px-6 font-medium text-white disabled:opacity-40 sm:w-auto"
              >
                {myWaiting ? "Na fila" : "Enviar"}
              </button>
            </div>
          </form>
        )}
        {error ? <p className="mt-3 text-sm text-shop-accent">{error}</p> : null}
        {myWaiting ? (
          <p className="mt-4 rounded-2xl bg-[#f6efe4] px-3 py-2 text-sm">
            Você está em {myWaiting.rank}º lugar
            {myWaiting.standing === "reduced" ? " (prioridade reduzida)" : ""}.
          </p>
        ) : null}
        {myWaiting && !confirming ? (
          <button type="button" onClick={() => setConfirming(true)} className="mt-3 text-sm underline">
            Desistir da vaga
          </button>
        ) : null}
        {myWaiting && confirming ? (
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="h-10 flex-1 rounded-full bg-shop-ink text-sm text-white"
              onClick={async () => {
                setPending(true);
                const result = await withdraw(myWaiting.id);
                setPending(false);
                setConfirming(false);
                if (result?.error) setError(result.error);
              }}
            >
              Confirmar desistência
            </button>
            <button
              type="button"
              className="h-10 flex-1 rounded-full border text-sm"
              onClick={() => setConfirming(false)}
            >
              Voltar
            </button>
          </div>
        ) : null}
      </section>

      <QueueList queue={queue} />
    </main>

    <main className="mx-auto hidden w-full max-w-6xl px-8 py-8 text-shop-ink lg:block">
      <header className="mb-8 flex items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-5xl leading-none">{drop.title}</h1>
          <p className="mt-2 text-shop-muted">
            Uma peça por vez.{" "}
            {drop.claimMode === "button"
              ? "Aperte Quero — a primeira leva."
              : "A palavra-chave abre a disputa."}
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm text-shop-muted">
          <Link href="/admin" className="underline-offset-4 hover:underline">
            Admin
          </Link>
          <form action={leaveDrop}>
            <button type="submit" className="underline-offset-4 hover:underline">
              Sair
            </button>
          </form>
        </div>
      </header>

      {viewing !== drop.currentPosition ? (
        <button
          type="button"
          onClick={() => setFollowing(true)}
          className="mb-6 w-full rounded-2xl bg-shop-ink px-4 py-3 text-left text-sm text-white"
        >
          Você está na peça {viewing}. Ao vivo é a {drop.currentPosition}
          {livePiece ? `, ${livePiece.name}` : ""}. Voltar.
        </button>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)_18.5rem] items-start gap-x-6 gap-y-3">
        <div />
        <p className="text-center text-xs uppercase tracking-[0.16em] text-shop-muted">
          Peça {viewing} de {drop.pieces.length}
        </p>
        <div />
        <div>
          <PieceView
            photoOnly
            name={piece.name}
            price={piece.price}
            size={piece.size}
            measurements={piece.measurements}
            details={piece.details}
            mockPosition={piece.position}
            photos={piece.photos.flatMap((photo) => (photo.url ? [{ src: photo.url, alt: photo.alt }] : []))}
          />
          {drop.pieces.length > 1 ? (
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                disabled={viewing <= 1}
                onClick={() => {
                  setFollowing(false);
                  setViewing((value) => Math.max(1, value - 1));
                }}
                className="h-10 flex-1 rounded-full border border-black/15 text-sm text-shop-muted disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={viewing >= drop.currentPosition}
                onClick={() => {
                  const next = Math.min(drop.currentPosition, viewing + 1);
                  setViewing(next);
                  setFollowing(next === drop.currentPosition);
                }}
                className="h-10 flex-1 rounded-full border border-black/15 text-sm text-shop-muted disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          ) : null}
        </div>

        <section className="rounded-[28px] border border-black/10 bg-white p-8 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#f6efe4] px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-shop-accent">
              <span className="size-1.5 rounded-full bg-shop-accent" />
              {viewing === drop.currentPosition ? "Ao vivo" : "Peça anterior"}
            </span>
            {viewing === drop.currentPosition ? <RemainingClock target={endsAt} serverNow={serverNow} compact /> : null}
          </div>
          <h2 className="mt-6 font-serif text-4xl leading-tight">{piece.name}</h2>
          <p className="mt-3 text-xl">{formatBRL(piece.price)}</p>
          {description ? <p className="mt-4 text-sm leading-relaxed text-shop-muted">{description}</p> : null}

          {drop.claimMode === "button" ? (
            <button
              type="button"
              disabled={!disputeOpen || pending || Boolean(myWaiting)}
              onClick={async () => {
                setPending(true);
                setError(null);
                const result = await joinKeyword("");
                setPending(false);
                if (result?.error) setError(result.error);
              }}
              className="mt-8 h-14 w-full rounded-full bg-shop-accent text-lg font-medium uppercase tracking-[0.12em] text-white disabled:opacity-40"
            >
              {myWaiting ? "Na fila" : "Quero"}
            </button>
          ) : (
            <form
              className="mt-8 space-y-3"
              onSubmit={async (event) => {
                event.preventDefault();
                setPending(true);
                setError(null);
                const result = await joinKeyword(keyword);
                setPending(false);
                if (result?.error) setError(result.error);
                else setKeyword("");
              }}
            >
              {disputeOpen && piece.keyword ? (
                <p className="text-sm text-shop-muted">
                  A palavra-chave é:{" "}
                  <span className="font-serif text-3xl text-shop-ink">{piece.keyword}</span>
                </p>
              ) : (
                <p className="text-sm text-shop-muted">
                  {reading
                    ? "A palavra-chave aparece quando a disputa começar."
                    : "A palavra-chave aparece na disputa desta peça."}
                </p>
              )}
              <div className="flex items-center gap-3">
                <input
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  disabled={!disputeOpen || pending || Boolean(myWaiting)}
                  placeholder="Escreva a palavra-chave"
                  aria-label="Palavra-chave"
                  className="h-14 min-w-0 flex-1 rounded-full border border-black/10 px-4 outline-none ring-shop-accent focus:ring-2 disabled:bg-shop-wash"
                />
                <button
                  type="submit"
                  disabled={!disputeOpen || pending || !keyword.trim() || Boolean(myWaiting)}
                  className="h-14 shrink-0 rounded-full bg-shop-accent px-6 font-medium uppercase tracking-[0.12em] text-white disabled:opacity-40"
                >
                  {myWaiting ? "Na fila" : "Enviar"}
                </button>
              </div>
            </form>
          )}
          {error ? <p className="mt-3 text-sm text-shop-accent">{error}</p> : null}
          {myWaiting ? (
            <p className="mt-4 rounded-2xl bg-[#f6efe4] px-3 py-2 text-sm">
              Você está em {myWaiting.rank}º lugar
              {myWaiting.standing === "reduced" ? " (prioridade reduzida)" : ""}.
            </p>
          ) : null}
          {me.standing === "reduced" ? (
            <p className="mt-3 text-xs leading-snug text-shop-muted">
              Sua prioridade está reduzida: você entra atrás de quem está na prioridade normal.
            </p>
          ) : null}
          {myWaiting && !confirming ? (
            <button type="button" onClick={() => setConfirming(true)} className="mt-3 text-sm underline">
              Desistir da vaga
            </button>
          ) : null}
          {myWaiting && confirming ? (
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="h-10 flex-1 rounded-full bg-shop-ink text-sm text-white"
                onClick={async () => {
                  setPending(true);
                  const result = await withdraw(myWaiting.id);
                  setPending(false);
                  setConfirming(false);
                  if (result?.error) setError(result.error);
                }}
              >
                Confirmar desistência
              </button>
              <button
                type="button"
                className="h-10 flex-1 rounded-full border text-sm"
                onClick={() => setConfirming(false)}
              >
                Voltar
              </button>
            </div>
          ) : null}
        </section>

        <section className="rounded-[28px] border border-black/10 bg-white p-6 shadow-sm">
          <h3 className="font-serif text-2xl">
            {drop.claimMode === "button" ? "Fila do Quero" : "Fila"}
          </h3>
          <p className="mt-1 text-sm text-shop-muted">
            {waitingCount} na fila
            {drop.claimMode === "button" ? " · a primeira leva" : ""}
          </p>
          {queue.length === 0 ? (
            <p className="mt-5 text-sm text-shop-muted">Ninguém entrou nesta peça ainda.</p>
          ) : (
            <ol className="mt-5 space-y-1">
              {queue.map((entry) => {
                const first = entry.rank === 1 && entry.status === "waiting";
                const gray = entry.status === "withdrawn";
                return (
                  <li
                    key={entry.id}
                    className={`flex items-center gap-3 rounded-2xl px-2 py-2 ${first ? "bg-[#f6efe4]" : ""} ${gray ? "text-[#8a817a]" : ""}`}
                  >
                    <span className={`w-8 shrink-0 text-sm ${first ? "font-medium text-shop-accent" : "text-shop-muted"}`}>
                      {entry.rank ? `${entry.rank}º` : "—"}
                    </span>
                    <span className={`min-w-0 flex-1 truncate ${gray ? "line-through" : ""}`}>
                      {entry.displayName}
                      {entry.mine ? " (você)" : ""}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-shop-muted">{formatClock(entry.joinedAt)}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </main>
    </>
  );
}

function QueueList({ queue }: { queue: QueueCard[] }) {
  return (
    <section>
      <h3 className="font-serif text-2xl">Fila</h3>
      {queue.length === 0 ? (
        <p className="mt-2 text-sm text-shop-muted">Ninguém entrou nesta peça ainda.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {queue.map((entry) => {
            const gray = entry.status === "withdrawn";
            const first = entry.rank === 1;
            return (
              <li
                key={entry.id}
                className={`flex items-center justify-between rounded-2xl border px-3 py-3 ${
                  first ? "border-shop-accent bg-shop-wash" : "border-black/10 bg-white"
                } ${gray ? "text-[#8a817a]" : ""}`}
              >
                <div>
                  <p className={gray ? "line-through" : "font-medium"}>
                    {entry.rank ? `${entry.rank}º` : "—"} {entry.displayName}
                    {entry.mine ? " (você)" : ""}
                  </p>
                  <p className="text-xs">
                    {formatClock(entry.joinedAt)}
                    {entry.standing === "reduced" ? " · prioridade reduzida" : ""}
                    {entry.status === "withdrawn" ? " · desistiu" : ""}
                    {entry.status === "called" ? " · chamada no WhatsApp" : ""}
                  </p>
                </div>
                {first ? <span className="text-xs uppercase tracking-wide text-shop-accent">1ª</span> : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Stage({
  title,
  me,
  logoUrl,
  children,
}: {
  title: string;
  me?: Participant;
  logoUrl?: string | null;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col justify-center gap-4 px-5 py-10">
      <div className="flex items-center justify-between">
        {logoUrl ? (
          <ShopLogo src={logoUrl} />
        ) : (
          <p className="text-sm uppercase tracking-[0.2em]">Drop Brechó</p>
        )}
        {me ? (
          <form action={leaveDrop}>
            <button type="submit" className="text-sm underline">
              Sair
            </button>
          </form>
        ) : null}
      </div>
      <p className="text-shop-muted">{title}</p>
      {children}
    </main>
  );
}
