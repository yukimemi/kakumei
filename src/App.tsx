import { useEffect, useState, useSyncExternalStore } from "react";
import { RoomClient } from "./net/roomClient.ts";
import { Home } from "./ui/Home.tsx";
import { Room } from "./ui/Room.tsx";

const invitedTo = () => /^\/r\/(\d{4})$/.exec(location.pathname)?.[1] ?? null;

export default function App() {
  const [client, setClient] = useState<RoomClient | null>(null);
  if (!client) return <Home invited={invitedTo()} reason={null} onEnter={(code) => setClient(enter(code))} />;
  return <Session key={client.code} client={client} onEnter={(code) => setClient(enter(code))} />;
}

function enter(code: string) {
  // Reloading, or sharing the address bar, leads back to the same room.
  history.replaceState(null, "", `/r/${code}`);
  return new RoomClient(code);
}

function Session({ client, onEnter }: { client: RoomClient; onEnter: (code: string) => void }) {
  const { status, reason } = useSyncExternalStore(client.subscribe, client.getSnapshot);
  useEffect(() => {
    client.open();
    return () => client.close();
  }, [client]);
  if (status === "closed" && reason) return <Home invited={null} reason={reason} onEnter={onEnter} />;
  return <Room client={client} />;
}
