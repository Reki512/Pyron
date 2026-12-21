'use client';
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card empty" role="alert">
      <h3>Stránku se nepodařilo načíst</h3>
      <p>Došlo k chybě při načítání dat. Zkuste to prosím znovu.</p>
      <button className="btn primary" onClick={reset}>Zkusit znovu</button>
    </div>
  );
}
