import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Loader2, ShieldCheck, ShieldOff, Timer } from 'lucide-react';
import Button from './ui/Button';
import ReasonDialog from './ui/ReasonDialog';
import { sosLiftLimit, sosSuspendUser, sosUnsuspendUser } from '../store/slices/usersSlice';
import { addToast } from '../store/slices/uiSlice';
import { formatDateTime } from '../utils/helpers';

const future = (iso) => iso && new Date(iso).getTime() > Date.now();

/**
 * Moderator / super: control one user's SOS. The user list doesn't carry SOS state, so this shows
 * what the last action returned ({ sosSuspendedAt, cooldownUntil, limitLiftedUntil }).
 */
export default function SosControls({ user }) {
  const dispatch = useDispatch();
  const state = useSelector((s) => s.users.sosState[user.id]);
  const [dialog, setDialog] = useState(null); // 'suspend' | 'unsuspend'
  const [lifting, setLifting] = useState(false);

  const lift = async () => {
    setLifting(true);
    try {
      const res = await dispatch(sosLiftLimit(user.id)).unwrap();
      dispatch(addToast({ message: `Daily SOS limit lifted until ${formatDateTime(res.limitLiftedUntil)}` }));
    } catch (e) {
      dispatch(addToast({ message: e.message, tone: 'error' }));
    } finally {
      setLifting(false);
    }
  };

  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold tracking-wider text-ink-3 uppercase">SOS</h3>
      {state ? (
        <ul className="mb-3 space-y-1 rounded-xl bg-surface-sunk px-3.5 py-2.5 text-sm text-ink-2">
          <li>{state.sosSuspendedAt ? <span className="font-medium text-oxblood">SOS suspended since {formatDateTime(state.sosSuspendedAt)}</span> : 'SOS is allowed.'}</li>
          {future(state.cooldownUntil) && <li>Cooldown until {formatDateTime(state.cooldownUntil)}</li>}
          {future(state.limitLiftedUntil) && <li>Daily limit lifted until {formatDateTime(state.limitLiftedUntil)}</li>}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-ink-3">Users can raise up to 3 SOS a day. Two confirmed false alerts in 90 days suspend SOS automatically.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={ShieldOff} onClick={() => setDialog('suspend')}>Suspend SOS</Button>
        <Button variant="secondary" icon={ShieldCheck} onClick={() => setDialog('unsuspend')}>Lift suspension</Button>
        <Button variant="secondary" icon={lifting ? undefined : Timer} onClick={lift} disabled={lifting}>
          {lifting && <Loader2 className="h-4 w-4 animate-spin" />}
          Lift daily limit (24 h)
        </Button>
      </div>

      <ReasonDialog
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        title={dialog === 'suspend' ? `Suspend SOS for ${user.name}?` : `Lift ${user.name}'s SOS suspension?`}
        subtitle={dialog === 'suspend' ? 'They will be told SOS is suspended if they try to raise one.' : 'This also clears any cooldown.'}
        min={3}
        max={500}
        confirmLabel={dialog === 'suspend' ? 'Suspend SOS' : 'Lift suspension'}
        tone={dialog === 'suspend' ? 'danger' : 'primary'}
        onSubmit={async (reason) => {
          const thunk = dialog === 'suspend' ? sosSuspendUser : sosUnsuspendUser;
          await dispatch(thunk({ id: user.id, reason })).unwrap();
          dispatch(addToast({ message: dialog === 'suspend' ? 'SOS suspended' : 'SOS suspension lifted', tone: 'info' }));
        }}
      />
    </div>
  );
}
