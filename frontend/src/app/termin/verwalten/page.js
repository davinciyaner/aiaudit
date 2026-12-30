import { Suspense } from 'react'
import ManageBookingClient from '../../components/booking/ManageBookingClient'

export const metadata = {
    title: 'Termin verwalten',
    robots: { index: false },
}

export default function TerminVerwaltenPage() {
    return (
        <Suspense>
            <ManageBookingClient locale="de" />
        </Suspense>
    )
}
