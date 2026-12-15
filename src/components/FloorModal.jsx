import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useProperty } from '../context/PropertyContext';
import api from '../api/axios';
import BedView from './BedView';
import TenantForm from './TenantForm';
import TenantDetailView from './TenantDetailView';
import pgHero from '../assets/pg-hero.svg';
import '../styles/floormodal.css';

// ── Screen zoom drill-down transition ───────────────────
// Going deeper (dir > 0): new screen zooms in from large, old shrinks away
// Going back  (dir < 0): new screen grows from small, old zooms out large
const screenVariants = {
  enter:  (dir) => ({ opacity: 0, scale: dir > 0 ? 1.08 : 0.92 }),
  center: { opacity: 1, scale: 1 },
  exit:   (dir) => ({ opacity: 0, scale: dir > 0 ? 0.92 : 1.08 }),
};

// ── Stagger parent (floors list / rooms rows) ───────────
const staggerList = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } },
};

// ── Floor row stagger item ──────────────────────────────
const floorItem = {
  hidden: { opacity: 0, y: 12 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
};

// ── Room card stagger item ──────────────────────────────
const roomItem = {
  hidden: { opacity: 0, scale: 0.93 },
  show:   { opacity: 1, scale: 1, transition: { duration: 0.2, ease: 'easeOut' } },
};

// ── Helpers ─────────────────────────────────────────────
function MiniRoomBed({ occupied, overdue }) {
  let cls = 'fm-mini-bed-empty';
  if (occupied) cls = overdue ? 'fm-mini-bed-overdue' : 'fm-mini-bed-paid';
  return (
    <div className={`fm-mini-bed ${cls}`}>
      {occupied && (
        <svg className="fm-mini-bed-tick" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="2.2">
          <polyline points="1.5,4 3,5.5 6.5,2" />
        </svg>
      )}
    </div>
  );
}

function RoomCard({ room, position, onClick }) {
  const isFullyOccupied = room.total_beds > 0 && room.occupied_beds === room.total_beds;
  const hasOccupied = room.occupied_beds > 0;

  let statusClass = 'fm-room-vacant';
  if (isFullyOccupied) statusClass = 'fm-room-occupied';
  else if (hasOccupied) statusClass = 'fm-room-partial';

  return (
    <div
      className={`fm-room ${statusClass} fm-room-clickable`}
      onClick={onClick}
      title={`Room ${room.room_no} — click to view beds`}
    >
      {position === 'top' && <div className="fm-room-door" />}

      <span className="fm-room-num">Room {room.room_no}</span>

      <div className="fm-room-beds">
        {room.beds.length === 0
          ? <span className="fm-room-no-beds">No beds</span>
          : room.beds.map((bed, i) => (
              <MiniRoomBed key={bed.bed_id ?? i} occupied={bed.status} overdue={bed.overdue ?? false} />
            ))
        }
      </div>

      <span className="fm-room-badge">
        {room.occupied_beds}/{room.total_beds} occupied
      </span>

      {position === 'bottom' && <div className="fm-room-door" />}
    </div>
  );
}

// ── Main component ───────────────────────────────────────
export default function FloorModal({ isOpen, onClose, pgName, initialFloorId = null, initialRoomId = null, onTenantAdded }) {
  const { pgSummary, pgSummaryLoading } = useProperty();
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [floorDetails, setFloorDetails] = useState(null);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [selectedBed, setSelectedBed] = useState(null);
  const [replacePrefill, setReplacePrefill] = useState(null);
  const [direction, setDirection] = useState(1); // +1 deeper, -1 back

  useEffect(() => {
    if (!isOpen) {
      setSelectedFloor(null);
      setFloorDetails(null);
      setSelectedRoom(null);
      setSelectedBed(null);
      return;
    }
    if (initialFloorId && initialRoomId && pgSummary) {
      const floor = pgSummary.find(f => f.floor_id === initialFloorId) ?? null;
      if (!floor) return;
      setSelectedFloor(floor);
      setRoomsLoading(true);
      api.get(`/floor/${initialFloorId}/details`)
        .then(res => {
          const details = res.data.details ?? null;
          setFloorDetails(details);
          setSelectedRoom(details?.rooms?.find(r => r.room_id === initialRoomId) ?? null);
        })
        .catch(() => setFloorDetails(null))
        .finally(() => setRoomsLoading(false));
    }
  }, [isOpen, initialFloorId, initialRoomId, pgSummary]);

  // ── Navigation handlers (all set direction) ─────────
  function handleFloorClick(floor) {
    setDirection(1);
    setSelectedFloor(floor);
    setRoomsLoading(true);
    setFloorDetails(null);
    setSelectedRoom(null);
    api.get(`/floor/${floor.floor_id}/details`)
      .then(res => setFloorDetails(res.data.details ?? null))
      .catch(() => setFloorDetails(null))
      .finally(() => setRoomsLoading(false));
  }

  function handleRoomClick(room) {
    setDirection(1);
    setSelectedRoom(room);
  }

  function handleBedOpen(bed) {
    setDirection(1);
    setSelectedBed(bed);
  }

  function handleBedView(bed, tenant) {
    setDirection(1);
    setSelectedBed({ ...bed, tenant });
  }

  function handleBack() {
    setDirection(-1);
    if (selectedBed)  { setSelectedBed(null);  return; }
    if (selectedRoom) { setSelectedRoom(null); return; }
    setSelectedFloor(null);
    setFloorDetails(null);
  }

  function handleRoomUpdate(newDetails, updatedRoom) {
    setFloorDetails(newDetails);
    setSelectedRoom(updatedRoom);
  }

  function handleTenantAdded(newDetails, updatedRoom) {
    setDirection(-1);
    setFloorDetails(newDetails);
    setSelectedRoom(updatedRoom);
    setSelectedBed(null);
    onTenantAdded?.();
  }

  function handleReplaceTenant(newDetails, updatedRoom, emptyBed, prefill) {
    setDirection(1);
    setFloorDetails(newDetails);
    setSelectedRoom(updatedRoom);
    setReplacePrefill(prefill ?? null);
    setSelectedBed(emptyBed);
  }

  const floors = pgSummary ?? [];
  const sortedFloors = [...floors].sort((a, b) => b.floor_no - a.floor_no);
  const rooms = floorDetails?.rooms ?? [];
  const half = Math.ceil(rooms.length / 2);
  const topRooms = rooms.slice(0, half);
  const bottomRooms = rooms.slice(half);

  // Key drives AnimatePresence — changes on each navigation step
  const screenKey = selectedBed
    ? `bed-${selectedBed.bed_id ?? 'new'}`
    : selectedRoom
      ? `room-${selectedRoom.room_id}`
      : selectedFloor
        ? `floor-${selectedFloor.floor_id}`
        : 'building';

  let title, subtitle;
  if (selectedBed) {
    if (selectedBed.status) {
      title = selectedBed.tenant?.name ?? `Bed ${selectedBed.bed_no}`;
      subtitle = 'Tenant Details';
    } else {
      title = `Bed ${selectedBed.bed_no}`;
      subtitle = 'Add New Tenant';
    }
  } else if (selectedRoom) {
    title = `Room ${selectedRoom.room_no}`;
    subtitle = `${selectedRoom.occupied_beds}/${selectedRoom.total_beds} beds occupied`;
  } else if (selectedFloor) {
    title = selectedFloor.floor_no === 1 ? 'Ground Floor' : `Floor ${selectedFloor.floor_no}`;
    subtitle = `${rooms.length} room${rooms.length !== 1 ? 's' : ''} on this floor`;
  } else {
    title = pgName || 'My PG';
    subtitle = `${floors.length} floor${floors.length !== 1 ? 's' : ''}`;
  }

  if (!isOpen) return null;

  return (
    <motion.div
      key="fm"
      className="fm-fullscreen"
      layoutId="building-hero"
      transition={{ type: 'spring', duration: 0.45, bounce: 0.08 }}
    >
      {/* Building image fades out as we "enter" */}
      <motion.div
        className="fm-entry-bg"
        style={{ backgroundImage: `url(${pgHero})` }}
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.28, delay: 0.18 }}
      />

      {/* Floor content fades in after the layout animation lands */}
      <motion.div
        className="fm-content"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.2 }}
      >

        {/* ── Header ── */}
        <div className="fm-header">
          <div className="fm-header-left">
            {(selectedFloor || selectedRoom) && (
              <button className="fm-back-btn" onClick={handleBack}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M19 12H5M12 5l-7 7 7 7" />
                </svg>
                {selectedBed ? 'Beds' : selectedRoom ? 'Rooms' : 'Floors'}
              </button>
            )}
          </div>

          <div className="fm-header-center">
            <h2 className="fm-title">{title}</h2>
            <p className="fm-subtitle">{subtitle}</p>
          </div>

          <div className="fm-header-right">
            <button className="fm-close-btn" onClick={onClose} aria-label="Close">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* ── Body ── */}
        <div className="fm-body">

          {pgSummaryLoading && (
            <div className="fm-loading">
              <div className="fm-spinner" />
              <span>Loading floors…</span>
            </div>
          )}

          {!pgSummaryLoading && (
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.div
                key={screenKey}
                custom={direction}
                variants={screenVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
              >

                {/* ── BUILDING (floor stack) ── */}
                {!selectedFloor && (
                  <div className="fm-building">
                    <div className="fm-roof-wrap">
                      <svg className="fm-roof-svg" viewBox="0 -20 400 92" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
                        <defs>
                          <linearGradient id="fm-roof-grad" x1="200" y1="-20" x2="200" y2="72" gradientUnits="userSpaceOnUse">
                            <stop offset="0%"   stopColor="#818cf8" />
                            <stop offset="100%" stopColor="#3730a3" />
                          </linearGradient>
                          <clipPath id="fm-lc">
                            <polygon points="0,70 200,8 200,70" />
                          </clipPath>
                          <clipPath id="fm-rc">
                            <polygon points="200,8 400,70 200,70" />
                          </clipPath>
                        </defs>

                        {/* Main roof triangle — corners touch the full width */}
                        <polygon points="0,70 200,8 400,70" fill="url(#fm-roof-grad)" />

                        {/* Left face — slightly lighter */}
                        <polygon points="0,70 200,8 200,70" fill="white" opacity="0.08" />

                        {/* Tile rows — left slope */}
                        <g clipPath="url(#fm-lc)">
                          <line x1="-5" y1="24" x2="210" y2="24" stroke="white" strokeWidth="1.4" opacity="0.22" />
                          <line x1="-5" y1="36" x2="210" y2="36" stroke="white" strokeWidth="1.4" opacity="0.22" />
                          <line x1="-5" y1="48" x2="210" y2="48" stroke="white" strokeWidth="1.4" opacity="0.22" />
                          <line x1="-5" y1="60" x2="210" y2="60" stroke="white" strokeWidth="1.4" opacity="0.22" />
                        </g>

                        {/* Tile rows — right slope */}
                        <g clipPath="url(#fm-rc)">
                          <line x1="190" y1="24" x2="405" y2="24" stroke="white" strokeWidth="1.4" opacity="0.22" />
                          <line x1="190" y1="36" x2="405" y2="36" stroke="white" strokeWidth="1.4" opacity="0.22" />
                          <line x1="190" y1="48" x2="405" y2="48" stroke="white" strokeWidth="1.4" opacity="0.22" />
                          <line x1="190" y1="60" x2="405" y2="60" stroke="white" strokeWidth="1.4" opacity="0.22" />
                        </g>

                        {/* Slope ridge edges */}
                        <line x1="0"   y1="70" x2="200" y2="8" stroke="#c7d2fe" strokeWidth="1.6" opacity="0.5" />
                        <line x1="400" y1="70" x2="200" y2="8" stroke="#c7d2fe" strokeWidth="1.6" opacity="0.5" />

                        {/* Chimney — twin pots on left slope */}
                        <rect x="81" y="-8"  width="7"  height="14" rx="2"   fill="#374155" />
                        <rect x="93" y="-8"  width="7"  height="14" rx="2"   fill="#374155" />
                        <rect x="79" y="-10" width="9"  height="5"  rx="1.5" fill="#4b5563" />
                        <rect x="91" y="-10" width="9"  height="5"  rx="1.5" fill="#4b5563" />
                        <rect x="76" y="4"   width="30" height="6"  rx="2"   fill="#475569" />
                        <rect x="80" y="8"   width="22" height="30" rx="2"   fill="#374155" />

                        {/* Cornice / eave bar */}
                        <rect x="0" y="66" width="400" height="6"   rx="1" fill="#2e2a7a" />
                        <rect x="0" y="66" width="400" height="2.5"       fill="white"  opacity="0.1" />

                        {/* Circular oculus window in gable */}
                        <circle cx="200" cy="46" r="12"  fill="#1e293b" stroke="#818cf8" strokeWidth="2" />
                        <circle cx="200" cy="46" r="7.5" fill="#0f172a" />
                        <circle cx="200" cy="46" r="4.5" fill="#312e81" opacity="0.75" />
                        <line x1="200" y1="35" x2="200" y2="57" stroke="#818cf8" strokeWidth="1.3" opacity="0.65" />
                        <line x1="189" y1="46" x2="211" y2="46" stroke="#818cf8" strokeWidth="1.3" opacity="0.65" />

                        {/* Ridge cap */}
                        <rect x="191" y="6" width="18" height="5" rx="2.5" fill="#1e1b4b" />

                        {/* Flag pole */}
                        <rect x="198.5" y="-17" width="3" height="27" rx="1.5" fill="#334155" />

                        {/* Triangular PG pennant */}
                        <path d="M201.5,-16 L228,-9 L201.5,-2 Z" fill="#f97316" />
                        <path d="M201.5,-16 L228,-9 L218,-9 L201.5,-14 Z" fill="white" opacity="0.18" />
                        <text x="206" y="-6" fill="white" fontSize="7" fontWeight="800" fontFamily="system-ui,Arial,sans-serif" letterSpacing="0.4">PG</text>

                        {/* Pole finial */}
                        <circle cx="200" cy="-18" r="3.5" fill="#f97316" />
                      </svg>
                    </div>

                    {floors.length === 0 && (
                      <div className="fm-empty">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <rect x="3" y="3" width="18" height="18" rx="2" />
                          <path d="M3 9h18M9 21V9" />
                        </svg>
                        <p>No floors configured yet.</p>
                        <span>Go to Profile &rarr; Property to set up floors.</span>
                      </div>
                    )}

                    {/* Staggered floor rows */}
                    <motion.div
                      className="fm-floors-stack"
                      variants={staggerList}
                      initial="hidden"
                      animate="show"
                    >
                      {sortedFloors.map((floor, idx) => {
                        const isGround = floor.floor_no === 1;
                        return (
                          <motion.button
                            key={floor.floor_id ?? idx}
                            className={`fm-floor-row${isGround ? ' fm-floor-ground' : ''}`}
                            onClick={() => handleFloorClick(floor)}
                            variants={floorItem}
                            whileTap={{ scale: 0.98 }}
                          >
                            <div className="fm-floor-badge">
                              {isGround ? 'GF' : `F${floor.floor_no}`}
                            </div>
                            <div className="fm-floor-info">
                              <span className="fm-floor-name">
                                {isGround ? 'Ground Floor' : `Floor ${floor.floor_no}`}
                              </span>
                              <div className="fm-floor-windows">
                                {[0, 1, 2, 3].map(w => <div key={w} className="fm-mini-win" />)}
                              </div>
                            </div>
                            <div className="fm-floor-right">
                              <span className="fm-floor-count">{floor.room_count ?? 0} rooms</span>
                              <span className="fm-floor-count">
                                {floor.occupied_beds ?? 0}/{floor.total_beds ?? 0} beds
                              </span>
                              <svg className="fm-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <path d="M9 18l6-6-6-6" />
                              </svg>
                            </div>
                          </motion.button>
                        );
                      })}
                    </motion.div>

                    {floors.length > 0 && <div className="fm-foundation" />}
                  </div>
                )}

                {/* ── ROOMS LOADING ── */}
                {selectedFloor && roomsLoading && (
                  <div className="fm-loading">
                    <div className="fm-spinner" />
                    <span>Loading rooms…</span>
                  </div>
                )}

                {/* ── TENANT DETAIL (occupied bed) ── */}
                {selectedFloor && !roomsLoading && selectedRoom && selectedBed?.status === true && (
                  <TenantDetailView
                    bed={selectedBed}
                    floorId={selectedFloor.floor_id}
                    roomId={selectedRoom.room_id}
                    onSuccess={handleTenantAdded}
                    onCancel={() => { setDirection(-1); setSelectedBed(null); }}
                    onReplaceTenant={handleReplaceTenant}
                  />
                )}

                {/* ── TENANT FORM (empty bed) ── */}
                {selectedFloor && !roomsLoading && selectedRoom && selectedBed?.status === false && (
                  <TenantForm
                    bed={selectedBed}
                    floorId={selectedFloor.floor_id}
                    roomId={selectedRoom.room_id}
                    prefill={replacePrefill}
                    onSuccess={(details, room) => { setReplacePrefill(null); handleTenantAdded(details, room); }}
                    onCancel={() => { setDirection(-1); setReplacePrefill(null); setSelectedBed(null); }}
                  />
                )}

                {/* ── BED VIEW ── */}
                {selectedFloor && !roomsLoading && selectedRoom && !selectedBed && (
                  <BedView
                    room={selectedRoom}
                    floorId={selectedFloor.floor_id}
                    onRoomUpdate={handleRoomUpdate}
                    onAddTenant={handleBedOpen}
                    onViewTenant={handleBedView}
                  />
                )}

                {/* ── ROOM PLAN ── */}
                {selectedFloor && !roomsLoading && !selectedRoom && (
                  <div className="fm-room-plan">
                    {rooms.length === 0 ? (
                      <div className="fm-empty">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <rect x="3" y="3" width="18" height="18" rx="2" />
                        </svg>
                        <p>No rooms on this floor yet.</p>
                      </div>
                    ) : (
                      <>
                        <div className="fm-side-label">
                          <span className="fm-side-badge">Side A</span>
                        </div>

                        <div className="fm-plan-scroll">
                          {/* Staggered top rooms */}
                          <motion.div
                            className="fm-rooms-row fm-rooms-top"
                            variants={staggerList}
                            initial="hidden"
                            animate="show"
                          >
                            {topRooms.map((room, idx) => (
                              <motion.div
                                key={room.room_id ?? idx}
                                variants={roomItem}
                                whileTap={{ scale: 0.96 }}
                                style={{ flexShrink: 0 }}
                              >
                                <RoomCard room={room} position="top" onClick={() => handleRoomClick(room)} />
                              </motion.div>
                            ))}
                            {topRooms.length < bottomRooms.length &&
                              Array.from({ length: bottomRooms.length - topRooms.length }).map((_, i) => (
                                <div key={`ph-${i}`} className="fm-room fm-room-placeholder" />
                              ))
                            }
                          </motion.div>

                          <div className="fm-corridor">
                            <div className="fm-corridor-line" />
                            <span className="fm-corridor-label">CORRIDOR</span>
                            <div className="fm-corridor-line" />
                          </div>

                          {/* Staggered bottom rooms */}
                          <motion.div
                            className="fm-rooms-row fm-rooms-bottom"
                            variants={staggerList}
                            initial="hidden"
                            animate="show"
                          >
                            {bottomRooms.map((room, idx) => (
                              <motion.div
                                key={room.room_id ?? idx}
                                variants={roomItem}
                                whileTap={{ scale: 0.96 }}
                                style={{ flexShrink: 0 }}
                              >
                                <RoomCard room={room} position="bottom" onClick={() => handleRoomClick(room)} />
                              </motion.div>
                            ))}
                            {bottomRooms.length < topRooms.length &&
                              Array.from({ length: topRooms.length - bottomRooms.length }).map((_, i) => (
                                <div key={`ph2-${i}`} className="fm-room fm-room-placeholder" />
                              ))
                            }
                          </motion.div>
                        </div>

                        <div className="fm-side-label">
                          <span className="fm-side-badge">Side B</span>
                        </div>

                        <div className="fm-legend">
                          <div className="fm-legend-item">
                            <div className="fm-legend-dot fm-legend-paid" />
                            <span>Paid</span>
                          </div>
                          <div className="fm-legend-item">
                            <div className="fm-legend-dot fm-legend-overdue" />
                            <span>Overdue</span>
                          </div>
                          <div className="fm-legend-item">
                            <div className="fm-legend-dot fm-legend-vacant" />
                            <span>Vacant</span>
                          </div>
                          <div className="fm-legend-item fm-legend-hint">
                            <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" style={{ width: 11, height: 11 }}>
                              <circle cx="7" cy="7" r="6" /><path d="M7 6v4M7 4.5v.5" />
                            </svg>
                            <span>Tap room for beds</span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

              </motion.div>
            </AnimatePresence>
            )}

          </div>

        </motion.div>
      </motion.div>
  );
}
