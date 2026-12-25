import { Copy, Share2 } from 'lucide-react';
import { useApp } from '../lib/app-context';
import { barberNote } from '../lib/hair';
import HairHow from './HairHow';
import { Button, Sheet } from './ui';

/** The keratin instructions to show or send to the barber. */
export default function BarberNote({ state, today, open, onClose }) {
  const { toast } = useApp();
  if (!open) return null;
  const n = barberNote(state, today);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(n.text);
      toast('Barber note copied');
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
      title="Note for your barber"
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
        <p className="font-semibold">{n.product}</p>
        <p>{n.avoid}</p>
        <p>{n.hair}</p>
        <HairHow items={n.steps} large />
        <p>{n.end}</p>
      </div>
    </Sheet>
  );
}
