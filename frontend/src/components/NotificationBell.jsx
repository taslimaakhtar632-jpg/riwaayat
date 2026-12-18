import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationsApi } from '../api/extra';

function BellIcon(p) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...p}>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  );
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const load = useCallback(() => {
    notificationsApi.list()
      .then(({ items, unread }) => { setItems(items); setUnread(unread); })
      .catch(() => {});
  }, []);

  // Initial load + poll every 30s for near-real-time alerts.
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  async function openPanel() {
    setOpen(o => !o);
    if (!open && unread > 0) {
      await notificationsApi.markAllRead();
      setUnread(0);
      setItems(items.map(i => ({ ...i, is_read: 1 })));
    }
  }

  function go(n) {
    setOpen(false);
    if (n.link) navigate(n.link);
  }

  return (
    <div className="notif-wrap" ref={ref}>
      <button className="icon-btn" onClick={openPanel} aria-label="Notifications">
        <BellIcon />
        <span className="lbl">Alerts</span>
        {unread > 0 && <span className="count">{unread}</span>}
      </button>

      {open && (
        <div className="notif-drop">
          <div className="notif-head">Notifications</div>
          {items.length === 0 ? (
            <div className="notif-empty">No notifications yet.</div>
          ) : (
            items.map((n) => (
              <button key={n.id} className={`notif-item ${n.is_read ? '' : 'unread'}`} onClick={() => go(n)}>
                <span className={`notif-dot ${n.type}`} />
                <div>
                  <strong>{n.title}</strong>
                  {n.body && <p>{n.body}</p>}
                  <small>{new Date(n.created_at).toLocaleString()}</small>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
