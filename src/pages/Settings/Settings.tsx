import React, { useEffect, useState } from "react";
import { Alert, Button, Card, Spinner } from "react-bootstrap";
import { LinkToken } from "../../interfaces/channels.interface";
import { useChannelsStore } from "../../stores/channels.store";

const secondsUntil = (deadline: number) =>
  Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const grouped = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;

export const Settings: React.FC = () => {
  const channels = useChannelsStore((state) => state.channels);
  const error = useChannelsStore((state) => state.error);
  const loadChannels = useChannelsStore((state) => state.loadChannels);
  const createLinkToken = useChannelsStore((state) => state.createLinkToken);
  const disconnect = useChannelsStore((state) => state.disconnect);
  const reset = useChannelsStore((state) => state.reset);

  // deadline is in device time, like the Date.now() it is compared with.
  const [token, setToken] = useState<(LinkToken & { deadline: number }) | null>(
    null
  );
  const [remaining, setRemaining] = useState(0);
  const [generating, setGenerating] = useState(false);

  const telegram = channels?.find((c) => c.channel === "TELEGRAM");

  // The link is completed in Telegram, so coming back here is the moment to ask
  // again. Phones do not reliably fire focus on return from another app, hence
  // visibilitychange too.
  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") loadChannels();
    };
    loadChannels();
    window.addEventListener("focus", loadChannels);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.removeEventListener("focus", loadChannels);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      reset();
    };
  }, [loadChannels, reset]);

  // A code that linked the chat is spent; disconnecting must not bring it back.
  useEffect(() => {
    if (telegram) setToken(null);
  }, [telegram]);

  // Recomputed from the clock on every tick: browsers slow timers down in
  // background tabs, so counting ticks would fall behind.
  useEffect(() => {
    if (!token) return;
    const tick = () => setRemaining(secondsUntil(token.deadline));
    const timer = window.setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, [token]);

  // Each new code deletes the earlier ones, so only one request at a time.
  const generate = async () => {
    setGenerating(true);
    // Counting from before the request means the screen never outlives the
    // code on the server.
    const sentAt = Date.now();
    const next = await createLinkToken();
    if (next) {
      const deadline = sentAt + next.expiresInSeconds * 1000;
      setRemaining(secondsUntil(deadline));
      setToken({ ...next, deadline });
    } else {
      setToken(null);
    }
    setGenerating(false);
  };

  const panel = () => {
    if (channels === null) {
      return error ? (
        <Button variant="outline-primary" onClick={() => loadChannels()}>
          Reintentar
        </Button>
      ) : (
        <Spinner animation="border" role="status" />
      );
    }

    if (telegram) {
      return (
        <>
          {/* Sin icono a propósito: Font Awesome se carga como JavaScript y
              reemplaza cada <i> por un <svg> fuera del control de React, así
              que un icono dentro de un bloque que se desmonta hace fallar
              removeChild y deja la página en blanco. */}
          <p className="text-success">Tu Telegram está conectado.</p>
          <Button
            variant="outline-danger"
            onClick={() => disconnect(telegram.id)}
          >
            Desconectar
          </Button>
        </>
      );
    }

    const expired = token !== null && remaining === 0;

    return (
      <>
        <p>Conecta tu Telegram para registrar gastos hablando con el bot.</p>
        {token && !expired ? (
          <>
            <a
              className="btn btn-primary"
              href={token.link}
              target="_blank"
              rel="noreferrer"
            >
              Abrir Telegram
            </a>
            <p className="mt-3 mb-1">¿No se abre? Escríbele al bot y manda:</p>
            <p>
              <code className="fs-5">/vincular {grouped(token.code)}</code>
            </p>
            {/* No duration from the server, no countdown: the code still works. */}
            {Number.isFinite(remaining) && (
              <p className="text-muted mb-0">Quedan {clock(remaining)}</p>
            )}
          </>
        ) : (
          <>
            {expired && <p className="text-muted">El código venció.</p>}
            <Button onClick={generate} disabled={generating}>
              {expired ? "Generar otro código" : "Conectar con Telegram"}
            </Button>
          </>
        )}
        <div className="mt-3">
          <Button variant="link" className="p-0" onClick={() => loadChannels()}>
            Comprobar de nuevo
          </Button>
        </div>
      </>
    );
  };

  return (
    <>
      <h1 className="mt-4">Ajustes</h1>
      <ol className="breadcrumb mb-4">
        <li className="breadcrumb-item active">Ajustes</li>
      </ol>

      {error && <Alert variant="danger">{error}</Alert>}

      <Card className="mb-4">
        <Card.Header>
          <Card.Title className="m-0 h6">
            <i className="fas fa-comment-dots me-2"></i>
            Telegram
          </Card.Title>
        </Card.Header>
        <Card.Body>{panel()}</Card.Body>
      </Card>
    </>
  );
};
