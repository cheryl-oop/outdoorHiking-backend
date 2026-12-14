import { useRef, useState, type DragEvent } from "react";
import { Link } from "react-router";
import type { Zone } from "../../types/Zone";
import { errorText, reorderZones } from "../../api/zones";
import { ZoneEditor } from "./ZoneEditor";

type Props = {
  zones: Zone[];
  /** Soundwork whose zone is being edited, or null for the list. */
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  reload: () => Promise<void>;
  /** Soundwork highlighted on the map and in the list. */
  hoveredId: string | null;
  setHoveredId: (id: string | null) => void;
};

/** Returns a copy of `list` with the zone `id` moved to `index`. */
function moveZone(list: Zone[], id: string, index: number): Zone[] {
  const from = list.findIndex((z) => z.id === id);
  if (from === -1 || from === index) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(index, 0, moved);
  return next;
}

const sameOrder = (a: Zone[], b: Zone[]) =>
  a.length === b.length && a.every((z, i) => z.id === b[i].id);

/**
 * All soundworks in priority order. Drag a row to change its priority (saved
 * on drop); click a row to draw or edit its zone.
 */
export function ZonesPanel({
  zones,
  editingId,
  setEditingId,
  reload,
  hoveredId,
  setHoveredId,
}: Props) {
  const [dragId, setDragId] = useState<string | null>(null);
  /** Order shown while dragging / saving; null = use `zones` as-is. */
  const [pending, setPending] = useState<Zone[] | null>(null);
  const [error, setError] = useState("");
  const dropped = useRef(false);

  const editing = editingId ? zones.find((z) => z.id === editingId) : undefined;
  if (editing) {
    return (
      <ZoneEditor
        key={editing.id}
        zone={editing}
        onClose={() => setEditingId(null)}
        onSaved={async () => {
          await reload();
          setEditingId(null);
        }}
      />
    );
  }

  const list = pending ?? zones;

  function onDragStart(e: DragEvent, id: string) {
    setDragId(id);
    setError("");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id); // Firefox needs data to start a drag
  }

  function onDragOver(e: DragEvent, index: number) {
    if (dragId === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const next = moveZone(list, dragId, index);
    if (next !== list) setPending(next); // rows shift live while dragging
  }

  /** Dropped on the list: save the new order (fires before dragend). */
  async function onDrop(e: DragEvent) {
    e.preventDefault();
    dropped.current = true;
    const order = pending;
    if (!order || sameOrder(order, zones)) return setPending(null);
    try {
      await reorderZones(order.map((z) => z.id));
      await reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setPending(null);
    }
  }

  /** Drag finished. Without a drop (Esc, released outside the list) the order snaps back. */
  function onDragEnd() {
    setDragId(null);
    if (!dropped.current) setPending(null);
    dropped.current = false;
  }

  return (
    <div className="zm-stack">
      {zones.length === 0 && (
        <p className="zm-muted">
          No soundworks yet. <Link to="/soundworks/add">Add a soundwork</Link>{" "}
          first, then draw its zone here.
        </p>
      )}
      {error && <p className="error">{error}</p>}
      <ul className="zm-list">
        {list.map((zone, i) => (
          <li
            key={zone.id}
            draggable={list.length > 1}
            onDragStart={(e) => onDragStart(e, zone.id)}
            onDragOver={(e) => onDragOver(e, i)}
            onDrop={onDrop}
            onDragEnd={onDragEnd}
            onMouseEnter={() => setHoveredId(zone.id)}
            onMouseLeave={() => setHoveredId(null)}
            className={[
              "zm-zone-row",
              zone.id === dragId ? "dragging" : "",
              zone.id === hoveredId ? "hovered" : "",
            ].join(" ")}
          >
            {list.length > 1 && (
              <span className="zm-drag-handle" title="Drag to change priority">
                ⠿
              </span>
            )}
            <button
              className="zm-list-item"
              onClick={() => setEditingId(zone.id)}
            >
              <span className="zm-list-title">
                <span className="zm-dot" style={{ background: zone.color }} />
                {zone.sound_number}. {zone.title}
              </span>
              <span className="zm-muted zm-small">
                {zone.area ? "Zone drawn" : "No zone yet: click to draw"} ·{" "}
                {Math.round(zone.radius_m)} m
              </span>
            </button>
            {list.length > 1 && <span className="zm-priority">#{i + 1}</span>}
          </li>
        ))}
      </ul>
      {zones.length > 1 && (
        <p className="zm-muted zm-small">
          Drag to set the priority: when radii overlap, the soundwork higher in
          the list plays.
        </p>
      )}
      <p className="zm-muted zm-small">
        Tip: click a zone or landmark on the map to edit it.
      </p>
    </div>
  );
}
