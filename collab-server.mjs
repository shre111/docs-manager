// Minimal standalone Yjs WebSocket server (sync + awareness).
// Real-time transport for collaborative editing; document content is also
// persisted to Postgres by the client (this server keeps live state in memory).
import { WebSocketServer } from "ws";
import * as Y from "yjs";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";

const PORT = Number(process.env.COLLAB_PORT || 1234);
const PING_TIMEOUT = 30000;
const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;
const WS_OPEN = 1;

const docs = new Map();

class SharedDoc extends Y.Doc {
  constructor(name) {
    super({ gc: true });
    this.name = name;
    this.conns = new Map();
    this.awareness = new awarenessProtocol.Awareness(this);
    this.awareness.setLocalState(null);

    this.awareness.on("update", ({ added, updated, removed }, origin) => {
      const changed = added.concat(updated, removed);
      if (origin !== null) {
        const controlled = this.conns.get(origin);
        if (controlled) {
          added.forEach((id) => controlled.add(id));
          removed.forEach((id) => controlled.delete(id));
        }
      }
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(enc, awarenessProtocol.encodeAwarenessUpdate(this.awareness, changed));
      const buf = encoding.toUint8Array(enc);
      this.conns.forEach((_, conn) => send(this, conn, buf));
    });

    this.on("update", (update, _origin, doc) => {
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MESSAGE_SYNC);
      syncProtocol.writeUpdate(enc, update);
      const buf = encoding.toUint8Array(enc);
      doc.conns.forEach((_, conn) => send(doc, conn, buf));
    });
  }
}

function getDoc(name) {
  let doc = docs.get(name);
  if (!doc) {
    doc = new SharedDoc(name);
    docs.set(name, doc);
  }
  return doc;
}

function send(doc, conn, message) {
  if (conn.readyState !== WS_OPEN) {
    closeConn(doc, conn);
    return;
  }
  try {
    conn.send(message, (err) => err && closeConn(doc, conn));
  } catch {
    closeConn(doc, conn);
  }
}

function closeConn(doc, conn) {
  const controlled = doc.conns.get(conn);
  if (controlled) {
    doc.conns.delete(conn);
    awarenessProtocol.removeAwarenessStates(doc.awareness, Array.from(controlled), null);
    if (doc.conns.size === 0) {
      docs.delete(doc.name);
      doc.destroy();
    }
  }
  try {
    conn.close();
  } catch {
    /* already closed */
  }
}

function onMessage(conn, doc, data) {
  try {
    const decoder = decoding.createDecoder(new Uint8Array(data));
    const type = decoding.readVarUint(decoder);
    if (type === MESSAGE_SYNC) {
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MESSAGE_SYNC);
      syncProtocol.readSyncMessage(decoder, enc, doc, conn);
      if (encoding.length(enc) > 1) send(doc, conn, encoding.toUint8Array(enc));
    } else if (type === MESSAGE_AWARENESS) {
      awarenessProtocol.applyAwarenessUpdate(doc.awareness, decoding.readVarUint8Array(decoder), conn);
    }
  } catch (err) {
    console.error("[collab] message error:", err);
  }
}

const wss = new WebSocketServer({ port: PORT });

wss.on("connection", (conn, req) => {
  conn.binaryType = "arraybuffer";
  const room = new URL(req.url, "http://localhost").pathname.slice(1) || "default";
  const doc = getDoc(room);
  doc.conns.set(conn, new Set());

  conn.on("message", (data) => onMessage(conn, doc, data));

  let alive = true;
  const ping = setInterval(() => {
    if (!alive) {
      closeConn(doc, conn);
      clearInterval(ping);
      return;
    }
    alive = false;
    try {
      conn.ping();
    } catch {
      closeConn(doc, conn);
      clearInterval(ping);
    }
  }, PING_TIMEOUT);
  conn.on("pong", () => (alive = true));
  conn.on("close", () => {
    closeConn(doc, conn);
    clearInterval(ping);
  });

  // sync step 1
  const enc = encoding.createEncoder();
  encoding.writeVarUint(enc, MESSAGE_SYNC);
  syncProtocol.writeSyncStep1(enc, doc);
  send(doc, conn, encoding.toUint8Array(enc));

  // send current awareness
  const states = doc.awareness.getStates();
  if (states.size > 0) {
    const aenc = encoding.createEncoder();
    encoding.writeVarUint(aenc, MESSAGE_AWARENESS);
    encoding.writeVarUint8Array(
      aenc,
      awarenessProtocol.encodeAwarenessUpdate(doc.awareness, Array.from(states.keys())),
    );
    send(doc, conn, encoding.toUint8Array(aenc));
  }
});

console.log(`[collab] Yjs WebSocket server listening on ws://localhost:${PORT}`);
