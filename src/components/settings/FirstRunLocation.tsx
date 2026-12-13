/** First-run location prompt: shown on location-dependent pages until the learner has chosen (or kept) a location. */
import { useState } from 'react';
import { useSettings } from '@/store/settings';
import { LocationDialog } from '@/modes/explore/LocationDialog';

let dismissedThisSession = false;

export function FirstRunLocation() {
  const observer = useSettings((s) => s.observer);
  const chosen = useSettings((s) => s.locationChosen);
  const setObserver = useSettings((s) => s.setObserver);
  const [dismissed, setDismissed] = useState(dismissedThisSession);
  if (chosen || dismissed) return null;
  return (
    <LocationDialog
      observer={observer}
      onSave={setObserver}
      onClose={() => {
        dismissedThisSession = true;
        setDismissed(true);
      }}
      firstRun={{
        title: 'Welcome to Starhop. Where are you observing from?',
        intro: 'Choose your observing location for local directions and times. You can explore with the example city, too.',
        keepLabel: `Try ${observer.name}`,
        onKeep: () => setObserver(observer),
      }}
    />
  );
}
