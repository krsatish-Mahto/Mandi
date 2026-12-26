import { useState, type FormEvent } from 'react';

interface Props {
  send: (content: string) => Promise<boolean>;
  sending: boolean;
  error: string;
}

export default function MessageInput({ send, sending, error }: Props) {
  const [text, setText] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!sending && text.trim() && await send(text.trim())) setText('');
  }
  return (
    <form onSubmit={submit} className="p-3 border-t border-gray-200 bg-white">
      {error && <p role="alert" className="form-error mb-2">{error}</p>}
      <div className="flex gap-2">
        <input aria-label="Message" className="input-field flex-1 min-w-0" placeholder="Type your message"
          value={text} maxLength={2000} disabled={sending} onChange={event => setText(event.target.value)} />
        <button type="submit" className="btn-primary shrink-0" disabled={sending || !text.trim()}>
          {sending ? 'Sending...' : 'Send'}
        </button>
      </div>
    </form>
  );
}
