import React, { useEffect, useState } from "react";
import { Alert, Button, Card, Spinner } from "react-bootstrap";
import { LinkToken } from "../../interfaces/channels.interface";
import { useChannelsStore } from "../../stores/channels.store";

const secondsUntil = (date: string) =>
  Math.max(0, Math.ceil((Date.parse(date) - Date.now()) / 1000));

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

  const [token, setToken] = useState<LinkToken | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [generating, setGenerating] = useState(false);

  const telegram = channels?.find((c) => c.channel === "TELEGRAM");

  // The link is completed in Telegram, so coming back to this window is the
  // moment to ask again.
  useEffect(() => {
    loadChannels();
    window.addEventListener("focus", loadChannels);
    return () => {
      window.removeEventListener("focus", loadChannels);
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
    const tick = () => setRemaining(secondsUntil(token.expiresAt));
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
    const next = await createLinkToken();
    if (next) setRemaining(secondsUntil(next.expiresAt));
    setToken(next);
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
          <p className="text-success">
            <i className="fas fa-circle-check me-2"></i>
            Tu Telegram está conectado.
          </p>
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
              <i className="fas fa-paper-plane me-2"></i>
              Abrir Telegram
            </a>
            <p className="mt-3 mb-1">¿No se abre? Escríbele al bot y manda:</p>
            <p>
              <code className="fs-5">/vincular {grouped(token.code)}</code>
            </p>
            <p className="text-muted mb-0">Quedan {clock(remaining)}</p>
          </>
        ) : (
          <>
            {expired && <p className="text-muted">El código venció.</p>}
            <Button onClick={generate} disabled={generating}>
              {expired ? "Generar otro código" : "Conectar con Telegram"}
            </Button>
          </>
        )}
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
