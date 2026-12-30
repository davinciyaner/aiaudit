import { Suspense } from 'react'
import ManageBookingClient from '../../../components/booking/ManageBookingClient'

export const metadata = {
    title: 'Manage appointment',
    robots: { index: false },
}

export default function ManageBookingPage() {
    return (
        <Suspense>
            <ManageBookingClient locale="en" />
        </Suspense>
    )
}
