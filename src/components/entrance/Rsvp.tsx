const contacts = [
  { side: 'Bride’s side', numbers: [import.meta.env.VITE_RSVP_BRIDE_1, import.meta.env.VITE_RSVP_BRIDE_2] },
  { side: 'Groom’s side', numbers: [import.meta.env.VITE_RSVP_GROOM_1, import.meta.env.VITE_RSVP_GROOM_2] },
].map(({ side, numbers }) => ({
  side,
  numbers: numbers.filter(number => number?.trim()),
})).filter(group => group.numbers.length)

export function Rsvp() {
  if (!contacts.length) return null
  return (
    <section className="rsvp" aria-labelledby="rsvp-title">
      <h2 id="rsvp-title">Kindly RSVP</h2>
      <p className="invitation-request">We would be delighted to celebrate this special day with you.</p>
      <div className="rsvp-contacts">
        {contacts.map(({ side, numbers }) => (
          <div key={side}>
            <h3>{side}</h3>
            {numbers.map(number => (
              <a key={number} href={'tel:' + number.replace(/[^+0-9]/g, '')} aria-label={`Call ${side} at ${number}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 3h3l2 5-2.5 2.5a15 15 0 0 0 6 6L16 14l5 2v3a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2Z" />
                </svg>
                {number}
              </a>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}

