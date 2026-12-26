import { useState, type FormEvent } from 'react';

interface Props {
  author?: string;
  pending: boolean;
  submit: (value: string) => Promise<boolean>;
  cancel?: () => void;
}

export default function CommentInput({ author, pending, submit, cancel }: Props) {
  const [text, setText] = useState(author ? '@' + author + ' ' : '');

  async function post(event: FormEvent) {
    event.preventDefault();
    if (!pending && text.trim() && await submit(text.trim())) setText('');
  }

  return (
    <form onSubmit={post} className="space-y-2">
      <textarea className="input-field resize-y" aria-label={author ? 'Reply' : 'Public comment'}
        placeholder="Ask a question or leave a comment" rows={2} maxLength={500} required
        value={text} disabled={pending} onChange={event => setText(event.target.value)} />
      <div className="flex items-center flex-wrap gap-2">
        <span className="text-xs text-gray-500 mr-auto">{text.length}/500</span>
        {cancel && <button type="button" disabled={pending} onClick={cancel} className="btn-secondary btn-small">Cancel</button>}
        <button type="submit" className="btn-primary btn-small" disabled={pending || !text.trim()}>
          {pending ? 'Posting...' : author ? 'Post reply' : 'Post comment'}
        </button>
      </div>
    </form>
  );
}
