import { Copy, Share2 } from 'lucide-react';
import { useApp } from '../lib/app-context';
import { barberNote, salonMessage } from '../lib/hair';
import HairHow from './HairHow';
import { Button, Sheet } from './ui';

/** Keratin texts to show, copy or send. `kind`: 'ask' (before booking), 'day' (on the day), or null when closed. */
export default function BarberNote({ state, today, kind, onClose }) {
  const { toast } = useApp();
  if (!kind) return null;
  const ask = kind === 'ask';
  const n = ask ? salonMessage(state, today) : barberNote(state, today);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(n.text);
      toast(ask ? 'Message copied' : 'Note copied');
    } catch {
      toast('Couldn’t copy. Take a screenshot instead.');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text: n.text });
    } catch (e) {
      if (e.name !== 'AbortError') copy();
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={ask ? 'Message for the salon' : 'Note for keratin day'}
      footer={
        <div className="flex gap-2">
          <Button className="flex-1" icon={Copy} onClick={copy}>
            Copy
          </Button>
          {navigator.share && (
            <Button className="flex-1" variant="primary" icon={Share2} onClick={share}>
              Send
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-3 text-base leading-snug">
        {ask ? (
          <>
            <p>{n.intro}</p>
            <HairHow items={n.questions} large />
          </>
        ) : (
          <>
            <p className="font-semibold">{n.product}</p>
            <p>{n.avoid}</p>
            <p>{n.hair}</p>
            <HairHow items={n.steps} large />
            <p>{n.end}</p>
          </>
        )}
      </div>
    </Sheet>
  );
}
