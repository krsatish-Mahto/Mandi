import { useToast } from '../../hooks/useToast';
import { useEffect, useState } from 'react';
import { commentService } from '../../services/commentService';
import { authErrorMessage } from '../../services/authService';

interface Props {
  id: string;
  count: number;
  active: boolean;
  owner: boolean;
}

export default function EngagementButtons({ id, count, active, owner }: Props) {
  const toast = useToast();
  const [liked, setLiked] = useState(false);
  const [interest, setInterest] = useState<{ count: number; interested: boolean }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    commentService.interest(id, controller.signal).then(setInterest).catch(() => {
      if (!controller.signal.aborted) setError('Could not load interest details.');
    });
    return () => controller.abort();
  }, [id]);

  async function toggle() {
    if (!interest || pending) return;
    setPending(true);
    setError('');
    try {
      const result = await commentService.setInterest(id, !interest.interested);
      setInterest(result);
      if (result.interested) toast('Interest marked');
    } catch (error) {
      setError(authErrorMessage(error, 'Could not update interest.'));
    } finally {
      setPending(false);
    }
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setError('Copy the listing link from your address bar.');
    }
  }

  const style = 'btn-secondary btn-small flex items-center gap-1.5';
  const badge = 'rounded-full bg-gray-100 px-2 text-xs text-gray-800';
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={style} aria-pressed={liked} disabled={!active} onClick={() => setLiked(!liked)}>
          <span aria-hidden="true">&#128077;</span> Like <span className={badge}>{liked ? 1 : 0}</span>
        </button>
        <button type="button" className={style} aria-pressed={interest?.interested ?? false}
          disabled={owner || !interest || pending || (!active && !interest.interested)} onClick={toggle}>
          <span aria-hidden="true" className={interest?.interested ? 'text-red-600' : ''}>&#9829;</span>
          Interested <span className={badge}>{interest?.count ?? '-'}</span>
        </button>
        <a className={style} href="#comments"><span aria-hidden="true">&#128172;</span> Comment <span className={badge}>{count}</span></a>
        <button type="button" className={style} onClick={share}>
          <span aria-hidden="true">&#128279;</span> {copied ? 'Copied!' : 'Share'}
        </button>
      </div>
      {error && <p role="alert" className="form-error">{error}</p>}
    </div>
  );
}
