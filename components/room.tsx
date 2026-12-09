"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { joinKeyword, leaveDrop, tickDrop, withdraw } from "@/app/actions";
import { PieceArt } from "@/components/piece-art";
import { createClient } from "@/lib/supabase/client";
import type { ActiveDrop, Participant, QueueCard } from "@/lib/drop-data";
import { formatBRL, formatClock, formatWhen } from "@/lib/format";

const FIVE_MINUTES = 5 * 60 * 1000;

function useSecondsLeft(target: string | null) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!target) {
      setLeft(null);
      return;
    }
    const tick = () => {
      setLeft(Math.max(0, Math.ceil((new Date(target).getTime() - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [target]);

  return left;
}

function clock(total: number | null) {
  if (total === null) return "--:--";
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function Room({
  drop,
  me,
}: {
  drop: ActiveDrop;
  me: Participant;
}) {
  const router = useRouter();
  const elapsed = useRef(false);
  const withinCountdown = new Date(drop.startsAt).getTime() - Date.now() <= FIVE_MINUTES;
  const target =
    drop.status === "scheduled" && withinCountdown
      ? drop.startsAt
      : drop.status === "live"
        ? drop.phaseEndsAt
        : null;
  const left = useSecondsLeft(target);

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
    const id = window.setInterval(() => {
      if (new Date(drop.startsAt).getTime() - Date.now() <= FIVE_MINUTES) {
        router.refresh();
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [drop.status, drop.startsAt, router]);

  useEffect(() => {
    if (left !== 0 || !target) {
      elapsed.current = false;
      return;
    }
    if (elapsed.current) return;
    elapsed.current = true;
    void tickDrop(drop.id).then(() => router.refresh());
  }, [left, target, drop.id, router]);

  if (drop.status === "ended" || drop.phase === "done") {
    return <Ended drop={drop} />;
  }

  if (drop.status === "scheduled" && !withinCountdown) {
    return <Waiting drop={drop} me={me} />;
  }

  if (drop.status === "scheduled") {
    return (
      <Stage title={drop.title} me={me}>
        <p className="text-sm uppercase tracking-[0.2em] text-[#9c4a32]">Começa em</p>
        <p className="font-serif text-7xl tabular-nums">{clock(left)}</p>
        <p className="text-[#5c534c]">A sala abre sozinha quando o relógio zerar.</p>
      </Stage>
    );
  }

  return <Live drop={drop} me={me} left={left} />;
}

function Waiting({ drop, me }: { drop: ActiveDrop; me: Participant }) {
  return (
    <Stage title={drop.title} me={me}>
      <p className="text-sm uppercase tracking-[0.2em] text-[#9c4a32]">Próximo drop</p>
      <h2 className="font-serif text-4xl capitalize">{formatWhen(drop.scheduledFor)}</h2>
      <p className="text-[#5c534c]">
        A contagem de 5 minutos aparece perto do horário. Sua entrada fica salva neste aparelho.
      </p>
      <a
        href={drop.whatsappGroupUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 items-center justify-center rounded-full bg-[#1f1a17] px-5 text-white"
      >
        Grupo do WhatsApp
      </a>
    </Stage>
  );
}

function Ended({ drop }: { drop: ActiveDrop }) {
  return (
    <Stage title={drop.title}>
      <p className="text-sm uppercase tracking-[0.2em] text-[#9c4a32]">Encerrado</p>
      <h2 className="font-serif text-5xl">O drop acabou</h2>
      <p className="text-[#5c534c]">As peças desta rodada já passaram. O histórico fica com a loja.</p>
      <a
        href={drop.whatsappGroupUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 items-center justify-center rounded-full bg-[#1f1a17] px-5 text-white"
      >
        Falar no grupo
      </a>
    </Stage>
  );
}

function Live({
  drop,
  me,
  left,
}: {
  drop: ActiveDrop;
  me: Participant;
  left: number | null;
}) {
  const [following, setFollowing] = useState(true);
  const [viewing, setViewing] = useState(drop.currentPosition);
  const [frame, setFrame] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (following) setViewing(drop.currentPosition);
  }, [drop.currentPosition, following]);

  useEffect(() => {
    setFrame(1);
  }, [viewing]);

  useEffect(() => {
    setKeyword("");
  }, [drop.currentPosition, drop.phase]);

  const piece = drop.pieces.find((item) => item.position === viewing) ?? drop.pieces[0];
  const livePiece = drop.pieces.find((item) => item.position === drop.currentPosition);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const queue = useMemo(
    () => drop.queue.filter((entry) => entry.pieceId === piece?.id),
    [drop.queue, piece?.id],
  );
  const mine = queue.find((entry) => entry.mine && entry.status !== "withdrawn");
  const myWaiting = queue.find((entry) => entry.mine && entry.status === "waiting");
  const disputeOpen = drop.phase === "dispute" && viewing === drop.currentPosition;
  const reading = drop.phase === "reading" && viewing === drop.currentPosition;
  const photoCount = Math.max(piece?.photos.length ?? 1, 2);

  if (!piece) return null;

  const phaseLabel =
    drop.phase === "waiting"
      ? "Preparativos"
      : reading
        ? "Leitura"
        : disputeOpen
          ? "Disputa"
          : "Peça anterior";

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-6 pb-10 text-[#241c18]">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#9c4a32]">
            {drop.status === "live" ? "Ao vivo" : "Encerrada"} · peça {drop.currentPosition} de{" "}
            {drop.pieces.length}
          </p>
          <h1 className="mt-1 font-serif text-3xl leading-tight">{drop.title}</h1>
        </div>
        <form action={leaveDrop}>
          <button type="submit" className="text-sm text-[#5c534c] underline underline-offset-2">
            Sair
          </button>
        </form>
      </header>

      {viewing !== drop.currentPosition ? (
        <button
          type="button"
          onClick={() => setFollowing(true)}
          className="rounded-2xl bg-[#1f1a17] px-4 py-3 text-left text-sm text-white"
        >
          Você está na peça {viewing}. Ao vivo é a {drop.currentPosition}
          {livePiece ? `, ${livePiece.name}` : ""}. Voltar.
        </button>
      ) : null}

      <figure className="overflow-hidden rounded-[28px] border border-black/10 bg-white shadow-sm">
        <div
          className="relative aspect-[4/5] touch-pan-y bg-[#efe8df]"
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            try {
              event.currentTarget.setPointerCapture(event.pointerId);
            } catch {
              // O navegador recusa a captura se o ponteiro já foi solto.
            }
            swipe.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerCancel={() => {
            swipe.current = null;
          }}
          onPointerUp={(event) => {
            const start = swipe.current;
            swipe.current = null;
            if (!start) return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy)) return;
            setFrame((current) => Math.min(photoCount, Math.max(1, current + (dx < 0 ? 1 : -1))));
          }}
        >
          <PieceArt
            piece={piece.position}
            frame={frame}
            label={piece.photos[frame - 1]?.alt ?? piece.name}
          />
        </div>
        <figcaption className="flex items-center justify-between px-4 py-3 text-sm text-[#5c534c]">
          <span>
            Foto {frame} de {photoCount}
          </span>
          <span className="flex gap-2">
            {Array.from({ length: photoCount }, (_, index) => (
              <button
                key={index}
                type="button"
                aria-label={`Foto ${index + 1}`}
                onClick={() => setFrame(index + 1)}
                className={`h-2.5 w-2.5 rounded-full ${frame === index + 1 ? "bg-[#9c4a32]" : "bg-black/20"}`}
              />
            ))}
          </span>
        </figcaption>
      </figure>

      <div className="space-y-2">
        <h2 className="font-serif text-3xl leading-tight">{piece.name}</h2>
        <p className="text-lg">
          {formatBRL(piece.price)} · tam. {piece.size}
        </p>
        <p className="text-sm leading-relaxed text-[#5c534c]">{piece.measurements}</p>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          disabled={viewing <= 1}
          onClick={() => {
            setFollowing(false);
            setViewing((value) => Math.max(1, value - 1));
          }}
          className="h-11 flex-1 rounded-full border border-black/15 text-[#5c534c] disabled:opacity-40"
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
          className="h-11 flex-1 rounded-full border border-black/15 text-[#5c534c] disabled:opacity-40"
        >
          Próxima
        </button>
      </div>

      <section className="rounded-[28px] border border-black/10 bg-white p-5 shadow-sm">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#9c4a32]">{phaseLabel}</p>
            <p className="mt-1 font-serif text-4xl tabular-nums">
              {viewing === drop.currentPosition ? clock(left) : "—"}
            </p>
          </div>
          {me.standing === "reduced" ? (
            <p className="max-w-[11rem] text-right text-xs leading-snug text-[#5c534c]">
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
            className="mt-5 h-12 w-full rounded-full bg-[#9c4a32] font-medium text-white disabled:opacity-40"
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
              <p className="text-sm text-[#5c534c]">
                A palavra-chave é:{" "}
                <span className="font-serif text-3xl text-[#241c18]">{piece.keyword}</span>
              </p>
            ) : (
              <p className="text-sm text-[#5c534c]">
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
                className="h-12 min-w-0 w-full flex-1 rounded-full border border-black/10 px-4 outline-none ring-[#9c4a32] focus:ring-2 disabled:bg-[#f3eee8]"
              />
              <button
                type="submit"
                disabled={!disputeOpen || pending || !keyword.trim() || Boolean(myWaiting)}
                className="h-12 w-full shrink-0 rounded-full bg-[#9c4a32] px-6 font-medium text-white disabled:opacity-40 sm:w-auto"
              >
                {myWaiting ? "Na fila" : "Enviar"}
              </button>
            </div>
          </form>
        )}
        {error ? <p className="mt-3 text-sm text-[#9c4a32]">{error}</p> : null}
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
              className="h-10 flex-1 rounded-full bg-[#1f1a17] text-sm text-white"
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
  );
}

function QueueList({ queue }: { queue: QueueCard[] }) {
  return (
    <section>
      <h3 className="font-serif text-2xl">Fila</h3>
      {queue.length === 0 ? (
        <p className="mt-2 text-sm text-[#5c534c]">Ninguém entrou nesta peça ainda.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {queue.map((entry) => {
            const gray = entry.status === "withdrawn";
            const first = entry.rank === 1;
            return (
              <li
                key={entry.id}
                className={`flex items-center justify-between rounded-2xl border px-3 py-3 ${
                  first ? "border-[#9c4a32] bg-[#fff8f4]" : "border-black/10 bg-white"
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
                {first ? <span className="text-xs uppercase tracking-wide text-[#9c4a32]">1ª</span> : null}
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
  children,
}: {
  title: string;
  me?: Participant;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col justify-center gap-4 px-5 py-10">
      <div className="flex items-center justify-between">
        <p className="text-sm uppercase tracking-[0.2em]">Drop Brechó</p>
        {me ? (
          <form action={leaveDrop}>
            <button type="submit" className="text-sm underline">
              Sair
            </button>
          </form>
        ) : null}
      </div>
      <p className="text-[#5c534c]">{title}</p>
      {children}
    </main>
  );
}
