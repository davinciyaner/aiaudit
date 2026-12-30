import BookingClient from '../../components/booking/BookingClient'

export const metadata = {
    title: 'Book an intro call',
    description: 'Book a 30-minute video call with Scanora: pick a date and time, get a confirmation with a calendar invite by email, cancel any time with one click.',
    alternates: {
        canonical: 'https://www.scanora.ai/en/book-a-call',
        languages: {
            'de-DE': 'https://www.scanora.ai/termin',
            'en-US': 'https://www.scanora.ai/en/book-a-call',
        },
    },
}

export default function BookACallPage() {
    return <BookingClient locale="en" />
}
