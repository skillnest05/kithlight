'use client';
import { useEffect, useState } from 'react';
import { openDevice, type Circle } from '../client/circle.ts';
import { keepOffline } from '../client/offline.ts';
import { FamilyApp } from './family/app.tsx';
import { Lamp } from './icons.tsx';
import { PersonApp } from './person/app.tsx';
import { CircleProvider, useCircle } from './use-circle.tsx';

const Screens = () => {
  const { circle } = useCircle();
  const [role, setRole] = useState(circle.role);
  const { language } = circle;
  useEffect(() => circle.start(), [circle]);
  useEffect(() => void keepOffline(language), [language]);
  // A device that joined has to fetch the family first.
  if (!circle.state.profile)
    return (
      <main id="main" className="waiting">
        <Lamp />
        {['offline', 'server', 'refused'].includes(circle.sync) && (
          <p role="alert">There is no connection. Please try again later.</p>
        )}
      </main>
    );
  return role === 'person' ? (
    <PersonApp onFamily={() => setRole('family')} />
  ) : (
    <FamilyApp onPerson={() => setRole('person')} />
  );
};

/** The real thing, for the family that lives on this device. */
export const Device = () => {
  const [circle, setCircle] = useState<Circle | null>(null);
  useEffect(() => {
    void openDevice().then(
      (found) => (found ? setCircle(found) : location.replace('/start')),
      () => location.replace('/start'),
    );
  }, []);
  if (!circle)
    return (
      <main id="main" className="waiting">
        <Lamp />
      </main>
    );
  return (
    <CircleProvider circle={circle}>
      <Screens />
    </CircleProvider>
  );
};
