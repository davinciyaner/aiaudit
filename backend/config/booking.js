// Einstellungen fuer die Terminbuchung (/termin bzw. /en/book-a-call).
// Aenderungen hier wirken sofort auf die angebotenen Slots; bereits gebuchte Termine bleiben bestehen.
export const BOOKING = {
    // Alle Zeiten unten gelten in dieser Zeitzone (Sommer-/Winterzeit wird automatisch beruecksichtigt).
    timeZone: 'Europe/Berlin',
    // Buchbare Wochentage: 0 = Sonntag, 1 = Montag … 6 = Samstag
    weekdays: [1, 2, 3, 4, 5],
    // Erster Termin beginnt um dayStart, der letzte endet spaetestens um dayEnd.
    dayStart: '09:00',
    dayEnd: '20:00',
    slotMinutes: 30,
    // Wie kurzfristig gebucht werden darf und wie weit im Voraus.
    minNoticeHours: 24,
    maxDaysAhead: 28,
    // Gesperrte Tage (Urlaub, Feiertage) im Format 'YYYY-MM-DD'.
    blockedDates: [],
    // Schutz gegen das Zubuchen aller Slots: so viele offene, kuenftige Termine pro E-Mail-Adresse.
    maxActivePerEmail: 2,
}
