import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { FleetProvider } from './context/FleetContext.jsx'
import { warmGoogleMaps } from './components/GoogleMap.jsx'

// Start loading Maps alongside session checks and initial dashboard requests.
warmGoogleMaps()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <FleetProvider>
        <App />
      </FleetProvider>
    </BrowserRouter>
  </StrictMode>,
)
