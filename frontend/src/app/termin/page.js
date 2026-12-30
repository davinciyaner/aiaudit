import BookingClient from '../components/booking/BookingClient'

export const metadata = {
    title: 'Erstgespräch buchen',
    description: 'Buch dir einen 30-minütigen Videocall mit Scanora: Datum und Uhrzeit wählen, Bestätigung mit Kalendereintrag per E-Mail, Absage jederzeit mit einem Klick.',
    alternates: {
        canonical: 'https://www.scanora.ai/termin',
        languages: {
            'de-DE': 'https://www.scanora.ai/termin',
            'en-US': 'https://www.scanora.ai/en/book-a-call',
        },
    },
}

export default function TerminPage() {
    return <BookingClient locale="de" />
}
