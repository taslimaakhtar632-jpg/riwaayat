import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { messagesApi } from '../api/extra';
import { useAuth } from '../context/AuthContext';

export default function Messages() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const bodyRef = useRef(null);

  const loadConversations = useCallback(() => {
    messagesApi.conversations().then(d => setConversations(d.conversations || [])).catch(() => {});
  }, []);

  useEffect(() => {
    loadConversations();
    const timer = setInterval(loadConversations, 15000);
    return () => clearInterval(timer);
  }, [loadConversations]);

  const loadThread = useCallback((cid) => {
    messagesApi.thread(cid).then(d => {
      setThread(d.conversation);
      setMessages(d.messages || []);
      setTimeout(() => bodyRef.current?.scrollTo(0, bodyRef.current.scrollHeight), 50);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return undefined;
    loadThread(id);
    const timer = setInterval(() => loadThread(id), 5000);
    return () => clearInterval(timer);
  }, [id, loadThread]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim() || !thread) return;
    const { message } = await messagesApi.send(thread.id, text.trim());
    setMessages(m => [...m, message]);
    setText('');
    loadConversations();
    setTimeout(() => bodyRef.current?.scrollTo(0, bodyRef.current.scrollHeight), 50);
  }

  const isMine = (m) => m.sender_id === user?.id;
  const otherName = (c) => c.vendor_name || c.customer_name || 'Conversation';

  return (
    <div className="container">
      <div className="section-head" style={{ paddingTop: 32 }}>
        <div><p className="eyebrow">Support</p><h2>Messages</h2></div>
      </div>

      <div className="msg-layout">
        <div className="conv-list">
          {conversations.length === 0 ? (
            <div className="notif-empty">No conversations yet. Start one from a product page.</div>
          ) : conversations.map(c => (
            <button
              key={c.id}
              className={`conv-item ${thread?.id === c.id ? 'active' : ''}`}
              onClick={() => navigate(`/messages/${c.id}`)}
            >
              <strong>
                {otherName(c)}
                {c.unread > 0 && <span className="conv-badge">{c.unread}</span>}
              </strong>
              {c.product_name && <p style={{ color: 'var(--accent)' }}>{c.product_name}</p>}
              <p>{c.last_body || 'No messages yet'}</p>
            </button>
          ))}
        </div>

        {thread ? (
          <div className="chat">
            <div className="chat-head">
              {otherName(thread)}
              {thread.subject && <span className="muted" style={{ fontWeight: 400 }}> · {thread.subject}</span>}
            </div>
            <div className="chat-body" ref={bodyRef}>
              {messages.map(m => (
                <div key={m.id} className={`bubble ${isMine(m) ? 'me' : 'them'}`}>
                  {m.body}
                  <small>{m.sender_name} · {new Date(m.created_at).toLocaleString()}</small>
                </div>
              ))}
              {messages.length === 0 && <div className="chat-empty">Say hello 👋</div>}
            </div>
            <form className="chat-input" onSubmit={send}>
              <input placeholder="Type a message…" value={text} onChange={e => setText(e.target.value)} />
              <button className="btn btn-primary" type="submit">Send</button>
            </form>
          </div>
        ) : (
          <div className="chat"><div className="chat-empty">Select a conversation to view messages.</div></div>
        )}
      </div>
    </div>
  );
}
