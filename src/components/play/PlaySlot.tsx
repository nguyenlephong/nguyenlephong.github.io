'use client'

import dynamic from 'next/dynamic'

// Rendered on the server, so the question is in the page; the code loads only on articles that have one.
const PlaySlot = dynamic(() => import('./PlayFigure'))
export default PlaySlot
